#!/usr/bin/env python3
"""Convierte el PDF del Leccionario (CEE) en datos/lecturas/*.json, independientes del año:
  dom-A.json dom-B.json dom-C.json  domingos y solemnidades (Leccionario I/II/III)
  ferial-I.json ferial-II.json      ferias del Tiempo Ordinario, año I (impar) y II (par) (Leccionario IV)
  tiempos.json                      ferias de Adviento, Navidad, Cuaresma y Pascua (Leccionario VII)
  santos.json                       propio de los santos por fecha MM-DD (Leccionario V)
La clave de cada día la calcula leccionario.py (Python) y calendario.js (web).
Uso: python construir_leccionario.py ruta/Leccionario.pdf"""
import json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import leer_leccionario as ll
from leer_leccionario import sin_acentos

RAIZ = Path(__file__).resolve().parent.parent.parent
DEST = RAIZ / 'datos' / 'lecturas'
DIAS = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES', 'SABADO']
NOMBRES_PARTE = {'PRIMERA LECTURA': 'L1', 'SEGUNDA LECTURA': 'L2', 'TERCERA LECTURA': 'L3', 'CUARTA LECTURA': 'L4',
                 'QUINTA LECTURA': 'L5', 'SEXTA LECTURA': 'L6', 'SÉPTIMA LECTURA': 'L7', 'SEPTIMA LECTURA': 'L7',
                 'EPÍSTOLA': 'EP', 'EPISTOLA': 'EP', 'EVANGELIO': 'E', 'SECUENCIA': 'SEC', 'SAL': 'S', 'AL': 'A'}

# ------------------------------------------------------------------ números
UN = {'PRIMER': 1, 'SEGUND': 2, 'TERCER': 3, 'CUART': 4, 'QUINT': 5, 'SEXT': 6, 'SEPTIM': 7, 'OCTAV': 8, 'NOVEN': 9}
def ord_tok(t):
    if t.startswith('UNDECIM'): return 11
    if t.startswith('DUODECIM'): return 12
    for pref, v in (('TRIGESIM', 30), ('VIGESIM', 20), ('DECIM', 10)):
        if t.startswith(pref):
            r = t[len(pref):]; r = r[1:] if r[:1] in 'OA' else r
            if not r: return v
            if r.startswith('CTAV'): return v + 8
            for k, n in UN.items():
                if r.startswith(k): return v + n
            return v
    for k, n in UN.items():
        if t.startswith(k): return n
    return None
def romano(t):
    if not re.fullmatch(r'[IVXL]+', t): return None
    v = {'I': 1, 'V': 5, 'X': 10, 'L': 50}; s = 0
    for a, b in zip(t, t[1:] + ' '): s += -v[a] if b != ' ' and v[a] < v[b] else v[a]
    return s
def numero(txt, antes_de=('SEMANA', 'DOMINGO')):
    """número de semana/domingo que aparece en el título (ordinal escrito o romano)"""
    toks = re.findall(r'[A-Z]+', txt); tot = 0; visto = False
    for t in toks:
        if t in antes_de and visto: break
        if t in ('SEMANA', 'DOMINGO', 'DE', 'LA', 'DEL', 'Y', 'EL'): continue
        n = ord_tok(t) if ord_tok(t) is not None else romano(t)
        if n is not None: tot += n; visto = True
        elif visto and t not in ('ULTIMO',): break
    return tot or None

# ------------------------------------------------------------------ limpieza de partes
RE_R = re.compile(r'\s*\bR[./]*\s*$')
RE_REF = re.compile(r'^R[./]+\s*')
def unir(lineas):
    """líneas -> texto con \\n entre líneas y \\n\\n entre estrofas; junta las que son sólo salto de línea del PDF"""
    out = []; prev = ''
    for s in lineas:
        if not s:
            if out and out[-1] != '': out.append('')
            prev = ''; continue
        if out and out[-1] != '' and prev and len(prev) >= 62 and not re.search(r'[.!?:;»”)]$', prev):
            out[-1] += ' ' + s
        else: out.append(s)
        prev = s
    while out and out[-1] == '': out.pop()
    return '\n'.join(out).replace('\n\n\n', '\n\n')

