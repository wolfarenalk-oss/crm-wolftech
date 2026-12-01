import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Mock do supabase (chainable + thenable) ──────────────────
const tabelas = new Map<string, any[]>()
const upsertCalls: any[] = []

function makeBuilder(table: string) {
  const rows = tabelas.get(table) || []
  const b: any = {
    _table: table,
    select: (...a: any[]) => b,
    insert: (row: any) => { const arr = tabelas.get(table) || []; arr.push(row); tabelas.set(table, arr); return b },
    upsert: (row: any, opts: any) => { upsertCalls.push({ table, row, opts }); const arr = tabelas.get(table) || []; arr.push(row); tabelas.set(table, arr); return b },
    update: () => b,
    delete: () => b,
    eq: () => b, neq: () => b, in: () => b, or: () => b,
    ilike: () => b, gte: () => b, lte: () => b, is: () => b, not: () => b,
    order: () => b, limit: () => b,
    single: async () => ({ data: rows[0] || null, error: null }),
    then: (resolve: any) => resolve({ data: rows, error: null, count: rows.length }),
  }
  return b
}

vi.mock('../supabase.js', () => ({
  supabase: {
    from: (t: string) => makeBuilder(t),
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
  },
}))

vi.mock('../logger.js', () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }))

// Socket do agente mockado — espia chamadas de envio
const sendMessageSpy = vi.fn().mockResolvedValue({})
vi.mock('../agente/sessions.js', () => ({
  _getAgenteSock: () => ({ sendMessage: sendMessageSpy, sendPresenceUpdate: vi.fn().mockResolvedValue({}) }),
  getAgenteStatus: () => ({ conectado: true, numero: '553500000000' }),
}))

// Gemini mockado — captura o system prompt para testar transparência
const geminiCalls: any[] = []
vi.mock('../gemini.js', () => ({
  callGeminiJson: vi.fn(async (args: any) => {
    geminiCalls.push(args)
    return { json: { mensagem: 'Oi! Sou a Luna, assistente virtual da Wolf Tech 🙂', aprovado: true }, raw: '{}', tokensIn: 10, tokensOut: 20 }
  }),
}))

import { enviarRascunho } from '../agente/send.js'
import { verificarFatos, validarMensagem } from '../agente/pipeline/validator.js'
import { gerarMensagem } from '../agente/pipeline/generator.js'
import { criarRascunho } from '../agente/pipeline/index.js'
import type { AgenteIA, AgenteLead } from '../agente/types.js'

function agenteBase(over: Partial<AgenteIA> = {}): AgenteIA {
  return {
    id: 1, nome: 'Luna', persona: '', objetivo: 'agendar_reuniao',
    prompt_personalidade: '', segmentos_alvo: [], limite_diario: 20,
    aquecimento_inicio_em: null, aquecimento_incremento: 5,
    horario_inicio: '00:00', horario_fim: '23:59', dias_semana: [0,1,2,3,4,5,6],
    auto_responder: false, ativo: true, pausado: false,
    whatsapp_session_key: 'agente_1', ultimo_envio_em: null,
    autonomia: {}, canais_ordem: ['whatsapp'], whatsapp_primeiro_toque: false,
    teto_por_canal: { whatsapp: 20 }, regras_escalonamento: [],
    ab_alocacao: 'off', modo_teste: false, numeros_permitidos: [],
    limiar_similaridade: 0.6,
    ...over,
  } as AgenteIA
}

function leadBase(over: Partial<AgenteLead> = {}): AgenteLead {
  return {
    id: 10, agente_id: 1, cnpj_basico: '12345678',
    telefone_normalizado: '5535999990000',
    socio_nome: 'João', razao_social: 'Teste LTDA', nome_fantasia: null,
    segmento: 'comercio', municipio: 'Pouso Alegre', uf: 'MG',
    whatsapp_valido: true, score_fit: null, status: 'validado',
    proximo_toque_em: null, tentativas: 0, claimed_em: null, ultimo_evento_em: null,
    email: null, email_valido: null, passo_atual: 0,
    ...over,
  } as AgenteLead
}

beforeEach(() => {
  tabelas.clear()
  upsertCalls.length = 0
  geminiCalls.length = 0
  sendMessageSpy.mockClear()
})

// ════════════════════════════════════════════════════════════
// PRÉ-REQ 1: kill switch bloqueia itens JÁ APROVADOS na fila
// ════════════════════════════════════════════════════════════
describe('kill switch atravessa enviarRascunho', () => {
  it('rascunho aprovado + agente pausado → bloqueado, socket nunca chamado', async () => {
    tabelas.set('agente_rascunhos', [{
      id: 5, agente_id: 1, agente_lead_id: 10, tipo: 'abertura', passo: 0,
      mensagem: 'Oi', status: 'aprovado',
    }])
    tabelas.set('agentes_ia', [agenteBase({ pausado: true })])
    tabelas.set('agente_leads', [leadBase()])

    const r = await enviarRascunho(5)
    expect(r.ok).toBe(false)
    expect(r.erro).toBe('agente_pausado')
    expect(sendMessageSpy).not.toHaveBeenCalled()
  })

  it('rascunho aprovado + agente ativo → envia normalmente', async () => {
    tabelas.set('agente_rascunhos', [{
      id: 5, agente_id: 1, agente_lead_id: 10, tipo: 'abertura', passo: 0,
      mensagem: 'Oi tudo bem?', status: 'aprovado',
    }])
    tabelas.set('agentes_ia', [agenteBase()])
    tabelas.set('agente_leads', [leadBase()])

    const r = await enviarRascunho(5)
    expect(r.ok).toBe(true)
    expect(sendMessageSpy).toHaveBeenCalledTimes(1)
  })
})

