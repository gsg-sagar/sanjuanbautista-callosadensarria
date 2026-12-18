// Genera datos/horas/AAAA-MM.json (un archivo por mes) (Laudes, Vísperas, Completas) con la librería Breviarium.
// Uso: node generar.mjs ../../datos/horas 2027-12-01 2028-12-31
import fs from 'fs';
import { fileURLToPath } from 'url';
// En España la Ascensión y el Corpus se celebran en domingo: se activa en la configuración del calendario de la librería
// (parche para breviarium 3.2.1; si la versión cambia y no encuentra el texto, avisa).
{
  const ruta = fileURLToPath(new URL('./node_modules/breviarium/dist/breviarium.es.js', import.meta.url));
  const orig = 'new Co({ localizedCalendar: yo })', nuevo = 'new Co({ localizedCalendar: yo, ascensionOnSunday: !0, corpusChristiOnSunday: !0 })';
  const js = fs.readFileSync(ruta, 'utf8');
  if (js.includes(orig)) fs.writeFileSync(ruta, js.replace(orig, nuevo));
  else if (!js.includes(nuevo)) console.warn('AVISO: no se pudo ajustar Ascensión/Corpus al domingo (¿otra versión de breviarium?).');
}
const { default: Breviarium } = await import('breviarium');
const out = process.argv[2], desde = new Date(process.argv[3]+'T12:00:00Z'), hasta = new Date(process.argv[4]+'T12:00:00Z');
fs.mkdirSync(out, { recursive: true });
const limpia = o => o ? Object.fromEntries(Object.entries(o).filter(([k,v]) => !['id','cycle'].includes(k) && ((typeof v === 'string' && v.trim()) || (Array.isArray(v) && v.length && v.every(x => typeof x === 'string'))))) : null;
let n = 0, tot = 0, falt = [];
for (let d = new Date(desde); d <= hasta; d = new Date(d.getTime() + 864e5)){
  const b = new Breviarium(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12));
  const [L, V, C, I] = await Promise.all([b.getLaudes().catch(()=>null), b.getVesperae().catch(()=>null), b.getCompletorium().catch(()=>null), b.getLiturgyInformation().catch(()=>null)]);
  const pick = a => Array.isArray(a) ? a[0] : a;
  const obj = { fecha: d.toISOString().slice(0,10), info: I ? { celebracion: I.celebration, rango: I.rank, color: I.color } : null, laudes: limpia(pick(L)), visperas: limpia(pick(V)), completas: limpia(pick(C)) };
  if (!obj.laudes || !obj.visperas || !obj.completas) falt.push(obj.fecha + ':' + ['laudes','visperas','completas'].filter(k=>!obj[k]).join('/'));
  const mes = obj.fecha.slice(0, 7), ruta = `${out}/${mes}.json`;
  const M = fs.existsSync(ruta) ? JSON.parse(fs.readFileSync(ruta, 'utf8')) : {};
  const { fecha, ...resto } = obj; M[fecha] = resto;
  const s = JSON.stringify(M); fs.writeFileSync(ruta, s); n++; tot += JSON.stringify(resto).length;
}
{ const rl = `${out}/../liturgia.json`; const LT = fs.existsSync(rl) ? JSON.parse(fs.readFileSync(rl, 'utf8')) : {};
  for (const f of fs.readdirSync(out).filter(x => /^\d{4}-\d{2}\.json$/.test(x))) for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(`${out}/${f}`, 'utf8')))) LT[k] = [v.info?.celebracion || '', v.info?.rango || '', v.info?.color || ''];
  fs.writeFileSync(rl, JSON.stringify(LT)); }
console.log('dias', n, 'media KB', (tot/n/1024).toFixed(1), 'total MB', (tot/1048576).toFixed(1), 'faltan', falt.length, falt.slice(0,10));
