import { supabase } from '../src/supabase.js'

const { data } = await supabase.from('pedidos')
  .select('id').or('omie_status.eq.entregue,status.eq.entregue')
const ids = (data || []).map(r => r.id)
console.log('pedidos já entregues:', ids.length)

const now = new Date().toISOString()
const rows = ids.map(id => ({ key: `sac_sent:${id}`, value: JSON.stringify(now), updated_at: now }))
for (let i = 0; i < rows.length; i += 200) {
  const { error } = await supabase.from('whatsapp_session').upsert(rows.slice(i, i + 200))
  if (error) { console.error(error); process.exit(1) }
}
console.log('OK — marcados como sac_sent')
