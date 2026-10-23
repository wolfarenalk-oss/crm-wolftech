import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('pedidos').select('id, numero, status, omie_status, vendedor_id').eq('vendedor_id', 23).not('omie_codigo', 'is', null).order('id', { ascending: false }).limit(5)
console.log(JSON.stringify(data, null, 1))
const { data: outro } = await supabase.from('pedidos').select('id, numero, vendedor_id').not('omie_codigo', 'is', null).neq('vendedor_id', 23).limit(1)
console.log('outro vendedor:', JSON.stringify(outro))
process.exit(0)
