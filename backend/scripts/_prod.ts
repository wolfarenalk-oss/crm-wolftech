import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('produtos').select('*').eq('id', 154)
console.log(JSON.stringify(data))
process.exit(0)
