/* ==========================================================================
   Parroquia de San Juan Bautista · Callosa d'en Sarrià
   Un solo script, sin dependencias. Lee los archivos de /datos (editables
   desde el panel) y pinta horarios, avisos, calendario, galería, etc.
   ========================================================================== */
(() => {
'use strict';

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const DIA = 86400000;
const CLAVES = ['dom','lun','mar','mie','jue','vie','sab'];     // getUTCDay()
const ORDEN  = ['lun','mar','mie','jue','vie','sab','dom'];
const LOCALES = { es: 'es-ES', va: 'ca', en: 'en-GB' };

let lang = 'es';
let textos = {};
const cache = {};

const store = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } },
  set(k,v){ try { localStorage.setItem(k,v); } catch(e){} }
};
const cargar = n => cache[n] || (cache[n] = fetch(`datos/${n}.json`, { cache: 'no-cache' })
  .then(r => { if (!r.ok) throw new Error('No se pudo cargar ' + n); return r.json(); }));
const t = k => (textos[k] && (textos[k][lang] || textos[k].es)) || '';
const L = o => (o && (o[lang] || o.es)) || '';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const parrafos = s => esc(s).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g,'<br>')}</p>`).join('');
const R = p => String(p || '').replace(/^\/+/, '');
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

/* ---------- fechas (todo en hora de Madrid, tratada como "reloj de pared") ---------- */
function ahoraMadrid(){
  const p = new Intl.DateTimeFormat('en-GB', { timeZone:'Europe/Madrid', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).formatToParts(new Date());
  const g = x => +p.find(q => q.type === x).value;
  return new Date(Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')));
}
const dia0 = d => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
const sumaDias = (d, n) => new Date(d.getTime() + n * DIA);
const iso = d => d.toISOString().slice(0, 10);
const parseISO = s => { const [y,m,d] = String(s).slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const conHora = (d, hhmm) => { const [h,m] = (hhmm || '00:00').split(':').map(Number); return new Date(d.getTime() + (h * 60 + m) * 60000); };
const fmt = (d, o) => new Intl.DateTimeFormat(LOCALES[lang], Object.assign({ timeZone:'UTC' }, o)).format(d);
const nombreDia = (clave, estilo) => fmt(new Date(Date.UTC(2024, 0, 1 + ORDEN.indexOf(clave))), { weekday: estilo || 'long' });
const pluralDia = clave => { const n = nombreDia(clave); return /s$/.test(n) ? n : n + 's'; };
function lista(arr){
  if (arr.length < 2) return arr.join('');
  try { return new Intl.ListFormat(LOCALES[lang], { style:'long', type:'conjunction' }).format(arr); }
  catch(e){ return arr.slice(0, -1).join(', ') + ' / ' + arr[arr.length - 1]; }
}
const diasTexto = dias => dias.length === 7 ? t('hor.dias.todos') : lista(dias.map(pluralDia));

/* ---------- año litúrgico ---------- */
function pascua(y){
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
        f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
        i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7,
        m = Math.floor((a + 11 * h + 22 * l) / 451), mes = Math.floor((h + l - 7 * m + 114) / 31),
        dia = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(y, mes - 1, dia);
}
function adviento1(y){
  const dow = new Date(Date.UTC(y, 11, 25)).getUTCDay();
  const cuartoDomingo = Date.UTC(y, 11, 25) - (dow === 0 ? 7 : dow) * DIA;
  return cuartoDomingo - 21 * DIA;
}
function tiempoLiturgico(d){
  const y = d.getUTCFullYear(), x = Date.UTC(y, d.getUTCMonth(), d.getUTCDate());
  const P = pascua(y), ceniza = P - 46 * DIA, pent = P + 49 * DIA, adv = adviento1(y);
  const ene6 = Date.UTC(y, 0, 6), dow6 = new Date(ene6).getUTCDay();
  const bautismo = ene6 + (dow6 === 0 ? 7 : 7 - dow6) * DIA;
  if (x >= adv) return x >= Date.UTC(y, 11, 25) ? 'navidad' : 'adviento';
  if (x <= bautismo) return 'navidad';
  if (x >= ceniza && x < P) return 'cuaresma';
  if (x >= P && x <= pent) return 'pascua';
  return 'ordinario';
}

/* ---------- detalle del tiempo litúrgico (semana, domingos especiales) ---------- */
const rell = (k, o) => t(k).replace('{o}', o).replace('{n}', o);
function domingoDe(x){ return x - new Date(x).getUTCDay() * DIA; }
function detalleLiturgico(d){
  const y = d.getUTCFullYear(), x = Date.UTC(y, d.getUTCMonth(), d.getUTCDate()), dow = new Date(x).getUTCDay();
  const tl = tiempoLiturgico(d), P = pascua(y), ceniza = P - 46 * DIA, pent = P + 49 * DIA, adv = adviento1(y);
  const ene6 = Date.UTC(y, 0, 6), dow6 = new Date(ene6).getUTCDay(), bautismo = ene6 + (dow6 === 0 ? 7 : 7 - dow6) * DIA;
  const fem = n => t('lit.of' + n), mas = n => t('lit.om' + n), dia = ms => new Date(ms).getUTCDate(), mes = ms => new Date(ms).getUTCMonth();
  if (tl === 'adviento'){
    const n = Math.floor((x - adv) / (7 * DIA)) + 1;
    return (dow === 0 ? rell('lit.domAdv', mas(n)) : rell('lit.semAdv', fem(n))) + (n === 3 ? ' · ' + t('lit.gaudete') : '');
  }
  if (tl === 'navidad'){
    if (mes(x) === 11){
      if (dia(x) === 25) return t('lit.natividad');
      const nav25 = new Date(Date.UTC(y, 11, 25)).getUTCDay();
      if (dow === 0 || (nav25 === 0 && dia(x) === 30)) return t('lit.sagradaFamilia');
      return t('lit.octavaNavidad');
    }
    if (dia(x) === 1) return t('lit.santaMaria');
    if (x === ene6) return t('lit.epifania');
    if (x === bautismo) return t('lit.bautismo');
    if (dow === 0 && x < ene6) return t('lit.domNavidad2');
    return t('lit.navidad');
  }
  if (tl === 'cuaresma'){
    if (x === ceniza) return t('lit.ceniza');
    const dom1 = ceniza + 4 * DIA;
    if (x < dom1) return t('lit.postCeniza');
    if (x >= P - 7 * DIA){
      return [t('lit.ramos'), t('lit.lunesSanto'), t('lit.martesSanto'), t('lit.miercolesSanto'), t('lit.jueves'), t('lit.viernes'), t('lit.sabadoSanto')][Math.round((x - (P - 7 * DIA)) / DIA)];
    }
    const n = Math.floor((x - dom1) / (7 * DIA)) + 1;
    return dow === 0 ? rell('lit.domCua', mas(n)) + (n === 4 ? ' · ' + t('lit.laetare') : '') : rell('lit.semCua', fem(n));
  }
  if (tl === 'pascua'){
    if (x === P) return t('lit.pascuaDia');
    if (x === pent) return t('lit.pentecostes');
    const k = Math.floor((x - P) / (7 * DIA));
    if (dow === 0) return rell('lit.domPas', mas(k + 1));
    return k === 0 ? t('lit.octavaPascua') : rell('lit.semPas', fem(k + 1));
  }
  // tiempo ordinario
  if (x === pent + 7 * DIA) return t('lit.trinidad');
  if (x === adv - 7 * DIA) return t('lit.cristoRey');
  const n = x < ceniza ? 1 + (domingoDe(x) - domingoDe(bautismo)) / (7 * DIA) : 34 - ((adv - 7 * DIA) - domingoDe(x)) / (7 * DIA);
  return rell(dow === 0 ? 'lit.domOrd' : 'lit.semOrd', n);
}
const COLOR = { adviento:'morado', cuaresma:'morado', navidad:'blanco', pascua:'blanco', ordinario:'verde' };
function fechasLiturgicas(desde){
  const out = [];
  [desde.getUTCFullYear(), desde.getUTCFullYear() + 1].forEach(y => {
    const P = pascua(y);
    [['lit.adviento1', adviento1(y)], ['lit.natividad', Date.UTC(y, 11, 25)], ['lit.epifania', Date.UTC(y, 0, 6)],
     ['lit.ceniza', P - 46 * DIA], ['lit.ramos', P - 7 * DIA], ['lit.jueves', P - 3 * DIA],
     ['lit.viernes', P - 2 * DIA], ['lit.pascuaDia', P], ['lit.pentecostes', P + 49 * DIA]]
      .forEach(([k, ms]) => out.push({ k, f: new Date(ms) }));
  });
  return out.filter(o => o.f >= desde).sort((a, b) => a.f - b.f).slice(0, 8);
}
/* el punto de la cabecera lleva el color litúrgico del día (datos/liturgia.json); el resto de la web, el del tiempo */
async function colorPunto(){
  const p = $('.cabecera .punto'); if (!p) return;
  const LT = await cargar('liturgia').catch(() => null);
  p.dataset.dia = colorDia({ LT:LT || {} }, dia0(ahoraMadrid()));
}
/* nombres de solemnidades y fiestas para la cabecera: [castellano, valenciano, inglés] según el nombre de datos/liturgia.json */
const NOMBRES_FIESTA = {
  'Inmaculada Concepción de María':['Inmaculada Concepción de María', 'Immaculada Concepció de Maria', 'Immaculate Conception of Mary'],
  'José, Esposo de María':['San José, esposo de María', 'Sant Josep, espòs de Maria', 'Saint Joseph, husband of Mary'],
  'Anunciación':['Anunciación del Señor', 'Anunciació del Senyor', 'Annunciation of the Lord'],
  'Sagrado Corazón de Jesús':['Sagrado Corazón de Jesús', 'Sagrat Cor de Jesús', 'Sacred Heart of Jesus'],
  'Nacimiento de Juan Bautista':['Natividad de San Juan Bautista', 'Nativitat de Sant Joan Baptista', 'Birth of Saint John the Baptist'],
  'San Pedro y San Pablo, apóstoles':['San Pedro y San Pablo', 'Sant Pere i Sant Pau', 'Saints Peter and Paul'],
  'Santiago, apóstol, Patrono de España':['Santiago apóstol', 'Sant Jaume apòstol', 'Saint James the Apostle'],
  'La Asunción de la Santísima Virgen María':['Asunción de la Virgen María', 'Assumpció de la Mare de Déu', 'Assumption of the Virgin Mary'],
  'Todos los Santos':['Todos los Santos', 'Tots Sants', 'All Saints'],
  'Conmemoración de todos los fieles difuntos':['Todos los fieles difuntos', 'Tots els fidels difunts', 'All Souls'],
  'San Esteban, Primer mártir':['San Esteban', 'Sant Esteve', 'Saint Stephen'],
  'Santos Inocentes, mártires':['Santos Inocentes', 'Sants Innocents', 'Holy Innocents'],
  'Conversión de San Pablo, apóstol':['Conversión de San Pablo', 'Conversió de Sant Pau', 'Conversion of Saint Paul'],
  'Presentación de Jesús en el Templo':['Presentación del Señor', 'Presentació del Senyor', 'Presentation of the Lord'],
  'Cátedra de San Pedro, apóstol':['Cátedra de San Pedro', 'Càtedra de Sant Pere', 'Chair of Saint Peter'],
  'San Isidoro, obispo y doctor de la Iglesia':['San Isidoro', 'Sant Isidor', 'Saint Isidore'],
  'Santa Catalina de Siena, virgen, doctora de la Iglesia y Patrona Secundaria de Europa':['Santa Catalina de Siena', 'Santa Caterina de Siena', 'Saint Catherine of Siena'],
  'Santos Felipe y Santiago, apóstoles':['Santos Felipe y Santiago', 'Sants Felip i Jaume', 'Saints Philip and James'],
  'San Matías, apóstol':['San Matías', 'Sant Maties', 'Saint Matthias'],
  'Jesucristo, Sumo y Eterno Sacerdote':['Jesucristo, Sumo y Eterno Sacerdote', 'Jesucrist, Summe i Etern Sacerdot', 'Jesus Christ, Eternal High Priest'],
  'Visitación de la Santísima Virgen María':['Visitación de la Virgen María', 'Visitació de la Mare de Déu', 'Visitation of the Virgin Mary'],
  'Santo Tomás, apóstol':['Santo Tomás apóstol', 'Sant Tomàs apòstol', 'Saint Thomas the Apostle'],
  'Santa María Magdalena':['Santa María Magdalena', 'Santa Maria Magdalena', 'Saint Mary Magdalene'],
  'Santa Brígida, religiosa, patrona de Europa':['Santa Brígida', 'Santa Brígida', 'Saint Bridget'],
  'Transfiguración':['Transfiguración del Señor', 'Transfiguració del Senyor', 'Transfiguration of the Lord'],
  'Santa Teresa Benedicta de la Cruz (Edith Stein), virgen, mártir y Patrona Secundaria de Europa':['Santa Teresa Benedicta de la Cruz', 'Santa Teresa Beneta de la Creu', 'Saint Teresa Benedicta of the Cross'],
  'San Lorenzo, diácono y mártir':['San Lorenzo', 'Sant Llorenç', 'Saint Lawrence'],
  'San Bartolomé, apóstol':['San Bartolomé', 'Sant Bartomeu', 'Saint Bartholomew'],
  'Natividad de la Bienaventurada Virgen María':['Natividad de la Virgen María', 'Nativitat de la Mare de Déu', 'Birth of the Virgin Mary'],
  'Exaltación de la Santa Cruz':['Exaltación de la Santa Cruz', 'Exaltació de la Santa Creu', 'Exaltation of the Holy Cross'],
  'San Mateo, apóstol y evangelista':['San Mateo', 'Sant Mateu', 'Saint Matthew'],
  'Santos Arcángeles Miguel, Gabriel y Rafael':['Santos Arcángeles', 'Sants Arcàngels', 'Holy Archangels'],
  'Nuestra Señora del Pilar':['Nuestra Señora del Pilar', 'Mare de Déu del Pilar', 'Our Lady of the Pillar'],
  'Santa Teresa de Jesús, virgen y doctora de la Iglesia':['Santa Teresa de Jesús', 'Santa Teresa de Jesús', 'Saint Teresa of Jesus'],
  'San Lucas, evangelista':['San Lucas', 'Sant Lluc', 'Saint Luke'],
  'Santos Simón y Judas, apóstoles':['Santos Simón y Judas', 'Sants Simó i Judes', 'Saints Simon and Jude'],
  'Dedicación de la basílica de Letrán':['Dedicación de la basílica de Letrán', 'Dedicació de la basílica del Laterà', 'Dedication of the Lateran Basilica'],
  'San Andrés, apóstol':['San Andrés', 'Sant Andreu', 'Saint Andrew'],
  'San Juan, apóstol y evangelista':['San Juan evangelista', 'Sant Joan evangelista', 'Saint John the Evangelist'],
  'San Basilio Magno y San Gregorio Nacianceno, obispos y doctores de la Iglesia':['San Basilio y San Gregorio', 'Sant Basili i Sant Gregori', 'Saints Basil and Gregory'],
  'Santos Marta, María y Lázaro':['Santos Marta, María y Lázaro', 'Sants Marta, Maria i Llàtzer', 'Saints Martha, Mary and Lazarus'],
  'Bienaventurada Virgen María de los dolores':['Nuestra Señora de los Dolores', 'Mare de Déu dels Dolors', 'Our Lady of Sorrows'],
  'Bienaventurada Virgen María del Rosario':['Nuestra Señora del Rosario', 'Mare de Déu del Roser', 'Our Lady of the Rosary'],
  'María, Madre de la Iglesia': ['María, Madre de la Iglesia', 'Maria, Mare de l\'Església', 'Mary, Mother of the Church'],
  'San Cornelio, papa, y Cipriano, obispo, mártires':['San Cornelio y San Cipriano', 'Sant Corneli i Sant Cebrià', 'Saints Cornelius and Cyprian'],
  'Santos Andrés Kim Taegon, presbítero, Pablo Chong Hasang y compañeros, mártires':['San Andrés Kim y compañeros', 'Sant Andreu Kim i companys', 'Saint Andrew Kim and companions'],
  'Santos Andrés Dung-Lac, presbítero, y compañeros, mártires':['San Andrés Dung-Lac y compañeros', 'Sant Andreu Dung-Lac i companys', 'Saint Andrew Dung-Lac and companions'],
  'Santos Pedro Poveda Castroverde e Inocencio de la Inmaculada Canoura Arnau, presbíteros, y compañeros, mártires':['San Pedro Poveda y compañeros', 'Sant Pere Poveda i companys', 'Saint Pedro Poveda and companions']
};
/* Lo que se celebra hoy. Los domingos y días propios del tiempo ya los nombra detalleLiturgico() en los tres idiomas */
function celebracionDelDia(LT, d){
  const y = d.getUTCFullYear(), x = dia0(d).getTime(), P = pascua(y), base = detalleLiturgico(d), lt = LT && LT[iso(d)];
  if (x === P + 42 * DIA) return t('lit.ascension');
  if (x === P + 63 * DIA) return t('lit.corpus');
  if (!lt || !['SOLEMNITY', 'FEAST', 'MEMORIAL'].includes(lt[1])) return base;
  const nom = NOMBRES_FIESTA[lt[0]];
  if (nom) return nom[lang === 'va' ? 1 : lang === 'en' ? 2 : 0];
  // Navidad, Epifanía, Pascua y su octava, Pentecostés, Trinidad, Cristo Rey…: ya están en «base»
  if (lt[1] !== 'MEMORIAL' || lang !== 'es') return base;
  return lt[0].split(',')[0];
}
function pintarTiempo(){
  const hoy = ahoraMadrid(), tl = tiempoLiturgico(hoy);
  document.documentElement.dataset.lit = COLOR[tl]; store.set('lit', COLOR[tl]);
  const el = $('#dia-lit'); if (!el) return;
  const poner = txt => { el.innerHTML = `${esc(txt)}<span class="fecha-lit"><span class="sep-lit"> · </span>${esc(cap(fmt(hoy, { weekday:'long', day:'numeric', month:'long' })))}</span>`; };
  const base = detalleLiturgico(hoy); poner(base); el.removeAttribute('title');
  cargar('liturgia').then(LT => { const c = celebracionDelDia(LT, hoy); if (c !== base){ poner(c); el.title = base; } }).catch(() => {});
}

/* ---------- compartir por WhatsApp: un enlace normal, sin scripts ni rastreo de terceros ---------- */
const WEB = 'https://www.parroquiacallosadensarria.es/';
const ICO_WA = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"/><path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/></svg>';
function compartir(titulo, ruta, texto){
  const cuerpo = texto && texto.length <= 900 ? texto.trim() + '\n\n' : '';
  const msg = `*${titulo}*\n\n${cuerpo}${WEB}${ruta}`;
  return `<p class="compartir-p"><a class="compartir" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener" aria-label="${esc(t('comp.aria'))}: ${esc(titulo)}">${ICO_WA}<span>${esc(t('comp.wa'))}</span></a></p>`;
}
const slugTexto = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const idAviso = a => 'aviso-' + [a.fecha, slugTexto(a.titulo && a.titulo.es)].filter(Boolean).join('-');

/* ---------- horarios: ocurrencias concretas con cambios aplicados ---------- */
function lugarNombre(H, id){
  if (id === 'despacho') return t('hor.tipo.despacho');
  const l = (H.lugares || []).find(x => x.id === id);
  return l ? L(l.nombre) : '';
}
function ocurrencias(H, desde, n){
  const out = [];
  for (let i = 0; i < n; i++){
    const d = sumaDias(desde, i), clave = CLAVES[d.getUTCDay()], f = iso(d);
    (H.celebraciones || []).forEach(c => {
      if ((c.dias || []).includes(clave)) out.push({ fecha:d, inicio:conHora(d, c.hora), hora:c.hora, lugar:c.lugar, tipo:c.tipo });
    });
    (H.cambios || []).filter(x => x.fecha === f).forEach(x => {
      if (x.accion === 'suspender'){
        out.forEach(o => {
          if (iso(o.fecha) === f && (!x.lugar || x.lugar === 'todos' || o.lugar === x.lugar) && (!x.hora || o.hora === x.hora) && (!x.tipo || x.tipo === 'todos' || o.tipo === x.tipo)){ o.suspendida = true; o.nota = x.nota; }
        });
      } else if (x.accion === 'anadir'){
        out.push({ fecha:d, inicio:conHora(d, x.hora), hora:x.hora || '', lugar:x.lugar, tipo:x.tipo || 'misa', extra:true, nota:x.nota });
      }
    });
  }
  return out.sort((a, b) => a.inicio - b.inicio);
}

