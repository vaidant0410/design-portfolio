// Loads p5.js once, on demand. p5 v2 fetches translation files for its friendly errors as soon as the module runs
// (./<lang>.json, then a CDN). The page may not reach other hosts, and we turn friendly errors off anyway, so while
// the module evaluates those two requests are answered with an empty translation table instead of going out.
let P;
export function loadP5() {
  return P ||= (async () => {
    const real = window.fetch;
    const lang = navigator.language || '';
    const isTr = u => { const s = String(u?.url || u); return s === `./${lang}.json` || /cdn\.jsdelivr\.net\/npm\/p5@[^/]+\/translations\//.test(s); };
    window.fetch = function (u, o) { return isTr(u) ? Promise.resolve(new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } })) : real.call(this, u, o); };
    try {
      const { default: p5 } = await import('../../vendor/p5.js');
      p5.disableFriendlyErrors = true;
      return p5;
    } finally {
      // the translation request is made synchronously while the module evaluates; give it one tick, then restore
      setTimeout(() => { if (window.fetch !== real) window.fetch = real; }, 0);
    }
  })();
}
