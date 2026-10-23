import { createClient } from '@supabase/supabase-js'
import { readFileSync, writeFileSync } from 'fs'
const env = readFileSync('../frontend/.env.e2e', 'utf8').replace(/^\uFEFF/, '')
const get = (k: string) => env.split('\n').find(l => l.startsWith(k + '='))?.split('=').slice(1).join('=').trim() || ''
const base = 'https://grupowolf-crm.up.railway.app'
async function main() {
  const c = createClient(get('VITE_SUPABASE_URL'), get('VITE_SUPABASE_ANON_KEY'), { auth: { persistSession: false } })
  await c.auth.signInWithPassword({ email: get('E2E_GERENTE_EMAIL'), password: get('E2E_GERENTE_SENHA') })
  const token = (await c.auth.getSession()).data.session?.access_token
  const h = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  await fetch(`${base}/api/whatsapp/connect`, { method: 'POST', headers: h })
  // espera o QR aparecer
  for (let i = 0; i < 15; i++) {
    await new Promise(r => setTimeout(r, 3000))
    const r = await fetch(`${base}/api/whatsapp/qr`, { headers: h })
    const j = await r.json()
    console.log(`t${i}: status=${j.status}`)
    if (j.qr) {
      writeFileSync('qr-bot.png', Buffer.from(j.qr.replace(/^data:image\/png;base64,/, ''), 'base64'))
      console.log('QR salvo!')
      return
    }
    if (j.status === 'connected') { console.log('Já conectado:', j.number); return }
  }
}
main()
