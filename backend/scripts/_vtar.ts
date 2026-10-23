import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('tarefas').select('id, titulo, data, hora, status, prioridade, cliente_id, vendedor_id').eq('vendedor_id', 23).order('id', { ascending: false }).limit(3)
console.log(JSON.stringify(data, null, 1))
process.exit(0)
