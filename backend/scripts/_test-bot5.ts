import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('vendedores').select('id,nome,telefone').ilike('nome', '%Bernardo%')
console.log('bernardo raw:', JSON.stringify(data))
const r2 = await supabase.from('vendedores').select('id,nome,telefone').eq('telefone', '31996693699')
console.log('eq:', JSON.stringify(r2.data), r2.error?.message)
const r3 = await supabase.from('vendedores').select('id,nome,telefone').like('telefone', '%31996693699%')
console.log('like:', JSON.stringify(r3.data), r3.error?.message)
process.exit(0)
