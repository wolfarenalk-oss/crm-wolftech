import React, { useEffect, useState, useCallback, useRef } from 'react'
import {
  CpuChipIcon, PlusIcon, ArrowPathIcon, CheckIcon, XMarkIcon,
  PaperAirplaneIcon, QrCodeIcon, PlayIcon, StopIcon,
  ChatBubbleLeftRightIcon, HandRaisedIcon, PencilSquareIcon,
  PauseCircleIcon, ExclamationTriangleIcon,
} from '@heroicons/react/24/outline'
import { authFetch } from '../../lib/botApi'
import { supabase } from '../../lib/supabase'
import type { Vendedor } from '../../types'

const BOT_URL = (import.meta as any).env?.VITE_BOT_URL || 'http://localhost:3002'

interface Props { loggedUser: Vendedor | null; showToast?: (t: 'success' | 'error', s: string) => void }

function api(path: string, opts?: RequestInit) {
  return authFetch(`${BOT_URL}/api/motor-ia${path}`, {
    ...opts, headers: { ...(opts?.headers || {}), 'Content-Type': 'application/json' },
  }).then(r => r.json())
}

const OBJETIVO_LABEL: Record<string, string> = {
  agendar_reuniao: 'Agendar reunião (SDR)',
  qualificar: 'Qualificar leads',
  enriquecer_base: 'Enriquecer base (só valida WhatsApp)',
}

const STATUS_LABEL: Record<string, string> = {
  novo: 'Novo', validado: 'Validado', sem_whatsapp: 'Sem WhatsApp',
  aprovacao_pendente: 'Aguardando aprovação', contatado: 'Contatado',
  respondeu: 'Respondeu', qualificado: 'Qualificado', reuniao: 'Reunião',
  humano: 'Com humano', opt_out: 'Opt-out', descartado: 'Descartado',
}

const STATUS_COR: Record<string, string> = {
  contatado: 'bg-blue-100 text-blue-700', respondeu: 'bg-indigo-100 text-indigo-700',
  qualificado: 'bg-green-100 text-green-700', reuniao: 'bg-green-100 text-green-700',
  humano: 'bg-amber-100 text-amber-700', opt_out: 'bg-red-100 text-red-700',
  sem_whatsapp: 'bg-gray-200 text-gray-500', aprovacao_pendente: 'bg-purple-100 text-purple-700',
}

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

// Renderiza um "pensamento" do agente a partir de um evento
function pensamento(e: any): { icon: string; titulo: string; cor: string } | null {
  const p = e.payload || {}
  switch (e.tipo) {
    case 'classificacao':
      return { icon: '🧭', titulo: `Intenção: ${p.intencao}${p.confianca ? ` (${Math.round(p.confianca * 100)}%)` : ''}${p.justificativa ? ` — ${p.justificativa}` : ''}`, cor: 'border-blue-200 bg-blue-50' }
    case 'base_consultada':
      return { icon: '📚', titulo: `Base consultada: ${(p.itens || []).slice(0, 3).join(', ') || 'nenhum item'}${(p.itens || []).length > 3 ? ` (+${p.itens.length - 3})` : ''}`, cor: 'border-emerald-200 bg-emerald-50' }
    case 'geracao':
      return { icon: '✍️', titulo: `Rascunho gerado (${p.tipo || 'resposta'})${p.tentativa > 1 ? ` — tentativa ${p.tentativa}` : ''}`, cor: 'border-indigo-200 bg-indigo-50' }
    case 'validacao':
      return p.aprovado === false
        ? { icon: '🛡️', titulo: `Validador REPROVOU: ${p.motivo || 'sem motivo'}`, cor: 'border-red-200 bg-red-50' }
        : { icon: '🛡️', titulo: 'Validador aprovou a mensagem', cor: 'border-green-200 bg-green-50' }
    case 'rascunho_criado':
      return { icon: '📋', titulo: `Rascunho na fila de aprovação (${p.tipo})`, cor: 'border-purple-200 bg-purple-50' }
    case 'envio_bloqueado':
      return { icon: '⛔', titulo: `Bloqueado pelo canSend: ${p.motivo}`, cor: 'border-orange-200 bg-orange-50' }
    case 'envio_ok':
      return { icon: '✉️', titulo: 'Mensagem enviada', cor: 'border-green-200 bg-green-50' }
    case 'opt_out':
      return { icon: '🛑', titulo: `Opt-out detectado${p.gatilho ? `: "${p.gatilho}"` : ''}`, cor: 'border-red-300 bg-red-50' }
    case 'escalado_humano':
      return { icon: '🚨', titulo: `Escalado para humano${p.motivo ? `: ${p.motivo}` : ''}`, cor: 'border-amber-200 bg-amber-50' }
    case 'reuniao':
      return { icon: '📅', titulo: `Lead quer reunião${p.detalhe ? ` — ${p.detalhe}` : ''}`, cor: 'border-green-300 bg-green-50' }
    case 'inbound':
      return { icon: '📥', titulo: 'Mensagem recebida — processando', cor: 'border-gray-200 bg-gray-50' }
    case 'takeover':
      return { icon: '✋', titulo: 'Humano assumiu a conversa', cor: 'border-amber-200 bg-amber-50' }
    case 'validacao_whatsapp':
      return p.valido === false
        ? { icon: '📞', titulo: 'Número sem WhatsApp', cor: 'border-gray-200 bg-gray-50' }
        : { icon: '📞', titulo: 'Número validado no WhatsApp', cor: 'border-green-200 bg-green-50' }
    default:
      return { icon: '·', titulo: `${e.tipo}${p.motivo ? `: ${p.motivo}` : ''}`, cor: 'border-gray-200 bg-gray-50' }
  }
}

