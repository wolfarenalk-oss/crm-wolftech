// Teste REAL: altera obs_venda do pedido no Omie, confere, e reverte.
import { obterEstruturaPedidoOmie, alterarPedidoOmie } from '../src/omie/pedidos.js'

const pedidoId = Number(process.argv[2]) || 875
const MARCA = ' [teste-parametros]'

const antes = await obterEstruturaPedidoOmie(pedidoId)
const obsOriginal = antes?.observacoes?.obs_venda || ''
console.log('Obs antes:', JSON.stringify(obsOriginal).slice(0, 120))

const editada = JSON.parse(JSON.stringify(antes))
editada.observacoes = { ...(editada.observacoes || {}), obs_venda: obsOriginal + MARCA }

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
await sleep(2500)
const resp = await alterarPedidoOmie(pedidoId, editada)
console.log('Alterar:', JSON.stringify(resp?.descricao_status || resp))

await sleep(65000)
const depois = await obterEstruturaPedidoOmie(pedidoId)
const obsDepois = depois?.observacoes?.obs_venda || ''
console.log('Obs depois FIM:', JSON.stringify(obsDepois.slice(-60)))
console.log(obsDepois.includes(MARCA) ? '✅ EDIÇÃO APLICADA no Omie' : '❌ edição não aplicada')

// Reverte
await sleep(5000)
const respRev = await alterarPedidoOmie(pedidoId, antes)
console.log('Reverter:', JSON.stringify(respRev?.descricao_status || respRev))
await sleep(65000)
const revertido = await obterEstruturaPedidoOmie(pedidoId)
console.log((revertido?.observacoes?.obs_venda || '') === obsOriginal ? '✅ Revertido com sucesso' : '⚠️ reversão divergente — verificar obs do pedido')
process.exit(0)
