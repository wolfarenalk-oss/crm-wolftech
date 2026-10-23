import { obterEstruturaPedidoOmie, alterarPedidoOmie } from '../src/omie/pedidos.js'
const pedidoId = 875
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

const antes: any = await obterEstruturaPedidoOmie(pedidoId)
const dataOriginal = antes?.cabecalho?.data_previsao
console.log('data_previsao antes:', dataOriginal)

const nova = dataOriginal === '05/11/2026' ? '06/11/2026' : '05/11/2026'
const editada = JSON.parse(JSON.stringify(antes))
editada.cabecalho.data_previsao = nova

await sleep(3000)
console.log('Alterar:', JSON.stringify((await alterarPedidoOmie(pedidoId, editada))?.descricao_status))
await sleep(65000)
const depois: any = await obterEstruturaPedidoOmie(pedidoId)
console.log('data_previsao depois:', depois?.cabecalho?.data_previsao, depois?.cabecalho?.data_previsao === nova ? '✅ APLICADO' : '❌ não aplicado')

await sleep(3000)
await alterarPedidoOmie(pedidoId, antes)
await sleep(65000)
const rev: any = await obterEstruturaPedidoOmie(pedidoId)
console.log('revertido:', rev?.cabecalho?.data_previsao === dataOriginal ? '✅' : `⚠️ ficou ${rev?.cabecalho?.data_previsao}`)
process.exit(0)