/* ---------- módulo: próximas celebraciones (portada) ---------- */
async function proximas(){
  const cont = $('#proximas-lista'); if (!cont) return;
  const D = await datosCal(), H = D.H;
  const ahora = ahoraMadrid(), hoy = dia0(ahora);
  let todas = [];
  for (let i = 0; i < 9; i++) todas = todas.concat(misasDia(D, sumaDias(hoy, i)));
  const lista3 = todas.filter(o => o.tipo === 'misa' && !o.suspendida && o.inicio >= ahora).sort((a, b) => a.inicio - b.inicio).slice(0, 3);
  if (!lista3.length){ cont.innerHTML = `<li class="vacio">${esc(t('home.sinProximas'))}</li>`; return; }
  cont.innerHTML = lista3.map(o => {
    const dif = Math.round((dia0(o.inicio) - hoy) / DIA);
    const quien = dif === 0 ? t('common.hoy') : dif === 1 ? t('common.manana') : cap(fmt(o.fecha, { weekday:'long' }));
    const fecha = fmt(o.fecha, { day:'numeric', month:'short' });
    const donde = o.lugar ? lugarNombre(H, o.lugar) : (o.especial ? t('cal.especial') : '');
    return `<li class="prox${dif === 0 ? ' prox--hoy' : ''}">
      <span class="prox-dia"><b>${esc(quien)}</b> · ${esc(fecha)}</span>
      <span class="prox-hora">${esc(o.hora)}</span>
      <span class="prox-lugar">${esc(o.texto || t('hor.tipo.' + o.tipo))}<small>${esc(donde)}</small></span>
    </li>`;
  }).join('');
}

/* ---------- módulo: avisos ---------- */
const avisosVigentes = datos => {
  const hoy = iso(dia0(ahoraMadrid()));
  return (datos.avisos || []).filter(a => !a.caduca || a.caduca >= hoy)
    .sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0) || (b.fecha || '').localeCompare(a.fecha || ''));
};
function htmlAviso(a, nivel){
  const h = nivel === 2 ? 'h2' : 'h3';
  const d = a.fecha ? parseISO(a.fecha) : null;
  const fecha = d ? `<div class="aviso-fecha"><span class="d">${fmt(d, { day:'numeric' })}</span><span class="m">${esc(fmt(d, { month:'short', year:'numeric' }))}</span></div>` : '<div></div>';
  return `<article class="aviso${a.destacado ? ' aviso--destacado' : ''}" id="${esc(idAviso(a))}">${fecha}<div>
    ${a.destacado ? `<span class="rotulo etiqueta-aviso">${esc(t('avi.destacado'))}</span>` : ''}
    <${h} class="aviso-tit">${esc(L(a.titulo))}</${h}>${parrafos(L(a.texto))}
    ${a.imagen ? `<img src="${esc(R(a.imagen))}" alt="" loading="lazy">` : ''}
    ${a.enlace ? `<p><a class="flecha" href="${esc(a.enlace)}">${esc(t('avi.verHorario'))}</a></p>` : ''}
    ${compartir(L(a.titulo), 'avisos.html#' + idAviso(a), L(a.texto))}
  </div></article>`;
}
async function avisosPagina(){
  const cont = $('#avisos-lista'); if (!cont) return;
  const lst = avisosVigentes(await cargar('avisos'));
  cont.innerHTML = lst.length ? lst.map(x => htmlAviso(x, 2)).join('') : `<p class="vacio">${esc(t('avi.vacio'))}</p>`;
}
async function avisosPortada(){
  const cont = $('#avisos-home'); if (!cont) return;
  const lst = avisosVigentes(await cargar('avisos')).slice(0, 3);
  cont.innerHTML = lst.length ? lst.map(x => htmlAviso(x, 3)).join('') : `<p class="vacio">${esc(t('home.avisosVacio'))}</p>`;
}

