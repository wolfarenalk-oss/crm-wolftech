#!/usr/bin/env python3
"""Coleta leads MG do Casa dos Dados -> tabela leads_rf no Supabase"""
import json, os, sys, time, urllib.request, urllib.error

API_KEY = os.environ.get('CDD_API_KEY', '')
SUPA_URL = os.environ.get('SUPABASE_URL', 'https://wuobcpjzprvbmogvqiqq.supabase.co')
SUPA_KEY = os.environ.get('SUPABASE_SERVICE_KEY', '')
if not API_KEY or not SUPA_KEY:
    sys.exit('Defina CDD_API_KEY e SUPABASE_SERVICE_KEY')

SEGMENTOS = [
    ('4632001', 'Atacado Alimentar'), ('4637106', 'Atacado Sorvetes'), ('4637199', 'Atacado Alimentício'),
    ('4691500', 'Atacado / Distribuidores'),
    ('1053800', 'Fábrica de Sorvetes'), ('1052000', 'Laticínios'), ('1099602', 'Fábrica de Alimentos'),
    ('6821801', 'Imobiliárias'), ('4120400', 'Construtoras'), ('6622300', 'Corretoras de Seguros'),
    ('1411802', 'Fábrica de Roupas'), ('1412601', 'Confecção Vestuário'), ('1322700', 'Têxtil / Roupa de Cama'),
    ('9329899', 'Recreação & Lazer'), ('6201501', 'Software sob Encomenda'), ('7311400', 'Agências de Publicidade'),
    ('8230001', 'Organização de Eventos'), ('8599604', 'Treinamento Profissional'),
    ('7020400', 'Consultoria Empresarial'), ('8630503', 'Clínicas e Consultórios'), ('9313100', 'Academias'),
    ('4783100', 'Varejo Vestuário'),
]
UF = 'MG'
UF_NOMES = {'MG': 'Minas Gerais'}
MAX_PAGINAS = 60  # 60 x 100 = ate 6000 por segmento

def req(url, method='GET', body=None, headers=None, timeout=30):
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body else None,
                               headers=headers or {}, method=method)
    return json.load(urllib.request.urlopen(r, timeout=timeout))

def buscar_cnpjs(cnae):
    cnpjs, pagina = [], 0
    while pagina < MAX_PAGINAS:
        body = {"cnpj": [], "cnpj_raiz": [], "situacao_cadastral": ["ATIVA"],
                "codigo_atividade_principal": [cnae], "codigo_natureza_juridica": [],
                "incluir_atividade_secundaria": False, "uf": [UF], "municipio": [],
                "bairro": [], "cep": [], "ddd": [], "telefone": [], "data_abertura": {},
                "capital_social": {"minimo": 0, "maximo": 0},
                "mei": {"optante": False, "excluir_optante": False},
                "simples": {"optante": False, "excluir_optante": False},
                "mais_filtros": {"somente_matriz": False, "somente_filial": False,
                                "com_email": False, "com_telefone": False, "somente_fixo": False,
                                "somente_celular": False, "excluir_empresas_visualizadas": False,
                                "excluir_email_contab": False},
                "limite": 100, "pagina": pagina}
        try:
            d = req('https://api.casadosdados.com.br/v5/cnpj/pesquisa', 'POST', body,
                    {'accept': 'application/json', 'api-key': API_KEY,
                     'content-type': 'application/json',
                     'origin': 'https://portal.casadosdados.com.br',
                     'referer': 'https://portal.casadosdados.com.br/',
                     'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'})
        except Exception as e:
            print(f'    erro busca p{pagina}: {e} — aguardando 90s')
            time.sleep(90)
            try:
                d = req('https://api.casadosdados.com.br/v5/cnpj/pesquisa', 'POST', body,
                        {'accept': 'application/json', 'api-key': API_KEY,
                         'content-type': 'application/json',
                         'origin': 'https://portal.casadosdados.com.br',
                         'referer': 'https://portal.casadosdados.com.br/',
                         'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'})
            except Exception as e2:
                print(f'    retry falhou: {e2} — proximo segmento'); break
        lote = d.get('cnpjs') or []
        cnpjs += [x['cnpj'] for x in lote if x.get('cnpj')]
        if len(lote) < 100: break
        pagina += 1
        time.sleep(0.3)
    return cnpjs

def detalhe(cnpj):
    try:
        return req(f'https://api.casadosdados.com.br/v4/cnpj/{cnpj}', 'GET',
                   headers={'api-key': API_KEY, 'accept': 'application/json',
                            'origin': 'https://portal.casadosdados.com.br',
                            'referer': 'https://portal.casadosdados.com.br/',
                            'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'})
    except Exception:
        return None

def inserir(rows):
    r = urllib.request.Request(f'{SUPA_URL}/rest/v1/leads_rf',
        data=json.dumps(rows).encode(), method='POST',
        headers={'apikey': SUPA_KEY, 'Authorization': f'Bearer {SUPA_KEY}',
                 'Content-Type': 'application/json',
                 'Prefer': 'resolution=ignore-duplicates'})
    urllib.request.urlopen(r, timeout=30).read()

total = 0
for cnae, label in SEGMENTOS:
    cnpjs = buscar_cnpjs(cnae)
    print(f'{label} ({cnae}): {len(cnpjs)} ativos em MG', flush=True)
    batch, n = [], 0
    for i, cnpj in enumerate(cnpjs):
        d = detalhe(cnpj)
        if not d: continue
        if (d.get('situacao_cadastral') or {}).get('situacao_atual') != 'ATIVA': continue
        end = d.get('endereco') or {}
        tels = d.get('contato_telefonico') or []
        emails = d.get('contato_email') or []
        socios = d.get('quadro_societario') or []
        batch.append({
            'cnpj': d.get('cnpj'), 'cnpj_basico': d.get('cnpj_raiz'),
            'razao_social': d.get('razao_social'), 'nome_fantasia': d.get('nome_fantasia'),
            'segmento': label, 'cnae': (d.get('atividade_principal') or {}).get('codigo') or cnae,
            'estado_sigla': end.get('uf'), 'estado': UF_NOMES.get(end.get('uf') or UF, UF),
            'municipio': end.get('municipio'),
            'logradouro': ' '.join(x for x in [end.get('tipo_logradouro'), end.get('logradouro'), end.get('numero')] if x),
            'bairro': end.get('bairro'), 'cep': end.get('cep'),
            'telefone': tels[0]['completo'] if tels else None,
            'email': emails[0]['email'] if emails else None,
            'socio_nome': socios[0].get('nome') if socios else None,
            'socio_cpf': socios[0].get('documento') if socios else None,
        })
        n += 1
        if len(batch) >= 100:
            inserir(batch); total += len(batch); batch = []
            print(f'    {n}/{len(cnpjs)} | inseridos total: {total}', flush=True)
        time.sleep(0.15)
    if batch:
        inserir(batch); total += len(batch)
    print(f'  -> {label} concluido ({n} leads) | acumulado: {total}', flush=True)

print(f'\nFIM: {total} leads inseridos no leads_rf')
