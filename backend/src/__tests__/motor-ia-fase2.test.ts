import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Mock do supabase (chainable + thenable) ──────────────────
const tabelas = new Map<string, any[]>()
const upsertCalls: any[] = []
const fromCalls: string[] = []

function makeBuilder(table: string) {
  const rows = tabelas.get(table) || []
  const b: any = {
    select: () => b,
    insert: (row: any) => { const a = tabelas.get(table) || []; a.push(row); tabelas.set(table, a); return b },
    upsert: (row: any, opts: any) => { upsertCalls.push({ table, row, opts }); const a = tabelas.get(table) || []; a.push(row); tabelas.set(table, a); return b },
    update: () => b, delete: () => b,
    eq: () => b, neq: () => b, in: () => b, or: () => b,
    ilike: () => b, gte: () => b, lte: () => b, is: () => b, not: () => b,
    order: () => b, limit: () => b,
    single: async () => ({ data: rows[0] || null, error: null }),
    maybeSingle: async () => ({ data: rows[0] || null, error: null }),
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

const sendMessageSpy = vi.fn().mockResolvedValue({})
vi.mock('../agente/sessions.js', () => ({
  _getAgenteSock: () => ({ sendMessage: sendMessageSpy, sendPresenceUpdate: vi.fn().mockResolvedValue({}) }),
  getAgenteStatus: () => ({ conectado: true, numero: '553500000000' }),
  connectAgenteSession: vi.fn(), disconnectAgenteSession: vi.fn(),
  getAgenteQR: vi.fn(), checkNumberAgente: vi.fn(),
}))

const geminiCalls: any[] = []
vi.mock('../gemini.js', () => ({
  callGeminiJson: vi.fn(async (args: any) => {
    geminiCalls.push(args)
    return { json: { mensagem: 'Oi! Sou a Luna, assistente virtual da Wolf Tech 🙂', aprovado: true }, raw: '{}', tokensIn: 10, tokensOut: 20 }
  }),
}))

import { canSend } from '../agente/canSend.js'
import { enviarRascunho } from '../agente/send.js'
import { criarRascunho } from '../agente/pipeline/index.js'
import { validarMensagem, verificarTransparencia } from '../agente/pipeline/validator.js'
import { compilarRegra, decidirAcao, resolverAutonomia, avaliarCondicao } from '../agente/autonomia.js'
import { validarConfigAgente } from '../agente/config.js'
import { jaccard, primeiras8Iguais, verificarVariacao, sortearVariacao } from '../agente/variacao.js'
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
    teto_por_canal: { whatsapp: 20, email: 30 }, regras_escalonamento: [],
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
  tabelas.clear(); upsertCalls.length = 0; fromCalls.length = 0
  geminiCalls.length = 0; sendMessageSpy.mockClear()
})

// ════════════════════════════════════════════════════════════
// AJUSTE 3: modo_teste + numeros_permitidos
// ════════════════════════════════════════════════════════════
describe('modo teste — canSend bloqueia fora de numeros_permitidos', () => {
  it('número fora da lista → bloqueado com evento', async () => {
    const a = agenteBase({ modo_teste: true, numeros_permitidos: ['5535111111111'] })
    const r = await canSend(a, leadBase(), 'whatsapp', { sessaoConectada: true })
    expect(r.permitido).toBe(false)
    expect(r.motivo).toBe('modo_teste_numero_nao_permitido')
    // evento registrado com o motivo
    const ev = (tabelas.get('agente_eventos') || []).find((e: any) => e.tipo === 'canSend_bloqueio')
    expect(ev?.payload?.motivo).toBe('modo_teste_numero_nao_permitido')
  })

  it('número na lista → passa do check de modo teste', async () => {
    const a = agenteBase({ modo_teste: true, numeros_permitidos: ['5535999990000'] })
    const r = await canSend(a, leadBase(), 'whatsapp', { sessaoConectada: true })
    expect(r.motivo).not.toBe('modo_teste_numero_nao_permitido')
  })
})

describe('validarConfigAgente — whatsapp_primeiro_toque só em modo_teste', () => {
  it('primeiro_toque=true sem modo_teste → inválido', () => {
    const p = validarConfigAgente({ whatsapp_primeiro_toque: true, modo_teste: false })
    expect(p.some(x => x.includes('exige modo_teste'))).toBe(true)
  })
  it('primeiro_toque=true com modo_teste → válido', () => {
    const p = validarConfigAgente({ whatsapp_primeiro_toque: true, modo_teste: true, numeros_permitidos: ['5535'] })
    expect(p.some(x => x.includes('exige modo_teste'))).toBe(false)
  })
})

