// Round-trip do report de ocorrência em pedidos (item 5.7) — roda com: npx tsx scripts/_teste-ocorrencias.ts
import { listOcorrencias, addOcorrencia } from '../src/ocorrencias.js'
import { supabase } from '../src/supabase.js'

async function getPedidoOwner(id: number) {
  const { data } = await supabase.from('pedidos').select('vendedor_id, cliente_id').eq('id', id).maybeSingle()
  return data ? { vendedorId: data.vendedor_id ?? null, clienteId: data.cliente_id ?? null } : null
}
async function kvSetRaw(key: string, value: unknown) {
  await supabase.from('whatsapp_session').upsert({ key, value: JSON.stringify(value), updated_at: new Date().toISOString() })
}
async function kvGetRaw(key: string) {
  const { data } = await supabase.from('whatsapp_session').select('value').eq('key', key).maybeSingle()
  return data?.value ? JSON.parse(data.value) : null
}

let pedidoId = Number(process.argv[2])
if (!pedidoId) {
  const { data } = await supabase.from('pedidos').select('id').order('id', { ascending: false }).limit(1)
  pedidoId = data?.[0]?.id
}
if (!pedidoId) {
  console.error('Nenhum pedido encontrado')
  process.exit(1)
}

const owner = await getPedidoOwner(pedidoId)
if (!owner) {
  console.error(`Pedido ${pedidoId} não encontrado`)
  process.exit(1)
}
console.log(`Pedido ${pedidoId} → vendedor ${owner.vendedorId}, cliente ${owner.clienteId}`)

const antes = await listOcorrencias(pedidoId)
console.log(`Ocorrências antes: ${antes.length}`)

const o = await addOcorrencia(pedidoId, {
  tipo: 'avaria',
  descricao: 'TESTE — caixa chegou molhada (remover)',
  autorNome: 'Script de teste',
  vendedorId: null,
})
console.log('Inserida:', JSON.stringify(o))

const depois = await listOcorrencias(pedidoId)
const achou = depois.find(x => x.id === o.id)
console.log(`Ocorrências depois: ${depois.length} | round-trip: ${achou ? 'OK' : 'FALHOU'}`)
if (achou) {
  console.log(`  tipo=${achou.tipo} descricao="${achou.descricao}" autor=${achou.autorNome}`)
}

// Limpa a linha de teste
await kvSetRaw(`ocorrencias_ped:${pedidoId}`, depois.filter(x => x.id !== o.id))
const limpo = await listOcorrencias(pedidoId)
console.log(`Após limpeza: ${limpo.length} (deve ser ${antes.length})`)

// Confirma que a chave KV existe mesmo com lista vazia/sem item
const raw = await kvGetRaw(`ocorrencias_ped:${pedidoId}`)
console.log(`KV key existe: ${Array.isArray(raw) ? 'sim' : 'não/vazia'}`)
process.exit(0)
