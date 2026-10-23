import { supabase } from '../src/supabase.js'

const IDS = [165,166,167,173,174,175,191,195,198,230,232,233,234,240,248,252,263,269,273,280,291,311,313,315,323,341,338,318,349,352,350,353,440,454,489,487,467,464,429,404,402,379,508,507,375,387,389,388,390,397,408,409,410,414,424,460,466,468,469,470,471,472,473,515,546,553,598,597,611,612,613,615,617,618,623,627,630,631,633,634,638,644,643,637,649,651,648,652,658,660,668,675,682,691,685,701,724,728,729,730,741,740,738,745,769,765,764,762,761,760,759,773,783,789,810,811,803,814,815,816,819,820,821,825]

// 1) Marca os pedidos
const { error: e1 } = await supabase.from('pedidos').update({ status: 'cancelado', omie_status: 'cancelado' }).in('id', IDS)
console.log('pedidos atualizados:', e1 ? `ERRO ${e1.message}` : IDS.length)

// 2) Marca o card só quando o pedido cancelado é o MAIS RECENTE do cliente
const { data: peds } = await supabase.from('pedidos').select('id, cliente_id, created_at').in('id', IDS)
const porCliente = new Map<number, { id: number; created_at: string }>()
for (const p of peds || []) {
  const cur = porCliente.get(p.cliente_id)
  if (!cur || (p.created_at || '') > (cur.created_at || '')) porCliente.set(p.cliente_id, p)
}

let cardsMarcados = 0, cardsPulados = 0
for (const [clienteId, p] of porCliente) {
  // existe pedido NÃO cancelado mais recente pra esse cliente?
  const { data: ativos } = await supabase
    .from('pedidos')
    .select('id, created_at')
    .eq('cliente_id', clienteId)
    .not('status', 'in', '("cancelado")')
    .gt('created_at', p.created_at)
    .limit(1)
  if (ativos && ativos.length > 0) { cardsPulados++; continue }
  const { error } = await supabase.from('clientes').update({ status_follow_up: 'cancelado' }).eq('id', clienteId).eq('etapa', 'follow_up')
  if (!error) cardsMarcados++
}
console.log(`cards marcados cancelado: ${cardsMarcados} | pulados (pedido ativo mais recente): ${cardsPulados}`)
process.exit(0)
