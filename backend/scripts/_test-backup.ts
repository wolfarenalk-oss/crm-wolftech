import { runDailyBackup } from '../src/backup.js'
import { supabase } from '../src/supabase.js'
const file = await runDailyBackup()
console.log('arquivo:', file)
if (file) {
  const { data } = await supabase.storage.from('backups').createSignedUrl(file, 60)
  console.log('signed url ok?', !!data?.signedUrl)
  const { data: blob } = await supabase.storage.from('backups').download(file)
  const text = await blob?.text()
  const j = JSON.parse(text || '{}')
  console.log('gerado_em:', j.gerado_em, '| tabelas:', Object.keys(j.tabelas || {}).length)
  console.log('clientes:', j.tabelas?.clientes?.length, '| pedidos:', j.tabelas?.pedidos?.length, '| whatsapp_messages:', j.tabelas?.whatsapp_messages?.length)
}
process.exit(0)
