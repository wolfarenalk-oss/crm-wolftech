import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('pedidos').select('id, numero, status, data_envio, vendedor_id').eq('id', 869)
console.log(JSON.stringify(data))
const { count } = await supabase.from('pedidos').select('id', { count: 'exact', head: true }).eq('status', 'enviado')
console.log('enviado count:', count)
process.exit(0)