def lectura(p):
    lin = list(p['lin'])
    while lin and not lin[0]: lin.pop(0)
    i = next((n for n, s in enumerate([x for x in lin]) if s and ll.RE_CITA.search(s) and n < 8), None)
    if i is None: return {'k': NOMBRES_PARTE.get(p['k'], p['k']), 'x': unir(lin)}
    titulo = ' '.join(s for s in lin[:i] if s)
    cuerpo = lin[i + 1:]
    j = next((n for n, s in enumerate(cuerpo) if ll.RE_FIN.match(s)), len(cuerpo))
    r = {'k': NOMBRES_PARTE.get(p['k'], p['k']), 'c': lin[i].rstrip('.'), 'x': unir(cuerpo[:j])}
    if titulo: r['t'] = titulo
    return r

def salmo(p):
    lin = [s for s in p['lin']]
    cab = re.sub(r'^Salmo( responsorial)?\s*', '', lin[0], flags=re.I).strip()
    cita, _, resp = re.match(r'^(.*?)(\(R[^)]*\))?$', cab).group(1).strip(), None, None
    resto = [s for s in lin[1:] if s]
    ref = []; k = 0
    while k < len(resto) and not RE_REF.match(resto[k]): k += 1
    if k < len(resto):
        ref.append(RE_REF.sub('', resto[k])); k += 1
        while ref[-1] and not re.search(r'[.!?»]$', ref[-1]) and k < len(resto) and not re.match(r'^V[./]', resto[k]) and not RE_REF.match(resto[k]):
            ref.append(resto[k]); k += 1
    est = []; cur = []
    for s in resto[k:]:
        s = re.sub(r'^V[./]+\s*', '', s)
        if re.match(r'^O bien', s): continue
        if re.fullmatch(r'R[./]+', s):                                 # «R./» suelto: cierra la estrofa
            if cur: est.append(unir(cur)); cur = []
            continue
        if RE_REF.match(s) and not cur: continue                    # repetición del estribillo
        cierre = bool(RE_R.search(s)) and len(s) > 3
        s = RE_R.sub('', s).strip() if cierre else s
        if s: cur.append(s)
        if cierre and cur: est.append(unir(cur).replace('\n', '\n')); cur = []
    if cur: est.append(unir(cur))
    x = '\n\n'.join(est)
    if len(x) < 40:                                                  # formato en una sola línea («V/. … R/. …»): se deja tal cual
        x = unir([re.sub(r'^V[./]+\s*', '', s) for s in lin[1:] if s and not re.match(r'^O bien', s)])
    return {'k': 'S', 'c': cita.rstrip('.'), 'r': ' '.join(ref), 'x': x}

def aleluya(p):
    lin = [s for s in p['lin'] if s]
    cita = re.sub(r'^(Aleluya|Vers[íi]culo antes del Evangelio|Aclamaci[óo]n antes del Evangelio)\s*', '', lin[0], flags=re.I).strip()
    cuerpo = [re.sub(r'^[RV][./]+\s*', '', s) for s in lin[1:] if not re.match(r'^(Si no se canta|Ins\.)', s)]
    cuerpo = [s for s in cuerpo if not re.match(r'^Aleluya[,.]?( aleluya[,.]?)*$', s, re.I) and s not in ('PASIÓN', 'PASION')]
    cita = re.sub(r'^(y )?vers[íi]culo antes del evangelio\s*', '', cita, flags=re.I)
    r = {'k': 'A', 'x': unir(cuerpo)}
    if cita: r['c'] = cita.rstrip('.')
    return r

def parte(p):
    if p['k'] == 'SAL': return salmo(p)
    if p['k'] == 'AL': return aleluya(p)
    if p['k'] == 'SECUENCIA':
        return {'k': 'SEC', 'x': unir([s for s in p['lin']])}
    return lectura(p)

