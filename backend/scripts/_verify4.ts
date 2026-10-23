import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('pedidos').select('id, numero, cliente_id, vendedor_id, status, tipo, forma_pagamento, tipo_frete, total_valor').eq('cliente_id', 23752)
console.log(JSON.stringify(data, null, 1))
const { data: itens } = await supabase.from('itens_pedido').select('pedido_id, nome_produto, quantidade, preco').in('pedido_id', (data||[]).map(p=>p.id))
console.log('itens:', JSON.stringify(itens))
process.exit(0)
