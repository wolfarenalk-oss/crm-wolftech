import { insertWhatsAppMessage, fetchWhatsAppMessages } from '../src/database.js'
import { supabase } from '../src/supabase.js'

const num = '5500000000999' // número fictício de teste
await insertWhatsAppMessage({
  numero: num, direcao: 'recebida', tipo: 'audio',
  mensagem: '[TESTE-KV] áudio de teste',
  mediaUrl: 'https://exemplo.com/audio.ogg', fileName: 'audio.ogg', mimetype: 'audio/ogg',
})
const msgs = await fetchWhatsAppMessages(num)
const m = msgs.find(x => x.mensagem === '[TESTE-KV] áudio de teste')
console.log('mensagem lida:', JSON.stringify(m, null, 1))
console.log('mediaUrl veio do KV?', m?.mediaUrl === 'https://exemplo.com/audio.ogg' ? 'SIM ✓' : 'NÃO ✗')
// limpeza
if (m?.id) {
  await supabase.from('whatsapp_messages').delete().eq('id', m.id)
  await supabase.from('whatsapp_session').delete().eq('key', `wa_media:${m.id}`)
  console.log('teste removido')
}
process.exit(0)
