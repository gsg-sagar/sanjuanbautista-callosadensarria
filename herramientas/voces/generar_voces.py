# -*- coding: utf-8 -*-
"""
Genera las grabaciones de voz de la página Oración (rosario, oraciones y latín)
con las voces neuronales gratuitas de Microsoft Edge (paquete edge-tts).

  - Guarda los MP3 en  audio/
  - Escribe el índice en  datos/audio.json  (la web lo lee y, si una oración
    ha cambiado de texto, vuelve a usar la voz del dispositivo hasta regenerarla).
  - Solo genera lo nuevo o lo que ha cambiado; lo demás lo reutiliza.

Uso:  herramientas\\5-GENERAR-VOCES.bat   (o:  py -3 herramientas/voces/generar_voces.py [--todo])
"""
import asyncio, json, os, re, sys, unicodedata, datetime

# ---- voces (cámbialas aquí si quieres probar otras: edge-tts --list-voices) ----
VOZ_GUIA      = 'es-ES-AlvaroNeural'    # quien dirige el rosario
VOZ_RESPUESTA = 'es-ES-ElviraNeural'    # la respuesta de todos
VOZ_ORACIONES = 'es-ES-ElviraNeural'    # oraciones en castellano
VOZ_LATIN     = 'it-IT-DiegoNeural'     # latín (pronunciación eclesiástica, a la italiana)
VELOCIDAD     = '-6%'
VELOCIDAD_LAT = '-12%'

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DATOS = os.path.join(RAIZ, 'datos')
AUDIO = os.path.join(RAIZ, 'audio')

def leer(n):
    with open(os.path.join(DATOS, n + '.json'), encoding='utf-8') as f:
        return json.load(f)

# --- mismas funciones que assets/js/app.js (huella, slug, partirGuia, letaniasTexto) ---
def huella(s):
    h = 0x811c9dc5
    b = s.encode('utf-16-le')
    for i in range(0, len(b), 2):
        h ^= b[i] | (b[i + 1] << 8)
        h = (h * 0x01000193) & 0xffffffff
    dig = '0123456789abcdefghijklmnopqrstuvwxyz'
    if h == 0: return '0'
    r = ''
    while h: h, m = divmod(h, 36); r = dig[m] + r
    return r

def slug(s):
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if not ('\u0300' <= c <= '\u036f')).lower()
    return re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', s))

def partir_guia(texto, corte=None):
    if '\n' in texto:
        a, *b = texto.split('\n'); return a, '\n'.join(b)
    i = texto.find(corte) if corte else -1
    return (texto[:i].strip(), texto[i:].strip()) if i > 0 else (texto, '')

def letanias_texto(Lt):
    return '\n'.join([x.replace('|', ' ', 1) for x in Lt['inicio']] +
                     [i + ', ' + Lt['respuesta'] + '.' for i in Lt['invocaciones']] +
                     [x.replace('|', ' ', 1) for x in Lt['final']])

def limpio(t):
    t = re.sub(r'(?m)^\s*\[.*\]\s*$', '', t)   # indicaciones entre corchetes: no se leen
    t = re.sub(r'[℣℟]\.\s*', '', t)
    return re.sub(r'\s*\n\s*', '\n', t).strip()

