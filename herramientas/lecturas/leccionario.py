#!/usr/bin/env python3
"""Calendario litúrgico (rito romano, España): qué lecturas tocan cada día.
Es la referencia de calendario.js (web): mantener ambos iguales.
  claves(d) -> (lista de claves, ciclo 'A'|'B'|'C', año 'I'|'II')
  buscar(d, datos) -> misas del día, con datos = dict de los json de datos/lecturas
"""
from datetime import date, timedelta

def pascua(y):
    a = y % 19; b, c = divmod(y, 100); d, e = divmod(b, 4); f = (b + 8) // 25; g = (b - f + 1) // 3
    h = (19 * a + b - d - g + 15) % 30; i, k = divmod(c, 4); l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 22 * l) // 451; mes, dia = divmod(h + l - 7 * m + 114, 31)
    return date(y, mes, dia + 1)

def adviento1(y):
    n = date(y, 12, 25)
    return n - timedelta(days=(n.weekday() + 1) % 7 or 7) - timedelta(days=21)    # 4 domingos antes de Navidad

def bautismo(y):
    e = date(y, 1, 6)
    return e + timedelta(days=(6 - e.weekday()) % 7 or 7)                         # domingo siguiente al 6 de enero

def ciclo(d):
    ya = d.year if d >= adviento1(d.year) else d.year - 1                         # año litúrgico: empieza en Adviento
    return 'ABC'[(ya - 2025) % 3]                                                 # Adviento 2025 -> A, 2026 -> B, 2027 -> C

def claves(d):
    c = ciclo(d); dom = d.weekday() == 6; anyo = 'I' if d.year % 2 else 'II'
    e = pascua(d.year); o = (d - e).days; mmdd = (d.month, d.day)
    if -46 <= o <= 49 or o in (56, 63, 68):
        return [f'E{o}'], c, anyo
    a1 = adviento1(d.year)
    if d >= a1:
        if d.month == 12 and d.day >= 25:                                       # Navidad (dentro del año litúrgico nuevo)
            return navidad(d), c, anyo
        if d.month == 12 and d.day >= 17 and not dom:
            return ([f'ADV-12{d.day:02d}'] + (['NAV-1224'] if d.day == 24 else [])), c, anyo
        if d.month == 12 and d.day == 24 and dom: return ['ADV4', 'NAV-1224'], c, anyo
        w = 1 + (d - a1).days // 7
        return ([f'ADV{w}'] if dom else [f'ADV{w}-{d.weekday()}']), c, anyo
    b = bautismo(d.year)
    if d.month == 1 and d <= b:
        return navidad(d), c, anyo
    ceniza = e - timedelta(days=46)
    if d < ceniza:
        n = (d - b).days
        return ([f'OT{1 + n // 7}-6'] if dom else [f'OT{1 + (n - 1) // 7}-{d.weekday()}']), c, anyo
    rey = a1 - timedelta(days=7)                                                 # 34.º domingo
    ps = d - timedelta(days=(d.weekday() + 1) % 7)
    w = 34 - (rey - ps).days // 7
    return ([f'OT{w}-6'] if dom else [f'OT{w}-{d.weekday()}']), c, anyo

def navidad(d):
    dom = d.weekday() == 6
    if (d.month, d.day) in ((12, 25), (1, 1), (1, 6)): return [f'NAV-{d.month:02d}{d.day:02d}']
    if d.month == 12 and d.day >= 26:
        if dom or (d.day == 30 and not any(date(d.year, 12, x).weekday() == 6 for x in range(26, 32))): return ['NAV-S1']
        return [f'NAV-12{d.day:02d}']
    if d == bautismo(d.year): return ['BAUT']
    if dom and d.month == 1: return ['NAV-S2']
    return [f'NAV-{d.month:02d}{d.day:02d}']

def santo_de(d):
    """fecha MM-DD del santoral que se celebra hoy, con los traslados de San José, la Anunciación y la Inmaculada"""
    y = d.year; e = pascua(y); tr = {}
    j = date(y, 3, 19); oj = (j - e).days
    tr[j + timedelta(days=1) if (j.weekday() == 6 and oj < -7) else e - timedelta(days=8) if -7 <= oj <= 7 else j] = '03-19'
    a = date(y, 3, 25); oa = (a - e).days
    tr[a + timedelta(days=1) if (a.weekday() == 6 and oa < -7) else e + timedelta(days=8) if -7 <= oa <= 7 else a] = '03-25'
    i = date(y, 12, 8); tr[i + timedelta(days=1) if i.weekday() == 6 else i] = '12-08'
    if d in tr: return tr[d]
    mmdd = f'{d.month:02d}-{d.day:02d}'
    return None if mmdd in ('03-19', '03-25', '12-08') else mmdd

def buscar(d, datos):
    """datos = {'dom': ciclo, 'tiempos', 'ferial': año, 'santos'}  ->  (misas, ciclo, año, claves, origen)
    origen: 'santo' | 'dom' (domingo o solemnidad: depende del ciclo) | 'ferial' (año I/II) | 'tiempo'"""
    ks, c, anyo = claves(d); dom = d.weekday() == 6; o = (d - pascua(d.year)).days
    f = datos['santos'].get(santo_de(d) or '')
    if f and not (o == -46 or -7 <= o <= 7):
        sol = f['r'].lower().startswith(('solemnidad', 'conmemoraci'))
        if not dom or (ks[0].startswith('OT') and (sol or santo_de(d) in ('02-02', '08-06', '09-14', '11-09'))):
            return [{'n': f['t'] + (' · ' + m['n'] if m.get('n') else ''), 'l': m['l']} for m in f['m']], c, anyo, ks, 'dom' if sol or dom else 'santo'
    misas = []
    for k in ks:
        misas += datos['tiempos'].get(k, []) + datos['dom'].get(k, [])
    if misas: return misas, c, anyo, ks, 'dom' if any(k in datos['dom'] for k in ks) else 'tiempo'
    for k in ks: misas += datos['ferial'].get(k, [])
    return misas, c, anyo, ks, 'ferial'

if __name__ == '__main__':
    import json, sys
    R = __import__('pathlib').Path(__file__).resolve().parent.parent.parent / 'datos' / 'lecturas'
    cargar = lambda n: json.loads((R / n).read_text(encoding='utf-8'))
    for s in sys.argv[1:]:
        d = date.fromisoformat(s); ks, c, a = claves(d)
        datos = {'dom': cargar(f'dom-{c}.json'), 'tiempos': cargar('tiempos.json'), 'ferial': cargar(f'ferial-{a}.json'), 'santos': cargar('santos.json')}
        m, c, a, ks, org = buscar(d, datos)
        print(s, ks, c, a, org, '->', [(x.get('n'), [(p['k'], p.get('c', '')[:40]) for p in x['l']]) for x in m])
