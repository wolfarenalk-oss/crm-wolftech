// ============================================================
// send.ts — ÚNICO ponto de envio do Motor de IA (REGRA 1).
// Exige: rascunho aprovado/editado + canSend permitido.
// Nenhum outro módulo pode chamar _getAgenteSock para envio.
// ============================================================

import { canSend } from './canSend.js'
import { _getAgenteSock, getAgenteStatus } from './sessions.js'
import { logEvento } from './eventos.js'
import type { AgenteIA, AgenteLead, AgenteRascunho, CanSendResult } from './types.js'
import { log } from '../logger.js'

function jid(numero: string): string {
  return `${numero}@s.whatsapp.net`
}

async function persistirSaida(agente: AgenteIA, lead: AgenteLead, mensagem: string) {
  const { supabase } = await import('../supabase.js')
  await supabase.from('whatsapp_messages').insert({
    numero: lead.telefone_normalizado,
    vendedor_id: null,
    agente_id: agente.id,
    direcao: 'out',
    mensagem,
    tipo: 'text',
  })
  await supabase.from('agentes_ia').update({ ultimo_envio_em: new Date().toISOString() }).eq('id', agente.id)
}

/**
 * Envia um rascunho APROVADO. Caminho feliz completo:
 *   rascunho (aprovado|editado) → canSend → presença → send → persist.
 * Retorna o resultado sem lançar para o chamador poder reportar na API.
 */
export async function enviarRascunho(rascunhoId: number): Promise<{
  ok: boolean; erro?: string; canSend?: CanSendResult
}> {
  const { supabase } = await import('../supabase.js')

  const { data: rasc } = await supabase
    .from('agente_rascunhos').select('*').eq('id', rascunhoId).single()
  if (!rasc) return { ok: false, erro: 'Rascunho não encontrado' }
  if (!['aprovado', 'editado'].includes(rasc.status)) {
    return { ok: false, erro: `Rascunho não aprovado (status: ${rasc.status})` }
  }

  const [{ data: agente }, { data: lead }] = await Promise.all([
    supabase.from('agentes_ia').select('*').eq('id', rasc.agente_id).single(),
    supabase.from('agente_leads').select('*').eq('id', rasc.agente_lead_id).single(),
  ])
  if (!agente || !lead) return { ok: false, erro: 'Agente ou lead não encontrado' }

  const gate = await canSend(agente as AgenteIA, lead as AgenteLead, {
    sessaoConectada: getAgenteStatus(agente.id).conectado,
  })
  if (!gate.permitido) {
    await logEvento({ agente_id: agente.id, agente_lead_id: lead.id, rascunho_id: rasc.id, tipo: 'envio_bloqueado', payload: { motivo: gate.motivo } })
    return { ok: false, erro: gate.motivo || 'Bloqueado', canSend: gate }
  }

  const sock = _getAgenteSock(agente.id)
  if (!sock) return { ok: false, erro: 'Sessão do agente desconectada' }

  const texto = rasc.status === 'editado' && rasc.mensagem_editada ? rasc.mensagem_editada : rasc.mensagem

  try {
    // presença "digitando" humanizada
    await sock.sendPresenceUpdate('composing', jid(lead.telefone_normalizado)).catch(() => {})
    await new Promise(r => setTimeout(r, 1200 + Math.random() * 2000))
    await sock.sendMessage(jid(lead.telefone_normalizado), { text: texto })
    await sock.sendPresenceUpdate('paused', jid(lead.telefone_normalizado)).catch(() => {})
  } catch (e: any) {
    log.error({ e }, `Falha envio agente ${agente.id} → lead ${lead.id}`)
    await logEvento({ agente_id: agente.id, agente_lead_id: lead.id, rascunho_id: rasc.id, tipo: 'envio_erro', payload: { erro: String(e?.message || e) } })
    return { ok: false, erro: 'Falha ao enviar mensagem' }
  }

  const agora = new Date().toISOString()
  await supabase.from('agente_rascunhos')
    .update({ status: 'enviado', enviado_em: agora }).eq('id', rasc.id)
  await supabase.from('agente_leads')
    .update({ status: 'contatado', ultimo_evento_em: agora, updated_at: agora }).eq('id', lead.id)
  await persistirSaida(agente, lead as AgenteLead, texto)
  await logEvento({ agente_id: agente.id, agente_lead_id: lead.id, rascunho_id: rasc.id, tipo: 'envio_ok', payload: { tipo: rasc.tipo } })

  return { ok: true, canSend: gate }
}
