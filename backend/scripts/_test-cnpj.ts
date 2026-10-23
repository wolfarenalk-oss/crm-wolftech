import { supabase } from '../src/supabase.js'
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
const env = readFileSync('../frontend/.env.e2e', 'utf8').replace(/^\uFEFF/, '')
const get = (k: string) => env.split('\n').find(l => l.startsWith(k + '='))?.split('=').slice(1).join('=').trim() || ''

async function main() {
  // Login gerente para ter token válido
  const c = createClient(get('VITE_SUPABASE_URL'), get('VITE_SUPABASE_ANON_KEY'), { auth: { persistSession: false } })
  await c.auth.signInWithPassword({ email: get('E2E_GERENTE_EMAIL'), password: get('E2E_GERENTE_SENHA') })
  const token = (await c.auth.getSession()).data.session?.access_token

  // CNPJ de um cliente de outro vendedor (vendedor_id != 1)
  const { data: alvo } = await supabase.from('clientes').select('id, razao_social, cnpj, vendedor_id').not('cnpj','is',null).neq('cnpj','').neq('vendedor_id', 1).limit(1).single()
  console.log('alvo (outro vendedor):', alvo)

  const base = 'https://grupowolf-crm.up.railway.app'
  const r = await fetch(`${base}/api/clientes/check-cnpj`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ cnpjs: [alvo.cnpj, '00000000000000', '11.222.333/0001-44'] }),
  })
  console.log('status:', r.status)
  console.log(JSON.stringify(await r.json(), null, 1))
}
main()
