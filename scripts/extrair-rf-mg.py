#!/usr/bin/env python3
# Extrator RF — Estabelecimentos MG ativos, CNAEs alvo Wolf Tech -> leads_rf
# Baixa um zip por vez, extrai em stream (zipfile), filtra, insere no Supabase, apaga o zip.
import urllib.request, zipfile, io, os, sys, json, time
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

BASE = 'https://dados-abertos-rf-cnpj.casadosdados.com.br/arquivos/2026-04-12/'
DIR = os.path.join(os.path.dirname(__file__), '..', 'rf-cnpj-data')
os.makedirs(DIR, exist_ok=True)

SUPA = os.environ.get('SUPABASE_URL', 'https://wuobcpjzprvbmogvqiqq.supabase.co')
SKEY = os.environ.get('SUPABASE_SERVICE_KEY', '')
if not SKEY:
    sys.exit('Defina SUPABASE_SERVICE_KEY')

UF_ALVO = 'MG'
CNAES = {
 # Alimentício B2B
 '1053800':'Fábrica de Sorvetes','1052000':'Laticínios','1099602':'Fábrica de Alimentos',
 '4632001':'Atacado Alimentar','4637106':'Atacado Sorvetes','4637199':'Atacado Alimentício',
 '4635402':'Distribuidora de Bebidas','4635499':'Distribuidora de Bebidas',
 # Vestuário / têxtil
 '1411802':'Fábrica de Roupas','1412601':'Confecção Vestuário','1322700':'Têxtil / Cama e Banho',
 '4781400':'Varejo Vestuário','4783101':'Cama, Mesa e Banho','4641902':'Atacado Vestuário',
 # Imobiliário / construção
 '6821801':'Imobiliárias','6821802':'Imobiliárias','6822600':'Adm. Imobiliária',
 '4120400':'Construtoras','4751201':'Material de Construção','4754701':'Lojas de Móveis',
 # B2B / força de vendas
 '6201501':'Software sob Encomenda','7311400':'Agência de Publicidade',
 '8230001':'Organização de Eventos','8599604':'Treinamento Profissional','7020400':'Consultoria Empresarial',
 '8630503':'Clínicas e Consultórios','9329899':'Recreação e Lazer',
 '6622300':'Corretoras de Seguros','4691500':'Atacado / Distribuidores',
 '9313100':'Academias','4644302':'Atacado Farmácia','4530703':'Auto Peças',
}
UF_NOME = {'MG':'Minas Gerais'}

def log(m): print(f"[{time.strftime('%H:%M:%S')}] {m}", flush=True)

def download(url, dest):
    if os.path.exists(dest): return
    log(f"  baixando {os.path.basename(dest)}...")
    req = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=60) as r, open(dest+'.tmp','wb') as f:
        total = int(r.headers.get('Content-Length') or 0); done = 0; t0 = time.time()
        while True:
            chunk = r.read(1<<20)
            if not chunk: break
            f.write(chunk); done += len(chunk)
            if time.time()-t0 > 5:
                t0 = time.time()
                print(f"\r    {done/1e6:.0f}/{total/1e6:.0f} MB", end='', flush=True)
    print(); os.rename(dest+'.tmp', dest)
    log(f"  ok ({done/1e6:.0f} MB)")

def parse_field(s): return s.strip().strip('"').strip()
def limpar(s):
    s = parse_field(s)
    return '' if s.upper() == 'NULO' or (s and set(s) == {'0'}) else s

def fmt_cnpj(n):
    return f"{n[:2]}.{n[2:5]}.{n[5:8]}/{n[8:12]}-{n[12:]}" if len(n)==14 else n
def fmt_cep(n):
    return f"{n[:5]}-{n[5:]}" if len(n)==8 else n
def fmt_tel(ddd, tel):
    ddd, tel = limpar(ddd), limpar(tel)
    if not ddd or not tel: return ''
    t = ''.join(c for c in tel if c.isdigit())
    return f"({ddd}) {t}" if t and t != '0'*len(t) else ''

def supa_get(path):
    req = urllib.request.Request(SUPA+'/rest/v1/'+path, headers={'apikey':SKEY,'Authorization':'Bearer '+SKEY})
    return json.load(urllib.request.urlopen(req, timeout=60))

def supa_insert(rows):
    body = json.dumps(rows).encode()
    req = urllib.request.Request(SUPA+'/rest/v1/leads_rf', data=body, method='POST', headers={
        'apikey':SKEY,'Authorization':'Bearer '+SKEY,'Content-Type':'application/json',
        'Prefer':'resolution=ignore-duplicates'})
    try:
        urllib.request.urlopen(req, timeout=120); return True
    except Exception as e:
        log(f"  ERRO insert: {e}"); return False

