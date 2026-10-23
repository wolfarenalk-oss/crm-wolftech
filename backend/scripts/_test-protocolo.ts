import { createProtocolo, listProtocolos, updateProtocolo, withSla } from '../src/protocolos.js'
import { supabase } from '../src/supabase.js'

const p = await createProtocolo({ titulo: '[TESTE] funil travando', descricao: 'card não arrasta', severidade: 'critico', vendedorId: 23, autorNome: 'Antônio Teste' })
console.log('criado:', p.numero, p.status, p.severidade)

const list = await listProtocolos({ gerente: true })
console.log('total protocolos (gerente):', list.length)
const listVend = await listProtocolos({ gerente: false, vendedorId: 23 })
console.log('protocolos do vendedor 23:', listVend.length)
const listOutro = await listProtocolos({ gerente: false, vendedorId: 99 })
console.log('protocolos do vendedor 99:', listOutro.length)

const upd = await updateProtocolo(p.numero, { status: 'em_atendimento' })
console.log('em_atendimento:', upd?.status, 'atendidoEm:', !!upd?.atendidoEm)
const upd2 = await updateProtocolo(p.numero, { status: 'resolvido', resposta: 'Corrigido no commit X' })
console.log('resolvido:', upd2?.status, 'resposta:', upd2?.resposta)
console.log('sla:', JSON.stringify(withSla(upd2!)))

// limpeza
await supabase.from('whatsapp_session').delete().like('key', `protocolo:${p.numero}`)
await supabase.from('whatsapp_session').delete().eq('key', 'protocolo:seq')
console.log('teste removido')
process.exit(0)
