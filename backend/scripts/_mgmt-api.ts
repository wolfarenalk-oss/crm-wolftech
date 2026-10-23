// Tenta a Management API do Supabase com a service_role JWT (long shot)
const url = process.env.SUPABASE_URL!
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!
const ref = url.match(/https:\/\/([^.]+)/)?.[1]
console.log('project ref:', ref)
const res = await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`, {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: 'SELECT 1' }),
})
console.log('status:', res.status, (await res.text()).slice(0, 200))
process.exit(0)
