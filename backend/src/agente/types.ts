// ============================================================
// Motor de IA (AI SDR) — tipos centrais
// ============================================================

export type AgenteObjetivo = 'agendar_reuniao' | 'qualificar' | 'enriquecer_base'

export interface AgenteIA {
  id: number
  nome: string
  persona: string
  objetivo: AgenteObjetivo
  prompt_personalidade: string
  segmentos_alvo: string[]
  limite_diario: number
  aquecimento_inicio_em: string | null
  aquecimento_incremento: number
  horario_inicio: string          // 'HH:MM'
  horario_fim: string             // 'HH:MM'
  dias_semana: number[]           // 0=dom ... 6=sab
  auto_responder: boolean
  ativo: boolean
  pausado: boolean
  whatsapp_session_key: string | null
  ultimo_envio_em: string | null
}

export type AgenteLeadStatus =
  | 'novo' | 'validado' | 'sem_whatsapp' | 'aprovacao_pendente'
  | 'contatado' | 'respondeu' | 'qualificado' | 'reuniao'
  | 'humano' | 'opt_out' | 'descartado'

export interface AgenteLead {
  id: number
  agente_id: number
  cnpj_basico: string | null
  telefone_normalizado: string
  socio_nome: string | null
  razao_social: string | null
  nome_fantasia: string | null
  segmento: string | null
  municipio: string | null
  uf: string | null
  whatsapp_valido: boolean | null
  score_fit: number | null
  status: AgenteLeadStatus
  proximo_toque_em: string | null
  tentativas: number
  claimed_em: string | null
  ultimo_evento_em: string | null
}

export type RascunhoTipo = 'abertura' | 'resposta' | 'followup'
export type RascunhoStatus = 'pendente' | 'aprovado' | 'editado' | 'rejeitado' | 'enviado'

export interface AgenteRascunho {
  id: number
  agente_id: number
  agente_lead_id: number
  tipo: RascunhoTipo
  passo: number
  mensagem: string
  status: RascunhoStatus
  mensagem_editada: string | null
  editado_por: number | null
  motivo_rejeicao: string | null
  avaliacao_validador: any
  created_at: string
  aprovado_em: string | null
  enviado_em: string | null
}

export type Intencao =
  | 'opt_out' | 'pediu_humano' | 'pediu_preco' | 'lead_quente'
  | 'objecao' | 'duvida' | 'neutro' | 'agendar'

export interface CanSendResult {
  permitido: boolean
  motivo: string | null        // null quando permitido
  detalhes?: Record<string, any>
}