def arreglar(u):
    """salmos que llevan «O bien:» y cuyas estrofas quedaron dentro del aleluya siguiente"""
    P = u['partes']
    for i in range(len(P) - 1):
        if P[i]['k'] == 'SAL' and P[i + 1]['k'] == 'AL' and any(re.match(r'^O bien', l) for l in P[i]['lin']):
            lin = P[i + 1]['lin']
            j = next((n for n, l in enumerate(lin) if n > 0 and ll.RE_ALEL.match(l) and ll.RE_CITA.search(l)), None)
            if j: P[i]['lin'] += [l for l in lin[1:j] if not re.match(r'^Aleluya[,.]?$', l)]; P[i + 1]['lin'] = lin[j:]
    return u

def misas_de(u, nombre=None):
    arreglar(u)
    """divide la unidad en misas/opciones cuando se repite la primera lectura tras un evangelio"""
    grupos = [[]]
    for p in u['partes']:
        if p['k'] == 'PRIMERA LECTURA' and any(q['k'] in ('PRIMERA LECTURA',) for q in grupos[-1]):
            grupos.append([])
        grupos[-1].append(p)
    out = []
    for n, g in enumerate(grupos, 1):
        if not any(q['k'] == 'EVANGELIO' for q in g) and len(grupos) > 1 and not any(q['k'] == 'PRIMERA LECTURA' for q in g): continue
        m = {'l': [parte(q) for q in g]}
        nm = nombre if len(grupos) == 1 else ((nombre + ' · ' if nombre else '') + f'Opción {n}')
        if nm: m['n'] = nm
        out.append(m)
    if len(out) > 1:                                                # «El mismo señalado anteriormente»
        for m in out[1:]:
            for i, p in enumerate(m['l']):
                if p['k'] == 'E' and re.match(r'^El mismo', p.get('x', '')):
                    ev = next((q for q in out[0]['l'] if q['k'] == 'E'), None)
                    if ev: m['l'][i] = ev
    return out

def vacio(u): return not u['partes']

