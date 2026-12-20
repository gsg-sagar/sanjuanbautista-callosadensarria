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
function pintarTiempo(){
  const hoy = ahoraMadrid(), tl = tiempoLiturgico(hoy);
  document.documentElement.dataset.lit = COLOR[tl]; store.set('lit', COLOR[tl]);
  const el = $('#dia-lit');
  if (el) el.innerHTML = `${esc(detalleLiturgico(hoy))}<span class="fecha-lit"> · ${esc(cap(fmt(hoy, { weekday:'long', day:'numeric', month:'long' })))}</span>`;
}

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
  return `<article class="aviso${a.destacado ? ' aviso--destacado' : ''}">${fecha}<div>
    ${a.destacado ? `<span class="rotulo etiqueta-aviso">${esc(t('avi.destacado'))}</span>` : ''}
    <${h} class="aviso-tit">${esc(L(a.titulo))}</${h}>${parrafos(L(a.texto))}
    ${a.imagen ? `<img src="${esc(R(a.imagen))}" alt="" loading="lazy">` : ''}
    ${a.enlace ? `<p><a class="flecha" href="${esc(a.enlace)}">${esc(t('avi.verHorario'))}</a></p>` : ''}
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
  const N = await cargar('navidad');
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
  sec.innerHTML = `<h2>${esc(L(N.titulo))}</h2><p class="navi-lead">${esc(t('hor.navi.lead'))}</p><ul class="navi-lista">${filas}</ul>`;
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
async function lecturasHoy(){
  const dia = $('#lec-dia'), a = $('#lec-enlace'), cuerpo = $('#lec-cuerpo'); if (!dia) return;
  const hoy = dia0(ahoraMadrid()), f = iso(hoy).replace(/-/g, '');
  dia.textContent = detalleLiturgico(hoy);
  if (a) a.href = 'https://www.vaticannews.va/es/evangelio-de-hoy/' + iso(hoy).replace(/-/g, '/') + '.html';
  if (!cuerpo) return;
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
    $('#santo-nombre').textContent = ps[0] || santos[0].nombre;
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
    orden.map(k => `<details class="lec-item"><summary>${esc(O[k][0])}</summary><div class="lec-texto"><p>${par(O[k][1])}</p></div></details>`).join('') +
    `<details class="lec-item"><summary>${esc(t('ros.letanias'))}</summary><div class="lec-texto">${letanias}</div></details>` +
    ['amparo', 'oracionFinal'].map(k => `<details class="lec-item"><summary>${esc(O[k][0])}</summary><div class="lec-texto"><p>${par(O[k][1])}</p></div></details>`).join('');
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
  const par = s => s.split('\n').map(x => esc(x).replace(/^(℣\.|℟\.)/, '<span class="rubrica">$1</span>')).join('<br>');
  const parL = s => s.split(/\n\s*\n/).map(b => `<p>${esc(b).replace(/\n/g, '<br>')}</p>`).join('');
  const ico = '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
  const icoC = '<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const habla = 'speechSynthesis' in window;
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
    return `<details class="lec-item${la ? ' lat' : ''}"${la ? ` id="lat-${esc(la.id)}"` : ''}><summary><span>${esc(o.titulo)}${tit}${marca}</span></summary><div class="lec-texto">${o.nota ? `<p class="lec-fuente">${esc(o.nota)}</p>` : ''}<p>${par(o.texto)}</p>${extra}</div></details>`;
  }).join('')).join('');
  $('#orc-solo-es').textContent = t('ros.soloEs');
  const voz = lg => {
    const vs = speechSynthesis.getVoices(), pref = lg === 'la' ? ['it-IT', 'it'] : ['es-ES', 'es'];
    return vs.find(v => v.lang === pref[0]) || vs.find(v => v.lang.toLowerCase().startsWith(pref[1])) || null;
  };
  let activo = null;
  caja.addEventListener('click', async e => {
    const v = e.target.closest('.lat-ver');
    if (v){
      const c = document.getElementById(v.getAttribute('aria-controls')), abre = c.hidden;
      c.hidden = !abre; v.setAttribute('aria-expanded', abre); v.textContent = t(abre ? 'lat.ocultar' : 'lat.ver');
      return;
    }
    const b = e.target.closest('.lat-btn'); if (!b) return;
    const o = LAT[b.dataset.id];
    if (b.dataset.copia){
      try { await navigator.clipboard.writeText(o[b.dataset.copia]); const prev = b.getAttribute('aria-label'); b.classList.add('ok'); b.setAttribute('aria-label', t('lat.copiado')); setTimeout(() => { b.classList.remove('ok'); b.setAttribute('aria-label', prev); }, 1500); } catch(err){}
      return;
    }
    if (activo === b){ speechSynthesis.cancel(); b.classList.remove('sonando'); activo = null; return; }
    speechSynthesis.cancel(); if (activo) activo.classList.remove('sonando');
    const u = new SpeechSynthesisUtterance(o[b.dataset.voz].replace(/\n+/g, ' '));
    const lg = b.dataset.voz, vz = voz(lg); if (vz) u.voice = vz; u.lang = vz ? vz.lang : (lg === 'la' ? 'it-IT' : 'es-ES'); u.rate = .9;
    u.onend = u.onerror = () => { b.classList.remove('sonando'); if (activo === b) activo = null; };
    activo = b; b.classList.add('sonando'); speechSynthesis.speak(u);
  });
  if (habla) speechSynthesis.getVoices();
  const h = location.hash.slice(1), d = h && h.startsWith('lat-') && document.getElementById(h);
  if (d){ const tab = $('.ora-nav a[data-panel="oraciones"]'); if (tab && document.body.dataset.panel !== 'oraciones') tab.click(); d.open = true; d.scrollIntoView({ block:'start' }); }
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
  if (bn && enApp){
    const poner = on => { document.documentElement.toggleAttribute('data-bn', on); bn.setAttribute('aria-pressed', String(on)); store.set('bn', on ? '1' : '0'); };
    poner(store.get('bn') === '1');
    bn.hidden = false;
    bn.addEventListener('click', () => poner(!document.documentElement.hasAttribute('data-bn')));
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
  const R = await cargar('rosario'), O = R.oraciones, Lt = R.letanias;
  const ord = ['Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto'];
  const CORTE = { padrenuestro:'Danos hoy', avemaria:'Santa María', gloria:'Como era' };
  const P = k => { const [g, r] = partirGuia(O[k][1], CORTE[k]); return { titulo:O[k][0], g, r }; };
  const construir = serie => {
    const S = R.series[serie], pasos = [];
    pasos.push({ grupo:t('ros.inicio'), ...P('senal') }, P('contricion'), P('apertura1'), P('apertura2'), P('gloria'));
    S.misterios.forEach((m, i) => {
      pasos.push({ tipo:'misterio', grupo:`${ord[i]} ${t('ros.misterio')}`, titulo:m.nombre, g:t('ros.medita'), meta:`${m.cita} · ${t('ros.fruto')}: ${m.fruto}` });
      pasos.push(P('padrenuestro'), { tipo:'aves', ...P('avemaria'), titulo:t('ros.avemarias') }, P('gloria'), P('maria'), P('fatima'));
    });
    pasos.push({ tipo:'letanias', grupo:t('ros.letanias'), titulo:t('ros.letanias') }, P('oracionFinal'));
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
        <div class="paso-txt">${p.g && p.g.replace(/[.,]$/, '') === p.titulo.replace(/[.,]$/, '') ? '' : `<h3>${esc(p.titulo)}</h3>`}${cuerpo}${cuentas}</div></li>`;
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
  $('#ros-pasos-g').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const i = +b.dataset.i;
    if (b.classList.contains('cuenta')){
      const k = +b.dataset.k; estado[i] = (estado[i] === k) ? k - 1 : k; guardar();
      const li = $('#pg-' + i);
      $$('.cuenta', li).forEach((c, x) => { c.classList.toggle('on', x < estado[i]); c.setAttribute('aria-pressed', String(x < estado[i])); });
      li.classList.toggle('hecho', estado[i] >= 10); progreso();
      if (estado[i] >= 10) siguiente(i + 1);
    } else if (b.classList.contains('icono-g')){
      estado[i] = !estado[i]; guardar();
      b.closest('li').classList.toggle('hecho', !!estado[i]); b.setAttribute('aria-pressed', String(!!estado[i])); progreso();
      if (estado[i]) siguiente(i + 1);
    }
  });
  $('#ros-reset').addEventListener('click', () => { estado = []; guardar(); pintar(); $('#ros-pasos-g').scrollIntoView({ behavior:'smooth', block:'start' }); });
  ROS_GUIADO = s => {
    if (s === serie) return;
    serie = s; pasos = construir(s);
    try { estado = JSON.parse(store.get(clave(s)) || '[]') || []; } catch(e){ estado = []; }
    pintar();
  };
  if (ROS_SERIE) ROS_GUIADO(ROS_SERIE);
  btn.addEventListener('click', () => {
    const abrir = caja.hidden; caja.hidden = !abrir; btn.setAttribute('aria-expanded', String(abrir));
    btn.textContent = abrir ? t('ros.cerrarGuiado') : t('ros.guiado');
    $('#ros-misterios').hidden = abrir;
    if (abrir) siguiente(0);
  });
}
/* ---------- oraciones en latín (datos/latin.json) ---------- */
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
                 + tarjeta('caritas', t('hor.caritasNota'), t('hor.tipo.caritas'), t('hor.caritasLugar'));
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
const esCatequesis = g => /catequesi|catechesis/i.test([g.nombre && g.nombre.es, g.nombre && g.nombre.va, g.nombre && g.nombre.en, typeof g.nombre === 'string' ? g.nombre : ''].join(' '));
/* Todo lo que pasa un día: items con hora (misas, grupos, eventos) y etiquetas (liturgia, jornadas, fiestas) */
function itemsDia(D, d, ahora){
  const f = iso(d), y = d.getUTCFullYear(), dow = d.getUTCDay(), ordClave = ORDEN[(dow + 6) % 7], esHoy = f === iso(dia0(ahora));
  const items = [], et = [];
  misasDia(D, d).forEach(o => items.push({ k:'misa', h:o.hora, t:o.texto || (t('hor.tipo.' + o.tipo) + (o.extra ? ' · ' + t('hor.extra') : '')), l:o.lugar && o.lugar !== 'despacho' ? lugarNombre(D.H, o.lugar) : '', s:o.suspendida, p:esHoy && o.inicio < ahora, esp:o.especial }));
  const solem = esSolemnidad(D, d);
  ((D.P && D.P.grupos) || []).forEach(g => { if ((g.dias || []).includes(ordClave) && g.desde) items.push({ k:'grupo', h:g.desde, t:L(g.nombre), l:t('cal.reunion'), s:solem && esCatequesis(g), p:esHoy && conHora(d, g.desde) < ahora }); });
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
  const cats = ['ninos', 'jovenes', 'adultos', 'servicio'];
  cont.innerHTML = cats.map(c => {
    const gs = (P.grupos || []).filter(g => g.categoria === c); if (!gs.length) return '';
    return `<section class="categoria" id="${c}"><h2>${esc(t('pas.cat.' + c))}</h2>` + gs.map(g => `
      <article class="grupo">
        <div class="sello">${g.logo ? `<img src="${esc(R(g.logo))}" alt="" loading="lazy" width="88" height="88">` : ''}</div>
        <div>
          <h3>${esc(L(g.nombre))}</h3><p class="sub">${esc(L(g.subtitulo))}</p><p>${esc(L(g.descripcion))}</p>
          ${g.enlace ? `<a class="enlace-flecha flecha" href="${esc(g.enlace)}" target="_blank" rel="noopener">${esc(L(g.enlace_texto) || g.enlace)}</a>` : ''}
        </div>
        <div class="cuando">${esc(L(g.horario))}</div>
      </article>`).join('') + '</section>';
  }).join('');
}