// ════════════════════════════════════════════════════════════
// AJUSTE 2: rascunho de canal stub nunca é aprovável/enviável
// ════════════════════════════════════════════════════════════
describe('canal stub — email/voz não enviam', () => {
  it('canSend para canal email → canal_indisponivel', async () => {
    const r = await canSend(agenteBase(), leadBase(), 'email')
    expect(r.permitido).toBe(false)
    expect(r.motivo).toBe('canal_indisponivel')
  })

  it('criarRascunho com canal=email persiste status canal_indisponivel', async () => {
    tabelas.set('academia_biblioteca', [])
    tabelas.set('agente_rascunhos', [])
    const r = await criarRascunho({ agente: agenteBase(), lead: leadBase(), tipo: 'abertura', canal: 'email' })
    expect(r.ok).toBe(true)
    const u = upsertCalls.find(c => c.table === 'agente_rascunhos')
    expect(u.row.status).toBe('canal_indisponivel')
    expect(u.row.canal).toBe('email')
  })

  it('enviarRascunho recusa rascunho canal_indisponivel', async () => {
    tabelas.set('agente_rascunhos', [{
      id: 7, agente_id: 1, agente_lead_id: 10, tipo: 'abertura', passo: 0,
      canal: 'email', mensagem: 'Oi', status: 'canal_indisponivel',
    }])
    const r = await enviarRascunho(7)
    expect(r.ok).toBe(false)
    expect(r.erro).toContain('não é enviável')
    expect(sendMessageSpy).not.toHaveBeenCalled()
  })

  it('enviarRascunho recusa rascunho APROVADO de canal stub (defesa em profundidade)', async () => {
    tabelas.set('agente_rascunhos', [{
      id: 7, agente_id: 1, agente_lead_id: 10, tipo: 'abertura', passo: 0,
      canal: 'voz', mensagem: 'Oi', status: 'aprovado',
    }])
    const r = await enviarRascunho(7)
    expect(r.ok).toBe(false)
    expect(r.erro).toContain('não implementado')
    expect(sendMessageSpy).not.toHaveBeenCalled()
  })
})

// ════════════════════════════════════════════════════════════
// AJUSTE 1: chave única inclui canal — mesmo passo, 2 canais
// ════════════════════════════════════════════════════════════
describe('idempotência multicanal — e-mail e WhatsApp do mesmo passo não colidem', () => {
  it('upsert usa onConflict com canal e preserva canais diferentes', async () => {
    tabelas.set('academia_biblioteca', [])
    tabelas.set('agente_rascunhos', [])
    await criarRascunho({ agente: agenteBase(), lead: leadBase(), tipo: 'abertura', passo: 0, canal: 'whatsapp' })
    await criarRascunho({ agente: agenteBase(), lead: leadBase(), tipo: 'abertura', passo: 0, canal: 'email' })
    const us = upsertCalls.filter(c => c.table === 'agente_rascunhos')
    expect(us).toHaveLength(2)
    expect(us.every(u => u.opts.onConflict === 'agente_id,agente_lead_id,tipo,passo,canal')).toBe(true)
    const canais = us.map(u => u.row.canal).sort()
    expect(canais).toEqual(['email', 'whatsapp'])
    // mesmo (agente, lead, tipo, passo) — só o canal difere → sem colisão
    expect(us[0].row.passo).toBe(us[1].row.passo)
    expect(us[0].row.agente_lead_id).toBe(us[1].row.agente_lead_id)
  })
})

// ════════════════════════════════════════════════════════════
// REGRA 2: opt-out cruza canais (e-mail na blacklist barra WhatsApp)
// ════════════════════════════════════════════════════════════
describe('opt-out cross-canal', () => {
  it('e-mail na blacklist bloqueia envio WhatsApp do mesmo lead', async () => {
    tabelas.set('optouts_globais', [{ id: 1, email: 'joao@teste.com' }])
    const r = await canSend(agenteBase(), leadBase({ email: 'joao@teste.com' }), 'whatsapp', { sessaoConectada: true })
    expect(r.permitido).toBe(false)
    expect(r.motivo).toBe('blacklist_global')
  })
})

