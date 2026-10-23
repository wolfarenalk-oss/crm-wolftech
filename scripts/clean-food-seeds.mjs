// Cleanup: remove seeds do mercado antigo (MF Paris/alimentos) e semeia versões Wolf
// Uso: node scripts/clean-food-seeds.mjs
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

async function del(path, label) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { method: "DELETE", headers: H });
  console.log(r.ok ? `🗑  ${label}: removidos` : `⚠️  ${label}: ${r.status} ${(await r.text()).slice(0, 120)}`);
}
async function post(path, rows, label) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { method: "POST", headers: H, body: JSON.stringify(rows) });
  console.log(r.ok ? `✅ ${label}: ${rows.length} inseridos` : `⚠️  ${label}: ${r.status} ${(await r.text()).slice(0, 200)}`);
}

// 1. Produtos alimentícios (maltodextrina seed + categorias antigas)
await del("produtos?or=(categoria.in.(sacaria,okey_lac,varejo_lacteo,cafe),nome.ilike.*MALTODEXTRINA*,nome.ilike.*OKEY*,nome.ilike.*LEITE*)", "produtos alimentícios");

// 2. Perfis de treinamento (personas) — apaga todos e reinsere os Wolf
await del("perfis_treinamento?id=gt.0", "perfis antigos");
await post("perfis_treinamento", [
  { ordem: 0, ativo: true, nome: "João da Silva", negocio: "Clínica Vida Plena", emoji: "🏥", dor: "agenda desorganizada e equipe sem CRM", estilo: "direto, impaciente, foco total em resultado e prazo", prompt_instrucoes: "" },
  { ordem: 1, ativo: true, nome: "Carlos Mendes", negocio: "Agência Nexus Digital", emoji: "📱", dor: "leads entram e esfriam sem follow-up", estilo: "técnico, detalhista, compara ferramentas e integrações", prompt_instrucoes: "" },
  { ordem: 2, ativo: true, nome: "Márcio Ferreira", negocio: "Rede FrioPar Facilities", emoji: "🏢", dor: "processo de compra burocrático e múltiplos aprovadores", estilo: "corporativo, frio, pede proposta formal e SLA garantido", prompt_instrucoes: "" },
  { ordem: 3, ativo: true, nome: "Ana Lima", negocio: "Clínica Estética Belle", emoji: "💆", dor: "clientes exigentes que pedem pacotes personalizados", estilo: "sofisticada, exige excelência, pergunta sobre cases e diferenciais", prompt_instrucoes: "" },
  { ordem: 4, ativo: true, nome: "Roberto Costa", negocio: "Loja de Materiais Costa", emoji: "🛠️", dor: "equipe de vendas sem processo nem funil", estilo: "negociador nato, sempre pede desconto e prazo maior", prompt_instrucoes: "" },
], "perfis Wolf");

// 3. Módulos de treinamento — apaga seeds antigos e reinsere os Wolf
await del("modulos_treinamento?id=gt.0", "módulos antigos");
await post("modulos_treinamento", [
  { ordem: 0, ativo: true, titulo: "Abertura & Conexão", descricao: "Captar atenção nos primeiros 30s e criar rapport", objetivo: "Objetivo: o cliente concorda em ouvir a proposta.", emoji: "📞", dificuldade: "Iniciante", prompt_instrucoes: "" },
  { ordem: 1, ativo: true, titulo: "Qualificação BANT", descricao: "Descobrir orçamento, autoridade, necessidade e timing", objetivo: "Objetivo: entender o perfil completo antes de propor.", emoji: "🔍", dificuldade: "Médio", prompt_instrucoes: "" },
  { ordem: 2, ativo: true, titulo: "Objeção: Preço", descricao: "Lidar com \"está caro\" e \"o concorrente é mais barato\"", objetivo: "Objetivo: reverter objeção de preço e avançar.", emoji: "💸", dificuldade: "Médio", prompt_instrucoes: "" },
  { ordem: 3, ativo: true, titulo: "Objeção: Prazo & Implantação", descricao: "Negociar prazos de pagamento e modalidade de entrega", objetivo: "Objetivo: fechar condições comerciais favoráveis.", emoji: "📅", dificuldade: "Avançado", prompt_instrucoes: "" },
  { ordem: 4, ativo: true, titulo: "Agendamento de Demo", descricao: "Converter interesse em demonstração agendada com follow-up", objetivo: "Objetivo: cliente aceita agendar uma demo com data definida.", emoji: "💻", dificuldade: "Médio", prompt_instrucoes: "" },
  { ordem: 5, ativo: true, titulo: "Fechamento & Próximo Passo", descricao: "Propor ação concreta sem ser agressivo", objetivo: "Objetivo: cliente confirma pedido ou agenda próxima etapa.", emoji: "🤝", dificuldade: "Avançado", prompt_instrucoes: "" },
  { ordem: 6, ativo: true, titulo: "Pós-Venda & Fidelização", descricao: "Garantir satisfação e abrir oportunidade de expansão da conta", objetivo: "Objetivo: cliente satisfeito e novo ciclo agendado.", emoji: "🌟", dificuldade: "Médio", prompt_instrucoes: "" },
  { ordem: 7, ativo: true, titulo: "Roleplay Livre", descricao: "Simule uma call completa do zero ao fechamento", objetivo: "Objetivo: conduzir toda a jornada comercial.", emoji: "🎯", dificuldade: "Avançado", prompt_instrucoes: "" },
], "módulos Wolf");

// 4. Contexto de IA com dados da MF Paris
await del("ia_contexto?or=(conteudo.ilike.*MF%20Paris*,conteudo.ilike.*panifica*,titulo.ilike.*Paris*,titulo.ilike.*Produtos*)", "ia_contexto MF Paris");

console.log("\nLimpeza concluída.");
