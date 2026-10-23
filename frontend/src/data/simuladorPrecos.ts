export interface SimuladorProduto {
  custo: number
  comA: number
  comB: number
  margA: number
  margB: number
}

export const SIMULADOR_PRODUTOS: Record<string, SimuladorProduto> = {
  "WOLF CRM — LICENÇA USUÁRIO/MÊS": {
    "custo": 30,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.5,
    "margB": 0.4
  },
  "SAAS ARENA GAMES — MENSALIDADE": {
    "custo": 120,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.5,
    "margB": 0.4
  },
  "AUTOMAÇÃO COMERCIAL C/ IA — PROJETO": {
    "custo": 1800,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.4,
    "margB": 0.3
  },
  "AGENTE DE IA CUSTOMIZADO — PROJETO": {
    "custo": 3200,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.35,
    "margB": 0.25
  },
  "SOFTWARE SOB DEMANDA — HORA DEV": {
    "custo": 45,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.5,
    "margB": 0.4
  },
  "PACOTE MENSAL DE CONTEÚDO": {
    "custo": 900,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.4,
    "margB": 0.3
  },
  "VÍDEO INSTITUCIONAL": {
    "custo": 1200,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.4,
    "margB": 0.3
  },
  "COBERTURA AUDIOVISUAL DE EVENTO": {
    "custo": 500,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.4,
    "margB": 0.3
  },
  "COTA DE PATROCÍNIO WOLF TV — MÊS": {
    "custo": 200,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.6,
    "margB": 0.5
  },
  "MÍDIA EM CAMPEONATO/LIVE": {
    "custo": 100,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.6,
    "margB": 0.5
  },
  "ACADEMIA DE VENDAS — TURMA": {
    "custo": 1000,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.5,
    "margB": 0.4
  },
  "ONBOARDING COMERCIAL — PESSOA": {
    "custo": 250,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.5,
    "margB": 0.4
  },
  "EVENTO CORPORATIVO NA ARENA": {
    "custo": 600,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.4,
    "margB": 0.3
  },
  "CAMPEONATO PATROCINADO — EDIÇÃO": {
    "custo": 600,
    "comA": 0.05,
    "comB": 0.02,
    "margA": 0.4,
    "margB": 0.3
  }
}

export const SIMULADOR_PRAZOS: Record<string, number> = {
  "À vista": 0,
  "7": 0.009,
  "14": 0.016,
  "15": 0.017,
  "21": 0.023,
  "28": 0.03,
  "30": 0.032,
  "35": 0.037,
  "42": 0.044,
  "45": 0.047,
  "49": 0.051,
  "56": 0.058,
  "60": 0.062,
  "7/14": 0.0125,
  "7/14/21": 0.016,
  "15/30": 0.0245,
  "14/21": 0.0195,
  "14/21/28": 0.023,
  "21/28": 0.0265,
  "21/28/35": 0.03,
  "15/30/45": 0.032,
  "28/35": 0.0335,
  "21/28/35/42": 0.0335,
  "30/35": 0.0345,
  "28/35/42": 0.037,
  "30/35/42": 0.0377,
  "21/28/35/42/49": 0.037,
  "30/45": 0.0395,
  "35/42": 0.0405,
  "21/28/35/42/49/56": 0.0405,
  "30/60": 0.047,
  "28/35/42/49": 0.0405,
  "35/42/49": 0.044,
  "42/49/56": 0.051,
  "45/60": 0.0545,
  "21/28/35/42/49/56/63": 0.044
}

export interface SimuladorFrete {
  key: string
  label: string
  valor: number
}

export const SIMULADOR_FRETES: SimuladorFrete[] = [
  { key: "REMOTO", label: "Entrega remota", valor: 0 },
  { key: "IMPLANTACAO", label: "Com implantação", valor: 0 },
  { key: "SETUP", label: "Setup + implantação", valor: 0 },
]

export function normalizarNome(nome: string): string {
  return nome
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

export function encontrarProdutoSimulador(
  nomeProduto: string,
  prods: Record<string, SimuladorProduto> = SIMULADOR_PRODUTOS
): string | null {
  const alvo = normalizarNome(nomeProduto)
  if (!alvo) return null
  const chaves = Object.keys(prods)
  // exata
  for (const chave of chaves) {
    if (normalizarNome(chave) === alvo) return chave
  }
  // contém (um no outro) — usa o mais curto que contém o alvo ou o alvo contém
  let melhor: string | null = null
  for (const chave of chaves) {
    const norm = normalizarNome(chave)
    if (norm.includes(alvo) || alvo.includes(norm)) {
      if (!melhor || chave.length < melhor.length) melhor = chave
    }
  }
  return melhor
}

export interface PrecosCalculados {
  precoA: number
  precoB: number
  comA: number
  comB: number
}

export interface SimuladorParams {
  produtos: Record<string, SimuladorProduto>
  prazos: Record<string, number>
  fretes: { key: string; label: string; valor: number }[]
}

/**
 * Busca os parâmetros vivos da tabela de preços no backend (KV).
 * Fallback: o dataset estático deste arquivo — mesmos números do seed.
 */
export async function fetchSimuladorParams(botUrl: string): Promise<SimuladorParams> {
  try {
    const res = await fetch(`${botUrl}/api/simulador/params`)
    const j = await res.json()
    if (j?.success && j.params?.produtos) return j.params as SimuladorParams
  } catch {
    // offline — cai no fallback estático
  }
  return { produtos: SIMULADOR_PRODUTOS, prazos: SIMULADOR_PRAZOS, fretes: SIMULADOR_FRETES }
}

export function calcularPrecosTabela(
  nomeProduto: string,
  prazo: string,
  freteKey: string,
  params?: SimuladorParams
): PrecosCalculados | null {
  const prods = params?.produtos ?? SIMULADOR_PRODUTOS
  const prazos = params?.prazos ?? SIMULADOR_PRAZOS
  const fretes = params?.fretes ?? SIMULADOR_FRETES
  const prodKey = encontrarProdutoSimulador(nomeProduto, prods)
  if (!prodKey || !prods[prodKey]) return null
  const prod = prods[prodKey]
  const taxa = prazos[prazo]
  const freteObj = fretes.find(f => f.key === freteKey)
  if (taxa === undefined || !freteObj) return null
  const base = prod.custo + freteObj.valor
  const denomA = 1 - taxa - prod.comA - prod.margA
  const denomB = 1 - taxa - prod.comB - prod.margB
  if (denomA <= 0 || denomB <= 0) return null
  return {
    precoA: base / denomA,
    precoB: base / denomB,
    comA: prod.comA,
    comB: prod.comB,
  }
}

export function formatarMoeda(value: number): string {
  return `R$ ${value.toFixed(2).replace('.', ',')}`
}
