/* Página «Visita virtual»: carga el visor 3D solo cuando se pulsa el botón y lo guía con las fichas del patrimonio. */
const $ = s => document.querySelector(s);
const lang = () => { const l = document.documentElement.lang; return l === 'ca' ? 'va' : (l || 'es'); };
const T = (o) => (o && (o[lang()] || o.es)) || '';
const txt = async k => { try { const d = await (await fetch('datos/textos.json')).json(); return T(d[k]); } catch { return ''; } };
// los puntos de vista: posición de la cámara y hacia dónde mira (metros del modelo); «ficha» es la estación de datos/patrimonio.json
const VISTAS = [
  { ficha: 1, pos: [0, 1.65, 15.6], mira: [0, 7, -18] },
  { propia: 'capillas', pos: [0, 1.65, 8.25], mira: [-8, 3.2, 8.25] },
  { ficha: 4, pos: [0, 1.65, 1.75], mira: [9, 5.6, 1.75] },
  { ficha: 3, pos: [0, 1.65, -8.5], mira: [0, 11.5, -13] },
  { ficha: 2, pos: [0, 1.65, -12], mira: [0, 5, -23] },
];
const entrar = $('#vis-entrar'); if (entrar) iniciar();
async function iniciar() {
  const estado = $('#vis-estado'), portada = $('#vis-portada'), canvas = $('#vis-canvas');
  const P = await fetch('datos/patrimonio.json').then(r => r.json()).catch(() => ({ estaciones: [] }));
  const T0 = await fetch('datos/textos.json').then(r => r.json()).catch(() => ({}));
  const fichas = VISTAS.map(v => v.propia ? { titulo: T0['vis.capillas.t'], texto: T0['vis.capillas.x'] } : (P.estaciones || [])[v.ficha] || {});
  const pasos = $('#vis-pasos'), cuenta = $('#vis-cuenta'), ficha = $('#vis-ficha'); let V = null, k = 0;
  pasos.innerHTML = fichas.map((f, i) => `<li><button type="button" data-k="${i}"></button></li>`).join('');
  const pinta = () => {
    const f = fichas[k] || {}; ficha.innerHTML = `<span class="rotulo rotulo--cupula">${k + 1} · ${T(f.titulo)}</span><h3>${T(f.titulo)}</h3><p>${T(f.texto)}</p>`;
    cuenta.textContent = `${k + 1} ${T0['vis.de']?.[lang()] || 'de'} ${fichas.length}`;
    pasos.querySelectorAll('button').forEach((b, i) => { b.textContent = i + 1; b.setAttribute('aria-label', `${i + 1}. ${T(fichas[i].titulo)}`); i === k ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
    const a = $('#vis-auto'); a.setAttribute('aria-pressed', String(!!V?.auto)); a.firstElementChild.textContent = T(T0[V?.auto ? 'vis.pausa' : 'vis.auto']);
  };
  pinta(); new MutationObserver(pinta).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  const gl = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
  if (!gl) { portada.innerHTML = `<p>${T(T0['vis.nowebgl'])}</p>`; return; }
  entrar.addEventListener('click', async () => {
    portada.hidden = true; estado.hidden = false; estado.textContent = T(T0['vis.cargando']);
    try {
      const { iniciaVisita } = await import('./visita3d.js');
      V = await iniciaVisita({ canvas, url: 'assets/modelos/iglesia.glb', vistas: VISTAS.map(v => ({ pos: v.pos, mira: v.mira })), alCambiar: i => { k = i; pinta(); }, alCargar: f => { estado.textContent = `${T(T0['vis.cargando'])} ${Math.round(f * 100)} %`; } });
      estado.hidden = true; $('#vis-pad').hidden = false; canvas.focus({ preventScroll: true });
      $('#vis-ant').onclick = () => V.ant(); $('#vis-sig').onclick = () => V.sig(); $('#vis-auto').onclick = () => { V.automatico(!V.auto); pinta(); };
      pasos.onclick = e => { const b = e.target.closest('button'); if (b) V.ir(+b.dataset.k); };
      document.querySelectorAll('#vis-pad button').forEach(b => { const [f, l] = b.dataset.m.split(',').map(Number); const on = e => { e.preventDefault(); V.anda(f, l); }, off = () => V.anda(0, 0); b.addEventListener('pointerdown', on); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, off)); });
      pinta();
    } catch (e) { console.error(e); estado.textContent = T(T0['vis.error']); }
  });
  // antes de empezar los botones de pasos también funcionan: dejan ya elegida la vista inicial
  $('#vis-sig').onclick = () => { k = (k + 1) % fichas.length; pinta(); }; $('#vis-ant').onclick = () => { k = (k - 1 + fichas.length) % fichas.length; pinta(); };
}
