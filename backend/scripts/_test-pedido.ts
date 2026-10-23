import * as db from '../src/database.js'
try {
  const now = new Date()
  const numero = `TESTE-${Date.now().toString().slice(-6)}`
  const p = await db.insertPedido({
    numero, clienteId: 23752, vendedorId: 23,
    itens: [{ produtoId: 154, nomeProduto: 'CAFE TESTE', sku: '', unidade: 'kg', preco: 10, quantidade: 10 }],
    observacoes: 'teste bot', status: 'rascunho',
    dataCriacao: now.toISOString(), totalValor: 100, tipo: 'venda', formaPagamento: '30 dias', tipoFrete: 'CIF',
  } as any)
  console.log('OK:', JSON.stringify({ id: p.id, numero: p.numero }))
} catch (e: any) {
  console.log('ERRO:', e?.message, JSON.stringify(e?.details || e))
}
process.exit(0)
