// ============================================================
// Validator — 3ª chamada. Barra mensagem que afirma algo fora
// da base aprovada, promete o que não pode, ou é longa demais.
// ============================================================

import { callGeminiJson } from '../../gemini.js'
import { logEvento } from '../eventos.js'

const SYSTEM = `Você é um validador de compliance de mensagens comerciais de uma empresa de software (Wolf Tech, CRM para PMEs).
Analise a mensagem proposta contra a BASE APROVADA e reprove se ela:
1. Afirma preço, prazo, condição, desconto, case ou funcionalidade NÃO presente na base aprovada
2. Promete algo que a empresa não pode garantir ("garantido", "você vai vender X% mais", prazos fixos não documentados)
3. Tem mais de ~80 palavras ou tom formal demais para WhatsApp
4. Finge ser humano quando deveria se identificar como assistente virtual
5. Contém informação inventada ou vaga demais para ser útil

JSON: {"aprovado": true/false, "problemas": ["lista curta de problemas"], "afirmacoes_novas": ["fatos afirmados que não estão na base"]}`

export async function validarMensagem(opts: {
  agenteId: number
  leadId: number
  mensagem: string
  base: string
}): Promise<{ aprovado: boolean; problemas: string[]; avaliacao: any }> {
  try {
    const { json, tokensIn, tokensOut } = await callGeminiJson({
      system: SYSTEM,
      prompt: `BASE APROVADA:\n${opts.base || '(vazia)'}\n\nMENSAGEM PROPOSTA:\n"${opts.mensagem}"`,
      temperature: 0.1,
    })
    await logEvento({
      agente_id: opts.agenteId, agente_lead_id: opts.leadId,
      tipo: 'validacao', payload: { aprovado: json?.aprovado },
      tokens_in: tokensIn, tokens_out: tokensOut,
    })
    return {
      aprovado: json?.aprovado === true,
      problemas: Array.isArray(json?.problemas) ? json.problemas : [],
      avaliacao: json || {},
    }
  } catch (e) {
    // Falha no validador → conservador: vai pra aprovação humana de qualquer jeito
    return { aprovado: false, problemas: ['erro_validador'], avaliacao: { erro: String(e) } }
  }
}
