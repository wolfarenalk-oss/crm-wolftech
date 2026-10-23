import { readFileSync } from 'fs'
const { handleMessage } = await import('../src/bot.js')
const img = { mimeType: 'image/png', data: readFileSync('scripts/_cnpj_card.png').toString('base64') }
const sender = '5574999710533'
const turns: [string, boolean][] = [
  ['cadastra o cliente dessa foto', true],
  ['contato Pedro, telefone 31911223344', false],
  ['confirma', false],
]
for (const [text, hasImg] of turns) {
  const t0 = Date.now()
  const r = await handleMessage(sender, text, hasImg ? img : undefined)
  console.log(`\n>>> EU: ${text}\n<<< BOT (${((Date.now()-t0)/1000).toFixed(1)}s): ${r}`)
}
process.exit(0)
