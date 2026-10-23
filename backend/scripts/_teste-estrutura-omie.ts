// Valida obterEstruturaPedidoOmie contra pedido real — npx tsx scripts/_teste-estrutura-omie.ts [pedidoId]
import { supabase } from '../src/supabase.js'
import { obterEstruturaPedidoOmie } from '../src/omie/pedidos.js'

let pedidoId = Number(process.argv[2])
if (!pedidoId) {
  const { data } = await supabase.from('pedidos').select('id, omie_codigo').not('omie_codigo', 'is', null).order('id', { ascending: false }).limit(1)
  pedidoId = data?.[0]?.id
  console.log(`Pedido mais recente com omie_codigo: ${pedidoId} (omie ${data?.[0]?.omie_codigo})`)
}
if (!pedidoId) { console.error('Nenhum pedido com omie_codigo'); process.exit(1) }

const raw = await obterEstruturaPedidoOmie(pedidoId)
const e = raw?.pedido_venda_produto || raw
console.log('Top-level keys:', Object.keys(raw || {}).join(', '))
console.log('Inner keys:', Object.keys(e || {}).join(', '))
console.log('cabecalho keys:', Object.keys(e?.cabecalho || {}).join(', '))
const det = Array.isArray(e?.det) ? e.det : []
console.log(`det: ${det.length} item(ns); keys do item:`, det[0] ? Object.keys(det[0]).join(', ') : '-')
console.log('produto keys:', det[0]?.produto ? Object.keys(det[0].produto).join(', ') : '-')
console.log('inf_adic item keys:', det[0]?.inf_adic ? Object.keys(det[0].inf_adic).join(', ') : '-')
console.log('frete keys:', Object.keys(e?.frete || {}).join(', '))
console.log('transporte keys:', Object.keys(e?.transporte || {}).join(', '))
console.log('informacoes_adicionais keys:', Object.keys(e?.informacoes_adicionais || {}).join(', '))
console.log('lista_parcelas:', JSON.stringify(e?.lista_parcelas || null)?.slice(0, 400))
console.log('observacoes keys:', Object.keys(e?.observacoes || {}).join(', '))
console.log('infoCadastro keys:', Object.keys(e?.infoCadastro || {}).join(', '))
console.log('imposto item:', JSON.stringify(det[0]?.imposto || null)?.slice(0, 400))
console.log('tributavel item:', JSON.stringify(det[0]?.tributavel || null)?.slice(0, 400))
console.log('ide item:', JSON.stringify(det[0]?.ide || null)?.slice(0, 300))
console.log('total_pedido:', JSON.stringify(e?.total_pedido || null)?.slice(0, 300))
process.exit(0)
