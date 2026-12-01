import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// ── Mock do supabase (chainable + thenable) ──────────────────
const tabelas = new Map<string, any[]>()
const fromCalls: string[] = []

function makeBuilder(table: string) {
  const rows = tabelas.get(table) || []
  const b: any = {
    _table: table,
    select: (...a: any[]) => b,
    insert: (row: any) => { const arr = tabelas.get(table) || []; arr.push(row); tabelas.set(table, arr); return b },
    upsert: (row: any) => { const arr = tabelas.get(table) || []; arr.push(row); tabelas.set(table, arr); return b },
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
    from: (t: string) => { fromCalls.push(t); return makeBuilder(t) },
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
  },
}))

vi.mock('../logger.js', () => ({ log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } }))
vi.mock('../agente/send.js', () => ({ enviarRascunho: vi.fn().mockResolvedValue({ ok: true }) }))

import { canSend, tetoEfetivo, INTERVALO_MIN_MS } from '../agente/canSend.js'
import { processInbound, setReplyHandler } from '../agente/inbound.js'
import { dadosLeadPermitidos } from '../agente/pipeline/generator.js'
import type { AgenteIA, AgenteLead } from '../agente/types.js'

function agenteBase(over: Partial<AgenteIA> = {}): AgenteIA {
  return {
    id: 1, nome: 'Luna', persona: '', objetivo: 'agendar_reuniao',
    prompt_personalidade: '', segmentos_alvo: [], limite_diario: 20,
    aquecimento_inicio_em: null, aquecimento_incremento: 5,
    horario_inicio: '00:00', horario_fim: '23:59', dias_semana: [0,1,2,3,4,5,6],
    auto_responder: false, ativo: true,
    pausado: false, whatsapp_session_key: 'agente_1',
    ultimo_envio_em: null,
    autonomia: {}, canais_ordem: ['whatsapp'], whatsapp_primeiro_toque: false,
    teto_por_canal: {}, regras_escalonamento: [],
    ab_alocacao: 'off', modo_teste: false, numeros_permitidos: [],
    limiar_similaridade: 0.6,
    ...over,
  }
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
  }
}

describe('canSend — ordem inviolável das verificações', () => {
  beforeEach(() => { tabelas.clear(); fromCalls.length = 0 })

  it('bloqueia por blacklist ANTES de checar qualquer outra coisa', async () => {
    tabelas.set('optouts_globais', [{ id: 1 }])
    const r = await canSend(agenteBase(), leadBase(), 'whatsapp', { sessaoConectada: true })
    expect(r.permitido).toBe(false)
    expect(r.motivo).toBe('blacklist_global')
    // prova: blacklist foi a PRIMEIRA consulta e nunca checou teto/contagem
    expect(fromCalls[0]).toBe('optouts_globais')
    expect(fromCalls).not.toContain('agente_rascunhos')
  })

  it('bloqueia lead com status opt_out', async () => {
    const r = await canSend(agenteBase(), leadBase({ status: 'opt_out' }), 'whatsapp', { sessaoConectada: true })
    expect(r.permitido).toBe(false)
    expect(r.motivo).toBe('lead_opt_out')
  })

  it('bloqueia fora da janela de horário', async () => {
    const a = agenteBase({ horario_inicio: '00:00', horario_fim: '00:00' })
    const r = await canSend(a, leadBase(), 'whatsapp', { sessaoConectada: true })
    expect(r.permitido).toBe(false)
    expect(r.motivo).toBe('fora_da_janela')
  })

  it('bloqueia fora dos dias da semana', async () => {
    const hoje = new Date().getDay()
    const outros = [0,1,2,3,4,5,6].filter(d => d !== hoje)
    const a = agenteBase({ dias_semana: outros })
    const r = await canSend(a, leadBase(), 'whatsapp', { sessaoConectada: true })
    expect(r.permitido).toBe(false)
    expect(r.motivo).toBe('fora_da_janela')
  })

  it('bloqueia quando teto diário atingido', async () => {
    tabelas.set('agente_rascunhos', Array(20).fill({ id: 1 }))
    const r = await canSend(agenteBase({ limite_diario: 20 }), leadBase(), 'whatsapp', { sessaoConectada: true })
    expect(r.permitido).toBe(false)
    expect(r.motivo).toBe('teto_diario')
  })

  it('bloqueia por intervalo mínimo desde último envio', async () => {
    const a = agenteBase({ ultimo_envio_em: new Date(Date.now() - 5000).toISOString() })
    const r = await canSend(a, leadBase(), 'whatsapp', { sessaoConectada: true })
    expect(r.permitido).toBe(false)
    expect(r.motivo).toBe('intervalo_minimo')
  })

  it('bloqueia sessão desconectada', async () => {
    const r = await canSend(agenteBase(), leadBase(), 'whatsapp', { sessaoConectada: false })
    expect(r.permitido).toBe(false)
    expect(r.motivo).toBe('sessao_desconectada')
  })

  it('permite quando tudo ok', async () => {
    const a = agenteBase({ ultimo_envio_em: new Date(Date.now() - INTERVALO_MIN_MS - 1000).toISOString() })
    const r = await canSend(a, leadBase(), 'whatsapp', { sessaoConectada: true })
    expect(r.permitido).toBe(true)
  })
})

