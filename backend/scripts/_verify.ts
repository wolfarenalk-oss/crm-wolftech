import { supabase } from '../src/supabase.js'
const { data: ped } = await supabase.from('pedidos').select('id, numero, cliente_id, vendedor_id, status, tipo, forma_pagamento, tipo_frete, total_valor').eq('cliente_id', 23752)
console.log('pedidos cliente 23752:', JSON.stringify(ped, null, 1))
const { data: cli } = await supabase.from('clientes').select('id, razao_social, cnpj, contato_nome, contato_telefone, etapa, vendedor_id').eq('id', 23752).single()
console.log('cliente:', JSON.stringify(cli))
const { data: itens } = await supabase.from('itens_pedido').select('pedido_id, nome_produto, quantidade, preco').in('pedido_id', (ped||[]).map(p=>p.id))
console.log('itens:', JSON.stringify(itens))
process.exit(0)
