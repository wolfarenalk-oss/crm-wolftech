import React, { useEffect, useMemo, useState } from 'react'
import { PlusIcon, XMarkIcon, RocketLaunchIcon, CheckIcon } from '@heroicons/react/24/outline'
import type { Implantacao, Cliente } from '../../types'
import { insertImplantacao, updateImplantacao, fetchImplantacoes, CHECKLIST_IMPLANTACAO_PADRAO } from '../../lib/database'

interface Props {
  clientes: Cliente[]
  showToast: (tipo: 'success' | 'error' | 'info', texto: string) => void
}

const ETAPAS: { key: Implantacao['status']; label: string; dot: string }[] = [
  { key: 'kickoff', label: 'Kickoff', dot: 'bg-sky-500' },
  { key: 'configuracao', label: 'Configuração', dot: 'bg-indigo-500' },
  { key: 'importacao', label: 'Importação de Base', dot: 'bg-violet-500' },
  { key: 'treinamento', label: 'Treinamento', dot: 'bg-amber-500' },
  { key: 'go_live', label: 'Go-live', dot: 'bg-emerald-500' },
  { key: 'concluida', label: 'Concluída', dot: 'bg-gray-400' },
]

export default function ImplantacoesView({ clientes, showToast }: Props) {
  const [implantacoes, setImplantacoes] = useState<Implantacao[]>([])
  const load = () => fetchImplantacoes().then(setImplantacoes).catch(() => {})
  useEffect(() => { load() }, [])
  const onReload = load
  const [showNova, setShowNova] = useState(false)
  const [clienteId, setClienteId] = useState(0)
  const [responsavel, setResponsavel] = useState('')
  const [previsao, setPrevisao] = useState('')

  const clienteNome = (id: number) => clientes.find(c => c.id === id)?.razaoSocial || `Cliente #${id}`

  const porEtapa = useMemo(() => {
    const map: Record<string, Implantacao[]> = {}
    ETAPAS.forEach(e => { map[e.key] = [] })
    implantacoes.forEach(i => { (map[i.status] ||= []).push(i) })
    return map
  }, [implantacoes])

  const ativas = implantacoes.filter(i => i.status !== 'concluida').length

  const avancar = async (imp: Implantacao) => {
    const idx = ETAPAS.findIndex(e => e.key === imp.status)
    if (idx < 0 || idx >= ETAPAS.length - 1) return
    const proxima = ETAPAS[idx + 1].key
    try {
      await updateImplantacao(imp.id, {
        status: proxima,
        ...(proxima === 'kickoff' ? { dataKickoff: new Date().toISOString().slice(0, 10) } : {}),
        ...(proxima === 'go_live' ? { goLive: new Date().toISOString().slice(0, 10) } : {}),
      })
      onReload()
    } catch (e: any) {
      showToast('error', 'Erro: ' + (e.message || e))
    }
  }

  const toggleChecklist = async (imp: Implantacao, idxItem: number) => {
    const checklist = (imp.checklist || []).map((c, i) => i === idxItem ? { ...c, feito: !c.feito } : c)
    try {
      await updateImplantacao(imp.id, { checklist })
      onReload()
    } catch (e: any) {
      showToast('error', 'Erro: ' + (e.message || e))
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Implantações</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{ativas} em andamento — cronograma de 2 a 4 semanas por cliente</p>
        </div>
        <button onClick={() => setShowNova(true)} className="flex items-center gap-1.5 px-4 py-2 bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity">
          <PlusIcon className="h-4 w-4 stroke-[2]" /> Nova Implantação
        </button>
      </div>

      {implantacoes.length === 0 ? (
        <div className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-12 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#262629] flex items-center justify-center">
            <RocketLaunchIcon className="h-6 w-6 text-gray-400" />
          </div>
          <p className="text-gray-500 font-medium">Nenhuma implantação em andamento</p>
          <p className="text-xs text-gray-400 mt-1">Quando fechar o primeiro contrato, crie aqui o plano de implantação com checklist</p>
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {ETAPAS.map(etapa => (
            <div key={etapa.key} className="flex-shrink-0 w-72 bg-[#EBEBEF]/75 dark:bg-white/[0.04] rounded-2xl p-2.5">
              <div className="flex items-center gap-2 px-2 py-1.5 mb-2">
                <span className={`w-2 h-2 rounded-full ${etapa.dot}`} />
                <span className="text-xs font-bold text-gray-700 dark:text-gray-200">{etapa.label}</span>
                <span className="ml-auto text-[11px] font-semibold tabular-nums text-gray-400 bg-black/[0.05] dark:bg-white/[0.08] px-1.5 py-0.5 rounded-md">{porEtapa[etapa.key]?.length || 0}</span>
              </div>
              <div className="space-y-2">
                {(porEtapa[etapa.key] || []).map(imp => {
                  const checklist = imp.checklist || []
                  const feitos = checklist.filter(c => c.feito).length
                  return (
                    <div key={imp.id} className="bg-white dark:bg-[#1C1C1E] rounded-xl border border-black/[0.05] dark:border-white/[0.07] p-3 shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
                      <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 leading-tight">{clienteNome(imp.clienteId)}</p>
                      {imp.previsaoGoLive && (
                        <p className="text-[11px] text-gray-400 mt-0.5 tabular-nums">go-live previsto: {new Date(imp.previsaoGoLive + 'T12:00:00').toLocaleDateString('pt-BR')}</p>
                      )}
                      {imp.responsavel && <p className="text-[11px] text-gray-400">resp: {imp.responsavel}</p>}

                      {checklist.length > 0 && (
                        <div className="mt-2">
                          <div className="flex items-center justify-between text-[10px] font-semibold text-gray-400 mb-1">
                            <span>CHECKLIST</span>
                            <span className="tabular-nums">{feitos}/{checklist.length}</span>
                          </div>
                          <div className="h-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] overflow-hidden mb-1.5">
                            <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${(feitos / checklist.length) * 100}%` }} />
                          </div>
                          <div className="space-y-1 max-h-32 overflow-y-auto">
                            {checklist.map((c, idx) => (
                              <label key={idx} className="flex items-start gap-1.5 cursor-pointer group">
                                <span
                                  onClick={() => toggleChecklist(imp, idx)}
                                  className={`mt-0.5 w-3.5 h-3.5 rounded flex-shrink-0 flex items-center justify-center border transition-colors ${c.feito ? 'bg-emerald-500 border-emerald-500' : 'border-gray-300 dark:border-gray-600 group-hover:border-emerald-400'}`}
                                >
                                  {c.feito && <CheckIcon className="h-2.5 w-2.5 text-white stroke-[3]" />}
                                </span>
                                <span onClick={() => toggleChecklist(imp, idx)} className={`text-[11px] leading-tight ${c.feito ? 'text-gray-400 line-through' : 'text-gray-600 dark:text-gray-300'}`}>{c.item}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}

                      {imp.status !== 'concluida' && (
                        <button onClick={() => avancar(imp)} className="mt-2.5 w-full px-2 py-1.5 text-[11px] font-bold rounded-lg bg-gray-900 text-white hover:opacity-90 dark:bg-white dark:text-gray-900 transition-opacity">
                          Avançar para {ETAPAS[ETAPAS.findIndex(e => e.key === imp.status) + 1]?.label}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {showNova && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setShowNova(false)}>
          <div className="bg-[#F5F5F7] dark:bg-[#1C1C1E] rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 bg-white/70 dark:bg-white/[0.04] backdrop-blur-xl border-b border-black/[0.06] dark:border-white/[0.08]">
              <h3 className="text-[15px] font-semibold text-gray-900 dark:text-gray-100">Nova Implantação</h3>
              <button onClick={() => setShowNova(false)} className="p-1 text-gray-400 hover:text-gray-700 rounded-lg"><XMarkIcon className="h-5 w-5" /></button>
            </div>
            <div className="p-5 space-y-3">
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">Cliente</label>
                <select value={clienteId} onChange={e => setClienteId(Number(e.target.value))} className="w-full px-3 py-2 text-sm rounded-xl border border-black/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#2C2C30] text-gray-900 dark:text-gray-100">
                  <option value={0}>Selecione...</option>
                  {clientes.map(c => <option key={c.id} value={c.id}>{c.razaoSocial}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">Responsável</label>
                <input value={responsavel} onChange={e => setResponsavel(e.target.value)} placeholder="Quem conduz a implantação" className="w-full px-3 py-2 text-sm rounded-xl border border-black/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#2C2C30] text-gray-900 dark:text-gray-100" />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 mb-1 block">Previsão de go-live</label>
                <input type="date" value={previsao} onChange={e => setPrevisao(e.target.value)} className="w-full px-3 py-2 text-sm rounded-xl border border-black/[0.09] dark:border-white/[0.1] bg-white dark:bg-[#2C2C30] text-gray-900 dark:text-gray-100" />
              </div>
              <button
                onClick={async () => {
                  if (!clienteId) return alert('Selecione o cliente')
                  try {
                    await insertImplantacao({
                      clienteId, status: 'kickoff', responsavel: responsavel || undefined,
                      previsaoGoLive: previsao || undefined, checklist: CHECKLIST_IMPLANTACAO_PADRAO.map(c => ({ ...c })),
                    })
                    showToast('success', 'Implantação criada com checklist padrão')
                    setShowNova(false); onReload()
                  } catch (e: any) {
                    showToast('error', 'Erro: ' + (e.message || e))
                  }
                }}
                className="w-full px-4 py-2 text-sm font-semibold rounded-xl bg-gray-900 text-white hover:opacity-90 dark:bg-white dark:text-gray-900"
              >
                Criar com checklist padrão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
