// ============================================================
// Rotas do Motor de IA — gerente only (requireGerente em tudo)
// ============================================================

import { Router } from 'express'
import { supabase } from '../supabase.js'
import { log } from '../logger.js'
import { requireAuth, requireGerente } from '../middleware/auth.js'
import { connectAgenteSession, disconnectAgenteSession, getAgenteStatus, getAgenteQR, checkNumberAgente } from '../agente/sessions.js'
import { startWorker, stopWorker } from '../agente/worker.js'
import { enviarRascunho } from '../agente/send.js'
import { criarRascunho } from '../agente/pipeline/index.js'
import { formatBrazilianPhone } from '../whatsapp-multi.js'
import { getVendedorByAuthId } from '../database.js'

export const motorIaRouter = Router()
motorIaRouter.use(requireAuth, requireGerente)

async function vendedorIdDoReq(req: any): Promise<number | null> {
  try {
    const v = await getVendedorByAuthId(req.userId)
    return v?.id ?? null
  } catch { return null }
}

// ── CRUD de agentes ──────────────────────────────────────────
motorIaRouter.get('/agentes', async (_req, res) => {
  const { data, error } = await supabase.from('agentes_ia').select('*').order('id')
  if (error) return res.status(400).json({ success: false, error: error.message })
  const comStatus = (data || []).map(a => ({ ...a, sessao: getAgenteStatus(a.id) }))
  res.json({ success: true, data: comStatus })
})

motorIaRouter.post('/agentes', async (req: any, res) => {
  const b = req.body || {}
  if (!b.nome) return res.status(400).json({ success: false, error: 'nome é obrigatório' })
  const { data, error } = await supabase.from('agentes_ia').insert({
    nome: b.nome,
    persona: b.persona || '',
    objetivo: b.objetivo || 'agendar_reuniao',
    prompt_personalidade: b.prompt_personalidade || '',
    segmentos_alvo: b.segmentos_alvo || [],
    limite_diario: b.limite_diario || 20,
    horario_inicio: b.horario_inicio || '08:00',
    horario_fim: b.horario_fim || '18:00',
    dias_semana: b.dias_semana || [1, 2, 3, 4, 5],
    auto_responder: !!b.auto_responder,
    ativo: false,
    aquecimento_inicio_em: new Date().toISOString(),
  }).select().single()
  if (error) return res.status(400).json({ success: false, error: error.message })
  await supabase.from('agentes_ia').update({ whatsapp_session_key: `agente_${data.id}` }).eq('id', data.id)
  res.json({ success: true, data })
})

motorIaRouter.put('/agentes/:id', async (req: any, res) => {
  const id = Number(req.params.id)
  const b = req.body || {}
  const permitidos = ['nome', 'persona', 'objetivo', 'prompt_personalidade', 'segmentos_alvo', 'limite_diario', 'horario_inicio', 'horario_fim', 'dias_semana', 'auto_responder', 'ativo', 'pausado']
  const upd: any = { updated_at: new Date().toISOString() }
  for (const k of permitidos) if (k in b) upd[k] = b[k]
  const { data, error } = await supabase.from('agentes_ia').update(upd).eq('id', id).select().single()
  if (error) return res.status(400).json({ success: false, error: error.message })
  if ('ativo' in b) b.ativo ? startWorker(id) : stopWorker(id)
  res.json({ success: true, data })
})

// ── Sessão WhatsApp do agente ────────────────────────────────
motorIaRouter.post('/agentes/:id/conectar', async (req: any, res) => {
  const id = Number(req.params.id)
  try {
    await connectAgenteSession(id)
    res.json({ success: true, sessao: getAgenteStatus(id) })
  } catch (e: any) { res.status(500).json({ success: false, error: e.message }) }
})

motorIaRouter.get('/agentes/:id/qr', async (req: any, res) => {
  const id = Number(req.params.id)
  res.json({ success: true, qr: getAgenteQR(id), sessao: getAgenteStatus(id) })
})

motorIaRouter.post('/agentes/:id/desconectar', async (req: any, res) => {
  const id = Number(req.params.id)
  await disconnectAgenteSession(id)
  res.json({ success: true })
})