# --- lista de grabaciones: id -> (texto que comprueba la web, [(voz, velocidad, texto), ...]) ---
def tareas():
    T = {}
    R = leer('rosario'); O = R['oraciones']; Lt = R['letanias']
    CORTE = {'padrenuestro': 'Danos hoy', 'avemaria': 'Santa María', 'gloria': 'Como era'}
    for k, (tit, txt) in O.items():
        g, r = partir_guia(txt, CORTE.get(k))
        partes = [(VOZ_GUIA, VELOCIDAD, limpio(g))] + ([(VOZ_RESPUESTA, VELOCIDAD, limpio(r))] if r.strip() else [])
        T['rg-' + k] = (txt, partes)
    ord_ = ['Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto']
    for serie, S in R['series'].items():
        for i, m in enumerate(S['misterios']):
            T[f'rg-mist-{serie}-{i + 1}'] = (m['nombre'] + '|' + m['fruto'],
                [(VOZ_GUIA, VELOCIDAD, f"{ord_[i]} misterio: {m['nombre']}. Fruto: {m['fruto']}.")])
    partes = []
    for x in Lt['inicio'] + Lt['invocaciones'] + Lt['final']:
        if '|' in x: a, b = x.split('|', 1)
        else: a, b = x + ',', Lt['respuesta'] + '.'
        partes += [(VOZ_GUIA, VELOCIDAD, a.strip()), (VOZ_RESPUESTA, VELOCIDAD, b.strip())]
    T['ros-letanias'] = (letanias_texto(Lt), partes)
    for g in leer('oraciones')['grupos']:
        for o in g['oraciones']:
            T['orc-' + slug(o['titulo'])] = (o['texto'], [(VOZ_ORACIONES, VELOCIDAD, limpio(o['texto']))])
    for o in leer('latin')['oraciones']:
        T[f"lat-{o['id']}-es"] = (o['es'], [(VOZ_ORACIONES, VELOCIDAD, limpio(o['es']))])
        T[f"lat-{o['id']}-la"] = (o['la'], [(VOZ_LATIN, VELOCIDAD_LAT, limpio(o['la']))])
    # Rezar a dos coros: cada parte por separado (guía y respuesta)
    def coro(q, texto):
        texto = texto.strip()
        if texto: T[f'co-{q}-{huella(texto)}'] = (texto, [(VOZ_GUIA if q == 'g' else VOZ_RESPUESTA, VELOCIDAD, limpio(texto))])
    for k, (tit, txt) in O.items():
        g, r = partir_guia(txt, CORTE.get(k)); coro('g', g); coro('r', r)
    for x in Lt['inicio'] + Lt['final']:
        a, b = x.split('|', 1); coro('g', a); coro('r', b)
    for i in Lt['invocaciones']:
        coro('g', i + ','); coro('r', Lt['respuesta'] + '.')
    # Vía Crucis
    V = leer('viacrucis'); A = V.get('adoracion', ['', '']); J = V.get('jaculatoria', ['', ''])
    ORD = ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena', 'Décima',
           'Undécima', 'Duodécima', 'Decimotercera', 'Decimocuarta', 'Decimoquinta']
    if V.get('inicio', {}).get('texto'):
        T['vc-inicio'] = (V['inicio']['texto'], [(VOZ_GUIA, VELOCIDAD, V['inicio']['texto'])])
    for i, e in enumerate(V['estaciones']):
        src = '|'.join([e['titulo'], e['meditacion'], e['oracion'], A[0], A[1], J[0], J[1]])
        T[f'vc-{i + 1}'] = (src, [(VOZ_GUIA, VELOCIDAD, f"{ORD[i] if i < len(ORD) else str(i + 1)} estación: {e['titulo']}.\n{A[0]}"),
                                  (VOZ_RESPUESTA, VELOCIDAD, A[1]),
                                  (VOZ_GUIA, VELOCIDAD, f"{e['meditacion']}\n{e['oracion']}\n{J[0]}"),
                                  (VOZ_RESPUESTA, VELOCIDAD, J[1])])
    if V.get('final', {}).get('texto'):
        T['vc-final'] = (V['final']['texto'], [(VOZ_GUIA, VELOCIDAD, V['final']['texto'])])
    # Novenas
    for nv in leer('novenas')['novenas']:
        T[f"nov-{nv['id']}-oracion"] = (nv['oracion'], [(VOZ_ORACIONES, VELOCIDAD, nv['oracion'])])
        for n, d in enumerate(nv['dias'], 1):
            T[f"nov-{nv['id']}-{n}"] = ('|'.join([d['tema'], d['reflexion'], d['peticion']]),
                [(VOZ_ORACIONES, VELOCIDAD, f"Día {n}. {d['tema']}.\n{d['reflexion']}\n{d['peticion']}")])
    # Confesión
    C = leer('confesion')
    if C.get('contricion'):
        T['conf-contricion'] = (C['contricion'], [(VOZ_ORACIONES, VELOCIDAD, C['contricion'])])
    # Ángelus / Regina Coeli de la portada (con el avemaría completo, dos voces)
    ave = O['avemaria'][1]
    for g in leer('oraciones')['grupos']:
        for o in g['oraciones']:
            if o['titulo'] not in ('Ángelus', 'Regina Coeli'): continue
            txt = o['texto'].replace('Dios te salve, María…', ave)
            partes, turno = [], 0
            for linea in txt.split('\n'):
                if linea.startswith('℣.'): partes.append((VOZ_GUIA, VELOCIDAD, limpio(linea)))
                elif linea.startswith('℟.'): partes.append((VOZ_RESPUESTA, VELOCIDAD, limpio(linea)))
                elif linea.startswith('Dios te salve'):
                    a, b = partir_guia(linea, 'Santa María')
                    partes += [(VOZ_GUIA, VELOCIDAD, a), (VOZ_RESPUESTA, VELOCIDAD, b)]
                elif linea.startswith('Oremos'): partes.append((VOZ_GUIA, VELOCIDAD, linea))
                else:
                    partes.append((VOZ_GUIA if turno % 2 == 0 else VOZ_RESPUESTA, VELOCIDAD, linea)); turno += 1
            T['mediodia-angelus' if o['titulo'] == 'Ángelus' else 'mediodia-regina'] = (txt, partes)
    return T

