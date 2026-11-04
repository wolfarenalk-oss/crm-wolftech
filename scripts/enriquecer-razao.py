#!/usr/bin/env python3
# Enriquece leads_rf com RAZAO_SOCIAL a partir dos arquivos Empresas da RF
# Baixa Empresas{i}.zip um por vez, mapeia cnpj_basico -> razao_social,
# depois faz upsert no leads_rf por cnpj (merge-duplicates).
import urllib.request, zipfile, io, os, sys, json, time
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

BASE = 'https://dados-abertos-rf-cnpj.casadosdados.com.br/arquivos/2026-04-12/'
DIR = os.path.join(os.path.dirname(__file__), '..', 'rf-cnpj-data')
SUPA = os.environ.get('SUPABASE_URL', 'https://wuobcpjzprvbmogvqiqq.supabase.co')
SKEY = os.environ.get('SUPABASE_SERVICE_KEY', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind1b2JjcGp6cHJ2Ym1vZ3ZxaXFxIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MjU0NDczMywiZXhwIjoyMTA4MTIwNzMzfQ.r4NGsfJedeLx71VSsQMgof7oksWNLh2ndYTEHAeEFO8')
HEADERS = {'apikey': SKEY, 'Authorization': 'Bearer ' + SKEY}

def log(m): print(f"[{time.strftime('%H:%M:%S')}] {m}", flush=True)

def download(url, dest):
    if os.path.exists(dest): return
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=60) as r, open(dest + '.tmp', 'wb') as f:
        done = 0; t0 = time.time()
        while True:
            c = r.read(1 << 20)
            if not c: break
            f.write(c); done += len(c)
            if time.time() - t0 > 5:
                t0 = time.time(); print(f"\r    {done/1e6:.0f} MB", end='', flush=True)
    print(); os.rename(dest + '.tmp', dest)
    log(f"  {os.path.basename(dest)} ({done/1e6:.0f} MB)")

def supa_req(path, method='GET', body=None, prefer=None):
    h = dict(HEADERS)
    if body is not None: h['Content-Type'] = 'application/json'
    if prefer: h['Prefer'] = prefer
    req = urllib.request.Request(SUPA + '/rest/v1/' + path, data=body, headers=h, method=method)
    return urllib.request.urlopen(req, timeout=120)

# 1) carrega cnpj_basico -> lista de cnpjs (do backup local)
log('Carregando leads do backup...')
basicos = {}   # basico -> list[cnpj_fmt]
for line in open(os.path.join(DIR, 'leads_mg.csv'), encoding='utf-8'):
    try:
        r = json.loads(line)
        basicos.setdefault(r['cnpj_basico'], []).append(r['cnpj'])
    except Exception: pass
log(f"  {len(basicos)} cnpj_basicos, {sum(len(v) for v in basicos.values())} leads")

# tambem pega leads do CDD (299) que podem nao estar no csv
off = 0
while True:
    rows = json.load(supa_req('leads_rf?select=cnpj,cnpj_basico,razao_social&razao_social=eq.%22%22&limit=1000&offset=' + str(off)))
    if not rows: break
    for r in rows:
        if r['cnpj_basico'] not in basicos:
            basicos.setdefault(r['cnpj_basico'], []).append(r['cnpj'])
    if len(rows) < 1000: break
    off += 1000
log(f"  total {len(basicos)} basicos apos merge com base")

# 2) baixa Empresas{i}, extrai razao dos nossos basicos
razao_map = {}
for i in range(10):
    zpath = os.path.join(DIR, f'Empresas{i}.zip')
    try: download(BASE + f'Empresas{i}.zip', zpath)
    except Exception as e:
        log(f"  FALHA {i}: {e}"); continue
    log(f"  processando Empresas{i}...")
    achados = 0; lidas = 0
    try:
        with zipfile.ZipFile(zpath) as z:
            with z.open(z.namelist()[0]) as f:
                for line in io.TextIOWrapper(f, encoding='latin1'):
                    lidas += 1
                    if lidas % 2000000 == 0:
                        print(f"\r    {lidas/1e6:.0f}M linhas", end='', flush=True)
                    p = line.split(';', 2)
                    b = p[0].strip('"')
                    if b in basicos:
                        razao_map[b] = p[1].strip('"')
                        achados += 1
    except Exception as e:
        log(f"  ERRO zip {i}: {e}")
    print()
    log(f"  -> Empresas{i}: {achados} razoes encontradas (total {len(razao_map)})")
    try: os.remove(zpath)
    except Exception: pass

# 3) upsert em lotes: {cnpj, razao_social}
updates = []
for b, cnpjs in basicos.items():
    rz = razao_map.get(b)
    if not rz: continue
    for c in cnpjs:
        updates.append({'cnpj': c, 'razao_social': rz})
log(f"{len(updates)} leads para atualizar razao_social")

ok = 0; errs = 0
for i in range(0, len(updates), 500):
    batch = updates[i:i+500]
    try:
        supa_req('leads_rf?on_conflict=cnpj', 'POST', json.dumps(batch).encode(),
                 'resolution=merge-duplicates,return=minimal')
        ok += len(batch)
    except Exception as e:
        errs += 1
        if errs <= 3: log(f"  erro lote {i}: {e}")
    if i % 5000 == 0: print(f"\r  {ok} atualizados...", end='', flush=True)
print()
log(f"CONCLUIDO — {ok} razoes atualizadas, {errs} erros, {len(basicos)-len(razao_map)} basicos sem razao")
