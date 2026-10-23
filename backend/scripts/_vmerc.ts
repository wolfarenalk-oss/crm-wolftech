import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('clientes').select('id, razao_social, cnpj, contato_nome, contato_telefone, endereco, vendedor_id, etapa').ilike('razao_social', '%Mercado do Z%')
console.log(JSON.stringify(data, null, 1))
process.exit(0)
