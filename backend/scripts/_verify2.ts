import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('pedidos').select('id, numero, cliente_id, vendedor_id, status, tipo, total_valor, data_criacao').gte('data_criacao', '2026-10-20').order('id', { ascending: false }).limit(10)
console.log(JSON.stringify(data, null, 1))
process.exit(0)
