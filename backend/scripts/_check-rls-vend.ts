import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
const env = readFileSync('../frontend/.env.e2e', 'utf8').replace(/^\uFEFF/, '')
const get = (k: string) => env.split('\n').find(l => l.startsWith(k + '='))?.split('=').slice(1).join('=').trim() || ''
const url = get('VITE_SUPABASE_URL'), anon = get('VITE_SUPABASE_ANON_KEY')
async function main() {
  // 1) Sem login: se RLS ativo, retorna 0/vazio
  const anon_c = createClient(url, anon, { auth: { persistSession: false } })
  const { count: anonCount, error: anonErr } = await anon_c.from('clientes').select('id', { count: 'exact', head: true })
  console.log('ANON clientes:', { anonCount, anonErr: anonErr?.message })
  // 2) Tenta SDR
  const c = createClient(url, anon, { auth: { persistSession: false } })
  const { error: e1 } = await c.auth.signInWithPassword({ email: get('E2E_SDR_EMAIL'), password: get('E2E_SDR_SENHA') })
  if (e1) { console.log('SDR login falhou:', e1.message); return }
  const { count } = await c.from('clientes').select('id', { count: 'exact', head: true })
  const user = (await c.auth.getUser()).data.user
  const { data: me } = await c.from('vendedores').select('id, nome, cargo').eq('auth_id', user?.id).maybeSingle()
  console.log('SDR:', JSON.stringify(me), 'clientesVisiveis=', count)
}
main()
