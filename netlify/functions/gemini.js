// Cadeia de fallback: lite PRIMEIRO — é o mais rápido e estável, e a
// function tem limite de ~10s (tentar modelos sobrecarregados antes
// estourava o tempo). Se falhar, escala para os mais fortes.
const MODELOS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash']

async function chamarModelo(modelo, apiKey, contents) {
  const ctrl = new AbortController()
  const timeout = setTimeout(() => ctrl.abort(), 8000)  // trava por modelo
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048,   // chat de roleplay/assistente não precisa de 8k — mais rápido
          },
        }),
        signal: ctrl.signal,
      }
    )
    const data = await response.json()
    return { ok: response.ok && !!data.candidates, data, status: response.status }
  } finally {
    clearTimeout(timeout)
  }
}

exports.handler = async (event, context) => {
  // API Key segura via environment variables
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY

  if (!GEMINI_API_KEY) {
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, error: 'GEMINI_API_KEY não configurada' })
    }
  }

  try {
    const { messages, systemInstruction } = JSON.parse(event.body)

    const contents = [
      { role: 'user', parts: [{ text: systemInstruction }] },
      { role: 'model', parts: [{ text: 'Entendido, tenho acesso a todos os dados do CRM. Vou responder de forma direta e natural.' }] },
      ...messages.map(m => {
        const parts = []
        if (m.attachments && m.attachments.length > 0) {
          for (const att of m.attachments) {
            parts.push({ inline_data: { mime_type: att.mimeType, data: att.data } })
          }
        }
        if (m.content) {
          parts.push({ text: m.content })
        }
        return {
          role: m.role === 'assistant' ? 'model' : 'user',
          parts,
        }
      })
    ]

    let lastErr = 'sem resposta'
    for (const modelo of MODELOS) {
      try {
        const r = await chamarModelo(modelo, GEMINI_API_KEY, contents)
        if (r.ok) {
          const result = r.data.candidates?.[0]?.content?.parts?.[0]?.text || 'Sem resposta da IA.'
          return {
            statusCode: 200,
            body: JSON.stringify({ success: true, response: result, model: modelo })
          }
        }
        lastErr = r.data.error?.message || `HTTP ${r.status}`
        // 429/500+ = transitório ou cota: tenta próximo modelo. 4xx de request: idem.
      } catch (e) {
        lastErr = e.message
      }
    }

    return { statusCode: 500, body: JSON.stringify({ success: false, error: `Todos os modelos falharam. Último erro: ${lastErr}` }) }
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ success: false, error: error.message })
    }
  }
}
