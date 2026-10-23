import { supabase } from '../src/supabase.js'
// testa o or-filter exatamente como a função monta
const orFilter = 'telefone.ilike.%31996693699,telefone.ilike.%3196693699'
const { data, error } = await supabase.from('vendedores').select('id,nome,telefone').or(orFilter).eq('ativo', true).limit(5)
console.log('or ilike:', JSON.stringify(data), error?.message)
const r2 = await supabase.from('vendedores').select('id,nome,telefone').ilike('telefone', '%31996693699%').limit(5)
console.log('ilike direto:', JSON.stringify(r2.data), r2.error?.message)
process.exit(0)
