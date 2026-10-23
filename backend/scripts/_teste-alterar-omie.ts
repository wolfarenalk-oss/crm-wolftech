// Round-trip NO-OP de AlterarPedidoVenda: lê a estrutura, regrava idêntica, relê e confere.
// npx tsx scripts/_teste-alterar-omie.ts [pedidoId]
import { supabase } from '../src/supabase.js'
import { obterEstruturaPedidoOmie, alterarPedidoOmie } from '../src/omie/pedidos.js'

let pedidoId = Number(process.argv[2])
if (!pedidoId) {
  const { data } = await supabase.from('pedidos').select('id, omie_codigo').not('omie_codigo', 'is', null).order('id', { ascending: false }).limit(1)
  pedidoId = data?.[0]?.id
  console.log(`Pedido mais recente com omie_codigo: ${pedidoId} (omie ${data?.[0]?.omie_codigo})`)
}
if (!pedidoId) { console.error('Nenhum pedido com omie_codigo'); process.exit(1) }

const antes = await obterEstruturaPedidoOmie(pedidoId)
console.log('ANTES  numero:', antes?.cabecalho?.numero_pedido, '| etapa:', antes?.cabecalho?.etapa,
  '| itens:', antes?.det?.length, '| total:', antes?.total_pedido?.valor_total_pedido,
  '| frete modalidade:', antes?.frete?.modalidade, '| obs:', JSON.stringify(antes?.observacoes?.obs_venda || '').slice(0, 80))

console.log('\n→ Regravando estrutura idêntica via AlterarPedidoVenda...')
const resp = await alterarPedidoOmie(pedidoId, antes)
console.log('Resposta Omie:', JSON.stringify(resp)?.slice(0, 500))

const depois = await obterEstruturaPedidoOmie(pedidoId)
console.log('\nDEPOIS numero:', depois?.cabecalho?.numero_pedido, '| etapa:', depois?.cabecalho?.etapa,
  '| itens:', depois?.det?.length, '| total:', depois?.total_pedido?.valor_total_pedido,
  '| frete modalidade:', depois?.frete?.modalidade)

const ok = antes?.cabecalho?.numero_pedido === depois?.cabecalho?.numero_pedido
  && antes?.det?.length === depois?.det?.length
  && antes?.total_pedido?.valor_total_pedido === depois?.total_pedido?.valor_total_pedido
console.log(`\n${ok ? '✅ ROUND-TRIP OK — pedido intacto' : '❌ DIVERGÊNCIA — verificar'}`)
process.exit(0)
