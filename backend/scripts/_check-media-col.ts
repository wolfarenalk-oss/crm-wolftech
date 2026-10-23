import { supabase } from '../src/supabase.js'
// 1) coluna media_url existe?
const { data, error } = await supabase.from('whatsapp_messages').select('id,media_url,file_name,mimetype').limit(1)
console.log('SELECT media cols:', error ? `ERRO: ${error.message}` : 'OK (colunas existem)')
if (data) console.log('rows:', data.length)
// 2) bucket whatsapp-media existe?
const { data: buckets, error: bErr } = await supabase.storage.listBuckets()
console.log('buckets:', bErr ? `ERRO: ${bErr.message}` : (buckets||[]).map(b=>b.id).join(', '))
process.exit(0)