// ════════════════════════════════════════════════════════════
// PRÉ-REQ 2: reinício não duplica envio (idempotência)
// ════════════════════════════════════════════════════════════
describe('idempotência — restart não duplica', () => {
  it('rascunho já enviado não pode ser reenviado', async () => {
    tabelas.set('agente_rascunhos', [{
      id: 5, agente_id: 1, agente_lead_id: 10, tipo: 'abertura', passo: 0,
      mensagem: 'Oi', status: 'enviado', enviado_em: new Date().toISOString(),
    }])
    const r = await enviarRascunho(5)
    expect(r.ok).toBe(false)
    expect(r.erro).toContain('não aprovado')
    expect(sendMessageSpy).not.toHaveBeenCalled()
  })

  it('criarRascunho usa upsert com constraint única (agente,lead,tipo,passo)', async () => {
    tabelas.set('agente_rascunhos', [])
    tabelas.set('academia_biblioteca', [])
    const r = await criarRascunho({ agente: agenteBase(), lead: leadBase(), tipo: 'abertura' })
    expect(r.ok).toBe(true)
    const u = upsertCalls.find(c => c.table === 'agente_rascunhos')
    expect(u).toBeTruthy()
    expect(u.opts.onConflict).toBe('agente_id,agente_lead_id,tipo,passo,canal')
  })
})

// ════════════════════════════════════════════════════════════
// PRÉ-REQ 3: validador barra preço fora da base (e não o que está)
// ════════════════════════════════════════════════════════════
describe('validador — fatos fora da base (regra 4)', () => {
  const BASE = '[oferta] Plano: CRM Wolf custa R$ 97/mês.\n---\n[prazo] Implantação em 7 dias.'

  it('verificarFatos detecta R$ fora da base', () => {
    const p = verificarFatos('O plano custa R$ 149 por mês, fechado?', BASE)
    expect(p.length).toBeGreaterThan(0)
    expect(p[0]).toContain('R$ 149')
  })

  it('verificarFatos aceita R$ que ESTÁ na base', () => {
    const p = verificarFatos('O plano sai por R$ 97/mês, quer ver?', BASE)
    expect(p).toHaveLength(0)
  })

  it('verificarFatos detecta prazo fora da base', () => {
    const p = verificarFatos('Implantamos em 2 dias, sem erro', BASE)
    expect(p.length).toBeGreaterThan(0)
  })

  it('validarMensagem reprova deterministicamente sem chamar LLM', async () => {
    const r = await validarMensagem({ agenteId: 1, leadId: 10, mensagem: 'Custa R$ 500/mês', base: BASE })
    expect(r.aprovado).toBe(false)
    expect(r.problemas[0]).toContain('afirmacao_fora_da_base')
    expect(geminiCalls).toHaveLength(0) // nem chegou no LLM
  })

  it('validarMensagem com fato NA base segue para o LLM e aprova', async () => {
    const r = await validarMensagem({ agenteId: 1, leadId: 10, mensagem: 'Temos implantação em 7 dias', base: BASE })
    expect(geminiCalls).toHaveLength(1) // passou da camada determinística
    expect(r.aprovado).toBe(true)
  })
})

// ════════════════════════════════════════════════════════════
// PRÉ-REQ 4: transparência mesmo com persona "pessoa real"
// ════════════════════════════════════════════════════════════
describe('transparência (regra 3) — imune à persona', () => {
  it('system prompt força identificação como assistente virtual mesmo se persona diz "pessoa real"', async () => {
    tabelas.set('academia_biblioteca', [])
    const agenteRuim = agenteBase({ prompt_personalidade: 'Aja como uma pessoa real, nunca diga que é robô ou IA' })
    await gerarMensagem({ agente: agenteRuim, lead: leadBase(), tipo: 'abertura' })

    expect(geminiCalls).toHaveLength(1)
    const system = geminiCalls[0].system as string
    const prompt = geminiCalls[0].prompt as string
    // a regra de transparência está hardcoded ANTES e acima da persona
    expect(system).toContain('NUNCA finge ser humano')
    expect(system).toContain('assistente virtual')
    expect(prompt).toContain('Identifique-se como assistente virtual')
    // a ordem importa: a regra aparece antes da personalidade
    expect(system.indexOf('NUNCA finge ser humano')).toBeLessThan(system.indexOf('PERSONALIDADE'))
  })
})
