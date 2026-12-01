import React, { useEffect, useMemo, useState } from 'react'
import {
  PlusIcon, XMarkIcon, CurrencyDollarIcon, ArrowTrendingUpIcon,
  UserGroupIcon, ExclamationTriangleIcon, CheckCircleIcon,
} from '@heroicons/react/24/outline'
import type { Assinatura, Cliente, Vendedor } from '../../types'
import { insertAssinatura, updateAssinatura, fetchAssinaturas, insertImplantacao, CHECKLIST_IMPLANTACAO_PADRAO } from '../../lib/database'

interface Props {
  clientes: Cliente[]
  loggedUser?: Vendedor | null
  showToast: (tipo: 'success' | 'error' | 'info', texto: string) => void
}

const PLANOS: Record<string, { label: string; setup: number; mensal: number; usuarios: number }> = {
  start: { label: 'Wolf CRM Start (até 3 usuários)', setup: 1200, mensal: 397, usuarios: 3 },
  pro: { label: 'Wolf CRM Pro (até 8 usuários + 500 leads)', setup: 2900, mensal: 797, usuarios: 8 },
  scale: { label: 'Wolf CRM Scale (até 15 usuários + Academy + Omie)', setup: 5900, mensal: 1497, usuarios: 15 },
  bot_triagem: { label: 'Bot Triagem IA WhatsApp', setup: 1800, mensal: 450, usuarios: 1 },
  arena: { label: 'Licença Arena Wolf (até 15 máquinas)', setup: 1000, mensal: 297, usuarios: 1 },
  sob_medida: { label: 'Projeto Sob Medida', setup: 0, mensal: 0, usuarios: 1 },
}

