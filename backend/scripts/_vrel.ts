import { supabase } from '../src/supabase.js'
const { data: pedidos } = await supabase.from('pedidos').select('id, status, tipo, total_valor').gte('data_criacao', '2026-10-10T00:00:00').lte('data_criacao', '2026-10-20T23:59:59')
const porStatus: Record<string, number> = {}, porTipo: Record<string, number> = {}
let total = 0
for (const p of pedidos || []) { porStatus[p.status]=(porStatus[p.status]||0)+1; porTipo[p.tipo||'venda']=(porTipo[p.tipo||'venda']||0)+1; total+=p.total_valor||0 }
console.log('pedidos:', (pedidos||[]).length, 'total:', total.toFixed(2), porStatus, porTipo)
const { data: cl } = await supabase.from('clientes').select('etapa').eq('etapa', 'follow_up')
console.log('clientes follow_up:', (cl||[]).length)
process.exit(0)
