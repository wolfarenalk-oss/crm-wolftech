const { handleMessage } = await import('../src/bot.js')
const sender = '5574999710533'
const sendDoc = async (doc: { url: string; mimetype: string; fileName: string; caption?: string }) => {
  console.log(`   📄 [sendDocument] ${doc.fileName} (${doc.mimetype}) caption="${doc.caption}" url=${doc.url.slice(0, 90)}...`)
  return { success: true }
}
const turns = process.argv.slice(2)
for (const text of turns) {
  const t0 = Date.now()
  const r = await handleMessage(sender, text, undefined, sendDoc)
  console.log(`\n>>> EU: ${text}\n<<< BOT (${((Date.now()-t0)/1000).toFixed(1)}s): ${r}`)
}
process.exit(0)
