import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('tarefas').select('id, titulo, data, hora, status').eq('id', 8797)
console.log(JSON.stringify(data))
process.exit(0)