# ------------------------------------------------------------------ mapeo de domingos y fiestas
def clave_dom(T, est):
    """T = título normalizado; est = estado -> (clave, nombre de misa) o None"""
    if 'RAMOS' in T:
        est['ramos'] = True; return 'E-7', 'Procesión de las palmas'
    if est.get('ramos') and T.strip() == 'MISA': est['ramos'] = False; return 'E-7', 'Misa'
    if 'ADVIENTO' in T and 'DOMINGO' in T:
        n = numero(T); return (f'ADV{n}', None) if n else None
    if 'NATIVIDAD DEL SENOR' in T or ('NAVIDAD' in T and 'MISA' in T and 'DOMINGO' not in T and 'PASCUA' not in T):
        est['nav'] = True
    if est.get('nav') and re.search(r'VIGILIA', T) and 'PENTEC' not in T: est['nav'] = True; return 'NAV-1224', 'Misa vespertina de la vigilia de Navidad'
    if est.get('nav') and 'MEDIANOCHE' in T: return 'NAV-1225', 'Misa de medianoche'
    if est.get('nav') and 'AURORA' in T: return 'NAV-1225', 'Misa de la aurora'
    if est.get('nav') and re.search(r'MISA DEL DIA', T) and 'PASCUA' not in T and 'PENTEC' not in T:
        est['nav'] = False; return 'NAV-1225', 'Misa del día'
    if 'SAGRADA FAMILIA' in T or 'JESUS, MARIA Y JOSE' in T: est['nav'] = False; return 'NAV-S1', None
    if 'MADRE DE DIOS' in T: est['nav'] = False; return 'NAV-0101', None
    if 'DOMINGO' in T and 'DESPUES DE NAVIDAD' in T: return 'NAV-S2', None
    if 'EPIFANIA' in T and 'PRIMER DOMINGO' not in T: return 'NAV-0106', None
    if 'BAUTISMO' in T: return 'BAUT', None
    if 'CUARESMA' in T and 'DOMINGO' in T:
        n = numero(T); return (f'E{-49 + 7 * n}', None) if n else None
    if 'MISA CRISMAL' in T: return 'E-3', 'Misa crismal'
    if 'CENA DEL SENOR' in T: return 'E-3', 'Misa vespertina de la Cena del Señor'
    if 'VIERNES SANTO' in T: return 'E-2', None
    if 'VIGILIA PASCUAL' in T: return 'E-1', 'Vigilia pascual'
    if 'MISA DEL DIA DE PASCUA' in T: est['pent'] = False; return 'E0', None
    if 'PENTECOST' in T and 'VIGILIA' in T: est['pent'] = True; return 'E48', 'Misa vespertina de la vigilia de Pentecostés'
    if est.get('pent') and 'MISA DEL DIA' in T: return 'E49', 'Misa del día'
    if 'ASCENSION' in T: return 'E42', None
    if 'DOMINGO VII DE PASCUA' in T or 'SEPTIMO DOMINGO DE PASCUA' in T: return 'E42-VII', None
    if 'PASCUA' in T and 'DOMINGO' in T:
        n = numero(T); return (f'E{7 * (n - 1)}', None) if n and n >= 2 else None
    if 'CUERPO Y SANGRE' in T or 'CUEPO Y SANGRE' in T or 'CORPUS' in T: return 'E63', None
    if 'SANTISIMA TRINIDAD' in T: return 'E56', None
    if 'SAGRADO CORAZON' in T: return 'E68', None
    if 'CRISTO, REY' in T or 'CRISTO REY' in T or 'REY DEL UNIVERSO' in T: return 'OT34-6', None
    if 'DOMINGO' in T and 'PASCUA' not in T and 'DESPUES' not in T and 'ADVIENTO' not in T and 'CUARESMA' not in T:
        n = numero(T); return (f'OT{n}-6', None) if n and 2 <= n <= 34 else None
    return None

def dominical(L, a, b):
    est = {}; d = {}; sin = []
    for u in ll.unidades(L, a, b):
        if vacio(u):
            clave_dom(sin_acentos(u['t'].upper()), est); continue          # fija el estado (p. ej. «navidad», «ramos»)
        r = clave_dom(sin_acentos(u['t'].upper()), est)
        if not r: sin.append(u['t'][:70]); continue
        clave, nombre = r
        d.setdefault(clave, []).extend(misas_de(u, nombre))
    return d, sin

# ------------------------------------------------------------------ ferias del Tiempo Ordinario
def ferial_ot(L, a, b):
    d = {}; w = None; dprev = 9
    for u in ll.unidades(L, a, b):
        T = sin_acentos(u['t'].upper())
        m = re.search(r'(' + '|'.join(DIAS) + r')\b', T)
        if not m or not u['partes'] or 'SEMANA' not in T and 'DECIM' not in T and 'DUODECIM' not in T: continue
        dia = DIAS.index(m.group(1)); n = numero(T[m.end(1):])
        if dia <= dprev or w is None: w = n or ((w or 0) + 1)       # empieza semana (el número del título puede tener erratas)
        dprev = dia
        d[f'OT{w}-{dia}'] = [{'l': [parte(p) for p in u['partes']]}]
    return d

