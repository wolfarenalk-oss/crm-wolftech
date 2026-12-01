import React, { useEffect, useState, useCallback } from 'react'
import {
  CpuChipIcon, PlusIcon, ArrowPathIcon, CheckIcon, XMarkIcon,
  PaperAirplaneIcon, QrCodeIcon, PlayIcon, StopIcon,
  ChatBubbleLeftRightIcon, HandRaisedIcon, BoltIcon,
} from '@heroicons/react/24/outline'
import { authFetch } from '../../lib/botApi'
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

export default function MotorIAView({ loggedUser, showToast }: Props) {
  const [aba, setAba] = useState<'agentes' | 'aprovacao' | 'ao_vivo' | 'stats'>('agentes')
  const [agentes, setAgentes] = useState<any[]>([])
  const [stats, setStats] = useState<any>(null)
  const [rascunhos, setRascunhos] = useState<any[]>([])
  const [leads, setLeads] = useState<any[]>([])
  const [agenteSel, setAgenteSel] = useState<number | null>(null)
  const [criando, setCriando] = useState(false)
  const [form, setForm] = useState({
    nome: 'Luna', objetivo: 'agendar_reuniao',
    prompt_personalidade: 'Consultiva, direta e simpática — como uma pessoa real no WhatsApp.',
    limite_diario: 20, segmentos_alvo: '',
  })
  const [qr, setQr] = useState<Record<number, string>>({})
  const [conversa, setConversa] = useState<{ lead: any; mensagens: any[] } | null>(null)
  const [importando, setImportando] = useState(false)
  const [filtroImp, setFiltroImp] = useState({ segmento: '', uf: 'MG', limite: 500 })

  const load = useCallback(async () => {
    try {
      const [a, s] = await Promise.all([api('/agentes'), api('/stats')])
      setAgentes(a.data || [])
      setStats(s.data)
    } catch (e: any) { showToast?.('error', e.message) }
  }, [showToast])

  const loadRascunhos = useCallback(async () => {
    const r = await api('/rascunhos?status=pendente')
    setRascunhos(r.data || [])
  }, [])

  const loadLeads = useCallback(async (agenteId: number) => {
    const r = await api(`/agentes/${agenteId}/leads`)
    setLeads(r.data || [])
  }, [])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (aba === 'aprovacao') loadRascunhos()
    if (aba === 'ao_vivo' && agenteSel) loadLeads(agenteSel)
    const t = setInterval(() => {
      load()
      if (aba === 'aprovacao') loadRascunhos()
      if (aba === 'ao_vivo' && agenteSel) loadLeads(agenteSel)
    }, 15000)
    return () => clearInterval(t)
  }, [aba, agenteSel, load, loadRascunhos, loadLeads])

  const criar = async () => {
    const r = await api('/agentes', {
      method: 'POST',
      body: JSON.stringify({
        ...form,
        segmentos_alvo: form.segmentos_alvo.split(',').map(s => s.trim()).filter(Boolean),
      }),
    })
    if (r.success) { showToast?.('success', 'Agente criado'); setCriando(false); load() }
    else showToast?.('error', r.error)
  }

  const toggleAtivo = async (a: any) => {
    await api(`/agentes/${a.id}`, { method: 'PUT', body: JSON.stringify({ ativo: !a.ativo }) })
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
    if (res.success) { showToast?.('success', 'Enviado'); loadRascunhos(); load() }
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
    if (agenteSel) loadLeads(agenteSel)
  }

  const abrirConversa = async (leadId: number) => {
    const r = await api(`/leads/${leadId}/conversa`)
    if (r.success) setConversa(r.data)
  }

  if (loggedUser?.cargo !== 'gerente') {
    return <div className="p-8 text-center text-gray-500">Motor de IA — acesso restrito a gerentes.</div>
  }

  const pendentes = rascunhos.length

  return (
    <div className="h-full flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CpuChipIcon className="w-7 h-7 text-indigo-600" />
          <div>
            <h1 className="text-xl font-bold text-gray-900">Motor de IA</h1>
            <p className="text-xs text-gray-500">SDRs virtuais — co-piloto: nada sai sem sua aprovação</p>
          </div>
        </div>
        <button onClick={load} className="p-2 hover:bg-gray-100 rounded-lg"><ArrowPathIcon className="w-5 h-5" /></button>
      </div>

      {/* Stats bar */}
      {stats && (
        <div className="bg-white border-b px-6 py-3 flex gap-8 text-sm">
          <span><b className="text-indigo-600">{stats.enviados_hoje}</b> enviadas hoje</span>
          <span><b className="text-green-600">{stats.respostas_hoje}</b> respostas</span>
          <span><b className="text-amber-600">{stats.reunioes_hoje}</b> reuniões/escalações</span>
          <span><b className="text-red-600">{stats.optouts_hoje}</b> opt-outs</span>
          <span className="text-gray-400">{stats.tokens_hoje.toLocaleString()} tokens</span>
        </div>
      )}

      {/* Abas */}
      <div className="bg-white border-b px-6 flex gap-1">
        {([
          ['agentes', 'Agentes'], ['aprovacao', `Fila de aprovação${pendentes ? ` (${pendentes})` : ''}`],
          ['ao_vivo', 'Ao vivo'],
        ] as const).map(([k, l]) => (
          <button key={k} onClick={() => setAba(k)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${aba === k ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {l}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto p-6">
        {/* ── Aba Agentes ── */}
        {aba === 'agentes' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-semibold text-gray-800">Seus agentes</h2>
              <button onClick={() => setCriando(true)} className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700">
                <PlusIcon className="w-4 h-4" /> Novo agente
              </button>
            </div>

            {criando && (
              <div className="bg-white rounded-xl border p-5 space-y-3">
                <h3 className="font-semibold">Novo agente SDR</h3>
                <div className="grid grid-cols-2 gap-3">
                  <input className="border rounded-lg p-2 text-sm" placeholder="Nome (ex: Luna)" value={form.nome} onChange={e => setForm(f => ({ ...f, nome: e.target.value }))} />
                  <select className="border rounded-lg p-2 text-sm" value={form.objetivo} onChange={e => setForm(f => ({ ...f, objetivo: e.target.value }))}>
                    {Object.entries(OBJETIVO_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <input className="border rounded-lg p-2 text-sm" placeholder="Segmentos alvo (vírgula)" value={form.segmentos_alvo} onChange={e => setForm(f => ({ ...f, segmentos_alvo: e.target.value }))} />
                  <input className="border rounded-lg p-2 text-sm" type="number" placeholder="Limite diário" value={form.limite_diario} onChange={e => setForm(f => ({ ...f, limite_diario: Number(e.target.value) }))} />
                </div>
                <textarea className="border rounded-lg p-2 text-sm w-full" rows={2} placeholder="Personalidade do agente" value={form.prompt_personalidade} onChange={e => setForm(f => ({ ...f, prompt_personalidade: e.target.value }))} />
                <div className="flex gap-2">
                  <button onClick={criar} className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm">Criar</button>
                  <button onClick={() => setCriando(false)} className="px-4 py-2 rounded-lg text-sm border">Cancelar</button>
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
                        <span className={`text-xs px-2 py-0.5 rounded-full ${a.sessao?.conectado ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}>
                          {a.sessao?.conectado ? `WA: ${a.sessao.numero}` : 'WA desconectado'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 mt-1">{OBJETIVO_LABEL[a.objetivo] || a.objetivo}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        limite {a.limite_diario}/dia · {a.horario_inicio}–{a.horario_fim} · auto-responder {a.auto_responder ? 'ON' : 'OFF'}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => toggleAtivo(a)} title={a.ativo ? 'Pausar' : 'Ativar'}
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
                    <button onClick={() => { setAgenteSel(a.id); setAba('ao_vivo') }} className="text-xs text-gray-500 px-3 py-1.5 rounded hover:bg-gray-100 ml-auto">
                      Ver fila →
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

        {/* ── Aba Ao vivo ── */}
        {aba === 'ao_vivo' && (
          <div className="grid grid-cols-5 gap-4 h-full">
            <div className="col-span-2 space-y-2">
              <select className="border rounded-lg p-2 text-sm w-full mb-2" value={agenteSel || ''} onChange={e => setAgenteSel(Number(e.target.value))}>
                <option value="">Escolha o agente...</option>
                {agentes.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </select>
              {leads.map(l => (
                <div key={l.id} className="bg-white rounded-lg border p-3 cursor-pointer hover:border-indigo-300" onClick={() => abrirConversa(l.id)}>
                  <div className="flex justify-between items-center">
                    <p className="text-sm font-medium truncate">{l.socio_nome || l.nome_fantasia || l.razao_social || l.telefone_normalizado}</p>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${l.status === 'humano' ? 'bg-amber-100 text-amber-700' : l.status === 'reuniao' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                      {STATUS_LABEL[l.status] || l.status}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 truncate">{l.razao_social} · {l.municipio}/{l.uf}</p>
                </div>
              ))}
              {agenteSel && leads.length === 0 && <p className="text-sm text-gray-400 text-center py-8">Fila vazia — importe leads na aba Agentes.</p>}
            </div>
            <div className="col-span-3 bg-white rounded-xl border p-4 flex flex-col">
              {conversa ? (
                <>
                  <div className="flex justify-between items-center pb-3 border-b">
                    <div>
                      <p className="font-semibold">{conversa.lead.socio_nome || conversa.lead.razao_social}</p>
                      <p className="text-xs text-gray-400">{conversa.lead.telefone_normalizado} · {STATUS_LABEL[conversa.lead.status]}</p>
                    </div>
                    {conversa.lead.status !== 'humano' && (
                      <button onClick={() => takeover(conversa.lead.id)} className="flex items-center gap-1.5 text-sm bg-amber-50 text-amber-700 px-3 py-1.5 rounded-lg hover:bg-amber-100">
                        <HandRaisedIcon className="w-4 h-4" /> Assumir conversa
                      </button>
                    )}
                  </div>
                  <div className="flex-1 overflow-auto py-3 space-y-2">
                    {conversa.mensagens.length === 0 && <p className="text-sm text-gray-400 text-center py-8">Sem mensagens ainda.</p>}
                    {conversa.mensagens.map(m => (
                      <div key={m.id} className={`flex ${m.direcao === 'out' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm ${m.direcao === 'out' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-800'}`}>
                          {m.mensagem}
                          <p className={`text-[10px] mt-1 ${m.direcao === 'out' ? 'text-indigo-200' : 'text-gray-400'}`}>
                            {new Date(m.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-gray-400">
                  <div className="text-center">
                    <ChatBubbleLeftRightIcon className="w-12 h-12 mx-auto mb-2 text-gray-200" />
                    Selecione um lead para ver a conversa ao vivo
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
