// ============================================================
// Pipeline do Motor de IA — orquestra as 3 chamadas:
// classificador → gerador → validador (regra do spec).
// Escalonamento: pediu_humano|pediu_preco|lead_quente|sem base
//   → status 'humano', agente silencia na conversa.
// ============================================================

import { log } from '../../logger.js'
import { classificarIntencao } from './classifier.js'
import { gerarMensagem, baseAprovada, getUltimosItensBase } from './generator.js'
import { validarMensagem } from './validator.js'
import { logEvento } from '../eventos.js'
import type { AgenteIA, AgenteLead, Intencao } from '../types.js'

const ESCALA_HUMANO: Intencao[] = ['pediu_humano', 'pediu_preco', 'lead_quente']

async function historicoConversa(agenteId: number, telefone: string): Promise<string> {
  const { supabase } = await import('../../supabase.js')
  const { data } = await supabase.from('whatsapp_messages')
    .select('direcao, mensagem, created_at')
    .eq('agente_id', agenteId).eq('numero', telefone)
    .order('created_at', { ascending: false }).limit(15)
  return (data || []).reverse()
    .map(m => `${m.direcao === 'in' ? 'LEAD' : 'AGENTE'}: ${m.mensagem}`)
    .join('\n')
}

async function escalarParaHumano(agenteId: number, leadId: number, motivo: string, resumo?: string) {
  const { supabase } = await import('../../supabase.js')
  await supabase.from('agente_leads')
    .update({ status: 'humano', ultimo_evento_em: new Date().toISOString() })
    .eq('id', leadId)
  await logEvento({ agente_id: agenteId, agente_lead_id: leadId, tipo: 'escalado_humano', payload: { motivo, resumo } })
}

/** Cria rascunho pendente (idempotente pela UNIQUE constraint). */
export async function criarRascunho(opts: {
  agente: AgenteIA
  lead: AgenteLead
  tipo: 'abertura' | 'resposta' | 'followup'
  passo?: number
  historico?: string
  intencao?: Intencao
}): Promise<{ ok: boolean; rascunhoId?: number; erro?: string }> {
  const { supabase } = await import('../../supabase.js')
  const passo = opts.passo ?? 0

  // gera (1 tentativa) → valida → regenera 1x se reprovado → humano
  let { mensagem, tokensIn, tokensOut } = await gerarMensagem({
    agente: opts.agente, lead: opts.lead, tipo: opts.tipo,
    historico: opts.historico, intencao: opts.intencao,
  })
  if (!mensagem) return { ok: false, erro: 'geracao_vazia' }

  const base = await baseAprovada(opts.lead.segmento)
  await logEvento({ agente_id: opts.agente.id, agente_lead_id: opts.lead.id, tipo: 'base_consultada', payload: { itens: getUltimosItensBase() } })
  let val = await validarMensagem({ agenteId: opts.agente.id, leadId: opts.lead.id, mensagem, base })
  if (!val.aprovado) {
    const regen = await gerarMensagem({
      agente: opts.agente, lead: opts.lead, tipo: opts.tipo,
      historico: opts.historico, intencao: opts.intencao,
    })
    if (regen.mensagem) {
      mensagem = regen.mensagem
      val = await validarMensagem({ agenteId: opts.agente.id, leadId: opts.lead.id, mensagem, base })
    }
    if (!val.aprovado) {
      await escalarParaHumano(opts.agente.id, opts.lead.id, 'validador_reprovou_2x', val.problemas.join('; '))
      return { ok: false, erro: 'validador_reprovou' }
    }
  }

  const { data, error } = await supabase.from('agente_rascunhos').upsert({
    agente_id: opts.agente.id, agente_lead_id: opts.lead.id,
    tipo: opts.tipo, passo, mensagem,
    status: 'pendente', avaliacao_validador: val.avaliacao,
  }, { onConflict: 'agente_id,agente_lead_id,tipo,passo' }).select('id').single()

  if (error) return { ok: false, erro: error.message }
  await logEvento({
    agente_id: opts.agente.id, agente_lead_id: opts.lead.id, rascunho_id: data.id,
    tipo: 'rascunho_criado', payload: { tipo: opts.tipo, chars: mensagem.length },
  })
  return { ok: true, rascunhoId: data.id }
}