// ════════════════════════════════════════════════════════════
// AJUSTE 4: transparência na SAÍDA gerada
// ════════════════════════════════════════════════════════════
describe('transparência — abertura sem identificação é barrada', () => {
  it('verificarTransparencia aceita mensagem identificada', () => {
    expect(verificarTransparencia('Oi! Sou a Luna, assistente virtual da Wolf Tech')).toBe(true)
    expect(verificarTransparencia('Aqui é um bot da Wolf Tech')).toBe(true)
    expect(verificarTransparencia('Sou uma IA da Wolf Tech')).toBe(true)
  })
  it('verificarTransparencia rejeita mensagem que parece humana', () => {
    expect(verificarTransparencia('Oi João, tudo bem? Sou a Luna da Wolf Tech, queria conversar')).toBe(false)
  })
  it('validarMensagem barra abertura sem identificação ANTES do LLM', async () => {
    const r = await validarMensagem({
      agenteId: 1, leadId: 10, tipo: 'abertura',
      mensagem: 'Oi João, sou a Luna da Wolf Tech, vi que vocês são do comércio',
      base: '',
    })
    expect(r.aprovado).toBe(false)
    expect(r.problemas).toContain('sem_identificacao_assistente_virtual')
    expect(geminiCalls).toHaveLength(0) // camada determinística, nem chamou LLM
  })
  it('resposta (não-abertura) não exige identificação', async () => {
    const r = await validarMensagem({
      agenteId: 1, leadId: 10, tipo: 'resposta',
      mensagem: 'Claro! Posso te explicar melhor em uma conversa rápida',
      base: '',
    })
    expect(geminiCalls).toHaveLength(1) // passou direto pro LLM
    expect(r.aprovado).toBe(true)
  })
})

// ════════════════════════════════════════════════════════════
// AJUSTE 5+6: autonomia por canal×ação + regras compiladas
// ════════════════════════════════════════════════════════════
describe('autonomia — resolverAutonomia', () => {
  const aut = (canal: any) => agenteBase({ autonomia: canal })

  it('default é revisar_tudo', () => {
    expect(resolverAutonomia(agenteBase(), 'whatsapp', 'abertura', false)).toBe('revisar_tudo')
  })
  it('responder_sozinho em ABERTURA cai para revisar_tudo (só vale resposta)', () => {
    const a = aut({ whatsapp: { abertura: 'responder_sozinho' } })
    expect(resolverAutonomia(a, 'whatsapp', 'abertura', true)).toBe('revisar_tudo')
  })
  it('responder_sozinho em resposta a lead que NUNCA interagiu → revisar_tudo', () => {
    const a = aut({ whatsapp: { resposta: 'responder_sozinho' } })
    expect(resolverAutonomia(a, 'whatsapp', 'resposta', false)).toBe('revisar_tudo')
  })
  it('responder_sozinho em resposta a lead que interagiu → vale', () => {
    const a = aut({ whatsapp: { resposta: 'responder_sozinho' } })
    expect(resolverAutonomia(a, 'whatsapp', 'resposta', true)).toBe('responder_sozinho')
  })
})

describe('compilador de regras — texto → condição', () => {
  it('"se pedir preço" compila para intencao=pediu_preco', () => {
    const c = compilarRegra('se o lead pedir preço, escalar')
    expect(c).not.toBeNull()
    expect(c!.campo).toBe('intencao')
    expect(c!.valor).toBe('pediu_preco')
  })
  it('"falar com humano" compila para pediu_humano', () => {
    const c = compilarRegra('quando o cliente quiser falar com um humano')
    expect(c!.valor).toBe('pediu_humano')
  })
  it('regra sem padrão conhecido NÃO compila (null)', () => {
    const c = compilarRegra('se o lead parecer meio estranho, sei lá')
    expect(c).toBeNull()
  })
  it('avaliarCondicao funciona contra contexto', () => {
    const c = compilarRegra('se pedir preço')!
    expect(avaliarCondicao(c, { intencao: 'pediu_preco', canal: 'whatsapp' })).toBe(true)
    expect(avaliarCondicao(c, { intencao: 'duvida', canal: 'whatsapp' })).toBe(false)
  })
})

