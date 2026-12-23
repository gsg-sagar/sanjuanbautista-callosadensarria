#!/usr/bin/env python3
"""Lee el PDF del Leccionario (CEE) y lo divide en unidades (un día/celebración) con sus partes:
primera lectura, salmo, segunda lectura, aleluya, evangelio... Devuelve listas de dicts.
Uso desde otros scripts: leer_leccionario.cargar(pdf) -> lineas ; unidades(lineas, p_ini, p_fin)"""
import re, sys, unicodedata

def cargar(pdf):
    import pymupdf
    d = pymupdf.open(str(pdf)); out = []
    for i in range(d.page_count):
        out.append(('@PAG', i + 1))
        for l in d[i].get_text().split('\n'):
            out.append(('L', re.sub(r'[ \t\u00a0]+', ' ', re.sub('[\ue000-\uf8ff\u00ad]', '', l)).strip()))
    return out

def sin_acentos(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')

NUM = r'(PRIMERA|SEGUNDA|TERCERA|CUARTA|QUINTA|SEXTA|S[ÉE]PTIMA|OCTAVA)'
RE_MARCA = re.compile(rf'^({NUM},? LECTURA[.:]?|EP[ÍI]STOLA|EVANGELIO\.?|SECUENCIA)$')
RE_SALMO = re.compile(r'^Salmo( responsorial)?\b', re.I)
RE_ALEL = re.compile(r'^(Aleluya|Vers[íi]culo antes del Evangelio|Aclamaci[óo]n antes del Evangelio)(\s+[^,.]{0,40}\d.*)?$', re.I)
RE_EVLIN = re.compile(r'^(C\. )?(Lectura del santo Evangelio|Pasi[óo]n de nuestro Se[ñn]or|Lectura de la Pasi[óo]n)', re.I)
RE_FIN = re.compile(r'^Palabra (de Dios|del Se[ñn]or)\.?$')
RE_CITA = re.compile(r'\d+\s*,\s*\d')

def es_titulo(s):
    t = sin_acentos(s)
    return len(t) > 3 and t == t.upper() and bool(re.search(r'[A-Z]{3}', t)) and not re.match(r'^[RV][/.]', t) \
        and not RE_MARCA.match(s) and not re.match(r'^[\d\s.,-]+$', t) and t not in ('PASION', 'AMEN', 'ALELUYA')

def unidades(L, p0, p1):
    """-> [{'t': 'DOMINGO II DE ADVIENTO', 'pag': n, 'partes': [{'k': 'PL','lin': [...]}]}]"""
    pag = 0; U = []; u = None; parte = None; en_cab = False; ultima = ''
    for tipo, s in L:
        if tipo == '@PAG': pag = s; continue
        if pag < p0 or pag > p1: continue
        if not s: 
            if parte is not None: parte['lin'].append(s)
            continue
        previa, ultima = ultima, s
        if es_titulo(s) and (u is None or not u['partes'] or not re.search(r'[.,;:]$', s)):
            if en_cab and u is not None and not u['partes']:
                u['t'] += ' ' + s
            else:
                u = {'t': s, 'pag': pag, 'partes': []}; U.append(u)
            en_cab = True; parte = None; continue
        en_cab = False
        if u is None: continue
        if RE_MARCA.match(s):
            parte = {'k': s.rstrip('.:'), 'lin': []}; u['partes'].append(parte); continue
        if RE_SALMO.match(s) and (parte is None or parte['k'] != 'SAL' or parte['lin']):
            parte = {'k': 'SAL', 'lin': [s]}; u['partes'].append(parte); continue
        if RE_EVLIN.match(s) and parte is not None and parte['k'] != 'EVANGELIO':
            parte = {'k': 'EVANGELIO', 'lin': [s]}; u['partes'].append(parte); continue
        if RE_ALEL.match(s) and not any(p['k'] in ('AL', 'EVANGELIO') for p in u['partes'][-2:]) and (RE_CITA.search(s) or not (parte and parte['k'] == 'AL')):
            parte = {'k': 'AL', 'lin': [s]}; u['partes'].append(parte); continue
        if parte is not None: parte['lin'].append(s)
    return U

if __name__ == '__main__':
    L = cargar(sys.argv[1]); a, b = int(sys.argv[2]), int(sys.argv[3])
    for u in unidades(L, a, b):
        print(u['pag'], u['t'][:60], '|', ' '.join(p['k'][:3] for p in u['partes']))
