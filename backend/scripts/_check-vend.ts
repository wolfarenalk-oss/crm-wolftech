import { supabase } from '../src/supabase.js'
async function main() {
  const { count: total } = await supabase.from('pedidos').select('id', { count: 'exact', head: true })
  const { count: semVend } = await supabase.from('pedidos').select('id', { count: 'exact', head: true }).is('vendedor_id', null)
  const { data: sample } = await supabase.from('pedidos').select('id, cliente_id, vendedor_id, omie_codigo').not('omie_codigo', 'is', null).limit(5)
  console.log(JSON.stringify({ total, semVend, sample }, null, 1))
}
main()
