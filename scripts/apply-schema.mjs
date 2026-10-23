// Aplica schema do CRM num projeto Supabase novo via Management API
// Uso: SUPABASE_ACCESS_TOKEN=xxx PROJECT_REF=yyy node scripts/apply-schema.mjs
import { readFileSync, readdirSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
const REF = process.env.PROJECT_REF;
if (!TOKEN || !REF) { console.error("Defina SUPABASE_ACCESS_TOKEN e PROJECT_REF"); process.exit(1); }

const migDir = join(root, "supabase", "migrations");
const mig2Dir = join(root, "supabase_migrations");

// Ordem: (1) schemas base 20260619_*, (2) demais migrations por nome, (3) dir secundário, (4) soltos
const allMig = readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort();
const base = allMig.filter((f) => f.startsWith("20260619_"));
const rest = allMig.filter((f) => !f.startsWith("20260619_"));
const extra = readdirSync(mig2Dir).filter((f) => f.endsWith(".sql")).sort();

const files = [
  ...base.map((f) => join(migDir, f)),
  join(root, "supabase", "bot_config_table.sql"),
  ...rest.map((f) => join(migDir, f)),
  ...extra.map((f) => join(mig2Dir, f)),
  join(root, "supabase_migration_clientes_v2.sql"),
  join(root, "supabase_migration_interacoes_tipo_nota.sql"),
  join(root, "supabase", "rls_per_vendedor.sql"),
];

function idempotentize(sql) {
  return sql
    .replace(/CREATE EXTENSION (?!IF NOT EXISTS)/gi, "CREATE EXTENSION IF NOT EXISTS ")
    .replace(/CREATE (UNIQUE )?INDEX (?!IF NOT EXISTS)/gi, "CREATE $1INDEX IF NOT EXISTS ")
    .replace(/CREATE POLICY ("[^"]+"|\w+) ON (public\.\w+|\w+)/gi,
      'DROP POLICY IF EXISTS $1 ON $2;\nCREATE POLICY $1 ON $2')
    .replace(/ADD COLUMN (?!IF NOT EXISTS)/gi, "ADD COLUMN IF NOT EXISTS ")
    .replace(/^ALTER PUBLICATION (\w+) ADD TABLE (?:public\.)?(\w+);?$/gim,
      (_m, pub, tbl) => `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = '${pub}' AND tablename = '${tbl}') THEN ALTER PUBLICATION ${pub} ADD TABLE public.${tbl}; END IF; END $$;`);
}

const failures = [];
for (const file of files) {
  const name = file.split(/[\\/]/).pop();
  const sql = idempotentize(readFileSync(file, "utf8"));
  process.stdout.write(`Aplicando ${name}... `);
  const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: sql }),
  });
  const body = await res.text();
  if (!res.ok) {
    console.log("ERRO");
    failures.push({ name, status: res.status, error: body.slice(0, 400) });
  } else {
    console.log("ok");
  }
}

console.log(`\n=== ${files.length - failures.length}/${files.length} arquivos aplicados ===`);
if (failures.length) {
  console.log("\nFALHAS:");
  for (const f of failures) console.log(`\n--- ${f.name} (HTTP ${f.status})\n${f.error}`);
  process.exit(2);
}
