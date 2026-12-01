# ============ 1) types/index.ts ============
import os
os.chdir(r'C:/Users/Rogério/Desktop/arena wolf/wolf-crm/frontend/src')

s = open('types/index.ts', encoding='utf-8').read()
s = s.replace("'missao' | 'protocolos' | 'sac' | 'tabela-precos'", "'missao' | 'protocolos' | 'sac' | 'tabela-precos' | 'assinaturas' | 'implantacoes'")
s = s.replace("  categoriaPerda?: 'preco' | 'prazo' | 'qualidade' | 'concorrencia' | 'sem_resposta' | 'outro'", """  numVendedores?: number
  erpUsado?: string
  usaCrm?: string
  ticketMedio?: number
  canalOrigem?: string
  pilotoInicio?: string
  pilotoFim?: string
  pilotoValor?: number
  pilotoMeta?: string
  pilotoResultado?: string
  categoriaPerda?: 'preco' | 'prazo' | 'qualidade' | 'concorrencia' | 'sem_resposta' | 'outro'""")
if 'export interface Assinatura' not in s:
    s += '''
export interface Assinatura {
  id: number
  clienteId: number
  plano: string
  setupValor?: number
  valorMensal: number
  usuariosLicenciados?: number
  status: 'trial' | 'ativa' | 'inadimplente' | 'cancelada'
  dataInicio?: string
  diaCobranca?: number
  dataCancelamento?: string
  motivoCancelamento?: string
  observacoes?: string
  createdAt?: string
  updatedAt?: string
}

export interface Implantacao {
  id: number
  clienteId: number
  assinaturaId?: number
  status: 'kickoff' | 'configuracao' | 'importacao' | 'treinamento' | 'go_live' | 'concluida'
  dataKickoff?: string
  previsaoGoLive?: string
  goLive?: string
  responsavel?: string
  checklist?: { item: string; feito: boolean }[]
  observacoes?: string
  createdAt?: string
  updatedAt?: string
}
'''
open('types/index.ts', 'w', encoding='utf-8', newline='\n').write(s)
print('types ok')

# ============ 2) database.ts ============
d = open('lib/database.ts', encoding='utf-8').read()
d = d.replace("  ModuloTreinamento, PerfilTreinamento\n} from '../types'", "  ModuloTreinamento, PerfilTreinamento, Assinatura, Implantacao\n} from '../types'", 1)
anchor = "    omieCodigo: row.omie_codigo ?? undefined,"
if anchor in d and 'numVendedores' not in d:
    d = d.replace(anchor, anchor + """
    numVendedores: row.num_vendedores ?? undefined,
    erpUsado: row.erp_usado ?? undefined,
    usaCrm: row.usa_crm ?? undefined,
    ticketMedio: row.ticket_medio ?? undefined,
    canalOrigem: row.canal_origem ?? undefined,
    pilotoInicio: row.piloto_inicio ?? undefined,
    pilotoFim: row.piloto_fim ?? undefined,
    pilotoValor: row.piloto_valor ?? undefined,
    pilotoMeta: row.piloto_meta ?? undefined,
    pilotoResultado: row.piloto_resultado ?? undefined,""", 1)

anchor2 = "    omie_codigo: c.omieCodigo ?? null,"
if anchor2 in d and 'num_vendedores' not in d:
    d = d.replace(anchor2, anchor2 + """
    num_vendedores: c.numVendedores ?? null,
    erp_usado: c.erpUsado ?? null,
    usa_crm: c.usaCrm ?? null,
    ticket_medio: c.ticketMedio ?? null,
    canal_origem: c.canalOrigem ?? null,
    piloto_inicio: c.pilotoInicio ?? null,
    piloto_fim: c.pilotoFim ?? null,
    piloto_valor: c.pilotoValor ?? null,
    piloto_meta: c.pilotoMeta ?? null,
    piloto_resultado: c.pilotoResultado ?? null,""", 1)

