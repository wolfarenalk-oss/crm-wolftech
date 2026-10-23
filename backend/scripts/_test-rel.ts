const { handleMessage } = await import('../src/bot.js')
const sender = process.argv[2] || '5574999710533'
const sendDoc = async () => ({ success: true })
for (const text of process.argv.slice(3)) {
  const t0 = Date.now()
  const r = await handleMessage(sender, text, undefined, sendDoc)
  console.log(`\n>>> EU: ${text}\n<<< BOT (${((Date.now()-t0)/1000).toFixed(1)}s): ${r}`)
}
process.exit(0)
