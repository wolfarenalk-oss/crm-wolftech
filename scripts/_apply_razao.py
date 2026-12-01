import psycopg2, csv, io, time, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
t0 = time.time()
conn = psycopg2.connect('postgresql://postgres:Dammiit%24a123@db.zoeprrgkgdkukaxhcppb.supabase.co:5432/postgres', connect_timeout=10)
cur = conn.cursor()
cur.execute('CREATE TEMP TABLE razao_fix (cnpj_basico text PRIMARY KEY, razao_social text)')
with open('scripts/razao_map.csv', encoding='utf-8') as f:
    rows = [(r[0], r[1]) for r in csv.reader(f) if len(r) >= 2]
print(f'carregando {len(rows)} no temp table...', flush=True)
buf = io.StringIO()
for cb, rz in rows:
    rz = rz.replace(chr(92), chr(92)+chr(92)).replace('\t', ' ').replace('\n', ' ')
    buf.write(cb + '\t' + rz + '\n')
buf.seek(0)
cur.copy_expert('COPY razao_fix FROM STDIN', buf)
conn.commit()
print(f'copiado em {time.time()-t0:.0f}s, aplicando UPDATE...', flush=True)
cur.execute('''UPDATE leads_rf l SET razao_social = r.razao_social
  FROM razao_fix r
  WHERE l.cnpj_basico = r.cnpj_basico AND (l.razao_social IS NULL OR btrim(l.razao_social)='')''')
print(f'linhas atualizadas: {cur.rowcount}', flush=True)
conn.commit()
cur.execute('''UPDATE leads_rf SET razao_social = nome_fantasia
  WHERE (razao_social IS NULL OR btrim(razao_social)='') AND nome_fantasia IS NOT NULL AND btrim(nome_fantasia)<>'' ''')
print(f'complementadas via nome_fantasia: {cur.rowcount}', flush=True)
conn.commit()
cur.execute("SELECT count(*) FROM leads_rf WHERE razao_social IS NULL OR btrim(razao_social)=''")
print(f'RESTANTES sem nome: {cur.fetchone()[0]}', flush=True)
conn.close()
print(f'UPDATE_CONCLUIDO em {time.time()-t0:.0f}s', flush=True)
