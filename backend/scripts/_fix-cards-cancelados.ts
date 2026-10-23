import { supabase } from '../src/supabase.js'

// Para cada cliente em follow_up, checa se o pedido MAIS RECENTE está
// cancelado — se sim, o card marca "cancelado".
const { data: clis, error } = await supabase
  .from('clientes')
  .select('id, status_follow_up')
  .eq('etapa', 'follow_up')
if (error) { console.error(error); process.exit(1) }

let marcados = 0, mantidos = 0
for (const c of clis || []) {
  const { data: ultimo } = await supabase
    .from('pedidos')
    .select('id, status, omie_status')
    .eq('cliente_id', c.id)
    .order('data_criacao', { ascending: false })
    .limit(1)
  const p = ultimo?.[0]
  if (!p) continue
  const cancelado = p.status === 'cancelado' || p.omie_status === 'cancelado'
  if (cancelado && c.status_follow_up !== 'cancelado') {
    const { error: e } = await supabase.from('clientes').update({ status_follow_up: 'cancelado' }).eq('id', c.id)
    if (e) console.error(`cliente ${c.id}: ${e.message}`)
    else marcados++
  } else if (!cancelado) {
    mantidos++
  }
}
console.log(`cards marcados: ${marcados} | cards com pedido ativo (mantidos): ${mantidos}`)
process.exit(0)
