import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('bot_config').select('*').limit(2)
console.log('bot_config cols:', data?.[0] ? Object.keys(data[0]).join(', ') : '(vazia)')
console.log('sample:', JSON.stringify(data?.[0]).slice(0, 300))
process.exit(0)
