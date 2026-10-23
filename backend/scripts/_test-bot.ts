import { handleMessage } from '../src/bot.js'

const NUMERO = '5574999710533' // Antônio Ferreira (vendedor)
const msgs = process.argv.slice(2)

for (const m of msgs) {
  console.log(`\n>>> EU: ${m}`)
  try {
    const t = Date.now()
    const r = await handleMessage(NUMERO, m)
    console.log(`<<< BOT (${((Date.now()-t)/1000).toFixed(1)}s): ${r}`)
  } catch (e: any) {
    console.log(`<<< ERRO: ${e?.message}`)
  }
}
process.exit(0)