async def sintetizar(edge_tts, voz, vel, texto):
    datos = b''
    for intento in range(3):
        try:
            datos = b''
            async for c in edge_tts.Communicate(texto, voz, rate=vel).stream():
                if c['type'] == 'audio': datos += c['data']
            if datos: return datos
        except Exception as e:
            if intento == 2: raise
            await asyncio.sleep(2 + intento * 3)
    return datos

async def principal(todo=False):
    try:
        import edge_tts
    except ImportError:
        print('Falta el paquete edge-tts. Ejecute:  py -3 -m pip install edge-tts'); return 1
    os.makedirs(AUDIO, exist_ok=True)
    ruta_idx = os.path.join(DATOS, 'audio.json')
    previo = {}
    if os.path.exists(ruta_idx):
        try: previo = json.load(open(ruta_idx, encoding='utf-8')).get('audios', {})
        except Exception: previo = {}
    T = tareas(); nuevo = {}; hechos = saltados = errores = 0
    for n, (aid, (src, partes)) in enumerate(T.items(), 1):
        h = huella(src); fichero = aid + '.mp3'; destino = os.path.join(AUDIO, fichero)
        firma = '|'.join(v + v2 for v, v2, _ in partes)
        if not todo and previo.get(aid, {}).get('h') == h and previo[aid].get('v') == firma and os.path.exists(destino):
            nuevo[aid] = previo[aid]; saltados += 1; continue
        print(f'[{n}/{len(T)}] {aid} ...', flush=True)
        try:
            audio = b''
            for voz, vel, texto in partes:
                if texto: audio += await sintetizar(edge_tts, voz, vel, texto)
            with open(destino, 'wb') as f: f.write(audio)
            nuevo[aid] = {'f': fichero, 'h': h, 'v': firma}; hechos += 1
        except Exception as e:
            errores += 1; print('   ERROR:', e)
    with open(ruta_idx, 'w', encoding='utf-8') as f:
        json.dump({'generado': datetime.date.today().isoformat(),
                   'voces': {'guia': VOZ_GUIA, 'respuesta': VOZ_RESPUESTA, 'oraciones': VOZ_ORACIONES, 'latin': VOZ_LATIN},
                   'audios': nuevo}, f, ensure_ascii=False, indent=1)
    # borra grabaciones que ya no se usan
    usados = {v['f'] for v in nuevo.values()}
    for x in os.listdir(AUDIO):
        if x.endswith('.mp3') and x not in usados:
            try: os.remove(os.path.join(AUDIO, x))
            except OSError: pass
    print(f'\nListo: {hechos} generadas, {saltados} sin cambios, {errores} con error.')
    return 1 if errores else 0

if __name__ == '__main__':
    sys.exit(asyncio.run(principal('--todo' in sys.argv)))
