#!/usr/bin/env python3
# Importa leads_mg.csv (JSONL) para leads_rf no Supabase novo via COPY
import json,io,sys,time,csv
import psycopg2

SRC=r'C:/Users/Rogério/Desktop/arena wolf/wolf-crm/rf-cnpj-data/leads_mg.csv'
COLS=['cnpj','cnpj_basico','razao_social','nome_fantasia','segmento','cnae','estado_sigla','estado','municipio','municipio_cod','logradouro','bairro','cep','telefone','email']

conn=psycopg2.connect(host='db.zoeprrgkgdkukaxhcppb.supabase.co',port=5432,dbname='postgres',user='postgres',password='Dammiit$a123',connect_timeout=10)
conn.autocommit=False
cur=conn.cursor()

t0=time.time(); total=0; batch_lines=0
buf=io.StringIO()
w=csv.writer(buf,delimiter='\t',lineterminator='\n')

def flush():
    global buf,batch_lines,total
    if batch_lines==0: return
    buf.seek(0)
    cur.copy_expert(f"COPY leads_rf ({','.join(COLS)}) FROM STDIN WITH (FORMAT csv, DELIMITER E'\t', NULL '')",buf)
    conn.commit()
    total+=batch_lines
    print(f'{total} importados ({time.time()-t0:.0f}s)',flush=True)
    buf=io.StringIO()
    batch_lines=0

bad=0
with open(SRC,encoding='utf-8',errors='replace') as f:
    for line in f:
        line=line.strip()
        if not line: continue
        try: row=json.loads(line)
        except: bad+=1; continue
        vals=[row.get(c) or '' for c in COLS]
        if not vals[0]: bad+=1; continue
        # csv module cuida de quoting; tabs dentro de valores sao escapados pelo formato csv
        w=csv.writer(buf,delimiter='\t',lineterminator='\n',quoting=csv.QUOTE_MINIMAL)
        w.writerow(vals)
        batch_lines+=1
        if batch_lines>=20000: flush()
flush()
print(f'CONCLUIDO: {total} leads importados, {bad} linhas ignoradas, {time.time()-t0:.0f}s')
conn.close()
