import zipfile, sys, time, io, csv
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

ZIPS = 'C:/Users/Rogério/Desktop/IA agent/cnpj_dados/zips/'
OUT = 'C:/Users/Rogério/Desktop/arena wolf/wolf-crm/scripts/razao_map.csv'

# 1) carregar cnpj_basicos que precisam (via API REST supabase, mais confiavel)
import psycopg2
conn = psycopg2.connect('postgresql://postgres:Dammiit%24a123@db.zoeprrgkgdkukaxhcppb.supabase.co:5432/postgres', connect_timeout=10)
cur = conn.cursor()
cur.execute("SELECT DISTINCT cnpj_basico FROM leads_rf WHERE razao_social IS NULL OR btrim(razao_social)=''")
need = set(str(r[0]).strip() for r in cur.fetchall() if r[0])
conn.close()
print(f'cnpj_basicos precisando: {len(need)}', flush=True)

# 2) varrer zips em modo binario (rapido) - latin1 e single-byte, digitos sao ascii
found = {}
t0 = time.time()
probe = set(need)  # copia
for i in range(10):
    path = f'{ZIPS}Empresas{i}.zip'
    try:
        z = zipfile.ZipFile(path)
    except Exception as e:
        print(f'zip {i} erro: {e}', flush=True); continue
    name = z.namelist()[0]
    count = 0
    hits = 0
    with z.open(name, 'r') as fb:
        # leitura binaria em blocos, montando linhas manualmente
        buf = b''
        while True:
            chunk = fb.read(4 * 1024 * 1024)
            if not chunk and not buf: break
            buf += chunk
            lines = buf.split(b'\n')
            buf = lines.pop()  # ultimo pedaco incompleto
            for raw in lines:
                count += 1
                # formato: "12345678";"RAZAO";...
                if len(raw) < 14 or raw[0:1] != b'"': continue
                cb = raw[1:9]
                try:
                    cbs = cb.decode('ascii')
                except: continue
                if cbs in need and cbs not in found:
                    # extrair segundo campo
                    rest = raw[11:]  # pula "12345678";"
                    end = rest.find(b'";')
                    if end == -1: end = len(rest)
                    rz = rest[1:end] if rest[:1] == b'"' else rest[:end]
                    try:
                        rz = rz.decode('latin1').strip().strip('"')
                    except:
                        rz = ''
                    if rz:
                        found[cbs] = rz
                        hits += 1
            if not chunk: break
    print(f'zip {i}: {count} linhas, +{hits} hits, acumulado {len(found)} ({time.time()-t0:.0f}s)', flush=True)
    if len(found) >= len(need):
        print('tudo encontrado!', flush=True); break

print(f'TOTAL mapeado: {len(found)} de {len(need)}', flush=True)

# 3) salvar mapa local (seguranca) 
with open(OUT, 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f)
    for cb, rz in found.items():
        w.writerow([cb, rz.replace('\x00', '')])
print(f'mapa salvo em {OUT} — agora rode a etapa de update', flush=True)
print('SCAN_CONCLUIDO', flush=True)
