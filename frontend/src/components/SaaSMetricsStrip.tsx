import React, { useEffect, useMemo, useState } from 'react'
import { CurrencyDollarIcon, UserGroupIcon, ExclamationTriangleIcon, RocketLaunchIcon } from '@heroicons/react/24/outline'
import type { Assinatura, Implantacao } from '../types'
import { fetchAssinaturas, fetchImplantacoes } from '../lib/database'

const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

// Faixa de métricas SaaS (MRR/recorrência) — carrega os próprios dados.
export default function SaaSMetricsStrip() {
  const [assinaturas, setAssinaturas] = useState<Assinatura[]>([])
  const [implantacoes, setImplantacoes] = useState<Implantacao[]>([])

  useEffect(() => {
    fetchAssinaturas().then(setAssinaturas).catch(() => {})
    fetchImplantacoes().then(setImplantacoes).catch(() => {})
  }, [])

  const stats = useMemo(() => {
    const ativas = assinaturas.filter(a => a.status === 'ativa')
    return {
      mrr: ativas.reduce((s, a) => s + (a.valorMensal || 0), 0),
      ativas: ativas.length,
      inadimplentes: assinaturas.filter(a => a.status === 'inadimplente').length,
      implantacoes: implantacoes.filter(i => i.status !== 'concluida').length,
    }
  }, [assinaturas, implantacoes])

  if (assinaturas.length === 0 && implantacoes.length === 0) return null

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="saas-metrics">
      {[
        { label: 'MRR', value: fmt(stats.mrr), icon: CurrencyDollarIcon, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10' },
        { label: 'Assinaturas ativas', value: String(stats.ativas), icon: UserGroupIcon, tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10' },
        { label: 'Inadimplentes', value: String(stats.inadimplentes), icon: ExclamationTriangleIcon, tone: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10' },
        { label: 'Implantações em andamento', value: String(stats.implantacoes), icon: RocketLaunchIcon, tone: 'text-sky-600 bg-sky-50 dark:bg-sky-500/10' },
      ].map(k => (
        <div key={k.label} className="bg-white dark:bg-[#1C1C1E] rounded-2xl border border-black/[0.06] dark:border-white/[0.08] p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex items-center gap-3">
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${k.tone}`}><k.icon className="h-4.5 w-4.5 h-4 w-4 stroke-[1.75]" /></span>
          <div className="min-w-0">
            <p className="text-lg font-bold tabular-nums tracking-tight text-gray-900 dark:text-gray-100 leading-tight">{k.value}</p>
            <p className="text-[11px] text-gray-400 truncate">{k.label}</p>
          </div>
        </div>
      ))}
    </div>
  )
}
