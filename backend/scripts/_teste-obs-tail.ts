import { obterEstruturaPedidoOmie } from '../src/omie/pedidos.js'
const e: any = await obterEstruturaPedidoOmie(875)
console.log('obs keys:', Object.keys(e?.observacoes || {}))
const o = e?.observacoes?.obs_venda || ''
console.log('len:', o.length)
console.log('FIM:', JSON.stringify(o.slice(-100)))
process.exit(0)