# ------------------------------------------------------------------ Adviento, Navidad, Cuaresma, Pascua
def tiempos(L, a, b):
    d = {}; ctx = {'t': None, 'w': None, 'antes': False, 'fecha': None}; sin = []
    for u in ll.unidades(L, a, b):
        T = sin_acentos(u['t'].upper())
        if 'ANTES DE LA EPIFANIA' in T: ctx['antes'] = True
        if 'DESPUES DE LA EPIFANIA' in T: ctx['antes'] = False
        if not u['partes']:
            m = re.fullmatch(r'(?:.*\b)?(\d{1,2}) DE (ENERO)', T)
            ctx['fecha'] = int(m.group(1)) if m else None
        if 'ADVIENTO' in T: ctx['t'] = 'ADV'
        if 'TIEMPO DE NAVIDAD' in T or 'OCTAVA DE NAVIDAD' in T: ctx['t'] = 'NAV'
        if 'TIEMPO DE CUARESMA' in T: ctx['t'] = 'CUA'
        if 'SEMANA SANTA' in T: ctx['t'] = 'SS'
        if 'TIEMPO PASCUAL' in T: ctx['t'] = 'PAS'
        if re.search(r'SEMANA DE (ADVIENTO|CUARESMA|PASCUA)', T) or 'OCTAVA DE PASCUA' in T:
            ctx['w'] = 1 if 'OCTAVA DE PASCUA' in T else numero(T)
        if not u['partes'] or 'LIBRE ELECCION' in T and not any(x in T for x in DIAS): continue
        if 'LIBRE ELECCION' in T: continue
        fecha = (re.findall(r'\b(\d{1,2}) DE (DICIEMBRE|ENERO)\b', T) or [None])[-1]
        fecha = re.match(r'(\d+) DE (\w+)', f'{fecha[0]} DE {fecha[1]}') if fecha else None
        dia = next((i for i, x in enumerate(DIAS) if re.search(r'\b' + x + r'\b', T)), None)
        clave = None; nombre = None
        if 'MIERCOLES DE CENIZA' in T: clave = 'E-46'
        elif 'MISA CRISMAL' in T: continue
        elif 'DESPUES DE CENIZA' in T: clave = {'JUEVES': 'E-45', 'VIERNES': 'E-44', 'SABADO': 'E-43'}[DIAS[dia].upper()] if DIAS[dia] in ('JUEVES', 'VIERNES', 'SABADO') else None
        elif ctx['t'] == 'SS' and dia is not None and 'SANTO' in T:
            clave = {'LUNES': 'E-6', 'MARTES': 'E-5', 'MIERCOLES': 'E-4'}.get(DIAS[dia]) if 'CRISMAL' not in T else None
        elif 'DESPUES DEL DOMINGO DE EPIFANIA' in T and ctx['fecha']:
            clave = f'NAV-01{ctx["fecha"]:02d}'; d[clave] = misas_de(u, nombre); continue
        elif fecha and 'DICIEMBRE' in fecha.group(2):
            dd = int(fecha.group(1)); clave = f'ADV-12{dd:02d}' if dd <= 24 else f'NAV-12{dd:02d}'
            if dd == 24: nombre = 'Misa de la mañana'
        elif fecha and 'ENERO' in fecha.group(2):
            dd = int(fecha.group(1))
            if ctx['antes'] and dd >= 6: continue                   # 6 y 7 de enero «antes de la Epifanía»: no se usan en España
            clave = f'NAV-01{dd:02d}'
        elif ctx['t'] == 'ADV' and dia is not None and ctx['w']: clave = f'ADV{ctx["w"]}-{dia}'
        elif ctx['t'] == 'CUA' and dia is not None and ctx['w']: clave = f'E{-41 + 7 * (ctx["w"] - 1) + dia}'
        elif ctx['t'] == 'PAS' and dia is not None and ctx['w']:
            clave = f'E{7 * (ctx["w"] - 1) + 1 + dia}'
            if 'MISA DE LA MANANA' in T: nombre = 'Misa de la mañana'
        if not clave: sin.append(u['t'][:70]); continue
        # Enero tras la Epifanía: la fecha va en la unidad anterior vacía («7 DE ENERO»)
        d.setdefault(clave, []).extend(misas_de(u, nombre))
    return d, sin

# ------------------------------------------------------------------ propio de los santos (sólo fiestas y solemnidades)
MESES = {'enero': 1, 'febrero': 2, 'marzo': 3, 'abril': 4, 'mayo': 5, 'junio': 6, 'julio': 7, 'agosto': 8,
         'septiembre': 9, 'octubre': 10, 'noviembre': 11, 'diciembre': 12}