// ── Fila de leads ────────────────────────────────────────────
motorIaRouter.get('/agentes/:id/leads', async (req: any, res) => {
  const id = Number(req.params.id)
  const status = req.query.status as string | undefined
  let q = supabase.from('agente_leads').select('*', { count: 'exact' })
    .eq('agente_id', id).order('id', { ascending: false }).limit(500)
  if (status) q = q.eq('status', status)
  const { data, count, error } = await q
  if (error) return res.status(400).json({ success: false, error: error.message })
  res.json({ success: true, data, total: count })
})

// Importar leads do leads_rf → fila do agente (filtro por segmento/UF)
motorIaRouter.post('/agentes/:id/importar-leads', async (req: any, res) => {
  const id = Number(req.params.id)
  const { segmento, uf, limite = 500 } = req.body || {}
  let q = supabase.from('leads_rf')
    .select('cnpj_basico, telefone, socio_nome, razao_social, nome_fantasia, segmento, municipio, estado_sigla')
    .not('telefone', 'is', null)
    .eq('whatsapp_valido', null) // só os ainda não validados
    .limit(Math.min(Number(limite), 5000))
  if (segmento) q = q.ilike('segmento', `%${segmento}%`)
  if (uf) q = q.eq('estado_sigla', uf)

  const { data: leads, error } = await q
  if (error) return res.status(400).json({ success: false, error: error.message })

  const rows = (leads || [])
    .map(l => ({
      agente_id: id,
      cnpj_basico: l.cnpj_basico,
      telefone_normalizado: formatBrazilianPhone(l.telefone || ''),
      socio_nome: l.socio_nome, razao_social: l.razao_social,
      nome_fantasia: l.nome_fantasia, segmento: l.segmento,
      municipio: l.municipio, uf: l.estado_sigla,
    }))
    .filter(l => l.telefone_normalizado && l.telefone_normalizado.length >= 10)

  const { error: insErr } = await supabase.from('agente_leads')
    .upsert(rows, { onConflict: 'agente_id,telefone_normalizado', ignoreDuplicates: true })
  if (insErr) return res.status(400).json({ success: false, error: insErr.message })
  res.json({ success: true, importados: rows.length, encontrados: leads?.length || 0 })
})

// ── Fila de aprovação (rascunhos) ────────────────────────────
motorIaRouter.get('/rascunhos', async (req: any, res) => {
  const status = (req.query.status as string) || 'pendente'
  const { data, error } = await supabase.from('agente_rascunhos')
    .select('*, agente_leads(socio_nome, razao_social, nome_fantasia, telefone_normalizado), agentes_ia(nome)')
    .eq('status', status).order('created_at', { ascending: false }).limit(200)
  if (error) return res.status(400).json({ success: false, error: error.message })
  res.json({ success: true, data })
})

motorIaRouter.post('/rascunhos/:id/aprovar', async (req: any, res) => {
  const id = Number(req.params.id)
  const { mensagem_editada } = req.body || {}
  const status = mensagem_editada ? 'editado' : 'aprovado'
  const upd: any = { status, aprovado_em: new Date().toISOString(), editado_por: await vendedorIdDoReq(req) }
  if (mensagem_editada) upd.mensagem_editada = mensagem_editada
  await supabase.from('agente_rascunhos').update(upd).eq('id', id)
  const r = await enviarRascunho(id)
  res.json({ success: r.ok, erro: r.erro, canSend: r.canSend })
})

motorIaRouter.post('/rascunhos/:id/rejeitar', async (req: any, res) => {
  const id = Number(req.params.id)
  await supabase.from('agente_rascunhos')
    .update({ status: 'rejeitado', motivo_rejeicao: req.body?.motivo || '', editado_por: await vendedorIdDoReq(req) })
    .eq('id', id)
  res.json({ success: true })
})

// ── Takeover humano ──────────────────────────────────────────
motorIaRouter.post('/leads/:leadId/takeover', async (req: any, res) => {
  const leadId = Number(req.params.leadId)
  await supabase.from('agente_leads')
    .update({ status: 'humano', ultimo_evento_em: new Date().toISOString() }).eq('id', leadId)
  res.json({ success: true })
})

