// Descobre o método correto de alteração de pedido no Omie e faz round-trip no-op.
import { supabase } from '../src/supabase.js'
import { omieCall, getOmieCredentials } from '../src/omie/client.js'
import { obterEstruturaPedidoOmie } from '../src/omie/pedidos.js'

const pedidoId = Number(process.argv[2]) || 875
const creds = await getOmieCredentials()
if (!creds) { console.error('sem credenciais'); process.exit(1) }

const { data: pedido } = await supabase.from('pedidos').select('omie_codigo').eq('id', pedidoId).single()
const omieCodigo = parseInt(pedido.omie_codigo, 10)

const estrutura = await obterEstruturaPedidoOmie(pedidoId)
const body: any = { ...estrutura }
delete body.infoCadastro
delete body.total_pedido
body.cabecalho = { ...body.cabecalho, codigo_pedido: omieCodigo }
delete body.cabecalho.numero_pedido

const tentativas: Array<[string, string]> = [
  ['/produtos/pedido/', 'AlterarPedidoVenda'],
]

for (const [endpoint, call] of tentativas) {
  try {
    console.log(`\n→ ${endpoint} ${call}`)
    const resp = await omieCall<any>(endpoint, call, [body], { skipCache: true, credentials: creds })
    console.log('RESPOSTA:', JSON.stringify(resp)?.slice(0, 400))
    if (resp?.status === 'error') {
      console.log('❌ não existe / rejeitado')
      continue
    }
    console.log('✅ MÉTODO FUNCIONA:', call)
    break
  } catch (err: any) {
    console.log('❌', err?.message?.slice(0, 200))
  }
}
process.exit(0)
