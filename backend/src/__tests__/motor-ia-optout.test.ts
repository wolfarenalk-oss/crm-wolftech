import { describe, it, expect } from 'vitest'
import { detectarOptOut } from '../agente/optout.js'

// Bateria: 15+ variações com erros, sem acento, caps (critério de aceite)
const OPTOUTS = [
  'PARA',
  'para',
  'Pare de me mandar mensagem',
  'me tira da lista',
  'ME TIRA DA LISTA',
  'me tira dessa lista por favor',
  'não tenho interesse',
  'nao tenho interesse',
  'NAO TENHO INTERESSE',
  'sem interesse',
  'não me interessa',
  'não quero mais receber mensagens',
  'nao quero mais contato',
  'para de mandar mensagem',
  'para de me incomodar',
  'pare de me ligar',
  'não me mande mais mensagens',
  'nunca mais me mande mensagem',
  'me deixa em paz',
  'descadastrar',
  'quero me descadastrar',
  'cancela meu cadastro',
  'número errado',
  'vou denunciar isso como spam',
  'vou te bloquear',
  'chega',
  'sai',
]

const NAO_OPTOUTS = [
  'olá, tudo bem?',
  'quanto custa?',
  'me manda mais informações',
  'interessante, mas agora não posso conversar',
  'pode me ligar amanhã?',
  'não entendi, o que vocês fazem?',
  'quem é?',
  'vou pensar e te retorno',
  'não tenho tempo agora, pode chamar depois',
]

describe('detectarOptOut — regra inviolável 2', () => {
  it.each(OPTOUTS)('detecta opt-out: "%s"', (msg) => {
    const r = detectarOptOut(msg)
    expect(r.optOut).toBe(true)
    expect(r.gatilho).toBeTruthy()
  })

  it.each(NAO_OPTOUTS)('NÃO detecta como opt-out: "%s"', (msg) => {
    expect(detectarOptOut(msg).optOut).toBe(false)
  })

  it('string vazia não é opt-out', () => {
    expect(detectarOptOut('').optOut).toBe(false)
    expect(detectarOptOut('   ').optOut).toBe(false)
  })
})