RE_FECHA = re.compile(r'^(\d{1,2}) de (' + '|'.join(MESES) + r')$', re.I)
RE_RANGO = re.compile(r'^(Memoria|Fiesta|Solemnidad|Conmemoraci[óo]n)\b', re.I)

def mayusculas(t):
    peq = {'de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'a', 'o'}
    pal = t.lower().split()
    return ' '.join(w if (i and w in peq) else w[:1].upper() + w[1:] for i, w in enumerate(pal))

def santos(L, a=1078, b=1261):
    lineas = []; pag = 0
    for t, s in L:
        if t == '@PAG': pag = s; continue
        if a <= pag <= b and s: lineas.append((pag, s))
    cortes = [i for i, (_, s) in enumerate(lineas) if RE_FECHA.match(s)]
    d = {}; rangos = {}
    for n, i in enumerate(cortes):
        seg = [s for _, s in lineas[i:(cortes[n + 1] if n + 1 < len(cortes) else len(lineas))]]
        m = RE_FECHA.match(seg[0]); clave = f'{MESES[m.group(2).lower()]:02d}-{int(m.group(1)):02d}'
        j = next((k for k, s in enumerate(seg[1:9], 1) if RE_RANGO.match(s)), None)
        if j is None or seg[j].lower().startswith('memoria'): continue
        titulo = ' '.join(seg[1:j]); rango = seg[j]
        pseudo = [('@PAG', 1), ('L', 'MISA')] + [('L', s) for s in seg[j + 1:] if not re.fullmatch(r'(ENERO|FEBRERO|MARZO|ABRIL|MAYO|JUNIO|JULIO|AGOSTO|SEPTIEMBRE|OCTUBRE|NOVIEMBRE|DICIEMBRE)', s)]
        misas = []
        for u in ll.unidades(pseudo, 1, 1):
            if not any(p['k'] in ('PRIMERA LECTURA', 'EVANGELIO') for p in u['partes']): continue
            nombre = re.sub(r'^MISA MISA', 'MISA', u['t']).strip().capitalize() if u['t'].strip() != 'MISA' else None
            for mm in misas_de(u, nombre): misas.append(mm)
        if misas:
            d[clave] = {'t': mayusculas(titulo), 'r': rango.split('.')[0], 'm': misas}
    return d

def main(pdf):
    L = ll.cargar(pdf)
    DEST.mkdir(parents=True, exist_ok=True)
    for ciclo, (a, b) in {'A': (26, 200), 'B': (202, 407), 'C': (409, 597)}.items():
        d, sin = dominical(L, a, b)
        guardar(f'dom-{ciclo}.json', d); print(ciclo, len(d), 'claves; sin clave:', sin)
    # IV: primera lectura+salmo (año I: 599-799, año II: 893-1076) + evangelio común (800-892)
    ev = ferial_ot(L, 800, 892)
    for anyo, (a, b) in {'I': (599, 799), 'II': (893, 1076)}.items():
        pl = ferial_ot(L, a, b); d = {}
        for k, v in pl.items():
            e = ev.get(k); d[k] = [{'l': v[0]['l'] + (e[0]['l'] if e else [])}]
        guardar(f'ferial-{anyo}.json', d); print('ferial', anyo, len(d), 'claves; sin evangelio:', [k for k in d if k not in ev][:10])
    d, sin = tiempos(L, 1681, 1894)
    guardar('tiempos.json', d); print('tiempos', len(d), 'claves; sin clave:', sin)
    d = santos(L); guardar('santos.json', d); print('santos', len(d), 'fiestas/solemnidades:', {k: v['t'][:25] + '|' + v['r'] for k, v in list(d.items())})

def guardar(nombre, d):
    (DEST / nombre).write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else RAIZ / 'Leccionario.pdf')