describe('decidirAcao — regras fixas + falha fechada', () => {
  it('regra fixa pediu_preco escala mesmo com autonomo_com_regras', () => {
    const a = agenteBase({ autonomia: { whatsapp: { resposta: 'autonomo_com_regras' } } })
    const d = decidirAcao(a, 'whatsapp', 'resposta', { intencao: 'pediu_preco', canal: 'whatsapp', interagiu: true })
    expect(d.acao).toBe('escalonar')
  })
  it('regra NÃO compilada → revisar_tudo (falha fechada)', () => {
    const a = agenteBase({
      autonomia: { whatsapp: { resposta: 'autonomo_com_regras' } },
      regras_escalonamento: [{ id: 'r1', texto: 'regra esquisita', condicao: null, confirmada: false }],
    })
    const d = decidirAcao(a, 'whatsapp', 'resposta', { intencao: 'duvida', canal: 'whatsapp', interagiu: true })
    expect(d.acao).toBe('revisar')
  })
  it('regra compilada+confirmada que não casa → enviar_direto', () => {
    const a = agenteBase({
      autonomia: { whatsapp: { resposta: 'autonomo_com_regras' } },
      regras_escalonamento: [{
        id: 'r1', texto: 'se pedir desconto', confirmada: true,
        condicao: { campo: 'intencao', op: 'eq', valor: 'objecao', descricao: 'intenção = objecao' },
      }],
    })
    const d = decidirAcao(a, 'whatsapp', 'resposta', { intencao: 'duvida', canal: 'whatsapp', interagiu: true })
    expect(d.acao).toBe('enviar_direto')
  })
  it('regra compilada+confirmada que casa → escalonar', () => {
    const a = agenteBase({
      autonomia: { whatsapp: { resposta: 'autonomo_com_regras' } },
      regras_escalonamento: [{
        id: 'r1', texto: 'se levantar objeção', confirmada: true,
        condicao: { campo: 'intencao', op: 'eq', valor: 'objecao', descricao: 'intenção = objecao' },
      }],
    })
    const d = decidirAcao(a, 'whatsapp', 'resposta', { intencao: 'objecao', canal: 'whatsapp', interagiu: true })
    expect(d.acao).toBe('escalonar')
    if (d.acao === 'escalonar') expect(d.regra_id).toBe('r1')
  })
})

// ════════════════════════════════════════════════════════════
// Variação — Jaccard + primeiras 8 palavras + limiar configurável
// ════════════════════════════════════════════════════════════
describe('motor de variação', () => {
  const ABERTURA_A = 'Oi João, sou a Luna assistente virtual da Wolf Tech. Vi que a Teste LTDA é do comércio em Pouso Alegre e imagino que organizar o funil de vendas seja um desafio. Faz sentido conversarmos?'
  const IGUAL_INICIO = 'Oi João, sou a Luna assistente virtual da Wolf Tech. Texto completamente diferente depois.'
  const DIFERENTE = 'João, bom dia! Aqui é uma IA da Wolf Tech — reparei que vocês abriram a empresa há pouco tempo em Pouso Alegre. Topa trocar uma ideia rápida de 10 minutos essa semana?'

  it('jaccard de mensagem idêntica = 1', () => {
    expect(jaccard(ABERTURA_A, ABERTURA_A)).toBe(1)
  })
  it('jaccard de mensagens diferentes é baixo', () => {
    expect(jaccard(ABERTURA_A, DIFERENTE)).toBeLessThan(0.6)
  })
  it('primeiras 8 palavras iguais → rejeita mesmo com corpo diferente', () => {
    const v = verificarVariacao(IGUAL_INICIO, [ABERTURA_A], 0.9)
    expect(v.aceita).toBe(false)
    expect(v.motivo).toBe('primeiras_8_iguais')
  })
  it('similaridade acima do limiar → rejeita', () => {
    // mesmo corpo, início diferente — passa do check das 8 palavras e cai no Jaccard
    const quase = ABERTURA_A.replace(
      'Oi João, sou a Luna assistente virtual da Wolf Tech.',
      'Olá João! Aqui é a Luna, assistente virtual da Wolf Tech.',
    )
    const v = verificarVariacao(quase, [ABERTURA_A], 0.6)
    expect(v.aceita).toBe(false)
    expect(v.motivo).toBe('similaridade_alta')
  })
  it('mensagem diferente → aceita', () => {
    const v = verificarVariacao(DIFERENTE, [ABERTURA_A], 0.6)
    expect(v.aceita).toBe(true)
  })
  it('sortearVariacao é determinístico por lead e varia por tentativa', () => {
    const v1 = sortearVariacao(leadBase({ id: 10 }))
    const v1b = sortearVariacao(leadBase({ id: 10 }))
    expect(v1).toEqual(v1b)
    const v2 = sortearVariacao(leadBase({ id: 10 }), 1)
    expect(v2).not.toEqual(v1)
  })
})
