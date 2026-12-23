// One quality governor for the whole site. A tier 0..3 is picked from a quick probe, then moved by measured frame time.
//   3 full   dpr ≤2    particles 1    shadows 2048  textures 2048  ambient 60 fps  blur
//   2 good   dpr ≤1.5  particles .6   shadows 1024  textures 2048  60 fps          blur
//   1 light  dpr 1     particles .3   blob shadows  textures 1024  30 fps
//   0 still  no WebGL2, a software renderer, or too slow: every scene shows its still / CSS version
// ?q=0..3 forces a tier (testing).
const T = [
  { dprMax: 1, particles: 0, shadows: 0, textureMax: 512, fps: 0, blur: false },
  { dprMax: 1, particles: 0.3, shadows: 0, textureMax: 1024, fps: 30, blur: false },
  { dprMax: 1.5, particles: 0.6, shadows: 1024, textureMax: 2048, fps: 60, blur: true },
  { dprMax: 2, particles: 1, shadows: 2048, textureMax: 2048, fps: 60, blur: true },
];

function probe() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return { gl: false, tier: 0 };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) return { gl: true, tier: 0 };
    const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
    let tier = cores <= 2 || mem <= 2 ? 1 : cores <= 4 || mem <= 4 ? 2 : 3;
    if (matchMedia('(pointer: coarse)').matches) tier = Math.min(tier, 2);
    if (navigator.connection?.saveData) tier = 1;
    return { gl: true, tier };
  } catch { return { gl: false, tier: 0 }; }
}

const forced = (() => { const m = /[?&]q=([0-3])\b/.exec(location.search + location.hash); return m ? +m[1] : null; })();
const found = probe();
const stored = (() => { try { const v = sessionStorage.getItem('vt.tier'); return v == null ? null : +v; } catch { return null; } })();
const start = forced ?? (stored != null ? Math.min(stored, found.tier) : found.tier);
const listeners = new Set();
let ceiling = Math.min(3, start + 1), dts = [], busy = [], good = 0, skip = 40;

export const quality = {
  tier: start,
  get gl() { return found.gl && this.tier > 0; },
  get dpr() { return Math.min(window.devicePixelRatio || 1, T[this.tier].dprMax); },
  get particles() { return T[this.tier].particles; },
  get shadows() { return T[this.tier].shadows; },
  get textureMax() { return T[this.tier].textureMax; },
  get fps() { return T[this.tier].fps; },
  get blur() { return T[this.tier].blur; },
  forced: forced != null,
  report,
};

export function onQuality(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function set(tier) {
  if (tier === quality.tier) return;
  quality.tier = tier; dts = []; busy = []; good = 0; skip = 40;
  try { sessionStorage.setItem('vt.tier', tier); } catch { /* private mode */ }
  document.documentElement.dataset.q = tier;
  listeners.forEach(f => { try { f(quality); } catch (e) { console.error(e); } });
}

const median = a => a.slice().sort((x, y) => x - y)[a.length >> 1];

/** dt: time between two consecutive animation frames (ms); busy: main-thread time spent in the frame (ms). */
function report(dt, work = 0) {
  if (forced != null || quality.tier === 0 || !(dt > 0) || dt > 400) return;
  if (skip > 0) { skip--; return; }
  dts.push(dt); busy.push(work);
  if (dts.length < 45) return;
  const m = median(dts), w = median(busy), t = quality.tier;
  dts = []; busy = [];
  if (t > 1 && m > 27) { ceiling = t - 1; set(t - 1); }
  else if (t === 1 && m > 80) { ceiling = 0; set(0); }
  else if (m < 18.5 && w < 6 && t < ceiling) { if (++good >= 4) set(t + 1); }
  else good = 0;
}

document.documentElement.dataset.q = start;

// Pages with no scene running report nothing, so scrolling is measured too: slow scrolling costs a tier.
let sTimer = 0, sLast = 0, sGaps = [], sOn = false;
function sTick(t) {
  if (!sOn) { sLast = 0; return; }
  if (sLast) sGaps.push(t - sLast);
  sLast = t;
  if (sGaps.length >= 40) {
    const m = median(sGaps); sGaps = [];
    if (m > 30 && quality.tier > 1) { ceiling = quality.tier - 1; set(quality.tier - 1); }
  }
  requestAnimationFrame(sTick);
}
if (forced == null) addEventListener('scroll', () => {
  clearTimeout(sTimer); sTimer = setTimeout(() => { sOn = false; }, 160);
  if (!sOn && quality.tier > 1) { sOn = true; sLast = 0; requestAnimationFrame(sTick); }
}, { capture: true, passive: true });
