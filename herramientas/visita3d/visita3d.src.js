// Visor 3D de la visita virtual a la iglesia. Se empaqueta con herramientas/visita3d/EMPAQUETAR.txt -> assets/js/visita3d.js
import { WebGLRenderer, Scene, PerspectiveCamera, Color, HemisphereLight, DirectionalLight, AmbientLight, SRGBColorSpace, ACESFilmicToneMapping, DoubleSide, MathUtils, Clock } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// límites por donde se puede andar (metros del modelo): nave, crucero, brazos y presbiterio
const dentro = (x, z) => z > -23 && z < 17.2 && Math.abs(x) < (z < -8 && z > -19 ? 9 : 4.6);
const ALTURA = 1.65, rad = Math.PI / 180;
const mira = (p, o) => { const dx = o[0] - p[0], dy = o[1] - p[1], dz = o[2] - p[2]; return { x: p[0], y: p[1], z: p[2], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };
const dif = (a, b) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };
const suave = t => t * t * (3 - 2 * t);

export async function iniciaVisita({ canvas, url, vistas, alCambiar, alCargar }) {
  const R = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.outputColorSpace = SRGBColorSpace; R.toneMapping = ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
  const S = new Scene(); S.background = new Color(0x14172d);
  S.add(new HemisphereLight(0xfff1d8, 0x9a8a70, 1.9), new AmbientLight(0xffffff, .5)); const sol = new DirectionalLight(0xffe2b0, 1.2); sol.position.set(6, 20, 8); S.add(sol);
  const C = new PerspectiveCamera(70, 1, .05, 120);
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await new Promise((ok, ko) => L.load(url, ok, e => e.total && alCargar?.(e.loaded / e.total), ko));
  gltf.scene.traverse(o => { if (o.isMesh) o.material.side = DoubleSide; }); // las bóvedas estaban pintadas por dentro
  S.add(gltf.scene);

  const V = vistas.map(v => mira(v.pos, v.mira));
  const E = { x: 0, y: ALTURA, z: 16, yaw: 0, pitch: 0 }; // estado de la cámara
  let anim = null, libre = false, auto = false, auto0 = 0, actual = 0;
  const vaA = (k, dur = 2.4) => { actual = (k + V.length) % V.length; const a = { ...E }, b = V[actual]; anim = { t: 0, dur, a, b, dyaw: dif(a.yaw, b.yaw) }; alCambiar?.(actual); };
  const poner = () => { C.position.set(E.x, E.y, E.z); C.rotation.set(E.pitch, E.yaw, 0, 'YXZ'); };
  Object.assign(E, V[0]); poner(); alCambiar?.(0);

  // arrastrar para mirar · rueda para zoom · teclas o botones para andar
  let arr = null; const tec = new Set(), mov = { f: 0, l: 0 };
  canvas.addEventListener('pointerdown', e => { arr = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); anim = null; auto = false; });
  canvas.addEventListener('pointermove', e => { if (!arr) return; const k = (C.fov * rad) / canvas.clientHeight; E.yaw += (e.clientX - arr.x) * k; E.pitch = MathUtils.clamp(E.pitch + (e.clientY - arr.y) * k, -1.2, 1.35); arr = { x: e.clientX, y: e.clientY }; });
  const suelta = () => { arr = null; }; canvas.addEventListener('pointerup', suelta); canvas.addEventListener('pointercancel', suelta);
  canvas.addEventListener('wheel', e => { e.preventDefault(); C.fov = MathUtils.clamp(C.fov + e.deltaY * .03, 35, 95); C.updateProjectionMatrix(); }, { passive: false });
  addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select')) return; const k = e.key.toLowerCase(); if ('wasd'.includes(k) && k.length === 1 || k.startsWith('arrow')) { if (document.activeElement !== canvas && !canvas.matches(':hover')) return; e.preventDefault(); tec.add(k); anim = null; auto = false; } });
  addEventListener('keyup', e => tec.delete(e.key.toLowerCase()));

  const reloj = new Clock(); let vivo = true;
  const ajusta = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * R.getPixelRatio()) || canvas.height !== Math.round(h * R.getPixelRatio())) { R.setSize(w, h, false); C.aspect = w / h; C.updateProjectionMatrix(); } };
  const bucle = () => {
    if (!vivo) return; requestAnimationFrame(bucle); const dt = Math.min(reloj.getDelta(), .05); ajusta();
    if (anim) { anim.t += dt / anim.dur; const u = suave(Math.min(anim.t, 1)); for (const k of ['x', 'y', 'z', 'pitch']) E[k] = anim.a[k] + (anim.b[k] - anim.a[k]) * u; E.yaw = anim.a.yaw + anim.dyaw * u; if (anim.t >= 1) { anim = null; if (auto) auto0 = performance.now(); } }
    else if (auto && performance.now() - auto0 > (vistas[actual].espera || 9000)) vaA(actual + 1);
    const f = (tec.has('w') || tec.has('arrowup') ? 1 : 0) - (tec.has('s') || tec.has('arrowdown') ? 1 : 0) + mov.f, l = (tec.has('d') || tec.has('arrowright') ? 1 : 0) - (tec.has('a') || tec.has('arrowleft') ? 1 : 0) + mov.l;
    if (f || l) { const v = 3.2 * dt, dx = (-Math.sin(E.yaw) * f + Math.cos(E.yaw) * l) * v, dz = (-Math.cos(E.yaw) * f - Math.sin(E.yaw) * l) * v; if (dentro(E.x + dx, E.z)) E.x += dx; if (dentro(E.x, E.z + dz)) E.z += dz; E.y = ALTURA; }
    poner(); R.render(S, C);
  };
  bucle();
  return {
    ir: k => { auto = false; vaA(k); }, sig: () => { auto = false; vaA(actual + 1); }, ant: () => { auto = false; vaA(actual - 1); },
    automatico: on => { auto = on; if (on) { vaA(actual + (anim ? 0 : 1)); } }, anda: (f, l) => { mov.f = f; mov.l = l; if (f || l) { anim = null; auto = false; } },
    get actual() { return actual; }, get auto() { return auto; }, destruye: () => { vivo = false; R.dispose(); },
  };
}
