// Seed: módulos avançados da Academia (venda de CRM/IA/automação/mídia)
// Extrai os prompts dollar-quoted da migration 20260729 e insere via REST.
// Uso: node scripts/seed-academia.mjs
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(
  readFileSync(join(__dirname, "..", "..", "arenawolf", ".env.local"), "utf8")
    .replace(/^﻿/, "").split("\n")
    .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })
);
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "");
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Prefer: "return=representation" };

const sql = readFileSync(join(__dirname, "..", "supabase", "migrations", "20260729_academia_novos_prompts.sql"), "utf8");
function prompt(tag) {
  const open = sql.indexOf(`$${tag}$`) + tag.length + 2;
  const close = sql.indexOf(`$${tag}$`, open);
  return sql.slice(open, close).trim();
}

const MODULOS = [
  { ordem: 8, ativo: true, titulo: "Como vender Wolf CRM para PMEs",
    descricao: "Como funciona a PME brasileira, como o dono pensa, como criar relacionamento, como implantar o Wolf CRM, como treinar a equipe do cliente, como gerar adesão real à ferramenta e como aumentar a retenção e expansão da conta.",
    objetivo: "Capacitar o vendedor a transformar PMEs em clientes recorrentes de SaaS, implantando o Wolf CRM com adesão real do time e expansão natural da conta.",
    emoji: "🎯", dificuldade: "Médio", prompt_instrucoes: prompt("CRM") },
  { ordem: 9, ativo: true, titulo: "Vendendo Automação e IA para Empresas",
    descricao: "Como identificar processos repetitivos que doem no caixa do cliente, como quantificar o ROI da automação, como vender para quem tem medo de IA e como conduzir projetos de escopo aberto.",
    objetivo: "Capacitar o vendedor a vender projetos de automação e IA com proposta de valor tangível, escopo claro e ROI calculado junto com o cliente.",
    emoji: "🤖", dificuldade: "Avançado", prompt_instrucoes: prompt("AUTO") },
  { ordem: 10, ativo: true, titulo: "Venda Consultiva: Mídia, Conteúdo e Patrocínio",
    descricao: "Como vender produção audiovisual, pacotes de conteúdo e cotas de patrocínio da Wolf TV — transformando mídia em investimento com retorno para o cliente.",
    objetivo: "Capacitar o vendedor a vender serviços de mídia e patrocínio como investimento de marketing mensurável, não como custo de produção.",
    emoji: "📺", dificuldade: "Médio", prompt_instrucoes: prompt("MIDIA") },
];

for (const m of MODULOS) {
  if (!m.prompt_instrucoes) { console.log(`⚠️  prompt vazio: ${m.titulo}`); continue; }
  const r = await fetch(`${URL_}/rest/v1/modulos_treinamento`, { method: "POST", headers: H, body: JSON.stringify(m) });
  console.log(r.ok ? `✅ ${m.titulo}` : `⚠️  ${m.titulo}: ${r.status} ${(await r.text()).slice(0, 200)}`);
}
