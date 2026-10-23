import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('whatsapp_messages').select('*').limit(1)
console.log('COLUNAS whatsapp_messages:', data?.[0] ? Object.keys(data[0]).join(', ') : '(vazia)')
const { data: s } = await supabase.from('whatsapp_session').select('*').limit(1)
console.log('COLUNAS whatsapp_session:', s?.[0] ? Object.keys(s[0]).join(', ') : '(vazia)')
// tabelas KV genéricas?
for (const t of ['bot_config','config_store','app_config']) {
  const { error } = await supabase.from(t).select('*').limit(1)
  console.log(`${t}:`, error ? 'não existe' : 'EXISTE')
}
process.exit(0)
