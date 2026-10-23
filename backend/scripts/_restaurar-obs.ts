import { obterEstruturaPedidoOmie, alterarPedidoOmie } from '../src/omie/pedidos.js'
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

const OBS_ORIGINAL = 'Cliente solicitou novo pedido.|150kg de Okey Lac Pró 25kg - R$ 15,44kg|(6 sacarias)|150kg de Glucose 25kg - R$ 8,13kg|(6 sacarias)|Total do pedido: R$ 3.535,50|Pagamento à vista, PIX.|CIF - Nosso motorista entrega.'

const atual: any = await obterEstruturaPedidoOmie(875)
console.log('obs atual:', JSON.stringify(atual?.observacoes?.obs_venda))
if ((atual?.observacoes?.obs_venda || '').length >= OBS_ORIGINAL.length - 10) {
  console.log('obs já ok, nada a fazer')
  process.exit(0)
}
const fix = JSON.parse(JSON.stringify(atual))
fix.observacoes = { ...(fix.observacoes || {}), obs_venda: OBS_ORIGINAL }
await sleep(5000)
console.log('Restaurar:', JSON.stringify((await alterarPedidoOmie(875, fix))?.descricao_status))
await sleep(65000)
const depois: any = await obterEstruturaPedidoOmie(875)
console.log('obs depois:', JSON.stringify(depois?.observacoes?.obs_venda))
console.log('data_previsao:', depois?.cabecalho?.data_previsao, '| etapa:', depois?.cabecalho?.etapa, '| total:', depois?.total_pedido?.valor_total_pedido)
process.exit(0)
