/**
 * Importa os CSVs gerados por extrair-rf-wolf.cjs para a tabela leads_rf
 *
 * Uso: node scripts/importar-leads-wolf.mjs
 * Requer: SUPABASE_SERVICE_KEY no ambiente ou abaixo
 */

const SUPABASE_URL = 'https://wuobcpjzprvbmogvqiqq.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || ''
const DATA_DIR = new URL('../rf-cnpj-data/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const BATCH = 500

import fs from 'fs'
import path from 'path'

if (!SERVICE_KEY) { console.error('Defina SUPABASE_SERVICE_KEY'); process.exit(1) }

function parseCSV(text) {
  const lines = text.replace(/^﻿/, '').split('\n').filter(Boolean)
  const cols = lines[0].split(',')
  return lines.slice(1).map(l => {
    // CSV gerado pelo extrator nao tem campos entre aspas — split simples
    const v = l.split(',')
    const o = {}
    cols.forEach((c, i) => { o[c.trim().toLowerCase()] = (v[i] || '').trim() })
    return o
  })
}

async function insertBatch(rows) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/leads_rf`, {
    method: 'POST',
    headers: {
      apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`,
      'Content-Type': 'application/json', Prefer: 'resolution=ignore-duplicates'
    },
    body: JSON.stringify(rows)
  })
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${(await r.text()).slice(0, 200)}`)
}

const files = fs.readdirSync(DATA_DIR).filter(f => f.startsWith('leads_wolf') && f.endsWith('.csv') && f !== 'leads_wolf.csv')
let total = 0, erros = 0

for (const f of files) {
  const rows = parseCSV(fs.readFileSync(path.join(DATA_DIR, f), 'utf8'))
    .map(r => ({
      cnpj: r.cnpj, cnpj_basico: r.cnpj_basico, razao_social: r.razao_social,
      nome_fantasia: r.nome_fantasia, segmento: r.segmento, cnae: r.cnae,
      estado_sigla: r.estado_sigla, estado: r.estado, municipio: r.municipio,
      logradouro: r.logradouro, bairro: r.bairro, cep: r.cep,
      telefone: r.telefone, email: r.email, socio_nome: r.socio_nome, socio_cpf: r.socio_cpf,
    }))
    .filter(r => r.cnpj)

  console.log(`${f}: ${rows.length} linhas`)
  for (let i = 0; i < rows.length; i += BATCH) {
    try {
      await insertBatch(rows.slice(i, i + BATCH))
      total += rows.slice(i, i + BATCH).length
      process.stdout.write(`\r  inseridos: ${total}`)
    } catch (e) { erros++; console.error(`\n  lote ${i}: ${e.message}`) }
  }
  console.log()
}
console.log(`\nConcluido: ${total} leads processados, ${erros} lotes com erro`)
