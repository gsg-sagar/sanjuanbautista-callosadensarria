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
  document.documentElement.dataset.lit = COLOR[tl];
  const el = $('#dia-lit');
  if (el) el.innerHTML = `${esc(t('lit.' + tl))}<span class="fecha-lit"> · ${esc(cap(fmt(hoy, { weekday:'long', day:'numeric', month:'long' })))}</span>`;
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
  const H = await cargar('horarios');
  const ahora = ahoraMadrid(), hoy = dia0(ahora);
  const lista3 = ocurrencias(H, hoy, 9).filter(o => o.tipo === 'misa' && !o.suspendida && o.inicio >= ahora).slice(0, 3);
  if (!lista3.length){ cont.innerHTML = `<li class="vacio">${esc(t('home.sinProximas'))}</li>`; return; }
  cont.innerHTML = lista3.map(o => {
    const dif = Math.round((dia0(o.inicio) - hoy) / DIA);
    const quien = dif === 0 ? t('common.hoy') : dif === 1 ? t('common.manana') : cap(fmt(o.fecha, { weekday:'long' }));
    const fecha = fmt(o.fecha, { day:'numeric', month:'short' });
    return `<li class="prox${dif === 0 ? ' prox--hoy' : ''}">
      <span class="prox-dia"><b>${esc(quien)}</b> · ${esc(fecha)}</span>
      <span class="prox-hora">${esc(o.hora)}</span>
      <span class="prox-lugar">${esc(t('hor.tipo.' + o.tipo))}<small>${esc(lugarNombre(H, o.lugar))}</small></span>
    </li>`;
  }).join('');
}

/* ---------- módulo: avisos ---------- */
const avisosVigentes = datos => {
  const hoy = iso(dia0(ahoraMadrid()));
  return (datos.avisos || []).filter(a => !a.caduca || a.caduca >= hoy)
    .sort((a, b) => (b.destacado ? 1 : 0) - (a.destacado ? 1 : 0) || (b.fecha || '').localeCompare(a.fecha || ''));
};
function htmlAviso(a){
  const d = a.fecha ? parseISO(a.fecha) : null;
  const fecha = d ? `<div class="aviso-fecha"><span class="d">${fmt(d, { day:'numeric' })}</span><span class="m">${esc(fmt(d, { month:'short', year:'numeric' }))}</span></div>` : '<div></div>';
  return `<article class="aviso${a.destacado ? ' aviso--destacado' : ''}">${fecha}<div>
    ${a.destacado ? `<span class="rotulo etiqueta-aviso">${esc(t('avi.destacado'))}</span>` : ''}
    <h3>${esc(L(a.titulo))}</h3>${parrafos(L(a.texto))}
    ${a.imagen ? `<img src="${esc(R(a.imagen))}" alt="" loading="lazy">` : ''}
    ${a.enlace ? `<p><a class="flecha" href="${esc(a.enlace)}">${esc(t('avi.verHorario'))}</a></p>` : ''}
  </div></article>`;
}
async function avisosPagina(){
  const cont = $('#avisos-lista'); if (!cont) return;
  const lst = avisosVigentes(await cargar('avisos'));
  cont.innerHTML = lst.length ? lst.map(htmlAviso).join('') : `<p class="vacio">${esc(t('avi.vacio'))}</p>`;
}
async function avisosPortada(){
  const cont = $('#avisos-home'); if (!cont) return;
  const lst = avisosVigentes(await cargar('avisos')).slice(0, 3);
  cont.innerHTML = lst.length ? lst.map(htmlAviso).join('') : `<p class="vacio">${esc(t('home.avisosVacio'))}</p>`;
}