/* ---------- módulo: cofradías ---------- */
async function cofradiasPagina(){
  const cont = $('#cofradias-lista'); if (!cont) return;
  const C = await cargar('cofradias');
  cont.innerHTML = (C.cofradias || []).map(c => `
    <article class="cofradia">
      <div class="sello"><img src="${esc(R(c.logo))}" alt="${esc(L(c.nombre))}" loading="lazy"></div>
      <div><span class="rotulo rotulo--cupula">${esc(t('cof.titulo'))}</span>
        <h2>${esc(L(c.nombre))}</h2><p>${esc(L(c.descripcion))}</p>
        <div class="redes-linea">
          ${c.facebook ? `<a class="enlace-flecha flecha" href="${esc(c.facebook)}" target="_blank" rel="noopener">Facebook</a>` : ''}
          ${c.instagram ? `<a class="enlace-flecha flecha" href="${esc(c.instagram)}" target="_blank" rel="noopener">Instagram</a>` : ''}
        </div></div></article>`).join('');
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
    return `<li class="visita">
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
const MODULOS = [proximas, estaSemana, lecturasHoy, horasHoy, santoPalabra, rosarioPagina, rosarioGuiado, oracionPestanas, oracionesPagina, intencionPapa, versiculoPortada, recorridoTemplo, appInstalable, avisosPortada, avisosPagina, horariosPagina, navidadPagina, oficioPagina, calendarioPagina, pastoralPagina, cofradiasPagina, galeriaPagina, contactoPagina, donativosPagina, historiaPagina];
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
function iniciarHerramientas(){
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
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
