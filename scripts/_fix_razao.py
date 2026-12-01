import zipfile, sys, time, io
import psycopg2
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

ZIPS='C:/Users/Rogério/Desktop/IA agent/cnpj_dados/zips/'
conn=psycopg2.connect('postgresql://postgres:Dammiit%24a123@db.zoeprrgkgdkukaxhcppb.supabase.co:5432/postgres')
conn.autocommit=True
cur=conn.cursor()

# 1) distinct cnpj_basico que precisam de razao
cur.execute("SELECT DISTINCT cnpj_basico FROM leads_rf WHERE razao_social IS NULL OR btrim(razao_social)=''")
need=set(r[0] for r in cur.fetchall() if r[0])
print(f'cnpj_basicos precisando de razao: {len(need)}', flush=True)

# 2) varrer os 10 zips de empresas
found={}
t0=time.time()
for i in range(10):
    path=f'{ZIPS}Empresas{i}.zip'
    try: z=zipfile.ZipFile(path)
    except Exception as e:
        print(f'zip {i} erro: {e}', flush=True); continue
    name=z.namelist()[0]
    count=0
    with z.open(name) as fb:
        text=io.TextIOWrapper(fb, encoding='latin1', errors='replace')
        for line in text:
            # formato: "cnpj";"razao";...
            cb=line[1:9]
            if cb in need and cb not in found:
                end=line.find('";"', 10)
                rz=line[11:end] if end!=-1 else ''
                if rz: found[cb]=rz
            count+=1
    print(f'zip {i}: {count} linhas, acumulado {len(found)} razões ({time.time()-t0:.0f}s)', flush=True)
    if len(found)>=len(need): print('tudo encontrado, parando'); break

print(f'TOTAL mapeado: {len(found)} de {len(need)}', flush=True)

# 3) gravar via tabela temporaria + update join
cur.execute('CREATE TEMP TABLE IF NOT EXISTS razao_fix (cnpj_basico text PRIMARY KEY, razao_social text) ON COMMIT DROP')
conn2=psycopg2.connect('postgresql://postgres:Dammiit%24a123@db.zoeprrgkgdkukaxhcppb.supabase.co:5432/postgres')
cur2=conn2.cursor()
cur2.execute('CREATE TEMP TABLE razao_fix (cnpj_basico text PRIMARY KEY, razao_social text)')
batch=[]
for cb,rz in found.items():
    batch.append((cb, rz.replace('\x00','')))
    if len(batch)>=5000:
        cur2.executemany('INSERT INTO razao_fix VALUES (%s,%s) ON CONFLICT DO NOTHING', batch)
        conn2.commit(); batch=[]
if batch:
    cur2.executemany('INSERT INTO razao_fix VALUES (%s,%s) ON CONFLICT DO NOTHING', batch)
    conn2.commit()
print('temp table carregada, aplicando UPDATE...', flush=True)
cur2.execute('''UPDATE leads_rf l SET razao_social = r.razao_social
  FROM razao_fix r
  WHERE l.cnpj_basico = r.cnpj_basico AND (l.razao_social IS NULL OR btrim(l.razao_social)='')''')
print(f'linhas atualizadas: {cur2.rowcount}', flush=True)
conn2.commit()
# 4) complemento: onde razao continuar vazia mas houver nome_fantasia, copiar fantasia
cur2.execute('''UPDATE leads_rf SET razao_social = nome_fantasia
  WHERE (razao_social IS NULL OR btrim(razao_social)='') AND nome_fantasia IS NOT NULL AND btrim(nome_fantasia)<>'' ''')
print(f'complementadas via nome_fantasia: {cur2.rowcount}', flush=True)
conn2.commit()
cur2.execute("SELECT count(*) FROM leads_rf WHERE razao_social IS NULL OR btrim(razao_social)=''")
print(f'RESTANTES sem nome: {cur2.fetchone()[0]}', flush=True)
conn2.close(); conn.close()
print('CONCLUIDO', flush=True)