describe('tetoEfetivo — warm-up gradual', () => {
  it('sem aquecimento_inicio_em usa limite_diario', () => {
    expect(tetoEfetivo(agenteBase({ limite_diario: 20 }))).toBe(20)
  })
  it('dia 0 do aquecimento = 10', () => {
    const a = agenteBase({ limite_diario: 30, aquecimento_inicio_em: new Date().toISOString() })
    expect(tetoEfetivo(a)).toBe(10)
  })
  it('sobe incremento por dia: dia 4 = 30 (capado no limite)', () => {
    const a = agenteBase({
      limite_diario: 30, aquecimento_incremento: 5,
      aquecimento_inicio_em: new Date(Date.now() - 4 * 86400000).toISOString(),
    })
    expect(tetoEfetivo(a)).toBe(30)
  })
})

describe('inbound — burst de mensagens gera UM processamento', () => {
  beforeEach(() => { vi.useFakeTimers(); tabelas.clear(); fromCalls.length = 0 })
  afterEach(() => { vi.useRealTimers() })

  const mkMsg = (texto: string, i = 0) => ({
    key: { remoteJid: '5535999990000@s.whatsapp.net', fromMe: false, id: `m${i}` },
    message: { conversation: texto },
  })

  it('3 mensagens em 10s → 1 chamada ao handler', async () => {
    tabelas.set('agente_leads', [leadBase({ status: 'contatado' })])
    const handler = vi.fn().mockResolvedValue(undefined)
    setReplyHandler(handler)

    await processInbound(1, [mkMsg('oi', 1), mkMsg('tudo bem?', 2), mkMsg('me explica', 3)])
    await vi.advanceTimersByTimeAsync(13_000)

    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler.mock.calls[0][0].textoAgrupado).toContain('tudo bem?')
  })

  it('opt-out cancela e NÃO chama handler', async () => {
    tabelas.set('agente_leads', [leadBase({ status: 'contatado' })])
    const handler = vi.fn().mockResolvedValue(undefined)
    setReplyHandler(handler)

    await processInbound(1, [mkMsg('PARA', 1)])
    await vi.advanceTimersByTimeAsync(13_000)

    expect(handler).not.toHaveBeenCalled()
    // blacklist global gravada
    expect(tabelas.get('optouts_globais')?.length).toBeGreaterThan(0)
  })

  it('ignora mensagem fromMe e de grupo', async () => {
    const handler = vi.fn().mockResolvedValue(undefined)
    setReplyHandler(handler)
    await processInbound(1, [
      { key: { remoteJid: '5535999990000@s.whatsapp.net', fromMe: true }, message: { conversation: 'x' } },
      { key: { remoteJid: '123@g.us', fromMe: false }, message: { conversation: 'grupo' } },
      { key: { remoteJid: 'status@broadcast', fromMe: false }, message: { conversation: 'st' } },
    ])
    await vi.advanceTimersByTimeAsync(13_000)
    expect(handler).not.toHaveBeenCalled()
  })
})

describe('privacidade — socio_cpf nunca vai ao LLM (regra 5)', () => {
  it('dadosLeadPermitidos não inclui cpf', () => {
    const lead = leadBase() as any
    lead.socio_cpf = '12345678901'
    const dados = dadosLeadPermitidos(lead)
    expect(dados).not.toContain('12345678901')
    expect(dados.toLowerCase()).not.toContain('cpf')
    expect(dados).toContain('João')
    expect(dados).toContain('Teste LTDA')
  })
})
