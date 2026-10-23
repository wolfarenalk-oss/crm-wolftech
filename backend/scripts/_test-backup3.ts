import { supabase } from '../src/supabase.js'
import { gunzipSync } from 'node:zlib'
const { data: files } = await supabase.storage.from('backups').list('', { sortBy: { column: 'name', order: 'desc' } })
console.log('arquivos no bucket:', files?.map(f => `${f.name} (${(f.metadata?.size/1024/1024).toFixed(1)}MB)`).join(', '))
const file = files?.[0]?.name
if (file) {
  const { data: blob } = await supabase.storage.from('backups').download(file)
  const buf = Buffer.from(await blob!.arrayBuffer())
  const j = JSON.parse(gunzipSync(buf).toString('utf-8'))
  console.log('gerado_em:', j.gerado_em, '| tabelas:', Object.keys(j.tabelas || {}).length)
  console.log('clientes:', j.tabelas?.clientes?.length, '| pedidos:', j.tabelas?.pedidos?.length, '| wa_msgs:', j.tabelas?.whatsapp_messages?.length)
}
process.exit(0)