export default function MotorIAView({ loggedUser, showToast }: Props) {
  const [aba, setAba] = useState<'agentes' | 'aprovacao' | 'mente' | 'timeline'>('agentes')
  const [agentes, setAgentes] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [rascunhos, setRascunhos] = useState<any[]>([])
  const [leads, setLeads] = useState<any[]>([])
  const [agenteSel, setAgenteSel] = useState<number | null>(null)
  const [leadSel, setLeadSel] = useState<number | null>(null)
  const [conversa, setConversa] = useState<{ lead: any; mensagens: any[] } | null>(null)
  const [decisao, setDecisao] = useState<any>(null)
  const [timeline, setTimeline] = useState<any[]>([])
  const [filtroTipo, setFiltroTipo] = useState('')
  const [criando, setCriando] = useState(false)
  const [editando, setEditando] = useState<any | null>(null)
  const [form, setForm] = useState({
    nome: 'Luna', objetivo: 'agendar_reuniao',
    prompt_personalidade: 'Consultiva, direta e simpática. Apresenta-se sempre como assistente virtual da Wolf Tech — nunca finge ser pessoa.',
    limite_diario: 20, segmentos_alvo: '',
    horario_inicio: '08:00', horario_fim: '18:00', dias_semana: [1, 2, 3, 4, 5] as number[],
    auto_responder: false,
  })
  const [qr, setQr] = useState<Record<number, string>>({})
  const [importando, setImportando] = useState(false)
  const [filtroImp, setFiltroImp] = useState({ segmento: '', uf: 'MG', limite: 500 })
  const chatEndRef = useRef<HTMLDivElement>(null)

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([api('/agentes'), api('/stats')])
      setAgentes(a.data || [])
      setStats(s.data)
      if (!agenteSel && a.data?.length) setAgenteSel(a.data[0].id)
    } catch (e: any) { showToast?.('error', e.message) }
  }, [showToast, agenteSel])

  const loadRascunhos = useCallback(async () => {
    const r = await api('/rascunhos?status=pendente')
    setRascunhos(r.data || [])
  }, [])

  const loadLeads = useCallback(async (agenteId: number) => {
    const r = await api(`/agentes/${agenteId}/leads`)
    setLeads(r.data || [])
  }, [])

  const loadTimeline = useCallback(async (agenteId: number, tipo?: string) => {
    const r = await api(`/agentes/${agenteId}/eventos?limit=200${tipo ? `&tipo=${tipo}` : ''}`)
    setTimeline(r.data || [])
  }, [])

  const abrirConversa = useCallback(async (leadId: number) => {
    setLeadSel(leadId)
    const [c, d] = await Promise.all([api(`/leads/${leadId}/conversa`), api(`/leads/${leadId}/decisao`)])
    if (c.success) setConversa(c.data)
    if (d.success) setDecisao(d.data)
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
  }, [])

  useEffect(() => { load() }, []) // eslint-disable-line
  useEffect(() => {
    if (aba === 'aprovacao') loadRascunhos()
    if (aba === 'mente' && agenteSel) loadLeads(agenteSel)
    if (aba === 'timeline' && agenteSel) loadTimeline(agenteSel, filtroTipo || undefined)
    const t = setInterval(() => { load(); if (aba === 'aprovacao') loadRascunhos() }, 15000)
    return () => clearInterval(t)
  }, [aba, agenteSel, filtroTipo, load, loadRascunhos, loadLeads, loadTimeline])

  // Supabase Realtime: novos eventos/mensagens atualizam a conversa aberta
  useEffect(() => {
    if (aba !== 'mente' || !agenteSel) return
    const ch = supabase.channel(`mente-${agenteSel}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'agente_eventos', filter: `agente_id=eq.${agenteSel}` }, (row: any) => {
        if (leadSel && row.new?.agente_lead_id === leadSel) abrirConversa(leadSel)
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'agente_leads', filter: `agente_id=eq.${agenteSel}` }, () => {
        loadLeads(agenteSel)
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [aba, agenteSel, leadSel, abrirConversa, loadLeads])

  const salvar = async () => {
    const body = {
      ...form,
      segmentos_alvo: form.segmentos_alvo.split(',').map(s => s.trim()).filter(Boolean),
    }
    const r = editando
      ? await api(`/agentes/${editando.id}`, { method: 'PUT', body: JSON.stringify(body) })
      : await api('/agentes', { method: 'POST', body: JSON.stringify(body) })
    if (r.success) {
      showToast?.('success', editando ? 'Agente atualizado' : 'Agente criado')
      setCriando(false); setEditando(null); load()
    } else showToast?.('error', r.error)
  }

  const iniciarEdicao = (a: any) => {
    setEditando(a)
    setCriando(false)
    setForm({
      nome: a.nome, objetivo: a.objetivo,
      prompt_personalidade: a.prompt_personalidade || '',
      limite_diario: a.limite_diario,
      segmentos_alvo: (a.segmentos_alvo || []).join(', '),
      horario_inicio: a.horario_inicio?.slice(0, 5) || '08:00',
      horario_fim: a.horario_fim?.slice(0, 5) || '18:00',
      dias_semana: a.dias_semana || [1, 2, 3, 4, 5],
      auto_responder: !!a.auto_responder,
    })
  }

  const toggleAtivo = async (a: any) => {
    await api(`/agentes/${a.id}`, { method: 'PUT', body: JSON.stringify({ ativo: !a.ativo }) })
    load()
  }

  const killSwitch = async (a: any) => {
    const pausar = !a.pausado
    if (pausar && !confirm(`PAUSAR ${a.nome} imediatamente? Bloqueia todo envio (canSend) até retomar.`)) return
    await api(`/agentes/${a.id}`, { method: 'PUT', body: JSON.stringify({ pausado: pausar }) })
    showToast?.('success', pausar ? `${a.nome} PAUSADO — canSend bloqueado` : `${a.nome} retomado`)
    load()
  }

  const conectar = async (a: any) => {
    const r = await api(`/agentes/${a.id}/conectar`, { method: 'POST' })
    if (r.success) {
      showToast?.('success', r.sessao.status === 'qr' ? 'Escaneie o QR' : 'Conectando...')
      const poll = setInterval(async () => {
        const q = await api(`/agentes/${a.id}/qr`)
        if (q.qr) setQr(prev => ({ ...prev, [a.id]: q.qr }))
        if (q.sessao.conectado) { clearInterval(poll); setQr(prev => ({ ...prev, [a.id]: '' })); load() }
      }, 2000)
      setTimeout(() => clearInterval(poll), 120000)
    }
  }

  const importar = async (a: any) => {
    setImportando(true)
    const r = await api(`/agentes/${a.id}/importar-leads`, {
      method: 'POST', body: JSON.stringify({ ...filtroImp, limite: Number(filtroImp.limite) }),
    })
    setImportando(false)
    if (r.success) { showToast?.('success', `${r.importados} leads na fila`); load() }
    else showToast?.('error', r.error)
  }

  const aprovar = async (r: any, editada?: string) => {
    const res = await api(`/rascunhos/${r.id}/aprovar`, {
      method: 'POST', body: JSON.stringify(editada ? { mensagem_editada: editada } : {}),
    })
    if (res.success) { showToast?.('success', 'Enviado'); loadRascunhos(); load(); if (leadSel) abrirConversa(leadSel) }
    else showToast?.('error', res.erro || 'Falha no envio')
  }

  const rejeitar = async (r: any) => {
    const motivo = prompt('Motivo da rejeição (opcional):') || ''
    await api(`/rascunhos/${r.id}/rejeitar`, { method: 'POST', body: JSON.stringify({ motivo }) })
    loadRascunhos()
  }

  const takeover = async (leadId: number) => {
    await api(`/leads/${leadId}/takeover`, { method: 'POST' })
    showToast?.('success', 'Você assumiu a conversa — agente silenciado')
    if (leadSel === leadId) abrirConversa(leadId)
    if (agenteSel) loadLeads(agenteSel)
  }

  if (loggedUser?.cargo !== 'gerente') {
    return <div className="p-8 text-center text-gray-500">Motor de IA — acesso restrito a gerentes.</div>
  }

  const pendentes = rascunhos.length
  const agenteAtivo = agentes.find(a => a.id === agenteSel)

  // Mescla mensagens do chat + eventos (pensamentos) por timestamp
  const feed: any[] = []
  if (conversa) {
    for (const m of conversa.mensagens) feed.push({ kind: 'msg', ts: m.created_at, m })
    for (const e of (decisao?.eventos || [])) feed.push({ kind: 'evt', ts: e.created_at, e })
    feed.sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime())
  }

  return (
    <div className="flex flex-col min-h-0 flex-1 bg-gray-50">
      {/* Header */}
      <div className="shrink-0 bg-white border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CpuChipIcon className="w-7 h-7 text-indigo-600" />
          <div>
            <h1 className="text-xl font-bold text-gray-900">Motor de IA</h1>
            <p className="text-xs text-gray-500">SDRs virtuais — co-piloto: nada sai sem sua aprovação</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {agenteAtivo && (
            <button onClick={() => killSwitch(agenteAtivo)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold ${agenteAtivo.pausado ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-red-600 text-white hover:bg-red-700'}`}>
              {agenteAtivo.pausado ? <PlayIcon className="w-4 h-4" /> : <PauseCircleIcon className="w-4 h-4" />}
              {agenteAtivo.pausado ? `Retomar ${agenteAtivo.nome}` : `PAUSAR ${agenteAtivo.nome}`}
            </button>
          )}
          <button onClick={load} className="p-2 hover:bg-gray-100 rounded-lg"><ArrowPathIcon className="w-5 h-5" /></button>
        </div>
      </div>

      {/* Stats bar */}
      {stats && (
        <div className="shrink-0 bg-white border-b px-6 py-3 flex gap-8 text-sm">
          <span><b className="text-indigo-600">{stats.enviados_hoje}</b> enviadas hoje</span>
          <span><b className="text-green-600">{stats.respostas_hoje}</b> respostas</span>
          <span><b className="text-amber-600">{stats.reunioes_hoje}</b> reuniões/escalações</span>
          <span><b className="text-red-600">{stats.optouts_hoje}</b> opt-outs</span>
          <span className="text-gray-400">{stats.tokens_hoje.toLocaleString()} tokens</span>
        </div>
      )}

      {/* Abas */}
      <div className="shrink-0 bg-white border-b px-6 flex gap-1">
        {([
          ['agentes', 'Agentes'], ['aprovacao', `Fila de aprovação${pendentes ? ` (${pendentes})` : ''}`],
          ['mente', 'Mente do Agente'], ['timeline', 'Linha do tempo'],
        ] as const).map(([k, l]) => (
          <button key={k} onClick={() => setAba(k)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${aba === k ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-6">
        {/* ── Aba Agentes ── */}
        {aba === 'agentes' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-gray-800">Seus agentes</h2>
              <button onClick={() => { setCriando(true); setEditando(null) }} className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">
                <PlusIcon className="w-4 h-4" /> Novo agente
              </button>
            </div>

            {(criando || editando) && (
              <div className="bg-white rounded-xl border p-5 space-y-3">
                <h3 className="font-semibold">{editando ? `Editar ${editando.nome}` : 'Novo agente SDR'}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <input className="border rounded-lg p-2 text-sm" placeholder="Nome (ex: Luna)" value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} />
                  <select className="border rounded-lg p-2 text-sm" value={form.objetivo} onChange={e => setForm(f => ({ ...f, objetivo: e.target.value }))}>
                    {Object.entries(OBJETIVO_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <input className="border rounded-lg p-2 text-sm" placeholder="Segmentos alvo (vírgula)" value={form.segmentos_alvo} onChange={e => setForm(f => ({ ...f, segmentos_alvo: e.target.value }))} />
                  <input className="border rounded-lg p-2 text-sm" type="number" placeholder="Limite diário" value={form.limite_diario} onChange={e => setForm(f => ({ ...f, limite_diario: Number(e.target.value) }))} />
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-gray-500">Janela:</label>
                    <input type="time" className="border rounded-lg p-2 text-sm" value={form.horario_inicio} onChange={e => setForm(f => ({ ...f, horario_inicio: e.target.value }))} />
                    <span className="text-gray-400">–</span>
                    <input type="time" className="border rounded-lg p-2 text-sm" value={form.horario_fim} onChange={e => setForm(f => ({ ...f, horario_fim: e.target.value }))} />
                  </div>
                  <div className="flex items-center gap-1">
                    {DIAS.map((d, i) => (
                      <button key={i} type="button"
                        onClick={() => setForm(f => ({ ...f, dias_semana: f.dias_semana.includes(i) ? f.dias_semana.filter(x => x !== i) : [...f.dias_semana, i].sort() }))}
                        className={`px-2 py-1.5 rounded text-xs font-medium ${form.dias_semana.includes(i) ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea className="border rounded-lg p-2 text-sm w-full" rows={2} placeholder="Personalidade do agente" value={form.prompt_personalidade} onChange={e => setForm(f => ({ ...f, prompt_personalidade: e.target.value }))} />
                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input type="checkbox" checked={form.auto_responder} onChange={e => setForm(f => ({ ...f, auto_responder: e.target.checked }))} className="rounded" />
                  Auto-responder leads que já interagiram <span className="text-xs text-amber-600">(envia sem aprovação — use com cuidado)</span>
                </label>
                <div className="flex gap-2">
                  <button onClick={salvar} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm">{editando ? 'Salvar' : 'Criar'}</button>
                  <button onClick={() => { setCriando(false); setEditando(null) }} className="px-4 py-2 rounded-lg text-sm border">Cancelar</button>
                </div>
              </div>
            )}

            <div className="grid gap-4">
              {agentes.length === 0 && !criando && (
                <div className="bg-white rounded-xl border p-10 text-center text-gray-500">
                  <CpuChipIcon className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                  Nenhum agente ainda. Crie a "Luna" para começar.
                </div>
              )}
              {agentes.map(a => (
                <div key={a.id} className="bg-white rounded-xl border p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-lg">{a.nome}</h3>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${a.ativo ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>{a.ativo ? 'ATIVO' : 'parado'}</span>
                        {a.pausado && <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">PAUSADO (kill switch)</span>}
                        <span className={`text-xs px-2 py-0.5 rounded-full ${a.sessao?.conectado ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                          {a.sessao?.conectado ? `WA: ${a.sessao.numero}` : 'WA desconectado'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">{OBJETIVO_LABEL[a.objetivo] || a.objetivo}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        limite {a.limite_diario}/dia (warm-up) · {a.horario_inicio?.slice(0, 5)}–{a.horario_fim?.slice(0, 5)} · {(a.dias_semana || []).map((d: number) => DIAS[d]).join(' ')} · auto-responder {a.auto_responder ? 'ON' : 'OFF'}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => iniciarEdicao(a)} title="Editar" className="p-2 rounded-lg bg-gray-50 text-gray-600 hover:bg-gray-100">
                        <PencilSquareIcon className="w-5 h-5" />
                      </button>
                      <button onClick={() => toggleAtivo(a)} title={a.ativo ? 'Desativar' : 'Ativar'}
                        className={`p-2 rounded-lg ${a.ativo ? 'bg-amber-50 text-amber-600' : 'bg-green-50 text-green-600'}`}>
                        {a.ativo ? <StopIcon className="w-5 h-5" /> : <PlayIcon className="w-5 h-5" />}
                      </button>
                      <button onClick={() => conectar(a)} title="Conectar WhatsApp (QR)" className="p-2 rounded-lg bg-gray-50 text-gray-600 hover:bg-gray-100">
                        <QrCodeIcon className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {qr[a.id] && (
                    <div className="mt-3 flex items-center gap-4 bg-gray-50 rounded-lg p-3">
                      <img src={qr[a.id]} alt="QR" className="w-36 h-36" />
                      <p className="text-sm text-gray-600">Escaneie com o <b>celular do número dedicado do agente</b> (não o seu pessoal). Válido por ~2 min.</p>
                    </div>
                  )}

                  {/* Importação de leads */}
                  <div className="mt-3 pt-3 border-t flex items-end gap-2">
                    <input className="border rounded p-1.5 text-xs w-36" placeholder="Segmento" value={filtroImp.segmento} onChange={e => setFiltroImp(f => ({ ...f, segmento: e.target.value }))} />
                    <input className="border rounded p-1.5 text-xs w-14" placeholder="UF" value={filtroImp.uf} onChange={e => setFiltroImp(f => ({ ...f, uf: e.target.value }))} />
                    <input className="border rounded p-1.5 text-xs w-20" type="number" placeholder="Limite" value={filtroImp.limite} onChange={e => setFiltroImp(f => ({ ...f, limite: Number(e.target.value) }))} />
                    <button onClick={() => importar(a)} disabled={importando}
                      className="text-xs bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded hover:bg-indigo-100 disabled:opacity-50">
                      {importando ? 'Importando...' : 'Importar leads da base RF'}
                    </button>
                    <button onClick={() => { setAgenteSel(a.id); setAba('mente') }} className="text-xs text-gray-500 px-3 py-1.5 rounded hover:bg-gray-100 ml-auto">
                      Mente do agente →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Aba Fila de aprovação ── */}
        {aba === 'aprovacao' && (
          <div className="space-y-3">
            <h2 className="font-semibold text-gray-800">Rascunhos aguardando sua aprovação</h2>
            {rascunhos.length === 0 && (
              <div className="bg-white rounded-xl border p-10 text-center text-gray-400">
                <CheckIcon className="w-10 h-10 mx-auto mb-2 text-gray-200" />
                Nada pendente. O agente está trabalhando ou aguardando leads.
              </div>
            )}
            {rascunhos.map(r => (
              <div key={r.id} className="bg-white rounded-xl border p-4">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-sm font-semibold">
                      {r.agente_leads?.socio_nome || r.agente_leads?.nome_fantasia || r.agente_leads?.razao_social || r.agente_leads?.telefone_normalizado}
                      <span className="ml-2 text-xs font-normal text-gray-400">
                        {r.agente_leads?.razao_social && r.agente_leads.razao_social !== r.agente_leads.socio_nome ? `· ${r.agente_leads.razao_social}` : ''}
                        {' '}· {r.agentes_ia?.nome} · {r.tipo}
                      </span>
                    </p>
                    <p className="text-xs text-gray-400">{new Date(r.created_at).toLocaleString('pt-BR')}</p>
                  </div>
                </div>
                <textarea defaultValue={r.mensagem} id={`r-${r.id}`} rows={3}
                  className="mt-2 w-full border rounded-lg p-3 text-sm bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-200 outline-none" />
                <div className="mt-2 flex gap-2">
                  <button onClick={() => aprovar(r)} className="flex items-center gap-1.5 bg-green-600 text-white px-3 py-1.5 rounded-lg text-sm hover:bg-green-700">
                    <PaperAirplaneIcon className="w-4 h-4" /> Aprovar e enviar
                  </button>
                  <button onClick={() => aprovar(r, (document.getElementById(`r-${r.id}`) as HTMLTextAreaElement)?.value)}
                    className="px-3 py-1.5 rounded-lg text-sm bg-indigo-50 text-indigo-700 hover:bg-indigo-100">
                    Enviar editado
                  </button>
                  <button onClick={() => rejeitar(r)} className="px-3 py-1.5 rounded-lg text-sm bg-red-50 text-red-600 hover:bg-red-100">
                    <XMarkIcon className="w-4 h-4 inline" /> Rejeitar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Aba Mente do Agente (3 colunas) ── */}
        {aba === 'mente' && (
          <div className="flex flex-col h-full min-h-[600px]">
            {/* Barra superior do agente */}
            <div className="shrink-0 flex items-center gap-3 mb-3 bg-white border rounded-xl px-4 py-2.5">
              <select className="border rounded-lg p-1.5 text-sm" value={agenteSel || ''} onChange={e => { setAgenteSel(Number(e.target.value)); setLeadSel(null); setConversa(null); setDecisao(null) }}>
                {agentes.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </select>
              {agenteAtivo && (
                <>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${agenteAtivo.sessao?.conectado ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                    {agenteAtivo.sessao?.conectado ? `online · ${agenteAtivo.sessao.numero}` : 'sessão offline'}
                  </span>
                  <span className="text-xs text-gray-400">teto/dia: {agenteAtivo.limite_diario}</span>
                  {agenteAtivo.pausado && <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold">PAUSADO</span>}
                  <button onClick={() => killSwitch(agenteAtivo)}
                    className={`ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${agenteAtivo.pausado ? 'bg-green-600 text-white' : 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'}`}>
                    {agenteAtivo.pausado ? <PlayIcon className="w-3.5 h-3.5" /> : <PauseCircleIcon className="w-3.5 h-3.5" />}
                    {agenteAtivo.pausado ? 'Retomar' : 'PAUSAR AGENTE'}
                  </button>
                </>
              )}
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-12 gap-3">
              {/* Coluna esquerda — conversas */}
              <div className="col-span-3 overflow-y-auto space-y-2 pr-1">
                {leads.map(l => (
                  <div key={l.id} onClick={() => abrirConversa(l.id)}
                    className={`bg-white rounded-lg border p-3 cursor-pointer hover:border-indigo-300 ${leadSel === l.id ? 'border-indigo-500 ring-1 ring-indigo-200' : ''}`}>
                    <div className="flex justify-between items-center gap-1">
                      <p className="text-sm font-medium truncate">{l.socio_nome || l.nome_fantasia || l.razao_social || l.telefone_normalizado}</p>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 ${STATUS_COR[l.status] || 'bg-gray-100 text-gray-600'}`}>
                        {STATUS_LABEL[l.status] || l.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 truncate">{l.razao_social} · {l.municipio}/{l.uf}</p>
                  </div>
                ))}
                {agenteSel && leads.length === 0 && <p className="text-sm text-gray-400 text-center py-8">Fila vazia — importe leads na aba Agentes.</p>}
              </div>

              {/* Coluna central — conversa + pensamentos */}
              <div className="col-span-6 bg-white rounded-xl border flex flex-col min-h-0">
                {conversa ? (
                  <>
                    <div className="shrink-0 flex justify-between items-center px-4 py-3 border-b">
                      <div>
                        <p className="font-semibold">{conversa.lead.socio_nome || conversa.lead.nome_fantasia || conversa.lead.razao_social}</p>
                        <p className="text-xs text-gray-400">{conversa.lead.telefone_normalizado} · {STATUS_LABEL[conversa.lead.status]}</p>
                      </div>
                      {conversa.lead.status !== 'humano' && (
                        <button onClick={() => takeover(conversa.lead.id)} className="flex items-center gap-1.5 text-sm bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg hover:bg-amber-100">
                          <HandRaisedIcon className="w-4 h-4" /> Assumir
                        </button>
                      )}
                    </div>
                    <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-2">
                      {feed.length === 0 && <p className="text-sm text-gray-400 text-center py-8">Sem atividade ainda.</p>}
                      {feed.map((item, i) => item.kind === 'msg' ? (
                        <div key={`m${item.m.id}`} className={`flex ${item.m.direcao === 'out' ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${item.m.direcao === 'out' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-800'}`}>
                            {item.m.mensagem}
                            <p className={`text-[10px] mt-1 ${item.m.direcao === 'out' ? 'text-indigo-200' : 'text-gray-400'}`}>
                              {new Date(item.m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </p>
                          </div>
                        </div>
                      ) : (() => {
                        const t = pensamento(item.e)
                        if (!t || item.e.tipo === 'worker_tick' || item.e.tipo === 'inbound') return null
                        return (
                          <details key={`e${item.e.id || i}`} className={`mx-6 rounded-lg border px-3 py-1.5 text-xs text-gray-600 ${t.cor}`}>
                            <summary className="cursor-pointer select-none"><span className="mr-1.5">{t.icon}</span>{t.titulo}</summary>
                            <pre className="mt-1.5 whitespace-pre-wrap text-[10px] text-gray-500 max-h-40 overflow-auto">{JSON.stringify(item.e.payload, null, 2)}</pre>
                            {item.e.tokens_in + item.e.tokens_out > 0 && <p className="text-[10px] text-gray-400 mt-1">{item.e.tokens_in + item.e.tokens_out} tokens</p>}
                          </details>
                        )
                      })())}
                      <div ref={chatEndRef} />
                    </div>
                    {decisao?.rascunhoPendente && (
                      <div className="shrink-0 border-t bg-purple-50 px-4 py-3">
                        <p className="text-xs font-semibold text-purple-700 mb-1">📋 Rascunho pendente ({decisao.rascunhoPendente.tipo})</p>
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">{decisao.rascunhoPendente.mensagem}</p>
                        <div className="mt-2 flex gap-2">
                          <button onClick={() => aprovar(decisao.rascunhoPendente)} className="text-xs bg-green-600 text-white px-3 py-1.5 rounded-lg">Aprovar e enviar</button>
                          <button onClick={() => rejeitar(decisao.rascunhoPendente)} className="text-xs bg-red-50 text-red-600 px-3 py-1.5 rounded-lg border border-red-200">Rejeitar</button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-gray-400">
                    <div className="text-center">
                      <ChatBubbleLeftRightIcon className="w-12 h-12 mx-auto mb-3 text-gray-200" />
                      <p className="text-sm">Selecione uma conversa para ver a mente do agente</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Coluna direita — painel de decisão */}
              <div className="col-span-3 bg-white rounded-xl border p-4 overflow-y-auto">
                {decisao ? (
                  <div className="space-y-4 text-sm">
                    <div>
                      <p className="text-xs font-semibold text-gray-400 uppercase mb-1">Estado</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_COR[decisao.lead.status] || 'bg-gray-100 text-gray-600'}`}>
                        {STATUS_LABEL[decisao.lead.status] || decisao.lead.status}
                      </span>
                    </div>
                    {decisao.ultima_intencao && (
                      <div>
                        <p className="text-xs font-semibold text-gray-400 uppercase mb-1">Última intenção</p>
                        <p className="font-medium">{decisao.ultima_intencao.intencao}
                          {decisao.ultima_intencao.confianca ? <span className="text-gray-400 font-normal"> ({Math.round(decisao.ultima_intencao.confianca * 100)}%)</span> : null}
                        </p>
                        {decisao.ultima_intencao.justificativa && <p className="text-xs text-gray-500 mt-0.5">{decisao.ultima_intencao.justificativa}</p>}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-semibold text-gray-400 uppercase mb-1">Custo de IA nesta conversa</p>
                      <p>{decisao.tokens_total.toLocaleString()} tokens</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-400 uppercase mb-1">Próximo toque</p>
                      <p className="text-xs text-gray-600">{decisao.lead.proximo_toque_em ? new Date(decisao.lead.proximo_toque_em).toLocaleString('pt-BR') : '—'}</p>
                    </div>
                    <div className="pt-2 border-t space-y-2">
                      {decisao.lead.status !== 'humano' && (
                        <button onClick={() => takeover(decisao.lead.id)} className="w-full text-xs bg-amber-50 text-amber-700 px-3 py-2 rounded-lg border border-amber-200 hover:bg-amber-100">
                          <HandRaisedIcon className="w-3.5 h-3.5 inline mr-1" /> Assumir conversa
                        </button>
                      )}
                      <p className="text-[10px] text-gray-400">Tentativas: {decisao.lead.tentativas}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-400 text-center py-8">Painel de decisão — selecione uma conversa</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Aba Linha do tempo ── */}
        {aba === 'timeline' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <select className="border rounded-lg p-2 text-sm" value={agenteSel || ''} onChange={e => setAgenteSel(Number(e.target.value))}>
                {agentes.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </select>
              <select className="border rounded-lg p-2 text-sm" value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}>
                <option value="">Todos os eventos</option>
                {['classificacao', 'geracao', 'validacao', 'rascunho_criado', 'envio_ok', 'envio_bloqueado', 'opt_out', 'escalado_humano', 'reuniao', 'base_consultada'].map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <button onClick={() => agenteSel && loadTimeline(agenteSel, filtroTipo || undefined)} className="p-2 hover:bg-gray-100 rounded-lg">
                <ArrowPathIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-white rounded-xl border divide-y">
              {timeline.length === 0 && <p className="p-8 text-center text-sm text-gray-400">Sem eventos ainda — o agente ainda não trabalhou.</p>}
              {[...timeline].reverse().map(e => {
                const t = pensamento(e)
                return (
                  <details key={e.id} className="px-4 py-2.5">
                    <summary className="flex items-center gap-3 text-sm cursor-pointer select-none">
                      <span className="text-xs text-gray-400 w-20 shrink-0">{new Date(e.created_at).toLocaleTimeString('pt-BR')}</span>
                      <span>{t?.icon} <span className="text-gray-700">{t?.titulo || e.tipo}</span></span>
                      {e.tokens_in + e.tokens_out > 0 && <span className="ml-auto text-[10px] text-gray-400">{e.tokens_in + e.tokens_out} tok</span>}
                    </summary>
                    <pre className="mt-2 ml-24 whitespace-pre-wrap text-[10px] text-gray-500 bg-gray-50 rounded p-2 max-h-40 overflow-auto">{JSON.stringify(e.payload, null, 2)}</pre>
                  </details>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