# 1) municipios
log('Carregando municípios...')
mun_path = os.path.join(DIR, 'Municipios.zip')
if not os.path.exists(mun_path): download(BASE+'Municipios.zip', mun_path)
mun = {}
with zipfile.ZipFile(mun_path) as z:
    with z.open(z.namelist()[0]) as f:
        for line in io.TextIOWrapper(f, encoding='latin1'):
            p = [parse_field(x) for x in line.split(';')]
            if len(p) >= 2: mun[p[0]] = p[1]
log(f"  {len(mun)} municípios")

# 2) cnpjs já na base (dedup)
log('Carregando CNPJs existentes no leads_rf...')
existentes = set()
off = 0
while True:
    rows = supa_get(f'leads_rf?select=cnpj&limit=1000&offset={off}')
    for r in rows: existentes.add(''.join(c for c in (r.get('cnpj') or '') if c.isdigit()))
    if len(rows) < 1000: break
    off += 1000
log(f"  {len(existentes)} já existem")

# 3) estabelecimentos — um zip por vez
total_ok = total_novos = 0
csv_backup = open(os.path.join(DIR,'leads_mg.csv'), 'a', encoding='utf-8')
progress_file = os.path.join(DIR, 'rf-progress.txt')
done_files = set(open(progress_file).read().split()) if os.path.exists(progress_file) else set()

for i in range(10):
    if str(i) in done_files:
        log(f"  Estabelecimentos{i} ja processado — pulando")
        zp = os.path.join(DIR, f'Estabelecimentos{i}.zip')
        if os.path.exists(zp): os.remove(zp)
        continue
    zpath = os.path.join(DIR, f'Estabelecimentos{i}.zip')
    try:
        download(BASE+f'Estabelecimentos{i}.zip', zpath)
    except Exception as e:
        log(f"  FALHA download Estabelecimentos{i}: {e} — pulando"); continue

    log(f"  processando Estabelecimentos{i}...")
    novos = []; lidas = 0; t0 = time.time()
    try:
        with zipfile.ZipFile(zpath) as z:
            with z.open(z.namelist()[0]) as f:
                for line in io.TextIOWrapper(f, encoding='latin1'):
                    lidas += 1
                    if lidas % 500000 == 0:
                        print(f"\r    {lidas/1e6:.1f}M linhas, {len(novos)} novos...", end='', flush=True)
                    p = line.split(';')
                    if len(p) < 28: continue
                    if parse_field(p[5]) != '02': continue          # ativa
                    if parse_field(p[19]) != UF_ALVO: continue       # MG
                    cnae = ''.join(c for c in parse_field(p[11]) if c.isdigit())
                    if cnae not in CNAES: continue
                    cnpj_n = parse_field(p[0])+parse_field(p[1])+parse_field(p[2])
                    if cnpj_n in existentes: continue
                    existentes.add(cnpj_n)

                    fantasia = limpar(p[4])
                    tel = fmt_tel(p[21], p[22]) or fmt_tel(p[23], p[24])
                    row = {
                        'cnpj': fmt_cnpj(cnpj_n), 'cnpj_basico': parse_field(p[0]),
                        'razao_social': fantasia, 'nome_fantasia': fantasia,
                        'segmento': CNAES[cnae], 'cnae': cnae,
                        'estado_sigla': 'MG', 'estado': 'Minas Gerais',
                        'municipio': mun.get(parse_field(p[20]), parse_field(p[20])),
                        'municipio_cod': parse_field(p[20]),
                        'logradouro': ' '.join(x for x in [limpar(p[13]),limpar(p[14]),limpar(p[15]),limpar(p[16])] if x),
                        'bairro': limpar(p[17]), 'cep': fmt_cep(limpar(p[18])),
                        'telefone': tel, 'email': limpar(p[27]).lower(),
                    }
                    novos.append(row)
    except Exception as e:
        log(f"  ERRO processando zip {i}: {e}")

    print()
    # insere em lotes
    ok = 0
    for b in range(0, len(novos), 500):
        if supa_insert(novos[b:b+500]): ok += len(novos[b:b+500])
        for r in novos[b:b+500]:
            csv_backup.write(json.dumps(r, ensure_ascii=False)+'\n')
    csv_backup.flush()
    total_ok += ok; total_novos += len(novos)
    log(f"  -> Estabelecimentos{i}: {lidas/1e6:.1f}M linhas, {len(novos)} matches novos, {ok} inseridos")

    try: os.remove(zpath)
    except: pass
    with open(progress_file, 'a') as pf: pf.write(f'{i}\n')

csv_backup.close()
log(f"CONCLUÍDO — {total_novos} leads novos encontrados, {total_ok} inseridos no leads_rf")