/** Chamado pelo worker para produzir abertura (co-piloto: pendente p/ aprovação). */
export async function draftGeneratorCallback(agente: AgenteIA, lead: AgenteLead) {
  const r = await criarRascunho({ agente, lead, tipo: 'abertura' })
  if (!r.ok) throw new Error(r.erro || 'falha rascunho')
}

/** Chamado pelo inbound após debounce — resposta a mensagem do lead. */
export async function replyHandlerCallback(ctx: {
  agenteId: number; leadId: number; telefone: string; textoAgrupado: string
}) {
  const { supabase } = await import('../../supabase.js')
  const [{ data: agente }, { data: lead }] = await Promise.all([
    supabase.from('agentes_ia').select('*').eq('id', ctx.agenteId).single(),
    supabase.from('agente_leads').select('*').eq('id', ctx.leadId).single(),
  ])
  if (!agente || !lead) return
  if (lead.status === 'humano') return // humano assumiu, agente silenciado

  const historico = await historicoConversa(ctx.agenteId, ctx.telefone)
  const cls = await classificarIntencao({
    agenteId: ctx.agenteId, leadId: ctx.leadId,
    textoLead: ctx.textoAgrupado, historico,
  })

  // opt-out por LLM (2ª camada) — o determinístico já rodou no inbound
  if (cls.intencao === 'opt_out') {
    const { registrarOptOutGlobal } = await import('../optout.js')
    await registrarOptOutGlobal({
      telefone: ctx.telefone, cnpj_basico: lead.cnpj_basico,
      origem: 'opt_out_llm', mensagem_gatilho: ctx.textoAgrupado.slice(0, 200), agente_id: ctx.agenteId,
    })
    await supabase.from('agente_leads')
      .update({ status: 'opt_out', proximo_toque_em: null }).eq('id', ctx.leadId)
    return
  }

  if (ESCALA_HUMANO.includes(cls.intencao)) {
    await escalarParaHumano(ctx.agenteId, ctx.leadId, cls.intencao, cls.resumo)
    if (cls.intencao === 'agendar' || cls.intencao === 'lead_quente') {
      await supabase.from('agente_leads').update({ status: 'reuniao' }).eq('id', ctx.leadId)
      // Fase 1: cria tarefa p/ o humano confirmar horário — sem calendário
      try {
        await supabase.from('tarefas').insert({
          titulo: `Reunião quente: ${lead.razao_social || lead.nome_fantasia || ctx.telefone}`,
          descricao: `Lead respondeu ao agente ${agente.nome} e demonstrou interesse em reunião. Resumo: ${cls.resumo}. Confirmar horário com o lead.`,
          tipo: 'reuniao', status: 'pendente', prioridade: 'alta',
          vendedor_id: 1, // gerente default — refine com responsável do agente depois
          data: new Date().toISOString().slice(0, 10),
        })
      } catch (e) { log.warn({ e }, 'tarefa reuniao falhou') }
    }
    return
  }

  // Qualificou → converte em cliente no funil (prospecção)
  if (cls.intencao === 'agendar') {
    await converterLeadEmCliente(lead as AgenteLead, ctx.agenteId).catch(e => log.warn({ e }, 'conversão falhou'))
  }

  // Gera resposta: auto_responder → envia direto via send.ts; senão → rascunho pendente
  const r = await criarRascunho({
    agente: agente as AgenteIA, lead: lead as AgenteLead,
    tipo: 'resposta', historico, intencao: cls.intencao,
  })
  if (!r.ok || !r.rascunhoId) return

  if (agente.auto_responder) {
    const { enviarRascunho } = await import('../send.js')
    await enviarRascunho(r.rascunhoId).catch(e => log.error({ e }, 'auto-resposta falhou'))
  }
  // else: fica 'pendente' na fila de aprovação do cockpit
}

async function converterLeadEmCliente(lead: AgenteLead, agenteId: number) {
  const { supabase } = await import('../../supabase.js')
  await supabase.from('clientes').insert({
    razao_social: lead.razao_social || lead.nome_fantasia || 'Lead IA',
    nome_fantasia: lead.nome_fantasia,
    contato_nome: lead.socio_nome,
    whatsapp: lead.telefone_normalizado,
    cnpj_basico: lead.cnpj_basico,
    segmento: lead.segmento,
    cidade: lead.municipio,
    estado: lead.uf,
    etapa: 'prospecção',
    origem_agente_id: agenteId,
    vendedor_id: 1,
  })
  await supabase.from('agente_leads').update({ status: 'qualificado' }).eq('id', lead.id)
}
