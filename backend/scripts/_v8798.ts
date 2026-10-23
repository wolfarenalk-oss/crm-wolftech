import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('tarefas').select('id, titulo, data, status, prioridade').in('id', [8797, 8798])
console.log(JSON.stringify(data))
process.exit(0)