/* ---------- módulo: horario especial de Navidad ---------- */
async function oficioPagina(){
  const box = $('#oficio-parroquia'); if (!box) return;
  const O = await cargar('oficio'), ul = $('.oficio-lista', box);
  const h = (O.horas || []).filter(x => x.hora || L(x.nombre));
  if (!h.length) return;
  ul.innerHTML = h.map(x => `<li><b>${esc(x.hora || '')}</b> · ${esc(L(x.nombre))}${L(x.lugar) ? ` <span class="navi-lugar">${esc(L(x.lugar))}</span>` : ''}</li>`).join('');
  box.hidden = false;
}
async function navidadPagina(){
  const sec = $('#navidad'); if (!sec) return;
  const N = await cargar('navidad'), PA = await cargar('pastoral').catch(() => ({}));
  const hoyS = iso(dia0(ahoraMadrid()));
  if (!N.dias || !N.dias.length || (N.hasta && hoyS > N.hasta)){ sec.hidden = true; return; }
  let mes = '';
  const filas = N.dias.map(dd => {
    const f = parseISO(dd.fecha), m = fmt(f, { month:'long', year:'numeric' });
    const cab = m !== mes ? `<li class="navi-mes"><span class="rotulo">${esc(cap(m))}</span></li>` : ''; mes = m;
    const misas = (dd.misas || []).map(x => {
      const lugar = x.lugar ? ` <span class="navi-lugar">${esc(t('hor.navi.' + x.lugar))}</span>` : '';
      return `<p><b>${esc(x.hora)}</b> · ${esc(L(x.texto))}${lugar}</p>`;
    }).join('');
    return `${cab}<li class="navi-dia${dd.fecha === hoyS ? ' hoy' : ''}"><div class="navi-fecha"><span class="n">${fmt(f, { day:'numeric' })}</span><span class="s">${esc(cap(fmt(f, { weekday:'long' })))}</span>${L(dd.nombre) ? `<em>${esc(L(dd.nombre))}</em>` : ''}</div><div class="navi-misas">${misas}</div></li>`;
  }).join('');
  sec.innerHTML = `<h2>${esc(L(N.titulo))}</h2><p class="navi-lead">${esc(t('hor.navi.lead'))}</p><ul class="navi-lista">${filas}</ul>${(PA.grupos || []).some(g => g.pausa) ? `<p class="navi-cancel"><s>${esc(t('hor.navi.catequesis').split(':')[0])}</s> · ${esc(t('pas.cancelado'))}</p>` : ''}`;
  sec.hidden = false;
}
/* ---------- módulo: lecturas de hoy (texto vía Evangelizo; respaldo: enlace a Vatican News) ---------- */
const EVZ = 'https://feed.evangelizo.org/v2/reader.php';
function evzTexto(html){
  const cred = (html.match(/(Extra[ií]do de la Biblia[^\n<]*|Copyright[^\n<]*)/) || [''])[0].trim();
  const cuerpo = html.replace(/\s*<br \/>\s*(Extra[ií]do de la Biblia|Copyright)[\s\S]*$/, '').replace(/<br\s*\/?>/gi, '\n');
  const d = new DOMParser().parseFromString(cuerpo, 'text/html');
  return { texto: (d.body.textContent || '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), cred };
}
async function evzPedir(f, params){
  const r = await fetch(EVZ + '?' + new URLSearchParams({ date: f, ...params }).toString());
  if (!r.ok) throw new Error(r.status);
  return r.text();
}
/*LECC-INI*/
/* ---------- Leccionario: qué lecturas tocan cada día (ciclo A/B/C, año I/II). Igual que herramientas/lecturas/leccionario.py ---------- */
const LECC = (() => {
  const U = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
  const suma = (d, n) => new Date(d.getTime() + n * 864e5);
  const dif = (a, b) => Math.round((a - b) / 864e5);
  const wd = d => (d.getUTCDay() + 6) % 7;                  // lunes = 0 … domingo = 6
  const p2 = n => String(n).padStart(2, '0');
  const pascua = y => {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const t = h + l - 7 * m + 114; return U(y, Math.floor(t / 31), t % 31 + 1);
  };
  const adviento1 = y => { const n = U(y, 12, 25); return suma(n, -(((wd(n) + 1) % 7) || 7) - 21); };
  const bautismo = y => { const e = U(y, 1, 6); return suma(e, ((6 - wd(e)) % 7) || 7); };
  const ciclo = d => 'ABC'[(((d >= adviento1(d.getUTCFullYear()) ? d.getUTCFullYear() : d.getUTCFullYear() - 1) - 2025) % 3 + 3) % 3];
  const navidad = d => {
    const m = d.getUTCMonth() + 1, dd = d.getUTCDate(), dom = wd(d) === 6;
    if ((m === 12 && dd === 25) || (m === 1 && (dd === 1 || dd === 6))) return ['NAV-' + p2(m) + p2(dd)];
    if (m === 12 && dd >= 26){
      let hayDom = false; for (let x = 26; x <= 31; x++) if (wd(U(d.getUTCFullYear(), 12, x)) === 6) hayDom = true;
      return (dom || (dd === 30 && !hayDom)) ? ['NAV-S1'] : ['NAV-12' + p2(dd)];
    }
    if (+d === +bautismo(d.getUTCFullYear())) return ['BAUT'];
    return (dom && m === 1) ? ['NAV-S2'] : ['NAV-' + p2(m) + p2(dd)];
  };
  const claves = d => {
    const y = d.getUTCFullYear(), c = ciclo(d), dom = wd(d) === 6, anyo = y % 2 ? 'I' : 'II', e = pascua(y), o = dif(d, e), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
    if ((o >= -46 && o <= 49) || o === 56 || o === 63 || o === 68) return { ks: ['E' + o], c, anyo };
    const a1 = adviento1(y);
    if (d >= a1){
      if (m === 12 && dd >= 25) return { ks: navidad(d), c, anyo };
      if (m === 12 && dd >= 17 && !dom) return { ks: ['ADV-12' + p2(dd)].concat(dd === 24 ? ['NAV-1224'] : []), c, anyo };
      if (m === 12 && dd === 24 && dom) return { ks: ['ADV4', 'NAV-1224'], c, anyo };
      const w = 1 + Math.floor(dif(d, a1) / 7);
      return { ks: [dom ? 'ADV' + w : 'ADV' + w + '-' + wd(d)], c, anyo };
    }
    const b = bautismo(y);
    if (m === 1 && d <= b) return { ks: navidad(d), c, anyo };
    if (o < -46){ const n = dif(d, b); return { ks: [dom ? 'OT' + (1 + Math.floor(n / 7)) + '-6' : 'OT' + (1 + Math.floor((n - 1) / 7)) + '-' + wd(d)], c, anyo }; }
    const rey = suma(a1, -7), ps = suma(d, -((wd(d) + 1) % 7)), w = 34 - Math.floor(dif(rey, ps) / 7);
    return { ks: ['OT' + w + '-' + (dom ? 6 : wd(d))], c, anyo };
  };
  const santoDe = d => {
    const y = d.getUTCFullYear(), e = pascua(y), tr = {}, k = x => +x;
    const j = U(y, 3, 19), oj = dif(j, e); tr[k((wd(j) === 6 && oj < -7) ? suma(j, 1) : (oj >= -7 && oj <= 7) ? suma(e, -8) : j)] = '03-19';
    const a = U(y, 3, 25), oa = dif(a, e); tr[k((wd(a) === 6 && oa < -7) ? suma(a, 1) : (oa >= -7 && oa <= 7) ? suma(e, 8) : a)] = '03-25';
    const i = U(y, 12, 8); tr[k(wd(i) === 6 ? suma(i, 1) : i)] = '12-08';
    if (tr[+d]) return tr[+d];
    const mmdd = p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
    return ['03-19', '03-25', '12-08'].includes(mmdd) ? null : mmdd;
  };
  const cache = {};
  const cargar = n => cache[n] || (cache[n] = fetch('datos/lecturas/' + n + '.json').then(r => { if (!r.ok) throw new Error(n); return r.json(); }));
  /* -> { misas, ciclo, anyo, origen } o null */
  const buscar = async d => {
    const { ks, c, anyo } = claves(d), dom = wd(d) === 6, o = dif(d, pascua(d.getUTCFullYear())), sd = santoDe(d);
    if (sd && !(o === -46 || (o >= -7 && o <= 7))){
      const f = (await cargar('santos'))[sd];
      if (f){
        const sol = /^(solemnidad|conmemoraci)/i.test(f.r);
        if (!dom || (ks[0].startsWith('OT') && (sol || ['02-02', '08-06', '09-14', '11-09'].includes(sd))))
          return { misas: f.m.map(m => ({ n: f.t + (m.n ? ' · ' + m.n : ''), l: m.l })), ciclo: c, anyo, origen: (sol || dom) ? 'dom' : 'santo' };
      }
    }
    let misas = [], origen = 'tiempo';
    const T = await cargar('tiempos'), D = await cargar('dom-' + c);
    for (const k of ks){ misas = misas.concat(T[k] || [], D[k] || []); if (D[k]) origen = 'dom'; }
    if (!misas.length){ const F = await cargar('ferial-' + anyo); ks.forEach(k => { misas = misas.concat(F[k] || []); }); origen = 'ferial'; }
    return misas.length ? { misas, ciclo: c, anyo, origen } : null;
  };
  return { claves, santoDe, buscar, U };
})();
/*LECC-FIN*/
const ETIQ_LECT = { L3: 'Tercera lectura', L4: 'Cuarta lectura', L5: 'Quinta lectura', L6: 'Sexta lectura', L7: 'Séptima lectura', EP: 'Epístola', SEC: 'Secuencia', A: 'Aleluya' };
function refCorta(c){
  const m = (c || '').match(/^(.*?)\s*(\d+\s*,\s*\d.*)$/); if (!m) return c || '';
  const ord = /primer/i.test(m[1]) ? '1 ' : /segund/i.test(m[1]) ? '2 ' : /tercer/i.test(m[1]) ? '3 ' : '';
  let b = /Hechos/i.test(m[1]) ? 'Hch' : m[1].replace(/^.*\b(?:seg[úu]n|ap[óo]stol|a los|a las|a la|libro del|libro de|profec[íi]a de|profeta|de|del|a)\s+(?:san\s+)?/i, '').trim();
  return (ord + b + ' ' + m[2]).replace(/\.$/, '').replace(/\s+/g, ' ').trim();
}
function lecturaHtml(p){
  const key = { L1: 'lec.primera', S: 'lec.salmo', L2: 'lec.segunda', E: 'lec.evangelio' }[p.k];
  const etq = key ? t(key) : (ETIQ_LECT[p.k] || p.k);
  const ref = !p.c ? '' : (p.k === 'S' || p.k === 'A') ? p.c : refCorta(p.c);
  const cita = ref ? ` <span class="lec-cita">· ${esc(ref)}</span>` : '';
  let h = '';
  if (p.t) h += `<p class="lec-lema">${esc(p.t)}</p>`;
  if (p.c && p.k !== 'S' && p.k !== 'A') h += `<p class="lec-cita-linea">${esc(p.c)}</p>`;
  if (p.k === 'A' && p.c) h += `<p class="lec-cita-linea">${esc(p.c)}</p>`;
  if (p.r) h += `<p class="lec-resp"><b>R.</b> ${esc(p.r)}</p>`;
  h += `<div class="lec-verso">${esc(p.x || '')}</div>`;
  if (p.k === 'E') h += `<p class="lec-fin">Palabra del Señor.</p>`;
  else if (p.k === 'L1' || p.k === 'L2' || p.k === 'L3' || p.k === 'EP') h += `<p class="lec-fin">Palabra de Dios.</p>`;
  return `<details class="lec-item"${p.k === 'E' ? ' open' : ''}><summary><span>${esc(etq)}${cita}</span></summary><div class="lec-texto">${h}</div></details>`;
}
async function lecturasHoy(){
  const dia = $('#lec-dia'), a = $('#lec-enlace'), cuerpo = $('#lec-cuerpo'); if (!dia) return;
  const hoy = dia0(ahoraMadrid()), f = iso(hoy).replace(/-/g, '');
  dia.textContent = detalleLiturgico(hoy);
  if (a) a.href = 'https://www.vaticannews.va/es/evangelio-de-hoy/' + iso(hoy).replace(/-/g, '/') + '.html';
  if (!cuerpo) return;
  // 1) lecturas del Leccionario (datos/lecturas): el ciclo A/B/C y el año I/II se calculan solos para cada fecha
  if (lang !== 'en'){
    try{
      const r = await LECC.buscar(LECC.U(hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()));
      if (r && r.misas.length){
        const varias = r.misas.length > 1;
        cuerpo.innerHTML = r.misas.map(m => (varias && m.n ? `<h3 class="lec-misa">${esc(m.n)}</h3>` : '') + m.l.map(lecturaHtml).join('')).join('') +
          `<p class="lec-fuente">${lang === 'va' ? esc(t('lec.vaCastellano')) + ' ' : ''}${esc(t('lec.fuenteCEE'))}</p>` +
          compartir(`${t('ora.lecturas')} · ${cap(fmt(hoy, { weekday:'long', day:'numeric', month:'long' }))}`, 'oracion.html#lecturas',
            r.misas[0].l.filter(p => ['L1', 'S', 'L2', 'E'].includes(p.k) && p.c).map(p => `${t({ L1:'lec.primera', S:'lec.salmo', L2:'lec.segunda', E:'lec.evangelio' }[p.k])}: ${p.k === 'S' ? p.c : refCorta(p.c)}`).join('\n'));
        cuerpo.hidden = false;
        const etiqueta = r.origen === 'dom' ? t('lec.ciclo').replace('{c}', r.ciclo) : r.origen === 'ferial' ? t('lec.anyo').replace('{a}', r.anyo) : '';
        if (etiqueta) dia.textContent += ' · ' + etiqueta;
        return;
      }
    }catch(e){ /* sin datos locales: se usa Evangelizo */ }
  }
  const idm = lang === 'en' ? 'AM' : 'SP';
  const partes = [['FR', 'lec.primera'], ['PS', 'lec.salmo'], ['SR', 'lec.segunda'], ['GSP', 'lec.evangelio']];
  try{
    const res = await Promise.all(partes.map(([c]) => evzPedir(f, { type: 'reading', lang: idm, content: c }).catch(() => '')));
    let cred = '', n = 0; const frag = document.createDocumentFragment();
    res.forEach((h, i) => {
      if (!h) return;
      const x = evzTexto(h); if (x.texto.length < 20) return;
      cred = cred || x.cred; n++;
      const det = document.createElement('details'); det.className = 'lec-item'; if (i === 3) det.open = true;
      const sm = document.createElement('summary'); sm.textContent = t(partes[i][1]); det.appendChild(sm);
      const div = document.createElement('div'); div.className = 'lec-texto';
      x.texto.split(/\n{2,}/).forEach(par => { const q = document.createElement('p'); q.textContent = par; div.appendChild(q); });
      det.appendChild(div); frag.appendChild(det);
    });
    if (!n) throw new Error('vacío');
    cuerpo.replaceChildren(frag);
    const pie = document.createElement('p'); pie.className = 'lec-fuente';
    pie.textContent = (lang === 'va' ? t('lec.vaCastellano') + ' ' : '') + t('ora.avisoTrad') + ' ' + t('lec.fuente').replace('{c}', cred.replace(/\.?$/, '.'));
    cuerpo.appendChild(pie);
    cuerpo.insertAdjacentHTML('beforeend', compartir(`${t('ora.lecturas')} · ${cap(fmt(hoy, { weekday:'long', day:'numeric', month:'long' }))}`, 'oracion.html#lecturas'));
    cuerpo.hidden = false;
  }catch(e){ cuerpo.hidden = true; }
}
/* ---------- módulo: Liturgia de las Horas de hoy (datos/horas/AAAA-MM-DD.json, generados con Breviarium) ---------- */
function fmtHora(txt){
  let h = esc(txt || '');
  h = h.replace(/&lt;span class=(?:&#39;|')title-color(?:&#39;|')&gt;([\s\S]*?)&lt;\/span&gt;/g, '<span class="rubrica">$1</span>');
  h = h.replace(/\$([^$]*)\$/g, '<span class="rubrica">$1</span>');
  h = h.replace(/(^|[\s(«"¡¿])_([^_]+?)_(?=$|[\s.,;:!?)»"])/gm, '$1<em>$2</em>');
  return h.split(/\n\s*\n/).map(p => `<p>${p.trim().replace(/\n/g, '<br>')}</p>`).join('');
}
const fmtLista = arr => {
  const items = arr.filter(x => x && x.trim());
  if (items.some(x => /^\s*-\s/.test(x))) return '<ul class="preces">' + items.map(x => `<li>${fmtHora(x.replace(/^\s*-\s*/, ''))}</li>`).join('') + '</ul>';
  return items.map(x => `<p class="resp">${fmtHora(x).replace(/^<p>|<\/p>$/g, '')}</p>`).join('');
};
function htmlHora(hora, H, hoy){
  const sec = (tit, cuerpo) => cuerpo ? `<section><h4>${esc(tit)}</h4>${cuerpo}</section>` : '';
  const txt = v => Array.isArray(v) ? fmtLista(v) : (v ? fmtHora(v) : '');
  const inicio = `<p class="resp"><span class="rubrica">℣.</span> Dios mío, ven en mi auxilio.<br><span class="rubrica">℟.</span> Señor, date prisa en socorrerme.</p>`;
  const salmos = ['primer', 'segundo', 'tercer'].map((n, i) => H[n + '_salmo_texto'] ? `<div class="salmo">${H[n + '_salmo_antifona'] ? `<p class="antifona"><span class="rubrica">${esc(t('hh.ant'))} ${i + 1}.</span> ${fmtHora(H[n + '_salmo_antifona']).replace(/^<p>|<\/p>$/g, '')}</p>` : ''}${H[n + '_salmo_cita'] ? `<h5>${esc(H[n + '_salmo_cita'])}</h5>` : ''}${txt(H[n + '_salmo_texto'])}</div>` : '').join('');
  if (hora === 'completas'){
    const pascual = tiempoLiturgico(hoy) === 'pascua';
    return (H.oracion ? `<p class="hora-sub">${esc(H.oracion.replace(/\s+/g, ' '))}</p>` : '') + inicio +
      sec(t('hh.himno'), txt(H.himno)) + sec(t('hh.salmodia'), salmos) +
      sec(t('hh.lectura') + (H.lectura_biblica_cita ? ' · ' + H.lectura_biblica_cita : ''), txt(H.lectura_biblica_texto)) +
      sec(t('hh.responsorio'), txt(pascual && H.responsorio_pascua ? H.responsorio_pascua : H.responsorio)) +
      sec(t('hh.nunc'), txt(H.cantico_evangelico_antifona)) + sec(t('hh.oracion'), txt(H.final));
  }
  const preces = (H.preces_intro ? fmtHora(H.preces_intro) : '') + (H.preces_respuesta ? `<p class="antifona">${fmtHora(H.preces_respuesta).replace(/^<p>|<\/p>$/g, '')}</p>` : '') + (H.preces_contenido ? txt(H.preces_contenido) : '');
  return inicio + sec(t('hh.himno'), txt(H.himno)) + sec(t('hh.salmodia'), salmos) +
    sec(t('hh.lectura') + (H.lectura_biblica_cita ? ' · ' + H.lectura_biblica_cita : ''), txt(H.lectura_biblica)) +
    sec(t('hh.responsorio'), txt(H.responsorios)) +
    sec(t(hora === 'laudes' ? 'hh.benedictus' : 'hh.magnificat'), H.cantico_evangelico_antifona ? `<p class="antifona"><span class="rubrica">${esc(t('hh.ant'))}</span> ${fmtHora(H.cantico_evangelico_antifona).replace(/^<p>|<\/p>$/g, '')}</p>` : '') +
    sec(t('hh.preces'), preces) + sec(t('hh.padrenuestro'), txt(H.invitacion_padrenuestro)) + sec(t('hh.oracion'), txt(H.oracion_final)) +
    sec(t('hh.conclusion'), `<p class="resp"><span class="rubrica">℣.</span> El Señor nos bendiga, nos guarde de todo mal y nos lleve a la vida eterna.<br><span class="rubrica">℟.</span> Amén.</p>`);
}
async function horasHoy(){
  const box = $('#horas-hoy'); if (!box) return;
  const ahora = ahoraMadrid(), hoy = dia0(ahora);
  let D = null;
  try { const r = await fetch(`datos/horas/${iso(hoy).slice(0, 7)}.json`, { cache: 'no-cache' }); if (r.ok) D = (await r.json())[iso(hoy)] || null; } catch(e){}
  if (!D) return;
  const art = $('#hora-texto', box), tabs = $$('.horas-tabs button', box);
  const testigo = 'https://www.eltestigofiel.org/index.php?idu=lt_liturgia';
  const mostrar = hora => {
    tabs.forEach(b => b.setAttribute('aria-selected', String(b.dataset.hora === hora)));
    art.innerHTML = D[hora] ? `<h4 class="hora-tit">${esc(t('hh.' + hora))}</h4>` + htmlHora(hora, D[hora], hoy)
      : `<p>${esc(t('hh.noHay'))} <a href="${testigo}" target="_blank" rel="noopener">El Testigo Fiel</a></p>`;
  };
  tabs.forEach(b => b.addEventListener('click', () => mostrar(b.dataset.hora)));
  const h = ahora.getUTCHours();
  mostrar(h < 12 ? 'laudes' : h < 21 ? 'visperas' : 'completas');
  $('#horas-fuente', box).textContent = (t('hh.soloEs') ? t('hh.soloEs') + ' ' : '') + t('hh.fuente');
  box.hidden = false;
}
/* ---------- módulo: santo y palabra del día (página Oración) ---------- */
async function santoPalabra(){
  const caja = $('#hoy'); if (!caja) return;
  const hoy = dia0(ahoraMadrid()), f = iso(hoy);
  let D = null;
  try { const r = await fetch(`datos/horas/${f.slice(0, 7)}.json`, { cache: 'no-cache' }); if (r.ok) D = (await r.json())[f] || null; } catch(e){}
  const info = D && D.info;
  if (info && !['WEEKDAY', 'SUNDAY'].includes(info.rango) && info.celebracion){
    const c = $('#ora-celebra'); c.textContent = t('ora.celebramos') + ': ' + info.celebracion; c.hidden = false; $('#ora-santo').hidden = false;
  }
  const L = D && D.laudes;
  if (L && L.lectura_biblica){
    $('#palabra-texto').innerHTML = fmtHora(L.lectura_biblica);
    $('#palabra-cita').textContent = L.lectura_biblica_cita || '';
    $('#ora-palabra').hidden = false;
  }
  try{
    const lista = await evzPedir(f.replace(/-/g, ''), { type: 'saint', lang: 'SP' });
    const santos = [...new DOMParser().parseFromString(lista, 'text/html').querySelectorAll('a')]
      .map(a => ({ id: (a.getAttribute('href').match(/id=([0-9a-f-]+)/) || [])[1], nombre: a.textContent.trim() })).filter(s => s.id && s.nombre);
    if (!santos.length) return;
    const url = 'https://feed.evangelizo.org/v2/display_saint.php?id=' + santos[0].id + '&language=SP';
    const r = await fetch(url); if (!r.ok) throw new Error(r.status);
    const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
    const ps = [...doc.querySelectorAll('p')].map(p => p.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
    let res = ps[1] || '';
    if (res.length > 420) res = res.slice(0, 420).replace(/\s+\S*$/, '') + '…';
    $('#santo-nombre').textContent = ps[0] || santos[0].nombre; $('#santo-nombre').hidden = false;
    $('#santo-resena').textContent = res;
    $('#santo-enlace').href = url;
    $('#santo-otros').textContent = santos.length > 1 ? t('ora.otros') + ' ' + santos.slice(1, 5).map(s => s.nombre).join(', ') + '.' : '';
    $('#ora-santo').hidden = false;
  }catch(e){}
}

/* ---------- módulo: santo rosario ---------- */
function serieDelDia(d){
  const dow = d.getUTCDay(), tl = tiempoLiturgico(d);
  if (dow === 0) return (tl === 'adviento' || tl === 'navidad') ? 'gozosos' : tl === 'cuaresma' ? 'dolorosos' : 'gloriosos';
  return ['gloriosos', 'gozosos', 'dolorosos', 'gloriosos', 'luminosos', 'dolorosos', 'gozosos'][dow];
}
let ROS_SERIE = null, ROS_GUIADO = null;
/* ---------- voz: lectura en voz alta con la voz más natural del dispositivo ---------- */
const VOZ = (() => {
  const tts = 'speechSynthesis' in window, S = tts ? speechSynthesis : null, ok = tts || 'Audio' in window;
  // grabaciones generadas con herramientas/5-GENERAR-VOCES.bat (datos/audio.json + carpeta audio/)
  let AUD = {};
  fetch('datos/audio.json', { cache:'no-cache' }).then(r => r.ok ? r.json() : {}).then(d => { AUD = (d && d.audios) || {}; }).catch(() => {});
  const huella = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
  const grabacion = (id, src) => { const a = id && AUD[id]; return a && a.h === huella(src) ? 'audio/' + a.f : null; };
  const ICO = '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
  const BUENAS = /natural|neural|premium|enhanced|mejorad|siri|online/i;
  const NOMBRES = { es:/elvira|alvaro|álvaro|ximena|abril|dario|darío|arnau|triana|m[oó]nica|marisol|lucia|lucía|jorge|paulina|google espa/i,
                    it:/isabella|elsa|diego|giuseppe|federica|alice|luca|paola|google italiano/i };
  const ROBOT = /espeak|compact|eloquence|grandma|grandpa|rocko|shelley|sandy|flo|reed|eddy/i;
  const cache = {};
  const elegir = lg => {
    if (!tts) return null;
    if (cache[lg]) return cache[lg];
    const base = lg === 'la' ? 'it' : 'es', pref = base === 'it' ? 'it-it' : 'es-es';
    let mejor = null, max = -1e9;
    S.getVoices().forEach(v => {
      const l = (v.lang || '').toLowerCase().replace('_', '-');
      if (!l.startsWith(base)) return;
      let p = 0;
      if (l === pref) p += 20;
      if (BUENAS.test(v.name)) p += 60;
      if (NOMBRES[base].test(v.name)) p += 30;
      if (/google/i.test(v.name)) p += 25;
      if (v.localService === false) p += 10;
      if (ROBOT.test(v.name)) p -= 80;
      if (p > max){ max = p; mejor = v; }
    });
    if (mejor) cache[lg] = mejor;
    return mejor;
  };
  if (tts){ S.getVoices(); S.addEventListener && S.addEventListener('voiceschanged', () => { for (const k in cache) delete cache[k]; }); }
  // trozos cortos: suenan con pausas naturales y evitan el corte de Chrome en textos largos
  const trozos = txt => txt.replace(/^\s*\[.*\]\s*$/gm, '').replace(/[℣℟]\.\s*/g, '').replace(/([.;:!?])\s+/g, '$1\n').split(/\n+/).map(x => x.trim()).filter(Boolean)
    .flatMap(x => x.length < 220 ? [x] : x.replace(/,\s+/g, ',\n').split('\n'));
  let actual = null, turno = 0, reproductor = null, elAudio = null;
  const parar = () => {
    turno++; if (tts) S.cancel();
    if (reproductor){ reproductor.pause(); reproductor = null; }
    if (actual){ actual.boton && actual.boton.classList.remove('sonando'); actual.boton && actual.boton.setAttribute('aria-pressed', 'false'); actual = null; }
  };
  const hablar = (txt, lg, boton, alTerminar, id, src) => {
    if (!txt) return;
    if (actual && boton && actual.boton === boton){ parar(); return; }
    parar();
    const mio = ++turno, fin = () => {
      if (mio !== turno) return;
      const b = boton; actual = null; reproductor = null;
      if (b){ b.classList.remove('sonando'); b.setAttribute('aria-pressed', 'false'); }
      if (alTerminar) alTerminar();
    };
    actual = { boton };
    if (boton){ boton.classList.add('sonando'); boton.setAttribute('aria-pressed', 'true'); }
    const habla = () => {
    if (!tts){ fin(); return; }
    const v = elegir(lg), partes = trozos(txt);
    let i = 0;
    const sig = () => {
      if (mio !== turno) return;
      if (i >= partes.length){ fin(); return; }
      const u = new SpeechSynthesisUtterance(partes[i++]);
      if (v) u.voice = v; u.lang = v ? v.lang : (lg === 'la' ? 'it-IT' : 'es-ES');
      u.rate = lg === 'la' ? .86 : .93; u.pitch = 1;
      u.onend = () => setTimeout(sig, 180);
      u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled') setTimeout(sig, 50); };
      S.speak(u);
    };
    sig();
    };
    const mp3 = grabacion(id, src == null ? txt : src);
    if (mp3){
      const a = reproductor = elAudio || (elAudio = new Audio()); a.src = mp3;
      a.onended = fin;
      a.onerror = () => { if (mio === turno){ reproductor = null; habla(); } };
      a.play().catch(() => { if (mio === turno && reproductor === a){ reproductor = null; habla(); } });
      return;
    }
    habla();
  };
  const textos = new Map(); let n = 0;
  const boton = (txt, lg = 'es', etiqueta = '', aid = '', src) => {
    if (!ok || !txt) return '';
    const id = 'v' + (++n); textos.set(id, { txt, aid, src });
    return `<button type="button" class="lat-btn voz-btn" data-tid="${id}" data-lg="${lg}" aria-pressed="false" aria-label="${esc(t('lat.escuchar'))}${etiqueta ? ': ' + esc(etiqueta) : ''}">${ICO}</button>`;
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('.voz-btn[data-tid]'); if (!b) return;
    const x = textos.get(b.dataset.tid); e.preventDefault(); hablar(x.txt, b.dataset.lg, b, null, x.aid, x.src);
  });
  window.addEventListener('pagehide', parar);
  const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return { ok, hablar, parar, boton, ICO, slug, huella };
})();
const letaniasTexto = Lt => [...Lt.inicio.map(x => x.replace('|', ' ')), ...Lt.invocaciones.map(i => i + ', ' + Lt.respuesta + '.'), ...Lt.final.map(x => x.replace('|', ' '))].join('\n');
async function rosarioPagina(){
  const sec = $('#rosario'); if (!sec) return;
  const R = await cargar('rosario'); if (!R || !R.series) return;
  const hoySerie = serieDelDia(dia0(ahoraMadrid()));
  const ord = ['Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto'];
  const tabs = $$('#ros-tabs button');
  const mostrar = k => {
    const S = R.series[k]; ROS_SERIE = k; if (ROS_GUIADO) ROS_GUIADO(k);
    tabs.forEach(b => b.setAttribute('aria-selected', String(b.dataset.serie === k)));
    $('#ros-hoy').textContent = (k === hoySerie ? t('ros.hoyToca') + ' ' + t('ros.' + k).toLowerCase() : t('ros.' + k)) + ' (' + S.dias + ').';
    $('#ros-misterios').innerHTML = S.misterios.map((m, i) => `<li><span class="ros-ord">${ord[i]} ${esc(t('ros.misterio'))}</span><b>${esc(m.nombre)}</b><span class="ros-meta">${esc(m.cita)} · ${esc(t('ros.fruto'))}: ${esc(m.fruto)}</span></li>`).join('');
  };
  tabs.forEach(b => b.addEventListener('click', () => mostrar(b.dataset.serie)));
  mostrar(hoySerie);
  const O = R.oraciones, orden = ['senal', 'contricion', 'credo', 'padrenuestro', 'avemaria', 'gloria', 'fatima', 'maria', 'salve'];
  const par = s => s.split('\n').map(x => esc(x).replace(/^(℣\.|℟\.)/, '<span class="rubrica">$1</span>')).join('<br>');
  const Lt = R.letanias, fila = x => { const [a, b] = x.split('|'); return `<li>${esc(a)} <em>${esc(b)}</em></li>`; };
  const letanias = `<ul class="letanias">${Lt.inicio.map(fila).join('')}${Lt.invocaciones.map(i => `<li>${esc(i)}, <em>${esc(Lt.respuesta)}</em></li>`).join('')}${Lt.final.map(fila).join('')}</ul>`;
  $('#ros-oraciones').innerHTML = `<h3 class="rotulo">${esc(t('ros.oraciones'))}</h3>` +
    orden.map(k => `<details class="lec-item"><summary>${esc(O[k][0])}</summary><div class="lec-texto">${VOZ.boton(O[k][1], 'es', O[k][0], 'rg-' + k)}<p>${par(O[k][1])}</p></div></details>`).join('') +
    `<details class="lec-item"><summary>${esc(t('ros.letanias'))}</summary><div class="lec-texto">${VOZ.boton(letaniasTexto(Lt), 'es', t('ros.letanias'), 'ros-letanias')}${letanias}</div></details>` +
    ['amparo', 'oracionFinal'].map(k => `<details class="lec-item"><summary>${esc(O[k][0])}</summary><div class="lec-texto">${VOZ.boton(O[k][1], 'es', O[k][0], 'rg-' + k)}<p>${par(O[k][1])}</p></div></details>`).join('');
  $('#ros-solo-es').textContent = t('ros.soloEs');
}
/* ---------- página Oración: pestañas y oraciones diversas ---------- */
async function oracionPestanas(){
  const nav = $('.ora-nav'); if (!nav) return;
  const paneles = $$('.ora-panel'), enlaces = $$('a', nav), ids = paneles.map(p => p.id), def = ids[0];
  const ver = (h, desplazar) => {
    let id = h, objetivo = null;
    if (!ids.includes(id)){
      const el = id && document.getElementById(id), pan = el && el.closest('.ora-panel');
      if (pan){ id = pan.id; objetivo = el; } else id = def;
    }
    paneles.forEach(p => { p.hidden = p.id !== id; });
    enlaces.forEach(a => a.setAttribute('aria-current', a.dataset.panel === id ? 'page' : 'false'));
    document.body.dataset.panel = id;
    if (objetivo && objetivo.matches('details')) objetivo.open = true;
    if (objetivo) setTimeout(() => objetivo.scrollIntoView({ block:'start' }), 400);
    else if (desplazar) nav.scrollIntoView({ behavior:'smooth', block:'start' });
  };
  enlaces.forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); history.replaceState(null, '', '#' + a.dataset.panel); ver(a.dataset.panel, false);
  }));
  window.addEventListener('hashchange', () => ver(location.hash.slice(1), true));
  ver(location.hash.slice(1), !!location.hash);
}
async function oracionesPagina(){
  const caja = $('#orc-lista'); if (!caja) return;
  const [O, D] = await Promise.all([cargar('oraciones'), cargar('latin').catch(() => null)]); if (!O || !O.grupos) return;
  const LAT = {}; ((D && D.oraciones) || []).forEach(x => LAT[x.id] = x);
  const tl = tiempoLiturgico(dia0(ahoraMadrid()));
  const par = s => s.split('\n').map(x => /^\[.*\]$/.test(x.trim()) ? `<span class="indicacion">${esc(x.trim().slice(1, -1))}</span>` : esc(x).replace(/^(℣\.|℟\.)/, '<span class="rubrica">$1</span>')).join('<br>');
  const parL = s => s.split(/\n\s*\n/).map(b => `<p>${esc(b).replace(/\n/g, '<br>')}</p>`).join('');
  const ico = VOZ.ICO;
  const icoC = '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const habla = VOZ.ok;
  const col = (o, lg) => `<div class="lat-col"${lg === 'la' ? ' lang="la"' : ''}><div class="lat-cab"><span class="rotulo">${esc(t('lat.' + lg))}</span>
      ${habla ? `<button type="button" class="lat-btn" data-voz="${lg}" data-id="${esc(o.id)}" aria-label="${esc(t('lat.escuchar'))}: ${esc(t('lat.' + lg))}">${ico}</button>` : ''}
      <button type="button" class="lat-btn" data-copia="${lg}" data-id="${esc(o.id)}" aria-label="${esc(t('lat.copiar'))}: ${esc(t('lat.' + lg))}">${icoC}</button></div>${parL(o[lg])}</div>`;
  caja.innerHTML = O.grupos.map(g => `<h3 class="rotulo">${esc(g.titulo)}</h3>` + g.oraciones.map(o => {
    const hoy = (o.solo_en && o.solo_en === tl) || (o.fuera_de && o.fuera_de !== tl);
    const marca = (o.solo_en || o.fuera_de) && hoy ? ` <span class="orc-hoy">${esc(t('orc.hoy'))}</span>` : '';
    const la = o.latin && LAT[o.latin];
    const tit = la ? ` <em class="lat-tit" lang="la">${esc(la.latin)}</em>` : '';
    const extra = la ? `<button type="button" class="lat-ver" aria-expanded="false" aria-controls="latc-${esc(la.id)}">${esc(t('lat.ver'))}</button>
      <div class="lat-cols" id="latc-${esc(la.id)}" hidden>${col(la, 'es')}${col(la, 'la')}</div>` : '';
    return `<details class="lec-item${la ? ' lat' : ''}" id="${la ? 'lat-' + esc(la.id) : 'rezo-' + slugTexto(o.titulo)}"><summary><span>${esc(o.titulo)}${tit}${marca}</span></summary><div class="lec-texto">${o.nota ? `<p class="lec-fuente">${esc(o.nota)}</p>` : ''}${VOZ.boton(o.texto, 'es', o.titulo, 'orc-' + VOZ.slug(o.titulo))}<p>${par(o.texto)}</p>${extra}${compartir(o.titulo, 'oracion.html#' + (la ? 'lat-' + la.id : 'rezo-' + slugTexto(o.titulo)), o.texto.replace(/^\[(.*)\]$/gm, '_$1_'))}</div></details>`;
  }).join('')).join('');
  $('#orc-solo-es').textContent = t('ros.soloEs');
  caja.addEventListener('click', async e => {
    const v = e.target.closest('.lat-ver');
    if (v){
      const c = document.getElementById(v.getAttribute('aria-controls')), abre = c.hidden;
      c.hidden = !abre; v.setAttribute('aria-expanded', abre); v.textContent = t(abre ? 'lat.ocultar' : 'lat.ver');
      return;
    }
    const b = e.target.closest('.lat-btn'); if (!b || b.classList.contains('voz-btn')) return;
    const o = LAT[b.dataset.id];
    if (b.dataset.copia){
      try { await navigator.clipboard.writeText(o[b.dataset.copia]); const prev = b.getAttribute('aria-label'); b.classList.add('ok'); b.setAttribute('aria-label', t('lat.copiado')); setTimeout(() => { b.classList.remove('ok'); b.setAttribute('aria-label', prev); }, 1500); } catch(err){}
      return;
    }
    VOZ.hablar(o[b.dataset.voz], b.dataset.voz, b, null, `lat-${o.id}-${b.dataset.voz}`);
  });
  const h = location.hash.slice(1), d = h && h.startsWith('lat-') && document.getElementById(h);
  if (d){ const tab = $('.ora-nav a[data-panel="oraciones"]'); if (tab && document.body.dataset.panel !== 'oraciones'){ tab.click(); history.replaceState(null, '', '#' + h); } d.open = true; d.scrollIntoView({ block:'start' }); }
}
/* ---------- intención del Papa del mes (datos/intenciones.json) ---------- */
async function intencionPapa(){
  const box = $('#ora-intencion'); if (!box) return;
  const D = await cargar('intenciones'), mes = iso(dia0(ahoraMadrid())).slice(0, 7);
  const it = (D.intenciones || []).find(x => x.mes === mes); if (!it) return;
  $('#intencion-titulo').textContent = L(it.titulo);
  $('#intencion-texto').textContent = L(it.texto);
  box.hidden = false;
}
/* ---------- versículo del día en la portada (lectura breve de Laudes) ---------- */
async function versiculoPortada(){
  const fig = $('#versiculo'); if (!fig) return;
  const f = iso(dia0(ahoraMadrid()));
  try{
    const r = await fetch(`datos/horas/${f.slice(0, 7)}.json`, { cache: 'no-cache' }); if (!r.ok) return;
    const D = (await r.json())[f], Lb = D && D.laudes; if (!Lb || !Lb.lectura_biblica) return;
    let txt = Lb.lectura_biblica.replace(/\$[^$]*\$/g, '').replace(/_([^_]+)_/g, '$1').replace(/\s+/g, ' ').trim();
    if (txt.length > 230){ const c = txt.slice(0, 230); const p = Math.max(c.lastIndexOf('. '), c.lastIndexOf('; '), c.lastIndexOf(': ')); txt = (p > 80 ? c.slice(0, p + 1) : c.replace(/\s+\S*$/, '')) + ' […]'; }
    $('#versiculo-texto').textContent = '«' + txt + '»';
    $('#versiculo-cita').textContent = Lb.lectura_biblica_cita || '';
    fig.hidden = false;
  }catch(e){}
}
/* ---------- recorrido por el templo (datos/patrimonio.json) ---------- */
async function recorridoTemplo(){
  const visor = $('#rec-visor'); if (!visor) return;
  const P = await cargar('patrimonio'), E = (P.estaciones || []).filter(e => L(e.titulo));
  if (!E.length){ $('#recorrido').hidden = true; return; }
  let i = 0;
  visor.innerHTML = `<ol class="rec-pasos" aria-label="${esc(t('rec.titulo'))}">${E.map((e, k) => `<li><button type="button" data-k="${k}" aria-label="${k + 1}. ${esc(L(e.titulo))}">${k + 1}</button></li>`).join('')}</ol>
    <div class="rec-ficha" aria-live="polite"></div>
    <div class="rec-nav"><button type="button" class="btn" data-dir="-1">← ${esc(t('rec.anterior'))}</button><span class="rec-cuenta"></span><button type="button" class="btn btn--solido" data-dir="1">${esc(t('rec.siguiente'))} →</button></div>`;
  const ficha = $('.rec-ficha', visor), cuenta = $('.rec-cuenta', visor), botones = $$('.rec-pasos button', visor);
  const ver = k => {
    i = (k + E.length) % E.length; const e = E[i];
    ficha.innerHTML = (e.imagen ? `<figure class="rec-foto"><img src="${esc(e.imagen)}" alt="${esc(L(e.titulo))}" loading="lazy"></figure>` : `<div class="rec-foto rec-foto--vacia" aria-hidden="true"><span>${i + 1}</span></div>`) +
      `<div class="rec-texto"><span class="rotulo rotulo--cupula">${i + 1} · ${esc(L(e.titulo))}</span><h3>${esc(L(e.titulo))}</h3><p>${esc(L(e.texto))}</p></div>`;
    cuenta.textContent = `${i + 1} ${t('rec.de')} ${E.length}`;
    botones.forEach((b, k2) => { if (k2 === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  };
  botones.forEach(b => b.addEventListener('click', () => ver(+b.dataset.k)));
  $$('.rec-nav button', visor).forEach(b => b.addEventListener('click', () => ver(i + +b.dataset.dir)));
  ver(0);
}
/* ---------- app instalable (PWA) y modo blanco y negro (solo en la app) ---------- */
async function appInstalable(){
  const enApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  const bn = $('#btn-bn');
  if (bn){
    const poner = on => { document.documentElement.toggleAttribute('data-bn', on); bn.setAttribute('aria-pressed', String(on)); store.set('bn', on ? '1' : '0'); };
    poner(store.get('bn') === '1');
    bn.hidden = false;
    bn.onclick = () => poner(!document.documentElement.hasAttribute('data-bn')); // onclick: se repite al cambiar de idioma y no debe acumularse
  }
  const pie = $('#pie-app'), btn = $('#btn-instalar'); if (!pie || enApp) return;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  if (ios){ $('#pie-ios').hidden = false; pie.hidden = false; }
  let aviso = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); aviso = e; btn.hidden = false; pie.hidden = false; });
  btn.addEventListener('click', async () => { if (!aviso) return; aviso.prompt(); await aviso.userChoice.catch(() => null); aviso = null; pie.hidden = true; });
  window.addEventListener('appinstalled', () => { pie.hidden = true; });
}
/* ---------- rosario paso a paso (método del Rosario interactivo de Radio María) ---------- */
function partirGuia(texto, corte){
  if (texto.includes('\n')){ const [a, ...b] = texto.split('\n'); return [a, b.join('\n')]; }
  const i = corte ? texto.indexOf(corte) : -1;
  return i > 0 ? [texto.slice(0, i).trim(), texto.slice(i).trim()] : [texto, ''];
}
async function rosarioGuiado(){
  const caja = $('#ros-guiado'), btn = $('#ros-guiar'); if (!caja || !btn) return;
  const nav = $('.navbar'), altoNav = () => document.documentElement.style.setProperty('--alto-nav', (nav ? nav.offsetHeight : 0) + 'px');
  altoNav(); addEventListener('resize', altoNav);
  const R = await cargar('rosario'), O = R.oraciones, Lt = R.letanias;
  const ord = ['Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto'];
  const CORTE = { padrenuestro:'Danos hoy', avemaria:'Santa María', gloria:'Como era' };
  const P = k => { const [g, r] = partirGuia(O[k][1], CORTE[k]); return { titulo:O[k][0], g, r, aid:'rg-' + k, src:O[k][1] }; };
  const construir = serie => {
    const S = R.series[serie], pasos = [];
    pasos.push({ grupo:t('ros.inicio'), ...P('senal') }, P('contricion'), P('apertura1'), P('apertura2'), P('gloria'));
    S.misterios.forEach((m, i) => {
      pasos.push({ tipo:'misterio', grupo:`${ord[i]} ${t('ros.misterio')}`, titulo:m.nombre, g:t('ros.medita'), meta:`${m.cita} · ${t('ros.fruto')}: ${m.fruto}`, fruto:m.fruto, aid:`rg-mist-${serie}-${i + 1}`, src:m.nombre + '|' + m.fruto });
      pasos.push(P('padrenuestro'), { tipo:'aves', ...P('avemaria'), titulo:t('ros.avemarias') }, P('gloria'), P('maria'), P('fatima'));
    });
    pasos.push({ tipo:'letanias', grupo:t('ros.letanias'), titulo:t('ros.letanias'), aid:'ros-letanias', src:letaniasTexto(Lt) }, P('oracionFinal'));
    pasos.push({ grupo:t('ros.papa'), ...P('padrenuestro') }, { ...P('avemaria'), titulo:t('ros.avemariaN') }, P('gloria'));
    pasos.push(P('salve'), P('jaculatoria'));
    return pasos;
  };
  const clave = serie => 'rosario-' + iso(dia0(ahoraMadrid())) + '-' + serie;
  let serie = null, pasos = [], estado = [];
  const guardar = () => store.set(clave(serie), JSON.stringify(estado));
  const fila = x => { const [a, b] = x.split('|'); return `<li>${esc(a)} <em>${esc(b)}</em></li>`; };
  const letHtml = () => `<ul class="letanias">${Lt.inicio.map(fila).join('')}${Lt.invocaciones.map(i => `<li>${esc(i)}, <em>${esc(Lt.respuesta)}</em></li>`).join('')}${Lt.final.map(fila).join('')}</ul>`;
  const texto = p => `<p>${esc(p.g).replace(/\n/g, '<br>')}${p.r ? `<br><em class="resp-todos">${esc(p.r).replace(/\n/g, '<br>')}</em>` : ''}</p>`;
  const pintar = () => {
    const ol = $('#ros-pasos-g');
    ol.innerHTML = pasos.map((p, i) => {
      const hecho = p.tipo === 'aves' ? estado[i] >= 10 : !!estado[i];
      const cuerpo = p.tipo === 'letanias' ? letHtml() : texto(p) + (p.meta ? `<p class="ros-meta">${esc(p.meta)}</p>` : '');
      const cuentas = p.tipo === 'aves' ? `<div class="cuentas" role="group" aria-label="${esc(t('ros.avemarias'))}">${Array.from({ length:10 }, (_, k) =>
        `<button type="button" class="cuenta${(estado[i] || 0) > k ? ' on' : ''}" data-i="${i}" data-k="${k + 1}" aria-pressed="${(estado[i] || 0) > k}" aria-label="${k + 1}ª ${esc(t('ros.avemariaN'))}">${k + 1}</button>`).join('')}</div>` : '';
      return `${p.grupo ? `<li class="ros-grupo" aria-hidden="true">${esc(p.grupo)}</li>` : ''}<li class="paso-g${hecho ? ' hecho' : ''}${p.tipo === 'misterio' ? ' misterio' : ''}" id="pg-${i}">
        ${p.tipo === 'aves' ? '<span class="icono-g" aria-hidden="true"></span>' : `<button type="button" class="icono-g" data-i="${i}" aria-pressed="${hecho}" aria-label="${esc(t('ros.hecho'))}: ${esc(p.titulo)}"></button>`}
        <div class="paso-txt">${VOZ.ok ? `<button type="button" class="lat-btn voz-paso" data-i="${i}" aria-pressed="false" aria-label="${esc(t('lat.escuchar'))}: ${esc(p.titulo)}">${VOZ.ICO}</button>` : ''}${p.g && p.g.replace(/[.,]$/, '') === p.titulo.replace(/[.,]$/, '') ? '' : `<h3>${esc(p.titulo)}</h3>`}${cuerpo}${cuentas}</div></li>`;
    }).join('') + `<li class="ros-fin" id="ros-fin" hidden>${esc(t('ros.terminado'))}</li>`;
    progreso();
  };
  const hechos = () => pasos.reduce((n, p, i) => n + ((p.tipo === 'aves' ? estado[i] >= 10 : estado[i]) ? 1 : 0), 0);
  const progreso = () => {
    const n = hechos(), N = pasos.length;
    $('#ros-cuenta').textContent = `${t('ros.paso')} ${Math.min(n + 1, N)} ${t('ros.de')} ${N}`;
    $('#ros-barra').style.width = (100 * n / N) + '%';
    $('#ros-fin').hidden = n < N;
  };
  const siguiente = desde => {
    for (let j = desde; j < pasos.length; j++){
      const p = pasos[j], ok = p.tipo === 'aves' ? estado[j] >= 10 : estado[j];
      if (!ok){ const el = $('#pg-' + j); if (el) el.scrollIntoView({ behavior:'smooth', block:'center' }); return; }
    }
    $('#ros-fin').scrollIntoView({ behavior:'smooth', block:'center' });
  };
  const marcar = (i, val) => {
    const p = pasos[i], li = $('#pg-' + i); estado[i] = val; guardar();
    if (p.tipo === 'aves') $$('.cuenta', li).forEach((c, x) => { c.classList.toggle('on', x < val); c.setAttribute('aria-pressed', String(x < val)); });
    else { const b = $('.icono-g', li); b.setAttribute('aria-pressed', String(!!val)); }
    li.classList.toggle('hecho', p.tipo === 'aves' ? val >= 10 : !!val); progreso();
  };
  const leer = p => p.tipo === 'letanias' ? letaniasTexto(Lt)
    : p.tipo === 'misterio' ? `${p.grupo}: ${p.titulo}. ${t('ros.fruto')}: ${p.fruto}.`
    : [p.g, p.r].filter(Boolean).join('\n');
  // rezar escuchando: lee desde el primer paso pendiente y va marcando
  const play = $('#ros-play'); let sonando = false;
  const pendiente = () => pasos.findIndex((p, j) => !(p.tipo === 'aves' ? estado[j] >= 10 : estado[j]));
  const pararTodo = () => { sonando = false; VOZ.parar(); if (play){ play.textContent = t('ros.escucharTodo'); play.setAttribute('aria-pressed', 'false'); } $$('.paso-g.leyendo').forEach(x => x.classList.remove('leyendo')); };
  const continuar = () => {
    if (!sonando) return;
    const i = pendiente(); $$('.paso-g.leyendo').forEach(x => x.classList.remove('leyendo'));
    if (i < 0){ pararTodo(); $('#ros-fin').scrollIntoView({ behavior:'smooth', block:'center' }); return; }
    const p = pasos[i], li = $('#pg-' + i); li.classList.add('leyendo'); li.scrollIntoView({ behavior:'smooth', block:'center' });
    VOZ.hablar(leer(p), 'es', null, () => {
      if (!sonando) return;
      if (p.tipo === 'aves') marcar(i, (estado[i] || 0) + 1); else marcar(i, true);
      setTimeout(continuar, 450);
    }, p.aid, p.src);
  };
  if (play){
    if (!VOZ.ok) play.hidden = true;
    play.addEventListener('click', () => {
      if (sonando){ pararTodo(); return; }
      pararCoro(); sonando = true; play.textContent = t('ros.pararAudio'); play.setAttribute('aria-pressed', 'true'); continuar();
    });
  }
  // ---- rezar a dos coros: el usuario dice su parte y la web contesta la otra ----
  const cB = $('#coro-barra'), cPanel = $('#coro-panel'), cAbrir = $('#coro-abrir');
  const lineasLetanias = () => [...Lt.inicio.map(x => x.split('|')), ...Lt.invocaciones.map(i => [i + ',', Lt.respuesta + '.']), ...Lt.final.map(x => x.split('|'))];
  const seg = (q, txt, aid, src) => { txt = String(txt || '').trim(); return { q, txt, aid:aid || 'co-' + q + '-' + VOZ.huella(txt), src:src || txt }; };
  const segmentos = (p, i) => {
    if (p.tipo === 'misterio') return [seg('a', leer(p), p.aid, p.src), { fin:true }];
    if (p.tipo === 'letanias') return [...lineasLetanias().flatMap(([a, b]) => [seg('g', a.trim()), seg('r', b.trim())]), { fin:true }];
    if (p.tipo === 'aves'){ const out = []; for (let k = (estado[i] || 0); k < 10; k++) out.push(seg('g', p.g), seg('r', p.r), { cuenta:k + 1 }); return out; }
    return [...(p.g ? [seg('g', p.g)] : []), ...(p.r ? [seg('r', p.r)] : []), { fin:true }];
  };
  let coro = null;
  const prefs = (() => { try { return JSON.parse(store.get('coro') || '{}') || {}; } catch(e){ return {}; } })();
  if (cPanel){
    if (prefs.rol) { const r = $(`input[name="coro-rol"][value="${prefs.rol}"]`); if (r) r.checked = true; }
    if (prefs.modo) { const r = $(`input[name="coro-modo"][value="${prefs.modo}"]`); if (r) r.checked = true; }
    if (prefs.vel) $('#coro-vel').value = prefs.vel;
    cAbrir.addEventListener('click', () => { const ab = cPanel.hidden; cPanel.hidden = !ab; cAbrir.setAttribute('aria-expanded', String(ab)); if (ab) cPanel.scrollIntoView({ behavior:'smooth', block:'center' }); });
  }
  const SEG_PALABRA = { despacio:.56, normal:.44, rapido:.34 };
  const pararCoro = () => {
    if (!coro) return;
    clearTimeout(coro.reloj); coro.id++; coro = null; VOZ.parar();
    cB.hidden = true; $('#coro-relleno').style.transition = 'none'; $('#coro-relleno').style.width = '0';
    $$('.paso-g.leyendo').forEach(x => x.classList.remove('leyendo'));
  };
  const turnoCoro = id => {
    if (!coro || coro.id !== id) return;
    const c = coro;
    if (!c.cola.length){
      if (c.i >= 0) $('#pg-' + c.i).classList.remove('leyendo');
      c.i = pendiente();
      if (c.i < 0){ $('#coro-estado').textContent = t('coro.fin'); $('#coro-texto').textContent = ''; $('#coro-sigue').hidden = true; progreso(); $('#ros-fin').scrollIntoView({ behavior:'smooth', block:'center' }); return; }
      const li = $('#pg-' + c.i); li.classList.add('leyendo'); li.scrollIntoView({ behavior:'smooth', block:'center' });
      c.cola = segmentos(pasos[c.i], c.i);
    }
    const s = c.cola.shift(), sig = () => turnoCoro(id);
    if (s.fin){ marcar(c.i, true); return setTimeout(sig, 350); }
    if (s.cuenta){ marcar(c.i, s.cuenta); return setTimeout(sig, 250); }
    const relleno = $('#coro-relleno'), boton = $('#coro-sigue');
    relleno.style.transition = 'none'; relleno.style.width = '0';
    if (s.q === 'a' || s.q !== c.mio){
      $('#coro-estado').textContent = t('coro.escucha'); $('#coro-texto').textContent = s.txt; boton.disabled = true;
      VOZ.hablar(s.txt, 'es', null, () => { if (coro && coro.id === id) setTimeout(sig, 300); }, s.aid, s.src);
    } else {
      $('#coro-estado').textContent = t('coro.teToca'); $('#coro-texto').textContent = s.txt; boton.disabled = false;
      c.avanzar = () => { clearTimeout(c.reloj); c.avanzar = null; boton.disabled = true; sig(); };
      if (c.modo === 'pausa'){
        const ms = Math.max(1500, (s.txt.split(/\s+/).length * SEG_PALABRA[c.vel] + .8) * 1000);
        requestAnimationFrame(() => { relleno.style.transition = `width ${ms}ms linear`; relleno.style.width = '100%'; });
        c.reloj = setTimeout(() => c.avanzar && c.avanzar(), ms);
      }
      boton.focus({ preventScroll:true });
    }
  };
  if (cB){
    $('#coro-sigue').addEventListener('click', () => { if (coro && coro.avanzar) coro.avanzar(); });
    $('#coro-parar').addEventListener('click', pararCoro);
    $('#coro-empezar').addEventListener('click', () => {
      const rol = $('input[name="coro-rol"]:checked').value, modo = $('input[name="coro-modo"]:checked').value, vel = $('#coro-vel').value;
      store.set('coro', JSON.stringify({ rol, modo, vel }));
      if (sonando) pararTodo(); pararCoro();
      coro = { id:Date.now(), mio:rol === 'guia' ? 'g' : 'r', modo, vel, cola:[], i:-1, reloj:null, avanzar:null };
      cPanel.hidden = true; cAbrir.setAttribute('aria-expanded', 'false');
      cB.hidden = false; $('#coro-sigue').hidden = false; turnoCoro(coro.id);
    });
  }
  $('#ros-pasos-g').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const i = +b.dataset.i;
    if (b.classList.contains('voz-paso')){ if (sonando) pararTodo(); VOZ.hablar(leer(pasos[i]), 'es', b, null, pasos[i].aid, pasos[i].src); return; }
    if (b.classList.contains('cuenta')){
      const k = +b.dataset.k; marcar(i, (estado[i] === k) ? k - 1 : k);
      if (estado[i] >= 10 && !sonando) siguiente(i + 1);
    } else if (b.classList.contains('icono-g')){
      marcar(i, !estado[i]);
      if (estado[i] && !sonando) siguiente(i + 1);
    }
  });
  $('#ros-reset').addEventListener('click', () => { pararTodo(); pararCoro(); estado = []; guardar(); pintar(); $('#ros-pasos-g').scrollIntoView({ behavior:'smooth', block:'start' }); });
  ROS_GUIADO = s => {
    if (s === serie) return;
    pararTodo(); pararCoro();
    serie = s; pasos = construir(s);
    try { estado = JSON.parse(store.get(clave(s)) || '[]') || []; } catch(e){ estado = []; }
    pintar();
  };
  if (ROS_SERIE) ROS_GUIADO(ROS_SERIE);
  btn.addEventListener('click', () => {
    const abrir = caja.hidden; caja.hidden = !abrir; btn.setAttribute('aria-expanded', String(abrir));
    btn.textContent = abrir ? t('ros.cerrarGuiado') : t('ros.guiado');
    if (!abrir){ pararTodo(); pararCoro(); }
    $('#ros-misterios').hidden = abrir;
    if (abrir) siguiente(0);
  });
}
/* ---------- oraciones en latín (datos/latin.json) ---------- */
/* ---------- pestañas que solo aparecen en su tiempo (Vía Crucis en Cuaresma, novenas en su fecha) ---------- */
const ORDINAL_F = ['Primera', 'Segunda', 'Tercera', 'Cuarta', 'Quinta', 'Sexta', 'Séptima', 'Octava', 'Novena', 'Décima', 'Undécima', 'Duodécima', 'Decimotercera', 'Decimocuarta', 'Decimoquinta'];
function inicioRegla(x, y){
  if (x.regla === 'fija') return Date.UTC(y, x.mes - 1, x.dia) + (x.desde || 0) * DIA;
  if (x.regla === 'pascua') return pascua(y) + (x.desde || 0) * DIA;
  if (x.regla === 'domingo'){ const p = Date.UTC(y, x.mes - 1, 1), off = (7 - new Date(p).getUTCDay()) % 7; return p + (off + 7 * ((x.n || 1) - 1) + (x.desde || 0)) * DIA; }
  return null;
}
function novenaDeHoy(N, d){
  const x = d.getTime(), y = d.getUTCFullYear();
  for (const nv of (N && N.novenas) || []){
    for (const yy of [y, y + 1]){
      const ini = inicioRegla(nv, yy); if (ini === null) continue;
      const k = Math.round((x - ini) / DIA);
      if (k >= 0 && k < 9) return { nv, dia:k + 1 };
    }
  }
  return null;
}
function enCuaresma(d){ return tiempoLiturgico(d) === 'cuaresma' && d.getTime() < pascua(d.getUTCFullYear()) - DIA; }
/* oraciones típicas de Callosa: villancicos, Semana Santa y santos, con su procedencia (datos/callosa.json) */
async function callosaPagina(){
  const caja = $('#cal-lista'); if (!caja) return;
  const C = await cargar('callosa'), abiertos = $$('details[open]', caja).map(d => d.id);
  const pieza = v => `<details class="lec-item" id="callosa-${esc(v.id)}"><summary><span lang="${esc(v.lang || 'ca')}">${esc(v.titulo)}</span></summary><div class="lec-texto">
    ${v.nota ? `<p class="cal-nota">${esc(L(v.nota))}</p>` : ''}
    <div class="cal-letra" lang="${esc(v.lang || 'ca')}">${v.texto.split(/\n\s*\n/).map(b => `<p>${esc(b).replace(/\n/g, '<br>')}</p>`).join('')}</div>
    <p class="lec-fuente">${esc(L(v.origen))} ${esc(t('cal2.fuente'))}: <a href="${esc(v.enlace)}" target="_blank" rel="noopener">${esc(v.fuente)}</a>.</p>${compartir(v.titulo, 'oracion.html#callosa-' + v.id)}</div></details>`;
  caja.innerHTML = (C.grupos || []).map(g => `<h3 class="rotulo" id="${esc(g.id)}">${esc(L(g.titulo))}</h3>`
    + (g.intro ? `<p class="cal-intro">${esc(L(g.intro))}</p>` : '') + g.piezas.map(pieza).join('')).join('');
  abiertos.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; });
  const h = location.hash.slice(1), d = h.startsWith('callosa-') && document.getElementById(h);
  if (d){ d.open = true; const tab = $('.ora-nav a[data-panel="callosa"]'); if (document.body.dataset.panel !== 'callosa'){ tab.click(); history.replaceState(null, '', '#' + h); } d.scrollIntoView({ block:'start' }); }
}
/* oraciones por los difuntos (datos/difuntos.json) */
async function difuntosPagina(){
  const caja = $('#dif-lista'); if (!caja) return;
  const D = await cargar('difuntos'); if (!D || !D.grupos) return;
  const linea = x => /^\[.*\]$/.test(x) ? `<span class="indicacion">${esc(x.slice(1, -1))}</span>` : esc(x).replace(/^(℣\.|℟\.|\*)/, '<span class="rubrica">$1</span>');
  const bloques = s => s.split(/\n\s*\n/).map(b => `<p>${b.split('\n').map(x => linea(x.trim())).join('<br>')}</p>`).join('');
  const voz = s => s.replace(/^\* /gm, '');
  const pieza = o => {
    const tit = L(o.titulo), lg = o.lang || 'es';
    return `<details class="lec-item" id="difuntos-${esc(o.id)}"><summary><span>${esc(tit)}${o.titulo_la ? ` <em class="lat-tit" lang="la">${esc(o.titulo_la)}</em>` : ''}</span></summary><div class="lec-texto">
    ${o.nota ? `<p class="cal-nota">${esc(L(o.nota))}</p>` : ''}${lg === 'es' ? VOZ.boton(voz(o.texto), 'es', tit) : ''}
    <div lang="${esc(lg)}">${bloques(o.texto)}</div>
    ${o.latin ? `<button type="button" class="lat-ver" aria-expanded="false" aria-controls="difl-${esc(o.id)}">${esc(t('lat.ver'))}</button><div class="dif-latin" id="difl-${esc(o.id)}" lang="la" hidden>${VOZ.boton(voz(o.latin), 'la', tit)}${bloques(o.latin)}</div>` : ''}
    ${o.enlace === '#rosario' ? `<p><a class="enlace-flecha flecha" href="#rosario">${esc(t('dif.rosario'))}</a></p>` : ''}
    <p class="lec-fuente">${/^https:/.test(o.enlace || '') ? `<a href="${esc(o.enlace)}" target="_blank" rel="noopener">${esc(L(o.origen))}</a>` : esc(L(o.origen))}</p>${compartir(tit, 'oracion.html#difuntos-' + o.id, o.texto.replace(/^\[(.*)\]$/gm, '_$1_').replace(/^\* /gm, '- '))}</div></details>`;
  };
  const alternar = b => { const c = document.getElementById(b.getAttribute('aria-controls')), abre = c.hidden; c.hidden = !abre; b.setAttribute('aria-expanded', String(abre)); b.textContent = t(abre ? 'lat.ocultar' : 'lat.ver'); };
  caja.onclick = e => { const b = e.target.closest('.lat-ver'); if (b) alternar(b); };
  const abiertos = $$('details[open]', caja).map(d => d.id);
  caja.innerHTML = D.grupos.map(g => `<h3 class="rotulo" id="${esc(g.id)}">${esc(L(g.titulo))}</h3>` + g.piezas.map(pieza).join('')).join('');
  abiertos.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; });
  $('#dif-solo-es').textContent = t('ros.soloEs');
  const h = location.hash.slice(1), d = h.startsWith('difuntos-') && document.getElementById(h);
  if (d){ d.open = true; const tab = $('.ora-nav a[data-panel="difuntos"]'); if (document.body.dataset.panel !== 'difuntos'){ tab.click(); history.replaceState(null, '', '#' + h); } setTimeout(() => d.scrollIntoView({ block:'start' }), 400); }
}
async function temporadaPestanas(){
  const hoy = dia0(ahoraMadrid());
  const vc = $('.ora-nav a[data-panel="viacrucis"]'); if (vc) vc.hidden = !enCuaresma(hoy);
  const nl = $('.ora-nav a[data-panel="novena"]');
  if (nl){ try { const N = await cargar('novenas'), h = novenaDeHoy(N, hoy); nl.hidden = !h; } catch(e){} }
}
/* ---------- lista guiada con "Rezar escuchando" (Vía Crucis) ---------- */
function rezarEscuchando(boton, items){
  // items: [{ el, txt, aid, src }]
  let sonando = false;
  const parar = () => { sonando = false; VOZ.parar(); boton.textContent = t('ros.escucharTodo'); boton.setAttribute('aria-pressed', 'false'); $$('.leyendo').forEach(x => x.classList.remove('leyendo')); };
  const ir = i => {
    $$('.leyendo').forEach(x => x.classList.remove('leyendo'));
    if (!sonando || i >= items.length){ parar(); return; }
    const it = items[i]; it.el.classList.add('leyendo'); it.el.scrollIntoView({ behavior:'smooth', block:'start' });
    VOZ.hablar(it.txt, 'es', null, () => { if (sonando) setTimeout(() => ir(i + 1), 700); }, it.aid, it.src);
  };
  if (!VOZ.ok){ boton.hidden = true; return parar; }
  boton.addEventListener('click', () => {
    if (sonando){ parar(); return; }
    sonando = true; boton.textContent = t('ros.pararAudio'); boton.setAttribute('aria-pressed', 'true'); ir(0);
  });
  return parar;
}
async function viacrucisPagina(){
  const ol = $('#vc-lista'); if (!ol) return;
  const V = await cargar('viacrucis'); if (!V || !V.estaciones) return;
  const A = V.adoracion || [], J = V.jaculatoria || [];
  const items = [];
  const bloque = (cls, cab, html, txt, aid, src) => {
    const li = document.createElement('li'); li.className = cls;
    li.innerHTML = `<div class="vc-cab">${cab}${VOZ.boton(txt, 'es', '', aid, src)}</div>${html}`;
    ol.appendChild(li); items.push({ el:li, txt, aid, src });
  };
  const vr = (a, b) => a ? `<p class="vc-vr"><span class="rubrica">℣.</span> ${esc(a)}<br><em class="resp-todos"><span class="rubrica">℟.</span> ${esc(b)}</em></p>` : '';
  ol.innerHTML = '';
  if (V.inicio && V.inicio.texto) bloque('vc-extremo', `<h3>${esc(V.inicio.titulo)}</h3>`, `<p>${esc(V.inicio.texto)}</p>`, V.inicio.texto, 'vc-inicio', V.inicio.texto);
  V.estaciones.forEach((e, i) => {
    const nombre = `${ORDINAL_F[i] || (i + 1) + 'ª'} ${t('vc.estacion')}`;
    const txt = [`${nombre}: ${e.titulo}.`, A[0], A[1], e.meditacion, e.oracion, J[0], J[1]].filter(Boolean).join('\n');
    const src = [e.titulo, e.meditacion, e.oracion, A[0], A[1], J[0], J[1]].join('|');
    bloque('vc-estacion', `<span class="vc-num" aria-hidden="true">${['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV'][i] || i + 1}</span><div><span class="rotulo">${esc(nombre)}</span><h3>${esc(e.titulo)}</h3>${e.cita ? `<span class="ros-meta">${esc(e.cita)}</span>` : ''}</div>`,
      vr(A[0], A[1]) + `<p>${esc(e.meditacion)}</p><p class="vc-oracion">${esc(e.oracion)}</p>` + vr(J[0], J[1]), txt, `vc-${i + 1}`, src);
  });
  if (V.final && V.final.texto) bloque('vc-extremo', `<h3>${esc(V.final.titulo)}</h3>`, `<p>${esc(V.final.texto)}</p>`, V.final.texto, 'vc-final', V.final.texto);
  $('#vc-cuenta').textContent = t('vc.cuenta').replace('{n}', V.estaciones.length);
  $('#vc-solo-es').textContent = t('ros.soloEs');
  rezarEscuchando($('#vc-play'), items);
}
async function novenaPagina(){
  const caja = $('#nov-cuerpo'); if (!caja) return;
  const N = await cargar('novenas'), hoy = dia0(ahoraMadrid()), h = novenaDeHoy(N, hoy);
  const lista = (N && N.novenas) || []; if (!lista.length) return;
  // fuera de fecha (acceso por enlace directo): se muestra la siguiente novena
  let nv = h && h.nv, diaHoy = h ? h.dia : 0;
  if (!nv){
    let min = Infinity;
    lista.forEach(x => [hoy.getUTCFullYear(), hoy.getUTCFullYear() + 1].forEach(y => { const i = inicioRegla(x, y); if (i !== null && i > hoy.getTime() && i < min){ min = i; nv = x; } }));
    nv = nv || lista[0];
  }
  $('#nov-titulo').textContent = L(nv.titulo);
  $('#nov-lead').textContent = diaHoy ? t('nov.hoy').replace('{n}', diaHoy) : t('nov.fuera');
  const dia = (d, n) => {
    const txt = `${t('nov.dia').replace('{n}', n)}. ${d.tema}.\n${d.reflexion}\n${d.peticion}`;
    return `<details class="lec-item nov-dia${n === diaHoy ? ' nov-hoy' : ''}" id="novena-dia-${n}"${n === diaHoy ? ' open' : ''}><summary><span>${esc(t('nov.dia').replace('{n}', n))} · ${esc(d.tema)}${n === diaHoy ? ` <span class="orc-hoy">${esc(t('orc.hoy'))}</span>` : ''}</span></summary>
      <div class="lec-texto">${VOZ.boton(txt, 'es', d.tema, `nov-${nv.id}-${n}`, [d.tema, d.reflexion, d.peticion].join('|'))}<p>${esc(d.reflexion)}</p><p class="vc-oracion">${esc(d.peticion)}</p><p class="ros-meta">${esc(t('nov.ave'))}</p></div></details>`;
  };
  caja.innerHTML = `<div class="nov-fija"><h3 class="rotulo">${esc(t('nov.oracion'))}</h3><div class="lec-texto">${VOZ.boton(nv.oracion, 'es', t('nov.oracion'), `nov-${nv.id}-oracion`)}<p>${esc(nv.oracion)}</p></div></div>`
    + (nv.dias || []).map((d, i) => dia(d, i + 1)).join('')
    + (nv.final ? `<div class="nov-fija"><h3 class="rotulo">${esc(t('nov.final'))}</h3><p class="vc-oracion">${esc(nv.final)}</p></div>` : '')
    + `<p class="lec-fuente">${esc(t('ros.soloEs'))}</p>`;
}
async function confesionPagina(){
  const caja = $('#conf-examen'); if (!caja) return;
  const C = await cargar('confesion'); if (!C) return;
  $('#conf-aviso').textContent = L(C.aviso);
  $('#conf-pasos').innerHTML = (C.pasos || []).map(p => `<li><b>${esc(p.titulo)}</b><span>${esc(p.texto)}</span></li>`).join('');
  $('#conf-dialogo').innerHTML = (C.dialogo || []).map(x => `<li>${esc(x)}</li>`).join('');
  $('#conf-orienta').textContent = C.examen_aviso ? L(C.examen_aviso) : '';
  const lista = qs => `<ul class="conf-preguntas">${(qs || []).map(q => `<li>${esc(q)}</li>`).join('')}</ul>`, A = C.antes, abiertos = $$('details[open]', caja).map(d => d.id);
  caja.innerHTML = (A ? `<details class="lec-item" id="examen-antes"><summary>${esc(A.titulo)}</summary><div class="lec-texto">${VOZ.boton(A.oracion, 'es', A.titulo)}<p>${esc(A.oracion)}</p>${lista(A.puntos)}</div></details>` : '')
    + (C.examen || []).map((g, i) => `${g.seccion ? `<h4 class="conf-seccion">${esc(g.seccion)}</h4>` : ''}<details class="lec-item" id="examen-${i + 1}"><summary>${esc(g.titulo)}</summary><div class="lec-texto">${g.lema ? `<p class="cal-nota">${esc(g.lema)}</p>` : ''}${lista(g.preguntas)}</div></details>`).join('')
    + (C.despues ? `<p class="conf-despues">${esc(C.despues)}</p>` : '');
  abiertos.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; });
  if (C.contricion) $('#conf-contricion').innerHTML = `${VOZ.boton(C.contricion, 'es', t('conf.contricion'), 'conf-contricion')}<p>${esc(C.contricion)}</p>`;
  $('#conf-solo-es').textContent = t('ros.soloEs');
}
/* ---------- portada: Ángelus / Regina Coeli a mediodía y aviso de novena ---------- */
function expandirAve(txt, ave){ return txt.replace(/Dios te salve, María…/g, ave); }
async function momentoPortada(){
  const sec = $('#momento'); if (!sec) return;
  const ahora = ahoraMadrid(), hoy = dia0(ahora), min = ahora.getUTCHours() * 60 + ahora.getUTCMinutes();
  let algo = false;
  try {
    const N = await cargar('novenas'), h = novenaDeHoy(N, hoy), a = $('#novena-aviso');
    if (h){ a.textContent = t('nov.portada').replace('{t}', L(h.nv.titulo)).replace('{n}', h.dia); a.hidden = false; algo = true; }
  } catch(e){}
  if (min >= 11 * 60 + 45 && min < 14 * 60){
    try {
      const [O, R] = await Promise.all([cargar('oraciones'), cargar('rosario')]);
      const pascual = tiempoLiturgico(hoy) === 'pascua', nombre = pascual ? 'Regina Coeli' : 'Ángelus';
      let o = null; (O.grupos || []).forEach(g => g.oraciones.forEach(x => { if (x.titulo === nombre) o = x; }));
      if (o){
        const txt = expandirAve(o.texto, R.oraciones.avemaria[1]);
        $('#mediodia-rotulo').textContent = t('mom.mediodia');
        $('#mediodia-titulo').textContent = t(pascual ? 'mom.regina' : 'mom.angelus');
        $('#mediodia-texto').innerHTML = VOZ.boton(txt, 'es', nombre, pascual ? 'mediodia-regina' : 'mediodia-angelus')
          + '<p>' + txt.split('\n').map(x => esc(x).replace(/^(℣\.|℟\.)/, '<span class="rubrica">$1</span>')).join('<br>') + '</p>';
        $('#mediodia').hidden = false; algo = true;
      }
    } catch(e){}
  }
  sec.hidden = !algo;
}
/* ---------- datos para buscadores: próximas celebraciones especiales (JSON-LD) ---------- */
async function eventosBuscadores(){
  if (!/(?:^|\/)(?:index\.html)?$|horarios\.html$/.test(location.pathname)) return;
  try {
    const [F, Nv] = await Promise.all([cargar('fiestas').catch(() => null), cargar('navidad').catch(() => null)]);
    const hoy = dia0(ahoraMadrid()), lim = hoy.getTime() + 75 * DIA, ev = [];
    const lugar = { '@type':'Church', name:"Parroquia San Juan Bautista", address:{ '@type':'PostalAddress', streetAddress:"Plaça d'Espanya, 10", addressLocality:"Callosa d'en Sarrià", postalCode:'03510', addressRegion:'Alicante', addressCountry:'ES' } };
    ((Nv && Nv.dias) || []).forEach(d => (d.misas || []).forEach(m => {
      const f = parseISO(d.fecha).getTime(); if (f < hoy.getTime() || f > lim) return;
      ev.push({ '@type':'Event', name:L(m.texto) || L(d.nombre) || 'Misa', startDate:`${d.fecha}T${m.hora}:00+01:00`, eventStatus:'https://schema.org/EventScheduled', eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode', location:lugar, isAccessibleForFree:true });
    }));
    if (F){
      const D = { fiestas:{}, F };
      [hoy.getUTCFullYear(), hoy.getUTCFullYear() + 1].forEach(y => fiestasAnio(D, y).filter(x => x.primero).forEach(x => {
        const f = parseISO(x.f).getTime(); if (f < hoy.getTime() || f > lim) return;
        ev.push({ '@type':'Event', name:L(x.x.nombre) || L(x.x.titulo) || 'Fiesta', startDate:x.f, endDate:x.fin, eventStatus:'https://schema.org/EventScheduled', eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode', location:lugar, isAccessibleForFree:true });
      }));
    }
    if (!ev.length) return;
    const s = document.createElement('script'); s.type = 'application/ld+json';
    s.textContent = JSON.stringify({ '@context':'https://schema.org', '@graph':ev.slice(0, 30) });
    document.head.appendChild(s);
  } catch(e){}
}
/* ---------- respuestas de la Misa (datos/misa.json) ---------- */
async function misaPagina(){
  const caja = $('#misa-texto'); if (!caja) return;
  const M = await cargar('misa'); if (!M || !M.partes) return;
  const tl = tiempoLiturgico(dia0(ahoraMadrid()));
  const br = s => esc(s).replace(/\n/g, '<br>');
  caja.innerHTML = M.partes.map(p => {
    const fuera = (p.oculto_en || []).includes(tl);
    return `<section class="misa-parte${fuera ? ' misa-fuera' : ''}"><h3>${esc(p.titulo)}</h3>${p.nota ? `<p class="misa-nota">${esc(fuera ? t('misa.hoyNo') : p.nota)}</p>` : ''}
      ${(p.lineas || []).map(l => l.s ? `<p class="misa-s"><span class="vh">${esc(t('misa.sacerdote'))}: </span>${br(l.s)}</p>`
        : l.p ? `<p class="misa-p"><span class="vh">${esc(t('misa.todos'))}: </span>${br(l.p)}</p>`
        : `<p class="misa-i">${br(l.i)}</p>`).join('')}</section>`;
  }).join('');
  $('#misa-fuente').textContent = (M.fuente || '') + ' ' + t('ros.soloEs');
  const b = $('#misa-grande'), panel = $('#misa'); let candado = null;
  const pedirCandado = async () => { try { if ('wakeLock' in navigator) candado = await navigator.wakeLock.request('screen'); } catch(e){ candado = null; } };
  const poner = on => {
    document.body.classList.toggle('misa-grande', on); b.setAttribute('aria-pressed', String(on));
    b.textContent = t(on ? 'misa.salir' : 'misa.grande');
    if (on){ pedirCandado(); panel.scrollTop = 0; b.focus(); }
    else if (candado){ candado.release().catch(() => {}); candado = null; }
  };
  b.addEventListener('click', () => poner(!document.body.classList.contains('misa-grande')));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && document.body.classList.contains('misa-grande')) pedirCandado(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('misa-grande')) poner(false); });
}
/* ---------- módulo: horarios ---------- */
function filasCultos(items){
  const g = new Map();
  items.forEach(c => {
    const dias = ORDEN.filter(d => (c.dias || []).includes(d)), k = c.tipo + '|' + dias.join(',');
    if (!g.has(k)) g.set(k, { tipo:c.tipo, dias, horas:[] });
    g.get(k).horas.push(c.hora);
  });
  return [...g.values()].sort((a, b) => ORDEN.indexOf(a.dias[0]) - ORDEN.indexOf(b.dias[0]) || (a.tipo === 'misa' ? 0 : 1) - (b.tipo === 'misa' ? 0 : 1));
}
async function horariosPagina(){
  const cont = $('#horarios-lugares'); if (!cont) return;
  const [H, PQ] = await Promise.all([cargar('horarios'), cargar('parroquia')]);
  const hoy = dia0(ahoraMadrid()), claveHoy = ORDEN[(hoy.getUTCDay() + 6) % 7];
  const ch = $('#horarios-compartir'); if (ch) ch.innerHTML = compartir(t('comp.horarios'), 'horarios.html');

  // cambios próximos
  const cb = $('#horarios-cambios');
  if (cb){
    const lim = iso(sumaDias(hoy, 45)), hoyS = iso(hoy);
    const prox = (H.cambios || []).filter(x => x.fecha >= hoyS && x.fecha <= lim).sort((a, b) => a.fecha.localeCompare(b.fecha));
    cb.hidden = !prox.length;
    cb.innerHTML = prox.length ? `<h2>${esc(t('hor.cambios'))}</h2><ul>` + prox.map(x => {
      const etiqueta = x.accion === 'suspender' ? t('hor.suspendida') : t('hor.extra') + (x.hora ? ' · ' + x.hora : '');
      const donde = x.lugar && x.lugar !== 'todos' ? ' · ' + lugarNombre(H, x.lugar) : '';
      return `<li><strong>${esc(cap(fmt(parseISO(x.fecha), { weekday:'long', day:'numeric', month:'long' })))}</strong> — ${esc(etiqueta)}${esc(donde)}${L(x.nota) ? '. ' + esc(L(x.nota)) : ''}</li>`;
    }).join('') + '</ul>' : '';
  }

  const cultos = (H.celebraciones || []).filter(c => c.tipo === 'misa' || c.tipo === 'santisimo');
  cont.innerHTML = (H.lugares || []).map(lg => {
    const items = cultos.filter(c => c.lugar === lg.id); if (!items.length) return '';
    const filas = filasCultos(items).map(f => {
      const pref = f.tipo === 'misa' ? '' : `<em>${esc(t('hor.tipo.' + f.tipo))}</em> · `;
      return `<li${f.dias.includes(claveHoy) ? ' class="hoy"' : ''}><span class="et">${pref}${esc(cap(diasTexto(f.dias)))}</span><span class="guia" aria-hidden="true"></span><span class="hr">${esc(f.horas.sort().join(' · '))}</span></li>`;
    }).join('');
    return `<section class="lugar" id="${esc(lg.id)}">
      <div>
        ${lg.imagen ? `<div class="lugar-foto"><img src="${esc(R(lg.imagen))}" alt="${esc(L(lg.nombre))}" loading="lazy"></div>` : `<div class="lugar-foto lugar-foto--vacia"><img src="imagenes/escudo.webp" alt="" loading="lazy"></div>`}
      </div>
      <div class="lugar-info">
        <div>
          <span class="rotulo rotulo--cupula">${esc(L(lg.tipo))}</span>
          <h2>${esc(L(lg.nombre))}</h2>
          <address>${esc(lg.direccion)}</address>
          <ul class="puntos">${filas}</ul>
          ${items.some(i => i.tipo === 'santisimo') ? `<p class="aviso-form">${esc(t('hor.santisimoNota'))}</p>` : ''}
        </div>
        <div><a class="enlace-flecha flecha" href="${esc(lg.mapa)}" target="_blank" rel="noopener">${esc(t('common.comoLlegar'))}</a></div>
      </div></section>`;
  }).join('');

  const at = $('#horarios-atencion');
  if (at){
    const tarjeta = (tipo, nota, titulo, sub) => {
      const its = (H.celebraciones || []).filter(c => c.tipo === tipo); if (!its.length) return '';
      return filasCultos(its).map(f => `<article>
        <span class="rotulo rotulo--cupula">${esc(t('hor.tipo.' + tipo))}</span>
        <h3>${esc(titulo)}</h3>${sub ? `<address>${esc(sub)}</address>` : ''}
        <p class="cuando">${esc(cap(diasTexto(f.dias)))} · ${esc(f.horas.sort().join(' · '))}</p>
        <p>${esc(nota)}</p></article>`).join('');
    };
    at.innerHTML = tarjeta('despacho', t('hor.despachoNota'), t('hor.tipo.despacho'), PQ.contacto && PQ.contacto.despacho_direccion)
                 + tarjeta('caritas', t('hor.caritasNota'), t('hor.tipo.caritas'), t('hor.caritasLugar'))
                 + `<article><span class="rotulo rotulo--cupula">${esc(t('hor.tipo.confesion'))}</span><h3>${esc(t('conf.tarjeta'))}</h3>
                    <p>${esc(t('conf.avisoCorto'))}</p><a class="enlace-flecha flecha" href="oracion.html#confesion">${esc(t('conf.examenEnlace'))}</a></article>`;
  }
}

/* ---------- módulo: calendario ---------- */
function descargarICS(ev){
  const pad = n => String(n).padStart(2, '0');
  const dt = (f, h) => { const d = parseISO(f); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` + (h ? `T${h.replace(':', '')}00` : ''); };
  const e = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const fin = ev.fecha_fin || ev.fecha;
  const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Parroquia San Juan Bautista Callosa//ES', 'BEGIN:VEVENT',
    'UID:' + Date.now() + '@parroquiacallosadensarria.es', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'];
  if (ev.hora){
    l.push('DTSTART:' + dt(ev.fecha, ev.hora));
    const hf = ev.hora_fin || (String((+ev.hora.split(':')[0] + 1) % 24).padStart(2, '0') + ':' + ev.hora.split(':')[1]);
    l.push('DTEND:' + dt(fin, hf));
  } else {
    l.push('DTSTART;VALUE=DATE:' + dt(ev.fecha), 'DTEND;VALUE=DATE:' + dt(iso(sumaDias(parseISO(fin), 1))));
  }
  l.push('SUMMARY:' + e(L(ev.titulo)), 'LOCATION:' + e(ev.lugar), 'DESCRIPTION:' + e(L(ev.descripcion)), 'END:VEVENT', 'END:VCALENDAR');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([l.join('\r\n')], { type:'text/calendar;charset=utf-8' }));
  a.download = 'evento-parroquia.ics';
  document.body.appendChild(a); a.click(); a.remove();
}
/* ---------- calendario: datos combinados (horarios, horarios especiales, grupos, eventos, liturgia, jornadas, fiestas) ---------- */
let CALD = null;
const vacio = () => ({});
async function datosCal(){
  if (CALD) return CALD;
  const [H, N, P, C, LT, J, F] = await Promise.all([cargar('horarios'), cargar('navidad').catch(vacio), cargar('pastoral').catch(vacio), cargar('calendario').catch(vacio), cargar('liturgia').catch(vacio), cargar('jornadas').catch(vacio), cargar('fiestas').catch(vacio)]);
  return (CALD = { H, N, P, C, LT, J, F, fiestas: {} });
}
const diaEspecial = (N, f) => ((N && N.dias) || []).find(x => x.fecha === f) || null;
/* Misas de un día: si hay horario especial (Navidad…) sustituye al horario normal ese día */
function misasDia(D, d){
  const esp = diaEspecial(D.N, iso(d));
  if (esp) return (esp.misas || []).map(m => ({ fecha:d, inicio:conHora(d, m.hora), hora:m.hora, lugar:m.lugar || '', tipo:'misa', texto:L(m.texto), especial:true }));
  return ocurrencias(D.H, d, 1);
}
function fiestasAnio(D, y){
  if (D.fiestas[y]) return D.fiestas[y];
  const out = [];
  ((D.F && D.F.fiestas) || []).forEach(x => {
    let ini = null;
    if (x.regla === 'fija') ini = Date.UTC(y, x.mes - 1, x.dia);
    else if (x.regla === 'pascua') ini = pascua(y) + (x.desde || 0) * DIA;
    else if (x.regla === 'domingo'){ const p = Date.UTC(y, x.mes - 1, 1), off = (7 - new Date(p).getUTCDay()) % 7; ini = p + (off + 7 * ((x.n || 1) - 1) + (x.desde || 0)) * DIA; }
    else if (x.regla === 'sabado'){ const p = Date.UTC(y, x.mes - 1, 1), off = (6 - new Date(p).getUTCDay() + 7) % 7; ini = p + (off + 7 * ((x.n || 1) - 1)) * DIA; }
    else if (x.regla === 'fecha' && x.fecha && +x.fecha.slice(0, 4) === y) ini = parseISO(x.fecha).getTime();
    if (ini === null) return;
    const n = Math.max(1, x.dias || 1);
    for (let k = 0; k < n; k++) out.push({ f:iso(new Date(ini + k * DIA)), x, primero:k === 0, fin:iso(new Date(ini + (n - 1) * DIA)) });
  });
  return (D.fiestas[y] = out);
}
const COLORES = { PURPLE:'morado', WHITE:'blanco', RED:'rojo', GREEN:'verde', ROSE:'rosa', BLACK:'negro' };
function colorDia(D, d){
  // días que dependen de la Pascua: Ramos, Jueves y Viernes Santo, Pentecostés (valen aunque falte el calendario de ese año)
  const mov = { '-7':'rojo', '-3':'blanco', '-2':'rojo', '49':'rojo' }[Math.round((d.getTime() - pascua(d.getUTCFullYear())) / DIA)];
  if (mov) return mov;
  const lt = D.LT[iso(d)]; if (lt && COLORES[lt[2]]) return COLORES[lt[2]];
  return COLOR[tiempoLiturgico(d)] || 'verde';
}
/* ¿Es solemnidad en España? (Ascensión y Corpus en domingo; la octava de Pascua no cuenta) */
function esSolemnidad(D, d){
  const y = d.getUTCFullYear(), x = d.getTime(), P = pascua(y), lt = D.LT[iso(d)];
  if (x === P + 42 * DIA || x === P + 63 * DIA) return true;
  if (!lt || lt[1] !== 'SOLEMNITY') return false;
  if (d.getUTCDay() !== 0 && /ascensi[oó]n del se[nñ]or|corpus christi|cuerpo y sangre/i.test(lt[0])) return false;
  return !/octava de pascua/i.test(lt[0]);
}
const enPausa = (P, d) => { const md = iso(d).slice(5); return ((P && P.pausas) || []).find(q => q.desde <= q.hasta ? md >= q.desde && md <= q.hasta : md >= q.desde || md <= q.hasta) || null; };
const esCatequesis = g => /catequesi|catechesis/i.test([g.nombre && g.nombre.es, g.nombre && g.nombre.va, g.nombre && g.nombre.en, typeof g.nombre === 'string' ? g.nombre : ''].join(' '));
/* Todo lo que pasa un día: items con hora (misas, grupos, eventos) y etiquetas (liturgia, jornadas, fiestas) */
function itemsDia(D, d, ahora){
  const f = iso(d), y = d.getUTCFullYear(), dow = d.getUTCDay(), ordClave = ORDEN[(dow + 6) % 7], esHoy = f === iso(dia0(ahora));
  const items = [], et = [];
  misasDia(D, d).forEach(o => items.push({ k:'misa', h:o.hora, t:o.texto || (t('hor.tipo.' + o.tipo) + (o.extra ? ' · ' + t('hor.extra') : '')), l:o.lugar && o.lugar !== 'despacho' ? lugarNombre(D.H, o.lugar) : '', s:o.suspendida, p:esHoy && o.inicio < ahora, esp:o.especial }));
  const solem = esSolemnidad(D, d);
  ((D.P && D.P.grupos) || []).forEach(g => { if ((g.dias || []).includes(ordClave) && g.desde) items.push({ k:'grupo', h:g.desde, t:L(g.nombre), l:t('cal.reunion'), s:(solem && esCatequesis(g)) || (g.pausa && !!enPausa(D.P, d)), p:esHoy && conHora(d, g.desde) < ahora }); });
  ((D.C && D.C.eventos) || []).filter(x => x.fecha <= f && (x.fecha_fin || x.fecha) >= f).forEach(x => items.push({ k:'evento', h:x.hora || '', t:L(x.titulo), l:x.lugar || '' }));
  items.sort((a, b) => (a.h || '24').localeCompare(b.h || '24'));
  let lt = D.LT[f], rango = lt ? lt[1] : '';
  const P = pascua(y), x = d.getTime();
  // En España la Ascensión y el Corpus se celebran en domingo
  if (lt && dow !== 0 && /ascensi[oó]n del se[nñ]or|corpus christi|cuerpo y sangre/i.test(lt[0])){ lt = null; rango = ''; }
  if (lt && /octava de pascua/i.test(lt[0])) rango = 'WEEKDAY';
  if (x === P + 42 * DIA){ lt = [t('lit.ascension'), 'SOLEMNITY', 'WHITE']; rango = 'SOLEMNITY'; }
  if (x === P + 63 * DIA){ lt = [t('lit.corpus'), 'SOLEMNITY', 'WHITE']; rango = 'SOLEMNITY'; }
  if (dow === 0){
    const grande = lt && ['SOLEMNITY', 'FEAST'].includes(rango);
    et.push({ k:'liturgia', t:grande ? lt[0] : detalleLiturgico(d), r:grande ? rango : 'SUNDAY', tag:grande ? (rango === 'SOLEMNITY' ? t('cal.solemnidad') : t('cal.fiestaLit')) : '' });
  }
  else if (lt && ['SOLEMNITY', 'FEAST', 'MEMORIAL'].includes(rango) && lt[0]) et.push({ k:'liturgia', t:lt[0], r:rango, tag:rango === 'SOLEMNITY' ? t('cal.solemnidad') : rango === 'FEAST' ? t('cal.fiestaLit') : '' });
  if (x === P - 46 * DIA || x === P - 2 * DIA){
    const nom = t(x === P - 46 * DIA ? 'lit.ceniza' : 'lit.viernes');
    for (let k = et.length - 1; k >= 0; k--) if (et[k].k === 'liturgia') et.splice(k, 1);
    et.push({ k:'liturgia', t:nom, tag:t('cal.ayuno'), r:'AYUNO' });
  }
  else if (dow === 5 && tiempoLiturgico(d) === 'cuaresma') et.push({ k:'liturgia', t:t('cal.abstinencia'), r:'ABST' });
  const esp = diaEspecial(D.N, f);
  const norm = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(la|el)\s+/, '');
  if (esp && L(esp.nombre)){ const nn = norm(L(esp.nombre)); if (!et.some(e => norm(e.t).includes(nn) || nn.includes(norm(e.t)))) et.push({ k:'evento', t:L(esp.nombre), tag:t('cal.especial'), esp:true }); }
  ((D.J && D.J.jornadas) || []).filter(j => j.fecha <= f && (j.fecha_fin || j.fecha) >= f).forEach(j => et.push({ k:'evento', t:L(j.titulo), tag:t('cal.jornada'), r:'JORNADA' }));
  fiestasAnio(D, y).filter(z => z.f === f).forEach(z => et.push({ k:'evento', t:L(z.x.titulo) + (L(z.x.nota) ? ' · ' + L(z.x.nota) : ''), tag:t('cal.fiesta'), r:'FIESTA' }));
  return { items, et, color:colorDia(D, d) };
}
function htmlDia(D, d, ahora, etiqueta, esHoy){
  const { items, et, color } = itemsDia(D, d, ahora);
  const ets = et.map(e => `<p class="dia-et k-${e.k}">${e.tag ? `<span class="tag">${esc(e.tag)}</span> ` : ''}${esc(e.t)}</p>`).join('');
  const lis = items.map(x => `<li class="k-${x.k}${x.s ? ' susp' : ''}${x.p ? ' pasado' : ''}"><span class="h">${esc(x.h)}</span><span><span class="t">${esc(x.t)}</span>${x.l ? ` <span class="l">· ${esc(x.l)}</span>` : ''}${x.s ? ` <span class="l">(${esc(t('hor.suspendida'))})</span>` : ''}</span></li>`).join('');
  return `<div class="dia${esHoy ? ' dia--hoy' : ''}"><div class="dia-cab"><span class="nom">${esc(etiqueta)}</span><span class="fec"><i class="punto c-${color}" aria-hidden="true"></i>${esc(fmt(d, { day:'numeric', month:'long' }))}</span></div>
    <div class="dia-cuerpo">${ets}<ul>${lis || `<li class="nada-li"><span></span><span class="nada">${esc(t('cal.nadaDia'))}</span></li>`}</ul></div></div>`;
}
async function calendarioPagina(){
  const sem = $('#cal-semana'); if (!sem) return;
  const D = await datosCal(), ahora = ahoraMadrid(), hoy = dia0(ahora), hoyS = iso(hoy);
  // filtros
  const cal = $('#cal');
  $$('.cal-filtros .chip').forEach(b => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    $$(`.cal-filtros .chip[data-f="${b.dataset.f}"]`).forEach(x => x.setAttribute('aria-pressed', String(on)));
    cal.classList.toggle('sin-' + b.dataset.f, !on);
  }));
  // semana
  let html = '';
  for (let i = 0; i < 7; i++){
    const d = sumaDias(hoy, i), etq = i === 0 ? t('common.hoy') : i === 1 ? t('common.manana') : cap(fmt(d, { weekday:'long' }));
    html += htmlDia(D, d, ahora, etq, i === 0);
  }
  sem.innerHTML = html;
  // mes
  const rej = $('#mes-rejilla');
  if (rej){
    const min = Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - 1, 1), max = Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() + 12, 1);
    let base = Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), 1), sel = hoyS;
    const cabs = [0, 1, 2, 3, 4, 5, 6].map(i => `<span class="mes-sem" aria-hidden="true">${esc(cap(fmt(new Date(Date.UTC(2024, 0, 1 + i)), { weekday:'short' })).replace('.', ''))}</span>`).join('');
    const detalle = f => {
      const d = parseISO(f), etq = f === hoyS ? t('common.hoy') : cap(fmt(d, { weekday:'long' }));
      $('#mes-detalle').innerHTML = htmlDia(D, d, ahora, etq, f === hoyS);
    };
    const pintar = () => {
      const p = new Date(base), y = p.getUTCFullYear(), m = p.getUTCMonth(), n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), off = (p.getUTCDay() + 6) % 7;
      $('#mes-titulo').textContent = cap(fmt(p, { month:'long', year:'numeric' }));
      let c = cabs + '<span class="mes-vacio"></span>'.repeat(off);
      for (let k = 1; k <= n; k++){
        const d = new Date(Date.UTC(y, m, k)), f = iso(d), { items, et, color } = itemsDia(D, d, ahora);
        const nm = items.filter(x => x.k === 'misa' && !x.s).length, ng = items.filter(x => x.k === 'grupo').length, ne = items.filter(x => x.k === 'evento').length + et.filter(e => e.k === 'evento').length;
        const marcas = et.filter(e => e.k === 'evento' || (e.r && e.r !== 'MEMORIAL' && e.r !== 'ABST')).slice(0, 2)
          .map(e => `<span class="mes-et k-${e.k}${e.esp ? ' esp' : ''}">${esc(e.t)}</span>`).join('');
        c += `<button type="button" class="mes-dia${f === hoyS ? ' hoy' : ''}${f === sel ? ' sel' : ''}${f < hoyS ? ' pasado' : ''}" data-f="${f}" aria-pressed="${f === sel}" aria-label="${esc(cap(fmt(d, { weekday:'long', day:'numeric', month:'long' })))}">
          <span class="mes-n"><i class="punto c-${color}" aria-hidden="true"></i>${k}</span>${marcas}
          <span class="mes-pie">${nm ? `<span class="k-misa">${nm} ${esc(nm === 1 ? t('cal.misa1') : t('cal.misas'))}</span>` : ''}${ng ? '<i class="pto k-grupo"></i>' : ''}${ne ? '<i class="pto k-evento"></i>' : ''}</span></button>`;
      }
      rej.innerHTML = c;
      $$('.mes-dia', rej).forEach(b => b.addEventListener('click', () => {
        sel = b.dataset.f; $$('.mes-dia', rej).forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', String(x === b)); }); detalle(sel);
      }));
      if (sel.slice(0, 7) !== iso(p).slice(0, 7)){ sel = (iso(p).slice(0, 7) === hoyS.slice(0, 7)) ? hoyS : iso(p); const b = $(`.mes-dia[data-f="${sel}"]`, rej); if (b){ b.classList.add('sel'); b.setAttribute('aria-pressed', 'true'); } }
      detalle(sel);
      $('#mes-ant').disabled = base <= min; $('#mes-sig').disabled = base >= max;
    };
    const mover = k => { const p = new Date(base); base = Date.UTC(p.getUTCFullYear(), p.getUTCMonth() + k, 1); pintar(); };
    $('#mes-ant').addEventListener('click', () => mover(-1));
    $('#mes-sig').addEventListener('click', () => mover(1));
    pintar();
    $('#cal-nom-es').textContent = t('cal.nomEs');
  }
  // próximos eventos
  const pe = $('#cal-eventos'), ev = (D.C && D.C.eventos) || [];
  if (pe){
    const prox = ev.filter(x => (x.fecha_fin || x.fecha) >= hoyS).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
    pe.innerHTML = prox.length ? '<ul class="eventos">' + prox.map((x, i) => {
      const d = parseISO(x.fecha);
      return `<li><div class="f"><b>${fmt(d, { day:'numeric' })}</b><span class="rotulo">${esc(fmt(d, { month:'short', year:'numeric' }))}</span></div>
        <div><h3>${esc(L(x.titulo))}</h3><p>${esc([x.hora, x.lugar].filter(Boolean).join(' · '))}</p>${L(x.descripcion) ? `<p>${esc(L(x.descripcion))}</p>` : ''}</div>
        <div><button type="button" class="btn-ics" data-ics="${i}">${esc(t('cal.anadir'))}</button></div></li>`;
    }).join('') + '</ul>' : `<p class="vacio">${esc(t('cal.proximosVacio'))}</p>`;
    $$('[data-ics]', pe).forEach(b => b.addEventListener('click', () => descargarICS(prox[+b.dataset.ics])));
  }
  // año litúrgico (12 meses)
  const al = $('#cal-liturgico');
  if (al){
    const meses = new Map(), vistos = new Set();
    const add = (d, e, fin) => {
      const k = iso(d).slice(0, 7), clave = iso(d) + e.t; if (vistos.has(clave)) return; vistos.add(clave);
      if (!meses.has(k)) meses.set(k, []); meses.get(k).push({ d, e, fin });
    };
    for (let i = 0; i < 366; i++){
      const d = sumaDias(hoy, i), f = iso(d), { et } = itemsDia(D, d, ahora);
      et.forEach(e => {
        if (e.k === 'liturgia' && !['SOLEMNITY', 'FEAST', 'AYUNO'].includes(e.r)) return;
        if (e.r === 'JORNADA'){ const j = D.J.jornadas.find(j => L(j.titulo) === e.t && j.fecha <= f && (j.fecha_fin || j.fecha) >= f); if (j && j.fecha !== f && i > 0) return; if (j && j.fecha_fin) return add(d, e, parseISO(j.fecha_fin)); }
        if (e.r === 'FIESTA'){ const z = fiestasAnio(D, d.getUTCFullYear()).find(z => z.f === f && e.t.startsWith(L(z.x.titulo))); if (z && !z.primero && i > 0) return; if (z && z.fin !== z.f) return add(d, e, parseISO(z.fin)); }
        if (e.esp) return;
        add(d, e);
      });
      if (!et.some(e => e.k === 'liturgia' && ['SOLEMNITY', 'FEAST', 'AYUNO'].includes(e.r))) fechasLiturgicas(hoy).forEach(o => { if (iso(o.f) === f) add(d, { k:'liturgia', t:t(o.k), r:'SOLEMNITY' }); });
    }
    al.innerHTML = [...meses.entries()].map(([k, arr]) => `<div class="ano-mes"><h3>${esc(cap(fmt(parseISO(k + '-01'), { month:'long', year:'numeric' })))}</h3><ul class="fechas-lit">${arr.map(({ d, e, fin }) =>
      `<li class="k-${e.k}"><span>${e.tag ? `<span class="tag">${esc(e.tag)}</span> ` : ''}${esc(e.t)}</span><span class="guia" aria-hidden="true"></span><span class="f">${esc(fmt(d, { day:'numeric', month:'short' }))}${fin ? ' – ' + esc(fmt(fin, { day:'numeric', month:'short' })) : ''}</span></li>`).join('')}</ul></div>`).join('');
  }
}
/* ---------- portada: esta semana en la parroquia ---------- */
async function estaSemana(){
  const sec = $('#esta-semana'); if (!sec) return;
  const D = await datosCal(), ahora = ahoraMadrid(), hoy = dia0(ahora), filas = [];
  for (let i = 0; i < 7; i++){
    const d = sumaDias(hoy, i), { items, et } = itemsDia(D, d, ahora);
    const cosas = et.filter(e => e.k === 'evento' || ['SOLEMNITY', 'FEAST', 'AYUNO'].includes(e.r)).map(e => ({ t:e.t, tag:e.tag || '', esp:e.esp }))
      .concat(items.filter(x => x.k === 'evento').map(x => ({ t:x.t, tag:[x.h, x.l].filter(Boolean).join(' · ') })));
    if (!cosas.length) continue;
    const dia = i === 0 ? t('common.hoy') : i === 1 ? t('common.manana') : cap(fmt(d, { weekday:'short', day:'numeric' }));
    cosas.forEach(c => filas.push(`<li><span class="es-dia">${esc(dia)}</span><span class="es-t">${c.esp ? `<a href="horarios.html#navidad">${esc(c.t)}</a>` : esc(c.t)}${c.tag ? ` <small>${esc(c.tag)}</small>` : ''}</span></li>`));
  }
  if (!filas.length) return;
  $('#es-lista').innerHTML = filas.join(''); sec.hidden = false;
}

/* ---------- módulo: pastoral ---------- */
async function pastoralPagina(){
  const cont = $('#pastoral-lista'); if (!cont) return;
  const P = await cargar('pastoral');
  const cats = ['ninos', 'jovenes', 'adultos', 'servicio'], pausa = enPausa(P, dia0(ahoraMadrid()));
  cont.innerHTML = cats.map(c => {
    const gs = (P.grupos || []).filter(g => g.categoria === c); if (!gs.length) return '';
    return `<section class="categoria" id="${c}"><h2>${esc(t('pas.cat.' + c))}</h2>` + gs.map(g => `
      <article class="grupo" id="grupo-${esc(g.id)}">
        <div class="sello">${g.logo ? `<img src="${esc(R(g.logo))}" alt="" loading="lazy" width="88" height="88">` : ''}</div>
        <div>
          <h3>${esc(L(g.nombre))}</h3><p class="sub">${esc(L(g.subtitulo))}</p><p>${esc(L(g.descripcion))}</p>
          ${g.enlace ? `<a class="enlace-flecha flecha" href="${esc(g.enlace)}" target="_blank" rel="noopener">${esc(L(g.enlace_texto) || g.enlace)}</a>` : ''}
        </div>
        <div class="cuando">${g.pausa && pausa ? `<s class="cancelado">${esc(L(g.horario))}</s><span class="cancelado-nota">${esc(t('pas.cancelado'))} · ${esc(L(pausa.nombre))}</span>` : esc(L(g.horario))}</div>
      </article>`).join('') + '</section>';
  }).join('');
}

/* ---------- módulo: cofradías ---------- */
async function cofradiasPagina(){
  const cont = $('#cofradias-lista'); if (!cont) return;
  const C = await cargar('cofradias'), abiertos = $$('details[open]', cont).map(d => d.id);
  cont.innerHTML = (C.cofradias || []).map(c => `
    <article class="cofradia" id="cofradia-${slugTexto(c.nombre && c.nombre.es)}">
      <div class="sello"><img src="${esc(R(c.logo))}" alt="${esc(L(c.nombre))}" loading="lazy"></div>
      <div><span class="rotulo rotulo--cupula">${esc(t('cof.titulo'))}</span>
        <h2>${esc(L(c.nombre))}</h2><p>${esc(L(c.descripcion))}</p>
        <div class="redes-linea">
          ${c.facebook ? `<a class="enlace-flecha flecha" href="${esc(c.facebook)}" target="_blank" rel="noopener">Facebook</a>` : ''}
          ${c.instagram ? `<a class="enlace-flecha flecha" href="${esc(c.instagram)}" target="_blank" rel="noopener">Instagram</a>` : ''}
        </div></div>${c.historia ? cofradiaHistoria(c.historia) : ''}</article>`).join('');
  abiertos.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; });
  const d = location.hash.startsWith('#historia-') && document.getElementById(location.hash.slice(1));
  if (d){ d.open = true; d.scrollIntoView({ block:'start' }); }
}
function cofradiaHistoria(h){
  const ref = f => f.enlace ? `<a href="${esc(f.enlace)}" target="_blank" rel="noopener">${esc(L(f.texto))}</a>` : esc(L(f.texto));
  const lista = (clave, fs) => (fs || []).length ? `<h4>${esc(t(clave))}</h4><ul>${fs.map(f => `<li>${ref(f)}</li>`).join('')}</ul>` : '';
  return `<details class="lec-item cof-historia" id="historia-${esc(h.id)}"><summary><span>${esc(L(h.titulo))}</span></summary><div class="lec-texto">
    ${h.apartados.map(a => `<h3>${esc(L(a.titulo))}</h3>${L(a.texto).split('\n\n').map(p => `<p>${esc(p)}</p>`).join('')}`).join('')}
    <div class="cof-fuentes">${lista('cof.fuentes', h.fuentes)}${lista('cof.mas', h.mas)}</div></div></details>`;
}

/* ---------- módulo: galería con visor ---------- */
let visor = null;
function abrirVisor(fotos, i){
  if (!visor){
    visor = document.createElement('dialog');
    visor.className = 'visor';
    visor.setAttribute('aria-label', 'Galería');
    visor.innerHTML = `<div class="visor-in"><div class="visor-img"><img alt=""></div><div class="visor-pie"></div></div>
      <button type="button" class="v-cerrar" data-t-txt="common.cerrar"></button>
      <button type="button" class="v-ant" data-t-txt="gal.anterior"></button>
      <button type="button" class="v-sig" data-t-txt="gal.siguiente"></button>`;
    document.body.appendChild(visor);
    visor.addEventListener('click', e => { if (e.target === visor || e.target.classList.contains('visor-in') || e.target.classList.contains('visor-img')) visor.close(); });
    $('.v-cerrar', visor).addEventListener('click', () => visor.close());
    $('.v-ant', visor).addEventListener('click', () => mover(-1));
    $('.v-sig', visor).addEventListener('click', () => mover(1));
    visor.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') mover(-1); if (e.key === 'ArrowRight') mover(1); });
  }
  visor._fotos = fotos; visor._i = i;
  $$('[data-t-txt]', visor).forEach(b => b.textContent = t(b.dataset.tTxt));
  mostrar();
  if (!visor.open) visor.showModal();
}
function mover(n){ visor._i = (visor._i + n + visor._fotos.length) % visor._fotos.length; mostrar(); }
function mostrar(){
  const f = visor._fotos[visor._i];
  const img = $('img', visor); img.src = R(f.imagen); img.alt = L(f.titulo);
  $('.visor-pie', visor).textContent = L(f.titulo);
}
async function galeriaPagina(){
  const cont = $('#galeria-mosaico'); if (!cont) return;
  const G = await cargar('galeria'), fotos = G.fotos || [];
  const cats = ['todas'].concat([...new Set(fotos.map(f => f.categoria).filter(Boolean))]);
  const fil = $('#galeria-filtros');
  let actual = 'todas';
  const pintar = () => {
    const vis = fotos.filter(f => actual === 'todas' || f.categoria === actual);
    cont.innerHTML = vis.map((f, i) => `<figure><button type="button" data-i="${i}" aria-label="${esc(L(f.titulo))}"><img src="${esc(R(f.imagen))}" alt="${esc(L(f.titulo))}" loading="lazy"></button><figcaption>${esc(L(f.titulo))}</figcaption></figure>`).join('') || `<p class="vacio">${esc(t('gal.vacio'))}</p>`;
    $$('button[data-i]', cont).forEach(b => b.addEventListener('click', () => abrirVisor(vis, +b.dataset.i)));
  };
  fil.innerHTML = cats.map(c => `<button type="button" data-c="${esc(c)}" aria-pressed="${c === actual}">${esc(t('gal.' + c) || c)}</button>`).join('');
  $$('button', fil).forEach(b => b.addEventListener('click', () => { actual = b.dataset.c; $$('button', fil).forEach(x => x.setAttribute('aria-pressed', String(x === b))); pintar(); }));
  pintar();
}

/* ---------- módulo: contacto ---------- */
const ICO = {
  whatsapp: ['WhatsApp','<path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21"/><path d="M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/>'],
  instagram: ['Instagram','<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5"/><circle cx="12" cy="12" r="3.9"/><circle cx="17.1" cy="6.9" r="1" fill="currentColor" stroke="none"/>'],
  facebook: ['Facebook','<circle cx="12" cy="12" r="8.9"/><path d="M13.3 20.9v-7.3h2.4l.4-2.8h-2.8V9.2c0-.8.3-1.4 1.4-1.4h1.5V5.3c-.3 0-1.1-.1-2.1-.1-2.2 0-3.6 1.5-3.6 3.7v1.9H8v2.8h2.5v7.3" stroke-linejoin="round"/>']
};
const svgRed = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k][1]}</svg>`;

async function contactoPagina(){
  const cont = $('#contacto-datos'); if (!cont) return;
  const [PQ, H] = await Promise.all([cargar('parroquia'), cargar('horarios')]);
  const c = PQ.contacto || {}, ob = PQ.obispado || {};
  const desp = (H.celebraciones || []).find(x => x.tipo === 'despacho');
  const sacerdotes = (PQ.sacerdotes || []).map(s => `<div class="sacerdote">${s.foto ? `<img src="${esc(R(s.foto))}" alt="${esc(s.nombre)}" width="68" height="79">` : ''}<div><b>${esc(s.nombre)}</b><span class="rotulo">${esc(L(s.cargo))}</span></div></div>`).join('');
  cont.innerHTML = `
    <div class="ficha"><h2>${esc(t('con.sacerdotes'))}</h2>${sacerdotes}</div>
    <div class="ficha"><h2>${esc(t('con.despacho'))}</h2>
      <address>${esc(c.despacho_direccion)}</address>
      ${desp ? `<p>${esc(cap(diasTexto(ORDEN.filter(d => desp.dias.includes(d)))))} · ${esc(desp.hora)}</p>` : ''}
      <p><a class="enlace-flecha flecha" href="${esc(c.despacho_mapa)}" target="_blank" rel="noopener">${esc(t('con.mapa'))}</a></p></div>
    <div class="ficha"><h2>${esc(t('con.correo'))}</h2><p><a href="mailto:${esc(c.email)}">${esc(c.email)}</a></p></div>
    <div class="ficha"><h2>${esc(t('con.redes'))}</h2>
      <ul class="lista-redes">${['whatsapp','instagram','facebook'].filter(k => PQ.redes && PQ.redes[k]).map(k => `<li><a class="red-texto" href="${esc(PQ.redes[k])}" target="_blank" rel="noopener">${svgRed(k)}<span>${ICO[k][0]}</span></a></li>`).join('')}</ul></div>
    <div class="ficha"><h2>${esc(t('con.obispado'))}</h2>
      <p>${(ob.telefonos || []).map(x => `<a href="tel:${esc(x.replace(/\s/g, ''))}">${esc(x)}</a>`).join(' · ')}</p>
      <p>${(ob.correos || []).map(x => `<a href="mailto:${esc(x)}">${esc(x)}</a>`).join('<br>')}</p>
      <p>${esc(ob.direccion)}</p>
      ${ob.web ? `<p><a class="enlace-flecha flecha" href="${esc(ob.web)}" target="_blank" rel="noopener">${esc(t('con.web'))}</a></p>` : ''}</div>`;
}

/* ---------- módulo: donativos ---------- */
async function donativosPagina(){
  const el = $('#iban'); if (!el) return;
  const PQ = await cargar('parroquia');
  el.textContent = (PQ.donativos && PQ.donativos.iban) || '';
  const b = $('#copiar-iban');
  if (b && !b.dataset.listo){
    b.dataset.listo = '1';
    b.addEventListener('click', async () => {
      const txt = el.textContent.trim();
      try { await navigator.clipboard.writeText(txt); }
      catch(e){ const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch(_){} ta.remove(); }
      b.classList.add('copiado'); b.textContent = t('don.copiado');
      setTimeout(() => { b.classList.remove('copiado'); b.textContent = t('don.copiar'); }, 2200);
    });
  }
}

/* ---------- enlaces dinámicos del pie (correo, redes, despacho) ---------- */
async function bindPie(){
  const PQ = await cargar('parroquia'), c = PQ.contacto || {}, r = PQ.redes || {};
  $$('[data-bind]').forEach(el => {
    const k = el.dataset.bind;
    if (k === 'email'){ el.href = 'mailto:' + c.email; const sp = el.querySelector('span'); if (sp) sp.innerHTML = esc(c.email).replace('@', '@<wbr>'); else el.textContent = c.email; }
    else if (k === 'despacho'){ el.textContent = c.despacho_direccion; }
    else if (r[k]){ el.href = r[k]; }
  });
}

/* ---------- textos, idioma, tamaño de letra, menú ---------- */
function aplicarTextos(){
  $$('[data-t]').forEach(el => {
    const k = el.dataset.t, v = t(k); if (!v) return;
    if (k.endsWith('_h')) el.innerHTML = v; else el.textContent = v;
  });
  $$('[data-t-aria]').forEach(el => { const v = t(el.dataset.tAria); if (v) el.setAttribute('aria-label', v); });
  $$('[data-t-ph]').forEach(el => { const v = t(el.dataset.tPh); if (v) el.setAttribute('placeholder', v); });
  $$('option[data-t]').forEach(o => { o.value = o.textContent; });
  document.documentElement.lang = lang === 'va' ? 'ca' : lang;
  $$('.idiomas button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
}
/* ---------- módulo: historia (visitas pastorales, templo, ermitas, mandatos) ---------- */
async function historiaPagina(){
  const lista = $('#visitas-lista'); if (!lista) return;
  const H = await cargar('historia');
  lista.innerHTML = (H.visitas || []).map(v => {
    return `<li class="visita" id="visita-${v.anio}">
      <div class="visita-anio"><b>${v.anio}</b><span class="rotulo">${esc(L(v.fecha))}</span></div>
      <div class="visita-cuerpo">
        <p class="visita-quien">${esc(L(v.visitador))}</p>
        <p>${esc(L(v.texto))}</p>
      </div></li>`;
  }).join('');
  const dl = (arr) => (arr || []).map(a => `<div><dt>${esc(L(a.nombre))}</dt><dd>${esc(L(a.texto))}</dd></div>`).join('');
  $('#altares-lista').innerHTML = dl(H.altares);
  $('#ermitas-lista').innerHTML = dl(H.ermitas);
  $('#tesoro-texto').innerHTML = L(H.tesoro);
  $('#mandatos-lista').innerHTML = (H.mandatos || []).map(m => `<li><b>${m.anio}</b><span>${esc(L(m.texto))}</span></li>`).join('');
}

if (location.pathname.endsWith('oracion.html') && location.hash === '#latin') history.replaceState(null, '', '#oraciones');
const MODULOS = [colorPunto, proximas, estaSemana, lecturasHoy, horasHoy, santoPalabra, rosarioPagina, rosarioGuiado, temporadaPestanas, oracionPestanas, oracionesPagina, callosaPagina, difuntosPagina, misaPagina, viacrucisPagina, novenaPagina, confesionPagina, momentoPortada, eventosBuscadores, intencionPapa, versiculoPortada, recorridoTemplo, appInstalable, avisosPortada, avisosPagina, horariosPagina, navidadPagina, oficioPagina, calendarioPagina, pastoralPagina, cofradiasPagina, galeriaPagina, contactoPagina, donativosPagina, historiaPagina];
async function pintarDatos(){
  pintarTiempo();
  await Promise.all(MODULOS.map(m => m().catch(err => { console.error(err); })));
  aplicarTextos();
}
async function setLang(l){
  lang = l; store.set('lang', l);
  aplicarTextos();
  await pintarDatos();
}
/* ---------- buscador general: lee los mismos archivos de /datos, en el propio navegador ---------- */
/* quita acentos y signos sin cambiar la longitud, para poder resaltar sobre el texto original */
const plano = x => Array.from(String(x || ''), c => { const b = c.normalize('NFD')[0].toLowerCase(); return (/[a-z0-9]/.test(b) ? b : ' ').padEnd(c.length, ' '); }).join('');
const todosIdiomas = o => !o ? '' : typeof o === 'string' ? o : [o.es, o.va, o.en].filter(Boolean).join(' · ');
const VACIAS = new Set('a al de del d la el els les los las l en y i o e que por per para con amb un una the of and in to for'.split(' '));
const PAGINAS_BUSCA = [
  // [textos del título, enlace, palabras que usa la gente]
  ['nav.horarios', 'horarios.html', 'misa misas missa misses mass masses horario horarios horari hora horas eucaristia domingo diumenge sabado dissabte sunday times'],
  ['cal.semana', 'horarios.html#semana', 'semana setmana week calendario calendari agenda proximos eventos'],
  ['cal.ano', 'horarios.html#ano', 'año litúrgico any liturgic pascua semana santa adviento cuaresma navidad fechas dates easter'],
  ['nav.avisos', 'avisos.html', 'aviso avisos noticias novedades noticies news'],
  ['ora.lecturas', 'oracion.html#lecturas', 'evangelio evangeli gospel lectura lectures readings palabra salmo biblia'],
  ['hor.oficio.titulo', 'oracion.html#oficio', 'laudes visperas completas vespres breviario liturgia horas oficio divino'],
  ['ros.titulo', 'oracion.html#rosario', 'rosario rosari rosary misterios avemaria letanias'],
  ['orc.titulo', 'oracion.html#oraciones', 'oraciones rezar rezos oracions pregaries prayers'],
  ['dif.titulo', 'oracion.html#difuntos', 'difuntos difunts funeral funerales entierro soterrar soterrament tanatorio cementerio responso muerto muerte duelo luto dead death'],
  ['cal2.titulo', 'oracion.html#callosa', 'villancicos nadales villancets gozos goigs callosa carols'],
  ['misa.titulo', 'oracion.html#misa', 'misa respuestas ordinario missa respostes credo gloria santo mass responses'],
  ['vc.titulo', 'oracion.html#viacrucis', 'via crucis viacrucis cuaresma estaciones stations cross'],
  ['nov.titulo', 'oracion.html#novena', 'novena injurias injuries patrona'],
  ['conf.titulo', 'oracion.html#confesion', 'confesion confesar confesarse confessio penitencia reconciliacion examen conciencia pecados confession sins'],
  ['nav.pastoral', 'pastoral.html', 'catequesis catequesi comunion confirmacion grupos caritas enfermos jovenes niños catechesis communion confirmation groups'],
  ['nav.cofradias', 'cofradias.html', 'cofradia cofradias confraria hermandad semana santa procesion brotherhood'],
  ['nav.historia', 'historia.html', 'historia història history iglesia templo antigua'],
  ['rec.titulo', 'historia.html#recorrido', 'recorrido recorregut templo fachada visita tour'],
  ['vis.titulo', 'visita.html', 'visita virtual 3d visit'],
  ['nav.galeria', 'galeria.html', 'fotos galeria imagenes photos gallery'],
  ['nav.contacto', 'contacto.html', 'contacto telefono correo email despacho direccion parroco cura sacerdote whatsapp bautizo bautismo bautizar bateig boda casarse matrimonio casament certificado partida contact phone baptism wedding marriage certificate priest'],
  ['nav.donativos', 'donativos.html', 'donativo donativos donar donacion iban cuenta bizum limosna restauracion colaborar donation donate']
];
const indices = {};
function indiceBusca(){
  if (indices[lang]) return indices[lang];
  return indices[lang] = (async () => {
    const nulo = () => null, pide = n => cargar(n).catch(nulo), out = [];
    const mete = (sec, tit, url, texto, claves) => { if (tit) out.push({ sec, tit:String(tit), url, texto:String(texto || '').replace(/\s+/g, ' ').trim(), nt:' ' + plano(tit), nk:' ' + plano(claves), nx:null }); };
    PAGINAS_BUSCA.forEach(([k, u, c]) => mete(t('bus.pagina'), t(k), u, '', c));
    const [A, P, C, H, PT, O, LA, D, CA, CF, N, V, LT, E, F, HO] = await Promise.all(['avisos', 'pastoral', 'cofradias', 'historia', 'patrimonio', 'oraciones', 'latin', 'difuntos', 'callosa', 'confesion', 'novenas', 'viacrucis', 'liturgia', 'calendario', 'jornadas', 'horarios'].map(pide));
    const hoy = iso(dia0(ahoraMadrid())), fecha = f => cap(fmt(parseISO(f), { weekday:'long', day:'numeric', month:'long', year:'numeric' }));
    if (A) avisosVigentes(A).forEach(a => mete(t('nav.avisos'), L(a.titulo), 'avisos.html#' + idAviso(a), L(a.texto), todosIdiomas(a.titulo)));
    if (HO) (HO.lugares || []).forEach(l => mete(t('nav.horarios'), L(l.nombre), 'horarios.html', l.direccion, todosIdiomas(l.nombre) + ' misa misas'));
    if (P) (P.grupos || []).forEach(g => mete(t('nav.pastoral'), L(g.nombre), 'pastoral.html#grupo-' + g.id, [L(g.horario), L(g.subtitulo), L(g.descripcion)].filter(Boolean).join('. '), todosIdiomas(g.nombre)));
    const LAT = {}; ((LA && LA.oraciones) || []).forEach(x => { LAT[x.id] = x; });
    if (O) (O.grupos || []).forEach(g => g.oraciones.forEach(o => { const la = o.latin && LAT[o.latin]; mete(t('ora.tab.oraciones'), o.titulo, 'oracion.html#' + (la ? 'lat-' + la.id : 'rezo-' + slugTexto(o.titulo)), o.texto, la ? la.latin : ''); }));
    if (D) D.grupos.forEach(g => g.piezas.forEach(o => mete(t('ora.tab.difuntos'), L(o.titulo), 'oracion.html#difuntos-' + o.id, o.texto, [todosIdiomas(o.titulo), o.titulo_la, 'difuntos'].join(' '))));
    if (CA) CA.grupos.forEach(g => g.piezas.forEach(o => mete(t('ora.tab.callosa'), o.titulo, 'oracion.html#callosa-' + o.id, o.texto, todosIdiomas(g.titulo))));
    if (CF) (CF.examen || []).forEach((g, i) => mete(t('ora.tab.confesion'), g.titulo, 'oracion.html#examen-' + (i + 1), g.preguntas.join(' '), 'examen de conciencia'));
    if (N) (N.novenas || []).forEach(n => mete(t('ora.tab.novena'), L(n.titulo), 'oracion.html#novena', n.oracion, todosIdiomas(n.titulo)));
    if (V) V.estaciones.forEach((e, i) => mete(t('ora.tab.viacrucis'), `${i + 1}. ${e.titulo}`, 'oracion.html#viacrucis', e.meditacion, 'via crucis estacion'));
    if (C) (C.cofradias || []).forEach(c => {
      mete(t('nav.cofradias'), L(c.nombre), 'cofradias.html#cofradia-' + slugTexto(c.nombre.es), L(c.descripcion), todosIdiomas(c.nombre));
      if (c.historia) c.historia.apartados.forEach(a => mete(t('nav.cofradias'), L(a.titulo), 'cofradias.html#historia-' + c.historia.id, L(a.texto), L(c.historia.titulo)));
    });
    if (PT) (PT.estaciones || []).forEach(e => mete(t('nav.historia'), L(e.titulo), 'historia.html#recorrido', L(e.texto), todosIdiomas(e.titulo)));
    if (H){
      (H.visitas || []).forEach(v => mete(t('nav.historia'), `${v.anio} · ${L(v.visitador)}`, 'historia.html#visita-' + v.anio, L(v.texto), 'visita pastoral'));
      (H.altares || []).forEach(a => mete(t('nav.historia'), L(a.nombre), 'historia.html#templo', L(a.texto), 'altar retablo ' + todosIdiomas(a.nombre)));
      (H.ermitas || []).forEach(a => mete(t('nav.historia'), L(a.nombre), 'historia.html#ermitas', L(a.texto), 'ermita ' + todosIdiomas(a.nombre)));
      (H.mandatos || []).forEach(m => mete(t('nav.historia'), String(m.anio), 'historia.html#mandatos', L(m.texto), 'mandato'));
    }
    if (E) (E.eventos || []).filter(x => (x.fecha_fin || x.fecha) >= hoy).forEach(x => mete(fecha(x.fecha), L(x.titulo), 'horarios.html#semana', L(x.descripcion), todosIdiomas(x.titulo)));
    if (F) (F.jornadas || []).filter(x => x.fecha >= hoy).forEach(x => mete(fecha(x.fecha), L(x.titulo), 'horarios.html#mes', '', todosIdiomas(x.titulo)));
    if (LT){ const vistos = new Set(); Object.keys(LT).sort().forEach(f => {
      const [n, r] = LT[f]; if (f < hoy || !['SOLEMNITY', 'FEAST', 'MEMORIAL'].includes(r) || vistos.has(n) || /octava de pascua/i.test(n)) return;
      vistos.add(n); const nom = NOMBRES_FIESTA[n]; mete(fecha(f), nom ? nom[lang === 'va' ? 1 : lang === 'en' ? 2 : 0] : n, 'horarios.html#mes', '', n + ' ' + (nom || []).join(' ') + ' fiesta'); if (r === 'SOLEMNITY') out[out.length - 1].extra = 5;
    }); }
    return out;
  })();
}
function palabrasBusca(q){
  const todas = plano(q).split(/\s+/).filter(Boolean), utiles = todas.filter(w => !VACIAS.has(w));
  return (utiles.length ? utiles : todas).map(w => w.length > 4 ? w.replace(/s$/, '') : w);
}
function buscarEn(ind, q){
  const ws = palabrasBusca(q); if (!ws.length) return [];
  const res = [];
  ind.forEach((e, i) => {
    let p = 0;
    for (const w of ws){
      const k = ' ' + w;
      if (e.nt.includes(k)) p += 10 + (e.nt.startsWith(k) || i < PAGINAS_BUSCA.length ? 2 : 0);
      else if (e.nk.includes(k)) p += i < PAGINAS_BUSCA.length ? 12 : 5;
      else { if (e.nx === null) e.nx = ' ' + plano(e.texto); if (e.nx.includes(k)) p += 1; else return; }
    }
    if (i < PAGINAS_BUSCA.length) p += 4;
    p += e.extra || 0;
    res.push({ e, p, i });
  });
  return res.sort((a, b) => b.p - a.p || a.i - b.i).map(r => r.e);
}
function resaltar(txt, ws){
  const n = ' ' + plano(txt), marcas = [];
  ws.forEach(w => { let k = -1; while ((k = n.indexOf(' ' + w, k + 1)) >= 0) marcas.push([k, k + w.length]); });
  marcas.sort((a, b) => a[0] - b[0]);
  let h = '', pos = 0;
  marcas.forEach(([a, b]) => { if (a < pos) return; h += esc(txt.slice(pos, a)) + '<mark>' + esc(txt.slice(a, b)) + '</mark>'; pos = b; });
  return h + esc(txt.slice(pos));
}
function fragmento(txt, ws){
  if (!txt) return '';
  const n = ' ' + plano(txt), k = Math.max(0, Math.min(...ws.map(w => { const q = n.indexOf(' ' + w); return q < 0 ? Infinity : q; }).concat(txt.length)));
  let ini = k >= txt.length || k < 60 ? 0 : txt.lastIndexOf(' ', k - 40) + 1;
  let c = txt.slice(ini, ini + 150); if (ini + 150 < txt.length) c = c.replace(/\s+\S*$/, '') + '…';
  return (ini ? '…' : '') + resaltar(c, ws);
}
let buscador = null;
function abrirBuscador(){
  if (!buscador){
    buscador = document.createElement('dialog'); buscador.className = 'buscador'; buscador.setAttribute('aria-labelledby', 'bus-t');
    buscador.innerHTML = `<div class="bus-in"><div class="bus-cab"><h2 id="bus-t"></h2><button type="button" class="bus-cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></button></div>
      <input type="search" id="bus-q" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
      <div class="bus-sug"></div><p class="bus-estado" role="status"></p><ul class="bus-lista"></ul></div>`;
    document.body.appendChild(buscador);
    const q = $('#bus-q', buscador), lista = $('.bus-lista', buscador), estado = $('.bus-estado', buscador), sug = $('.bus-sug', buscador);
    let turno = 0;
    const pintar = async () => {
      const yo = ++turno, v = q.value.trim(); sug.hidden = v.length > 1;
      if (v.length < 2){ lista.innerHTML = ''; estado.textContent = ''; return; }
      const ind = await indiceBusca(); if (yo !== turno) return;
      const r = buscarEn(ind, v), ws = palabrasBusca(v), max = 30;
      estado.textContent = !r.length ? t('bus.vacio').replace('{q}', v) : r.length === 1 ? t('bus.uno') : t(r.length > max ? 'bus.muchos' : 'bus.varios').replace('{n}', r.length).replace('{m}', max);
      lista.innerHTML = r.slice(0, max).map(e => `<li><a href="${esc(e.url)}"><span class="bus-sec">${esc(e.sec)}</span><b>${resaltar(e.tit, ws)}</b>${e.texto ? `<span class="bus-txt">${fragmento(e.texto, ws)}</span>` : ''}</a></li>`).join('');
      $('.bus-in', buscador).scrollTop = 0;
    };
    buscador._pintar = pintar;
    q.addEventListener('input', pintar);
    q.addEventListener('keydown', e => {
      if (e.key === 'Enter'){ e.preventDefault(); const a = $('a', lista); if (a) a.click(); }
      if (e.key === 'Escape'){ e.preventDefault(); buscador.close(); }
    });
    sug.addEventListener('click', e => { const b = e.target.closest('button'); if (b){ q.value = b.textContent; q.focus(); pintar(); } });
    lista.addEventListener('click', e => { const a = e.target.closest('a'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; buscador.close(); if (a.href === location.href){ e.preventDefault(); irAncla(); } });
    $('.bus-cerrar', buscador).addEventListener('click', () => buscador.close());
    buscador.addEventListener('click', e => { if (e.target === buscador) buscador.close(); });
  }
  const q = $('#bus-q', buscador);
  $('#bus-t', buscador).textContent = t('bus.titulo'); q.placeholder = t('bus.ph'); q.setAttribute('aria-label', t('bus.titulo'));
  $('.bus-cerrar', buscador).setAttribute('aria-label', t('common.cerrar'));
  $('.bus-sug', buscador).innerHTML = t('bus.sug').split('|').map(x => `<button type="button">${esc(x)}</button>`).join('');
  buscador.showModal(); q.focus(); q.select(); buscador._pintar(); indiceBusca();
}
/* lleva al elemento de la dirección (#…): abre su desplegable y se coloca encima */
function irAncla(){
  let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch(e){}
  const el = h && document.getElementById(h); if (!el || el.classList.contains('ora-panel')) return;
  const pan = el.closest('.ora-panel'), tab = pan && pan.hidden && $(`.ora-nav a[data-panel="${pan.id}"]`);
  if (tab){ tab.click(); history.replaceState(null, '', '#' + h); }
  if (el.matches('details')) el.open = true;
  setTimeout(() => el.scrollIntoView({ block:'start' }), 420);
}
function iniciarHerramientas(){
  const lupa = $('#btn-buscar'); if (lupa){
    lupa.addEventListener('click', abrirBuscador);
    // en pantallas estrechas la lupa va en la barra del menú, que queda fija arriba
    const casa = lupa.parentElement, barra = $('.navbar .wrap'), mq = matchMedia('(max-width:62rem)');
    const situar = () => { if (mq.matches && barra) barra.appendChild(lupa); else casa.prepend(lupa); };
    situar(); mq.addEventListener('change', situar);
  }
  window.addEventListener('hashchange', () => setTimeout(irAncla));
  $$('.idiomas button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  const ESC = [1, 1.12, 1.25];
  let nivel = Math.min(2, Math.max(0, 0));
  const aplicar = () => { document.documentElement.style.setProperty('--escala', ESC[nivel]); store.set('letra', nivel); };
  aplicar();
  $$('[data-letra]').forEach(b => b.addEventListener('click', () => { nivel = Math.min(2, Math.max(0, nivel + (b.dataset.letra === 'mas' ? 1 : -1))); aplicar(); }));
  const btn = $('.nav-boton'), ul = $('.navbar ul');
  if (btn && ul){
    btn.addEventListener('click', () => { const ab = ul.classList.toggle('abierto'); btn.setAttribute('aria-expanded', String(ab)); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && ul.classList.contains('abierto')){ ul.classList.remove('abierto'); btn.setAttribute('aria-expanded', 'false'); btn.focus(); } });
  }
  const imp = $('#btn-imprimir'); if (imp) imp.addEventListener('click', () => window.print());
}

async function iniciar(){
  const guardado = store.get('lang');
  lang = ['es', 'va', 'en'].includes(guardado) ? guardado : 'es';
  iniciarHerramientas();
  try { textos = await cargar('textos'); } catch(e){ console.error(e); }
  aplicarTextos();
  bindPie().catch(() => {});
  await pintarDatos();
  irAncla();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
