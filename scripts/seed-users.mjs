// Cria usuários iniciais do Wolf CRM (auth + vendedores) — sem deps externas
// Uso: node scripts/seed-users.mjs  (lê keys de ../arenawolf/.env.local ou env)
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));

function envFromFile(path) {
  try {
    return Object.fromEntries(
      readFileSync(path, "utf8")
        .replace(/^﻿/, "")
        .split("\n")
        .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
        .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })
    );
  } catch { return {}; }
}

const fileEnv = envFromFile(join(__dirname, "..", "..", "arenawolf", ".env.local"));
const URL_ = (process.env.SUPABASE_URL || fileEnv.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || fileEnv.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) { console.error("Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY"); process.exit(1); }

const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" };

const USERS = [
  { email: "rogerio@arenawolf.com", nome: "Rogério Reis", cargo: "gerente", password: "wolf2026" },
  { email: "luan@arenawolf.com", nome: "Luan", cargo: "gerente", password: "12345678" },
];

for (const u of USERS) {
  let authId = null;
  const res = await fetch(`${URL_}/auth/v1/admin/users`, {
    method: "POST", headers: H,
    body: JSON.stringify({ email: u.email, password: u.password, email_confirm: true }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok) {
    authId = body.id;
  } else {
    // já existe? busca por email
    const list = await (await fetch(`${URL_}/auth/v1/admin/users?per_page=100`, { headers: H })).json();
    authId = (list.users || []).find((x) => x.email === u.email)?.id;
    if (!authId) { console.error(`${u.email}:`, body.msg || body.message || res.status); continue; }
  }

  const v = await fetch(`${URL_}/rest/v1/vendedores?on_conflict=email`, {
    method: "POST", headers: { ...H, Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ nome: u.nome, email: u.email, cargo: u.cargo, auth_id: authId, ativo: true }),
  });
  const vb = await v.text();
  console.log(v.ok ? `${u.email} ok (${u.cargo})` : `${u.email}: ERRO ${vb.slice(0, 200)}`);
}