/* ---------- módulo: horario especial de Navidad ---------- */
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
        <div class="lugar-foto"><img src="${esc(R(lg.imagen))}" alt="${esc(L(lg.nombre))}" loading="lazy"></div>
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
async function calendarioPagina(){
  const sem = $('#cal-semana'); if (!sem) return;
  const [H, P, C] = await Promise.all([cargar('horarios'), cargar('pastoral'), cargar('calendario')]);
  const ahora = ahoraMadrid(), hoy = dia0(ahora), oc = ocurrencias(H, hoy, 7);
  const ev = (C.eventos || []);
  let html = '';
  for (let i = 0; i < 7; i++){
    const d = sumaDias(hoy, i), f = iso(d), clave = CLAVES[d.getUTCDay()], ordClave = ORDEN[(d.getUTCDay() + 6) % 7];
    const items = [];
    oc.filter(o => iso(o.fecha) === f).forEach(o => items.push({ h:o.hora, t:t('hor.tipo.' + o.tipo) + (o.extra ? ' · ' + t('hor.extra') : ''), l:o.lugar === 'despacho' ? '' : lugarNombre(H, o.lugar), s:o.suspendida, p:i === 0 && o.inicio < ahora }));
    (P.grupos || []).forEach(g => { if ((g.dias || []).includes(ordClave) && g.desde) items.push({ h:g.desde, t:L(g.nombre), l:t('cal.reunion'), p:i === 0 && conHora(d, g.desde) < ahora }); });
    ev.filter(x => x.fecha <= f && (x.fecha_fin || x.fecha) >= f).forEach(x => items.push({ h:x.hora || '', t:L(x.titulo), l:x.lugar || '' }));
    items.sort((a, b) => (a.h || '24').localeCompare(b.h || '24'));
    const etiqueta = i === 0 ? t('common.hoy') : i === 1 ? t('common.manana') : cap(fmt(d, { weekday:'long' }));
    html += `<div class="dia${i === 0 ? ' dia--hoy' : ''}"><div class="dia-cab"><span class="nom">${esc(etiqueta)}</span><span class="fec">${esc(fmt(d, { day:'numeric', month:'long' }))}</span></div>
      <ul>${items.length ? items.map(x => `<li class="${x.s ? 'susp ' : ''}${x.p ? 'pasado' : ''}"><span class="h">${esc(x.h)}</span><span><span class="t">${esc(x.t)}</span>${x.l ? ` <span class="l">· ${esc(x.l)}</span>` : ''}${x.s ? ` <span class="l">(${esc(t('hor.suspendida'))})</span>` : ''}</span></li>`).join('') : `<li><span></span><span class="nada">${esc(t('cal.nadaDia'))}</span></li>`}</ul></div>`;
  }
  sem.innerHTML = html;

  const pe = $('#cal-eventos');
  if (pe){
    const hoyS = iso(hoy);
    const prox = ev.filter(x => (x.fecha_fin || x.fecha) >= hoyS).sort((a, b) => (a.fecha + (a.hora || '')).localeCompare(b.fecha + (b.hora || '')));
    pe.innerHTML = prox.length ? '<ul class="eventos">' + prox.map((x, i) => {
      const d = parseISO(x.fecha);
      return `<li><div class="f"><b>${fmt(d, { day:'numeric' })}</b><span class="rotulo">${esc(fmt(d, { month:'short', year:'numeric' }))}</span></div>
        <div><h3>${esc(L(x.titulo))}</h3><p>${esc([x.hora, x.lugar].filter(Boolean).join(' · '))}</p>${L(x.descripcion) ? `<p>${esc(L(x.descripcion))}</p>` : ''}</div>
        <div><button type="button" class="btn-ics" data-ics="${i}">${esc(t('cal.anadir'))}</button></div></li>`;
    }).join('') + '</ul>' : `<p class="vacio">${esc(t('cal.proximosVacio'))}</p>`;
    $$('[data-ics]', pe).forEach(b => b.addEventListener('click', () => descargarICS(prox[+b.dataset.ics])));
  }

  const fl = $('#cal-liturgico');
  if (fl) fl.innerHTML = fechasLiturgicas(hoy).map(o => `<li><span>${esc(t(o.k))}</span><span class="guia" aria-hidden="true"></span><span class="f">${esc(cap(fmt(o.f, { weekday:'short', day:'numeric', month:'long', year:'numeric' })))}</span></li>`).join('');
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

const MODULOS = [proximas, avisosPortada, avisosPagina, horariosPagina, navidadPagina, calendarioPagina, pastoralPagina, cofradiasPagina, galeriaPagina, contactoPagina, donativosPagina, historiaPagina];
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