const STATUS_CONFIG: Record<string, { label: string; chip: string }> = {
  pendente: { label: 'Ag. aprovação', chip: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' },
  trial: { label: 'Trial', chip: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' },
  ativa: { label: 'Ativa', chip: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  inadimplente: { label: 'Inadimplente', chip: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
  cancelada: { label: 'Cancelada', chip: 'bg-gray-200 text-gray-500 dark:bg-white/[0.08] dark:text-gray-400' },
}

const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

export default function AssinaturasView({ clientes, loggedUser, showToast }: Props) {
  const isGerente = loggedUser?.cargo === 'gerente'
  const [assinaturas, setAssinaturas] = useState<Assinatura[]>([])
  const load = () => fetchAssinaturas().then(setAssinaturas).catch(() => {})
  useEffect(() => { load() }, [])
  const onReload = load
  const [showNova, setShowNova] = useState(false)
  const [editando, setEditando] = useState<Assinatura | null>(null)
  const [filtro, setFiltro] = useState('ativas')

  const clienteNome = (id: number) => clientes.find(c => c.id === id)?.razaoSocial || `Cliente #${id}`

  const aprovarAssinatura = async (a: Assinatura) => {
    try {
      await updateAssinatura(a.id, { status: a.plano === 'sob_medida' ? 'ativa' : 'ativa' })
      // Contrato aprovado -> implantação nasce com checklist padrão
      try {
        const previsao = new Date()
        previsao.setDate(previsao.getDate() + 21)
        await insertImplantacao({
          clienteId: a.clienteId, assinaturaId: a.id, status: 'kickoff',
          previsaoGoLive: previsao.toISOString().slice(0, 10),
          checklist: CHECKLIST_IMPLANTACAO_PADRAO.map(c => ({ ...c })),
        })
        showToast('success', 'Assinatura aprovada — implantação gerada automaticamente')
      } catch {
        showToast('success', 'Assinatura aprovada')
      }
      onReload()
    } catch (e: any) {
      showToast('error', 'Erro ao aprovar: ' + (e.message || e))
    }
  }

  const stats = useMemo(() => {
    const ativas = assinaturas.filter(a => a.status === 'ativa')
    const mrr = ativas.reduce((s, a) => s + (a.valorMensal || 0), 0)
    const inadimplentes = assinaturas.filter(a => a.status === 'inadimplente')
    const canceladasMes = assinaturas.filter(a => {
      if (a.status !== 'cancelada' || !a.dataCancelamento) return false
      const d = new Date(a.dataCancelamento)
      const now = new Date()
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    })
    return { mrr, arr: mrr * 12, ativas: ativas.length, inadimplentes: inadimplentes.length, churnMes: canceladasMes.length }
  }, [assinaturas])

  const filtradas = useMemo(() => {
    if (filtro === 'ativas') return assinaturas.filter(a => a.status !== 'cancelada')
    if (filtro === 'canceladas') return assinaturas.filter(a => a.status === 'cancelada')
    return assinaturas
  }, [assinaturas, filtro])

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Assinaturas</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">Recorrência, planos e MRR dos clientes ativos</p>
        </div>
        <button onClick={() => setShowNova(true)} className="flex items-center gap-1.5 px-4 py-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity">
          <PlusIcon className="h-4 w-4 stroke-[2]" /> Nova Assinatura
        </button>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'MRR', value: fmt(stats.mrr), sub: `${fmt(stats.arr)}/ano projetado`, icon: CurrencyDollarIcon, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10' },
          { label: 'Clientes ativos', value: String(stats.ativas), sub: 'assinaturas vigentes', icon: UserGroupIcon, tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10' },
          { label: 'Inadimplentes', value: String(stats.inadimplentes), sub: 'cobrar esta semana', icon: ExclamationTriangleIcon, tone: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10' },
          { label: 'Churn no mês', value: String(stats.churnMes), sub: 'cancelamentos', icon: ArrowTrendingUpIcon, tone: 'text-rose-600 bg-rose-50 dark:bg-rose-500/10' },
        ].map(k => (
          <div key={k.label} className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center gap-2.5 mb-2">
              <span className={`w-8 h-8 rounded-xl flex items-center justify-center ${k.tone}`}><k.icon className="h-4 w-4 stroke-[1.75]" /></span>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{k.label}</span>
            </div>
            <p className="text-2xl font-bold tabular-nums tracking-tight text-gray-900 dark:text-gray-100">{k.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{k.sub}</p>
          </div>
        ))}
      </div>

      {/* filtro */}
      <div className="flex gap-1.5">
        {[['ativas', 'Vigentes'], ['canceladas', 'Canceladas'], ['todas', 'Todas']].map(([k, l]) => (
          <button key={k} onClick={() => setFiltro(k)} className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${filtro === k ? 'bg-gray-900 text-white dark:bg-white dark:text-gray-900' : 'bg-black/[0.04] text-gray-600 hover:bg-black/[0.07] dark:bg-white/[0.06] dark:text-gray-300'}`}>{l}</button>
        ))}
      </div>

      {/* lista */}
      <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] shadow-[0_1px_2px_rgba(0,0,0,0.04)] overflow-hidden">
        {filtradas.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#262629] flex items-center justify-center">
              <CurrencyDollarIcon className="h-6 w-6 text-gray-400" />
            </div>
            <p className="text-gray-500 font-medium">Nenhuma assinatura ainda</p>
            <p className="text-xs text-gray-400 mt-1">Quando fechar o primeiro contrato, cadastre aqui para acompanhar o MRR</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-gray-400 border-b border-black/[0.06] dark:border-white/[0.08]">
                <th className="px-4 py-3 font-semibold">Cliente</th>
                <th className="px-4 py-3 font-semibold">Plano</th>
                <th className="px-4 py-3 font-semibold text-right">Mensalidade</th>
                <th className="px-4 py-3 font-semibold text-center">Cobrança</th>
                <th className="px-4 py-3 font-semibold text-center">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtradas.map(a => (
                <tr key={a.id} className="border-b border-black/[0.04] dark:border-white/[0.05] last:border-0 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{clienteNome(a.clienteId)}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-xs">{PLANOS[a.plano]?.label?.split('(')[0] || a.plano}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-gray-900 dark:text-gray-100">{fmt(a.valorMensal)}<span className="text-gray-400 font-normal text-xs">/mês</span></td>
                  <td className="px-4 py-3 text-center text-xs text-gray-500 tabular-nums">dia {a.diaCobranca || 10}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded-full ${STATUS_CONFIG[a.status]?.chip}`}>{STATUS_CONFIG[a.status]?.label || a.status}</span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {a.status === 'pendente' && isGerente && (
                      <button onClick={() => aprovarAssinatura(a)} className="mr-3 text-xs font-semibold text-emerald-600 hover:text-emerald-800 dark:text-emerald-400">Aprovar</button>
                    )}
                    <button onClick={() => setEditando(a)} className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400">Editar</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {(showNova || editando) && (
        <AssinaturaModal
          assinatura={editando}
          clientes={clientes}
          planos={PLANOS}
          onClose={() => { setShowNova(false); setEditando(null) }}
          onSave={async (dados) => {
            try {
              if (editando) {
                await updateAssinatura(editando.id, dados)
                showToast('success', 'Assinatura atualizada')
              } else {
                // Regra Wolf: TODA assinatura nasce pendente — só vira ativa após aprovação gerencial
                const nova = await insertAssinatura({ ...(dados as Omit<Assinatura, 'id'>), status: 'pendente' })
                showToast('success', `Assinatura de ${clienteNome(nova.clienteId)} enviada para aprovação gerencial`)
              }
              setShowNova(false); setEditando(null); onReload()
            } catch (e: any) {
              showToast('error', 'Erro ao salvar: ' + (e.message || e))
            }
          }}
        />
      )}
    </div>
  )
}

function AssinaturaModal({ assinatura, clientes, planos, onClose, onSave }: {
  assinatura: Assinatura | null
  clientes: Cliente[]
  planos: typeof PLANOS
  onClose: () => void
  onSave: (dados: Partial<Assinatura> & { clienteId: number }) => void
}) {
  const [clienteId, setClienteId] = useState(assinatura?.clienteId || 0)
  const [plano, setPlano] = useState(assinatura?.plano || 'pro')
  const [setupValor, setSetupValor] = useState(assinatura?.setupValor ?? planos[assinatura?.plano || 'pro']?.setup ?? 0)
  const [valorMensal, setValorMensal] = useState(assinatura?.valorMensal ?? planos[assinatura?.plano || 'pro']?.mensal ?? 0)
  const [usuarios, setUsuarios] = useState(assinatura?.usuariosLicenciados ?? 3)
  const [status, setStatus] = useState<Assinatura['status']>(assinatura?.status || 'ativa')
  const [diaCobranca, setDiaCobranca] = useState(assinatura?.diaCobranca ?? 10)
  const [dataInicio, setDataInicio] = useState(assinatura?.dataInicio || new Date().toISOString().slice(0, 10))
  const [observacoes, setObservacoes] = useState(assinatura?.observacoes || '')

  const input = 'w-full px-3 py-2 text-sm rounded-xl border border-black/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#2C2C30] text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40'

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-[#F5F5F7] dark:bg-[#1C1C1E] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 bg-white/70 dark:bg-white/[0.04] backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.08]">
          <h3 className="text-[15px] font-semibold text-gray-900 dark:text-gray-100">{assinatura ? 'Editar Assinatura' : 'Nova Assinatura'}</h3>
          <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-700 rounded-lg"><XMarkIcon className="h-5 w-5" /></button>
        </div>
        <div className="p-5 space-y-3">
          {!assinatura && (
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Cliente</label>
              <select value={clienteId} onChange={e => setClienteId(Number(e.target.value))} className={input}>
                <option value={0}>Selecione o cliente...</option>
                {clientes.map(c => <option key={c.id} value={c.id}>{c.razaoSocial}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="text-xs font-semibold text-gray-500 mb-1 block">Plano</label>
            <select value={plano} onChange={e => {
              setPlano(e.target.value)
              const p = planos[e.target.value]
              if (p) { setSetupValor(p.setup); setValorMensal(p.mensal); setUsuarios(p.usuarios) }
            }} className={input}>
              {Object.entries(planos).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Setup (R$)</label>
              <input type="number" value={setupValor} onChange={e => setSetupValor(Number(e.target.value))} className={input} />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Mensalidade (R$)</label>
              <input type="number" value={valorMensal} onChange={e => setValorMensal(Number(e.target.value))} className={input} />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Usuários licenciados</label>
              <input type="number" value={usuarios} onChange={e => setUsuarios(Number(e.target.value))} className={input} />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Dia da cobrança</label>
              <input type="number" min={1} max={28} value={diaCobranca} onChange={e => setDiaCobranca(Number(e.target.value))} className={input} />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Início</label>
              <input type="date" value={dataInicio} onChange={e => setDataInicio(e.target.value)} className={input} />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">Status</label>
              {assinatura ? (
                <select value={status} onChange={e => setStatus(e.target.value as Assinatura['status'])} className={input}>
                  <option value="pendente">Ag. aprovação</option>
                  <option value="trial">Trial</option>
                  <option value="ativa">Ativa</option>
                  <option value="inadimplente">Inadimplente</option>
                  <option value="cancelada">Cancelada</option>
                </select>
              ) : (
                <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 rounded-lg px-3 py-2">Será enviada para aprovação gerencial</p>
              )}
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-gray-500 mb-1 block">Observações</label>
            <textarea value={observacoes} onChange={e => setObservacoes(e.target.value)} rows={2} className={input} placeholder="Ex: desconto aprovado pela diretoria, case público combinado..." />
          </div>
          <div className="flex gap-2 pt-1">
            <button onClick={onClose} className="flex-1 px-4 py-2 text-sm font-semibold rounded-xl bg-black/[0.05] text-gray-700 hover:bg-black/[0.08] dark:bg-white/[0.08] dark:text-gray-200">Cancelar</button>
            <button
              onClick={() => {
                if (!assinatura && !clienteId) return alert('Selecione o cliente')
                onSave({ clienteId, plano, setupValor, valorMensal, usuariosLicenciados: usuarios, status, diaCobranca, dataInicio, observacoes })
              }}
              className="flex-1 px-4 py-2 text-sm font-semibold rounded-xl bg-gray-900 text-white hover:opacity-90 dark:bg-white dark:text-gray-900 flex items-center justify-center gap-1.5"
            >
              <CheckCircleIcon className="h-4 w-4" /> Salvar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
