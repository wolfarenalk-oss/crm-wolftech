// ============================================================
// canSend — REGRA 1: ponto único de decisão de envio.
// Ordem inviolável das verificações:
//   1. blacklist global (telefone OU cnpj_basico)
//   2. opt-out do lead (status)
//   3. janela de horário comercial (America/Sao_Paulo)
//   4. teto diário com warm-up
//   5. intervalo mínimo entre envios
//   6. sessão WhatsApp conectada
// ============================================================

import type { AgenteIA, AgenteLead, CanSendResult } from './types.js'
import { estaNaBlacklist } from './optout.js'
import { logEvento } from './eventos.js'

export const INTERVALO_MIN_MS = 45_000        // 45s mínimo entre envios
export const DELAY_MIN_MS = 45_000            // delay aleatório p/ humanizar
export const DELAY_MAX_MS = 180_000

const TZ = 'America/Sao_Paulo'

function agoraSP(): { hora: number; minuto: number; diaSemana: number } {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: TZ, hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false,
  }).formatToParts(new Date())
  const get = (t: string) => partes.find(p => p.type === t)?.value || ''
  const mapDia: Record<string, number> = { dom: 0, seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, 'sáb': 6, sab: 6 }
  return {
    hora: Number(get('hour')) % 24,
    minuto: Number(get('minute')),
    diaSemana: mapDia[get('weekday').toLowerCase()] ?? new Date().getDay(),
  }
}

// Teto efetivo com warm-up: começa em 10, sobe `incremento` por dia de uso
export function tetoEfetivo(agente: AgenteIA, agora = new Date()): number {
  if (!agente.aquecimento_inicio_em) return agente.limite_diario
  const inicio = new Date(agente.aquecimento_inicio_em)
  const dias = Math.max(0, Math.floor((agora.getTime() - inicio.getTime()) / 86_400_000))
  return Math.min(agente.limite_diario, 10 + agente.aquecimento_incremento * dias)
}

function dentroDaJanela(agente: AgenteIA): { ok: boolean; agora: string } {
  const { hora, minuto, diaSemana } = agoraSP()
  const agora = `${String(hora).padStart(2, '0')}:${String(minuto).padStart(2, '0')}`
  if (!agente.dias_semana.includes(diaSemana)) return { ok: false, agora }
  return { ok: agora >= agente.horario_inicio && agora <= agente.horario_fim, agora }
}

async function enviosHoje(agenteId: number): Promise<number> {
  const { supabase } = await import('../supabase.js')
  const inicioDia = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date())
  const { count } = await supabase
    .from('agente_rascunhos')
    .select('id', { count: 'exact', head: true })
    .eq('agente_id', agenteId)
    .eq('status', 'enviado')
    .gte('enviado_em', `${inicioDia}T00:00:00`)
  return count || 0
}

export async function canSend(
  agente: AgenteIA,
  lead: AgenteLead,
  opts?: { sessaoConectada?: boolean }
): Promise<CanSendResult> {
  const negar = async (motivo: string, detalhes?: Record<string, any>): Promise<CanSendResult> => {
    await logEvento({ agente_id: agente.id, agente_lead_id: lead.id, tipo: 'canSend_bloqueio', payload: { motivo, ...detalhes } })
    return { permitido: false, motivo, detalhes }
  }

  // 0. KILL SWITCH — pausa global do agente (bloqueia imediatamente)
  if ((agente as any).pausado) {
    return negar('agente_pausado')
  }

  // 1. Blacklist global (telefone OU cnpj_basico) — antes de tudo
  if (await estaNaBlacklist(lead.telefone_normalizado, lead.cnpj_basico)) {
    return negar('blacklist_global', { telefone: lead.telefone_normalizado.slice(0, 4) + '***' })
  }

  // 2. Opt-out do próprio lead
  if (lead.status === 'opt_out' || lead.status === 'descartado') {
    return negar('lead_opt_out', { status: lead.status })
  }

  // 3. Janela de horário comercial
  const janela = dentroDaJanela(agente)
  if (!janela.ok) {
    return negar('fora_da_janela', { agora_sp: janela.agora, inicio: agente.horario_inicio, fim: agente.horario_fim })
  }

  // 4. Teto diário (com warm-up)
  const enviados = await enviosHoje(agente.id)
  const teto = tetoEfetivo(agente)
  if (enviados >= teto) {
    return negar('teto_diario', { enviados, teto, limite_final: agente.limite_diario })
  }

  // 5. Intervalo mínimo desde último envio
  if (agente.ultimo_envio_em) {
    const desde = Date.now() - new Date(agente.ultimo_envio_em).getTime()
    if (desde < INTERVALO_MIN_MS) {
      return negar('intervalo_minimo', { desde_ms: desde, minimo_ms: INTERVALO_MIN_MS })
    }
  }

  // 6. Sessão conectada
  const conectada = opts?.sessaoConectada
  if (conectada === false) {
    return negar('sessao_desconectada')
  }

  return { permitido: true, motivo: null }
}

// Delay aleatório humanizado entre envios (usado pelo worker)
export function delayAleatorio(): number {
  return DELAY_MIN_MS + Math.floor(Math.random() * (DELAY_MAX_MS - DELAY_MIN_MS))
}
