import { supabase } from '../src/supabase.js'
const { data, error } = await supabase.storage.createBucket('whatsapp-media', { public: true, fileSizeLimit: 20 * 1024 * 1024 })
console.log(error ? `ERRO: ${error.message}` : `bucket criado: ${JSON.stringify(data)}`)
const { data: buckets } = await supabase.storage.listBuckets()
console.log('buckets agora:', (buckets||[]).map(b=>b.id).join(', ') || '(vazio)')
process.exit(0)
