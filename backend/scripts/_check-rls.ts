import { supabase } from '../src/supabase.js'
async function main() {
  // policies via RPC não existe; tenta inferir via select com filtro de vendedor distinto
  const { count: total } = await supabase.from('clientes').select('id', { count: 'exact', head: true })
  const { data: vends } = await supabase.from('vendedores').select('id, nome, cargo').limit(10)
  const { data: porVend } = await supabase.from('clientes').select('vendedor_id').limit(10000)
  const dist: Record<string, number> = {}
  for (const c of porVend || []) dist[String(c.vendedor_id)] = (dist[String(c.vendedor_id)] || 0) + 1
  console.log(JSON.stringify({ total, vends, distPorVendedor: dist }, null, 1))
}
main()
