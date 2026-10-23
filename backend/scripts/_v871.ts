import { supabase } from '../src/supabase.js'
const { data } = await supabase.from('pedidos').select('id, numero, status, tipo, forma_pagamento, tipo_frete, total_valor').ilike('numero', '2026-1020-1942%')
console.log(JSON.stringify(data))
const { data: itens } = await supabase.from('itens_pedido').select('nome_produto, quantidade, preco').eq('pedido_id', (data||[])[0]?.id ?? -1)
console.log('itens:', JSON.stringify(itens))
process.exit(0)
