import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('vendedores').select('id, nome, telefone, ativo, cargo').eq('ativo', true)
console.log(JSON.stringify(data, null, 1))