// ── Stats do dia (cockpit) ───────────────────────────────────
motorIaRouter.get('/stats', async (_req, res) => {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  const [enviados, respostas, reunioes, optouts, custo] = await Promise.all([
    supabase.from('agente_rascunhos').select('id', { count: 'exact', head: true }).eq('status', 'enviado').gte('enviado_em', `${hoje}T00:00:00`),
    supabase.from('agente_leads').select('id', { count: 'exact', head: true }).eq('status', 'respondeu').gte('ultimo_evento_em', `${hoje}T00:00:00`),
    supabase.from('agente_leads').select('id', { count: 'exact', head: true }).in('status', ['reuniao', 'humano']).gte('ultimo_evento_em', `${hoje}T00:00:00`),
    supabase.from('optouts_globais').select('id', { count: 'exact', head: true }).gte('created_at', `${hoje}T00:00:00`),
    supabase.from('agente_eventos').select('tokens_in, tokens_out').gte('created_at', `${hoje}T00:00:00`),
  ])
  const tk = (custo.data || []).reduce((a, e) => a + (e.tokens_in || 0) + (e.tokens_out || 0), 0)
  res.json({
    success: true,
    data: {
      enviados_hoje: enviados.count || 0,
      respostas_hoje: respostas.count || 0,
      reunioes_hoje: reunioes.count || 0,
      optouts_hoje: optouts.count || 0,
      tokens_hoje: tk,
    },
  })
})

// ── Conversa ao vivo de um lead ──────────────────────────────
motorIaRouter.get('/leads/:leadId/conversa', async (req: any, res) => {
  const { data: lead } = await supabase.from('agente_leads').select('*').eq('id', req.params.leadId).single()
  if (!lead) return res.status(404).json({ success: false, error: 'Lead não encontrado' })
  const { data: msgs } = await supabase.from('whatsapp_messages')
    .select('*').eq('agente_id', lead.agente_id).eq('numero', lead.telefone_normalizado)
    .order('created_at', { ascending: true }).limit(100)
  res.json({ success: true, data: { lead, mensagens: msgs || [] } })
})

// ── Mente do Agente: eventos (timeline + pensamentos) ────────
motorIaRouter.get('/agentes/:id/eventos', async (req: any, res) => {
  const id = Number(req.params.id)
  const { lead_id, tipo, limit = 300 } = req.query
  let q = supabase.from('agente_eventos').select('*')
    .eq('agente_id', id).order('created_at', { ascending: false })
    .limit(Math.min(Number(limit), 500))
  if (lead_id) q = q.eq('agente_lead_id', Number(lead_id))
  if (tipo) q = q.eq('tipo', tipo)
  const { data, error } = await q
  if (error) return res.status(400).json({ success: false, error: error.message })
  res.json({ success: true, data: (data || []).reverse() })
})

// Painel de decisão de um lead: estado, custo, últimos eventos
motorIaRouter.get('/leads/:leadId/decisao', async (req: any, res) => {
  const leadId = Number(req.params.leadId)
  const { data: lead } = await supabase.from('agente_leads').select('*').eq('id', leadId).single()
  if (!lead) return res.status(404).json({ success: false, error: 'Lead não encontrado' })
  const [{ data: eventos }, { data: rascunho }] = await Promise.all([
    supabase.from('agente_eventos').select('*').eq('agente_lead_id', leadId).order('created_at', { ascending: false }).limit(50),
    supabase.from('agente_rascunhos').select('*').eq('agente_lead_id', leadId).eq('status', 'pendente').limit(1).maybeSingle(),
  ])
  const tokens = (eventos || []).reduce((a, e) => a + (e.tokens_in || 0) + (e.tokens_out || 0), 0)
  const ultimaClass = (eventos || []).find(e => e.tipo === 'classificacao')
  res.json({
    success: true,
    data: { lead, eventos: eventos || [], rascunhoPendente: rascunho, tokens_total: tokens, ultima_intencao: ultimaClass?.payload || null },
  })
})
