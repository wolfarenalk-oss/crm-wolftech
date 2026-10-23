import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('pedidos').select('id, numero, cliente_id, vendedor_id, status').ilike('numero', '%67890%')
console.log('PED-67890:', JSON.stringify(data))
const { data: recent } = await supabase.from('pedidos').select('id, numero, cliente_id, vendedor_id').gte('id', 866).order('id')
console.log('pedidos >= 866:', JSON.stringify(recent))
process.exit(0)
