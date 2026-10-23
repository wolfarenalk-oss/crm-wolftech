import { generateBackupDump } from '../src/backup.js'
import { gzipSync } from 'node:zlib'
const dump = await generateBackupDump()
const raw = Buffer.byteLength(dump.json, 'utf-8')
const gz = gzipSync(dump.json)
console.log(`raw: ${(raw/1024/1024).toFixed(1)}MB | gzip: ${(gz.length/1024/1024).toFixed(1)}MB | tabelas: ${dump.tables} | linhas: ${dump.rows} | puladas: ${dump.skipped.join(',') || 'nenhuma'}`)
process.exit(0)
