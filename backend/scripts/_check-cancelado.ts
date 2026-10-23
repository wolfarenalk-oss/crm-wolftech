import { supabase } from '../src/supabase.js'
import { omieCall, getOmieCredentials } from '../src/omie/client.js'

const { data: ped } = await supabase
  .from('pedidos')
  .select('id, numero, status, omie_codigo, omie_numero, omie_status')
  .eq('omie_numero', '12116')
  .maybeSingle()
console.log('CRM:', JSON.stringify(ped))
if (!ped) {
  const { data: list } = await supabase.from('pedidos').select('id, numero, status, omie_numero, omie_status').ilike('omie_numero', '%12116%')
  console.log('busca:', JSON.stringify(list))
  process.exit(0)
}
const creds = await getOmieCredentials()
const r: any = await omieCall('/produtos/pedido/', 'ConsultarPedido', [{ codigo_pedido: Number(ped.omie_codigo) }], { credentials: creds!, skipCache: true })
const p = r?.pedido_venda_produto || r
console.log('etapa:', p?.cabecalho?.etapa)
console.log('infoCadastro:', JSON.stringify(p?.infoCadastro))
process.exit(0)
