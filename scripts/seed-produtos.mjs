// Seed: catálogo de serviços da Wolf Tech na tabela produtos
// Uso: node scripts/seed-produtos.mjs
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
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" };

const PRODUTOS = [
  { nome: "Sistema de Gestão p/ Arenas e Lan Houses", descricao: "Reserva de máquinas, créditos, loja, ranking, agente de bloqueio de tela.", categoria: "saas", preco: 300, unidade: "mês", marca: "Wolf Tech" },
  { nome: "Wolf CRM — CRM Comercial c/ IA e WhatsApp", descricao: "Funil, cadências, automação, bot WhatsApp e assistente IA de vendas.", categoria: "saas", preco: 297, unidade: "usuário/mês", marca: "Wolf Tech" },
  { nome: "Automação Comercial e de Marketing c/ IA", descricao: "Prospecção, follow-up, atendimento e relatórios automatizados.", categoria: "projeto", preco: 60000, unidade: "projeto", marca: "Wolf Tech" },
  { nome: "Agente de IA Customizado (fine-tuning)", descricao: "IA treinada no contexto do cliente para atendimento, vendas e SAC.", categoria: "projeto", preco: 70000, unidade: "projeto", marca: "Wolf Tech" },
  { nome: "Desenvolvimento de Software sob Demanda", descricao: "Sistemas web, integrações, dashboards e apps internos.", categoria: "projeto", preco: 0, unidade: "projeto", marca: "Wolf Tech" },
  { nome: "Pacote Mensal de Conteúdo p/ Redes", descricao: "Vídeo e foto recorrentes para Instagram, TikTok e YouTube.", categoria: "recorrente", preco: 5000, unidade: "mês", marca: "Wolf Audiovisual" },
  { nome: "Vídeo Institucional e Comercial", descricao: "Apresentação de empresa, produto, case ou campanha.", categoria: "projeto", preco: 8000, unidade: "projeto", marca: "Wolf Audiovisual" },
  { nome: "Cobertura Audiovisual de Eventos", descricao: "Eventos corporativos, campeonatos, lançamentos e ativações.", categoria: "projeto", preco: 5000, unidade: "evento", marca: "Wolf Audiovisual" },
  { nome: "Cota de Patrocínio Wolf TV", descricao: "Vinheta, menções e logo em lives e podcast — audiência gamer de BH.", categoria: "midia", preco: 2000, unidade: "mês", marca: "Wolf TV" },
  { nome: "Mídia em Campeonatos e Lives", descricao: "Ativação de marca em transmissões ao vivo e torneios.", categoria: "midia", preco: 2000, unidade: "evento", marca: "Wolf TV" },
  { nome: "Academia de Vendas p/ Equipes", descricao: "Onboarding, roleplay com IA e playbook comercial para times B2B.", categoria: "treinamento", preco: 10000, unidade: "turma", marca: "Wolf Academy" },
  { nome: "Onboarding Comercial como Serviço", descricao: "Ramp-up de novos vendedores com avaliação prática via roleplay IA.", categoria: "treinamento", preco: 1500, unidade: "pessoa", marca: "Wolf Academy" },
  { nome: "Evento Corporativo na Arena", descricao: "Team building e confraternização com estrutura gamer completa.", categoria: "evento", preco: 5000, unidade: "evento", marca: "Wolf Arena" },
  { nome: "Campeonato c/ Marca Patrocinadora", descricao: "Torneio com premiação e transmissão ao vivo sob a marca do cliente.", categoria: "evento", preco: 10000, unidade: "edição", marca: "Wolf Arena" },
];

const res = await fetch(`${URL_}/rest/v1/produtos`, {
  method: "POST", headers: H, body: JSON.stringify(PRODUTOS.map((p) => ({ ...p, ativo: true }))),
});
const body = await res.text();
console.log(res.ok ? `✅ ${PRODUTOS.length} serviços inseridos` : `ERRO ${res.status}: ${body.slice(0, 300)}`);