if 'fetchAssinaturas' not in d:
    d += '''
// ── Assinaturas (MRR / recorrência) ──

export function assinaturaFromDb(row: any): Assinatura {
  return {
    id: row.id,
    clienteId: row.cliente_id,
    plano: row.plano ?? '',
    setupValor: row.setup_valor ?? 0,
    valorMensal: row.valor_mensal ?? 0,
    usuariosLicenciados: row.usuarios_licenciados ?? 1,
    status: row.status ?? 'ativa',
    dataInicio: row.data_inicio ?? undefined,
    diaCobranca: row.dia_cobranca ?? undefined,
    dataCancelamento: row.data_cancelamento ?? undefined,
    motivoCancelamento: row.motivo_cancelamento ?? undefined,
    observacoes: row.observacoes ?? undefined,
    createdAt: row.created_at ?? undefined,
    updatedAt: row.updated_at ?? undefined,
  }
}

export async function fetchAssinaturas(): Promise<Assinatura[]> {
  const rows = await fetchAllPages<any>('assinaturas', q => q.order('id'))
  return rows.map(assinaturaFromDb)
}

export async function insertAssinatura(a: Omit<Assinatura, 'id'>): Promise<Assinatura> {
  const row = {
    cliente_id: a.clienteId, plano: a.plano, setup_valor: a.setupValor ?? 0,
    valor_mensal: a.valorMensal, usuarios_licenciados: a.usuariosLicenciados ?? 1,
    status: a.status, data_inicio: a.dataInicio ?? null, dia_cobranca: a.diaCobranca ?? 10,
    data_cancelamento: a.dataCancelamento ?? null, motivo_cancelamento: a.motivoCancelamento ?? null,
    observacoes: a.observacoes ?? null,
  }
  const { data, error } = await supabase.from('assinaturas').insert(row).select().single()
  if (error) throw error
  return assinaturaFromDb(data)
}

export async function updateAssinatura(id: number, a: Partial<Assinatura>): Promise<void> {
  const row: any = {}
  if (a.plano !== undefined) row.plano = a.plano
  if (a.setupValor !== undefined) row.setup_valor = a.setupValor
  if (a.valorMensal !== undefined) row.valor_mensal = a.valorMensal
  if (a.usuariosLicenciados !== undefined) row.usuarios_licenciados = a.usuariosLicenciados
  if (a.status !== undefined) row.status = a.status
  if (a.dataInicio !== undefined) row.data_inicio = a.dataInicio
  if (a.diaCobranca !== undefined) row.dia_cobranca = a.diaCobranca
  if (a.dataCancelamento !== undefined) row.data_cancelamento = a.dataCancelamento
  if (a.motivoCancelamento !== undefined) row.motivo_cancelamento = a.motivoCancelamento
  if (a.observacoes !== undefined) row.observacoes = a.observacoes
  row.updated_at = new Date().toISOString()
  const { error } = await supabase.from('assinaturas').update(row).eq('id', id)
  if (error) throw error
}

// ── Implantações (onboarding pós-venda) ──
export function implantacaoFromDb(row: any): Implantacao {
  return {
    id: row.id,
    clienteId: row.cliente_id,
    assinaturaId: row.assinatura_id ?? undefined,
    status: row.status ?? 'kickoff',
    dataKickoff: row.data_kickoff ?? undefined,
    previsaoGoLive: row.previsao_go_live ?? undefined,
    goLive: row.go_live ?? undefined,
    responsavel: row.responsavel ?? undefined,
    checklist: Array.isArray(row.checklist) ? row.checklist : [],
    observacoes: row.observacoes ?? undefined,
    createdAt: row.created_at ?? undefined,
    updatedAt: row.updated_at ?? undefined,
  }
}

export const CHECKLIST_IMPLANTACAO_PADRAO = [
  { item: 'Kickoff realizado com o cliente', feito: false },
  { item: 'CRM configurado (funil e usuários)', feito: false },
  { item: 'Base de clientes importada', feito: false },
  { item: 'Bot WhatsApp conectado', feito: false },
  { item: 'Automação/cadência configurada', feito: false },
  { item: 'Treinamento da equipe realizado', feito: false },
  { item: 'Go-live', feito: false },
  { item: 'Acompanhamento 7 dias pós go-live', feito: false },
]

export async function fetchImplantacoes(): Promise<Implantacao[]> {
  const rows = await fetchAllPages<any>('implantacoes', q => q.order('id'))
  return rows.map(implantacaoFromDb)
}

export async function insertImplantacao(i: Omit<Implantacao, 'id'>): Promise<Implantacao> {
  const row = {
    cliente_id: i.clienteId, assinatura_id: i.assinaturaId ?? null, status: i.status ?? 'kickoff',
    data_kickoff: i.dataKickoff ?? null, previsao_go_live: i.previsaoGoLive ?? null,
    go_live: i.goLive ?? null, responsavel: i.responsavel ?? null,
    checklist: i.checklist ?? CHECKLIST_IMPLANTACAO_PADRAO, observacoes: i.observacoes ?? null,
  }
  const { data, error } = await supabase.from('implantacoes').insert(row).select().single()
  if (error) throw error
  return implantacaoFromDb(data)
}

export async function updateImplantacao(id: number, i: Partial<Implantacao>): Promise<void> {
  const row: any = {}
  if (i.status !== undefined) row.status = i.status
  if (i.dataKickoff !== undefined) row.data_kickoff = i.dataKickoff
  if (i.previsaoGoLive !== undefined) row.previsao_go_live = i.previsaoGoLive
  if (i.goLive !== undefined) row.go_live = i.goLive
  if (i.responsavel !== undefined) row.responsavel = i.responsavel
  if (i.checklist !== undefined) row.checklist = i.checklist
  if (i.observacoes !== undefined) row.observacoes = i.observacoes
  row.updated_at = new Date().toISOString()
  const { error } = await supabase.from('implantacoes').update(row).eq('id', id)
  if (error) throw error
}
'''
open('lib/database.ts', 'w', encoding='utf-8', newline='\n').write(d)
print('database.ts ok')
