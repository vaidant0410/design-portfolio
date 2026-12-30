// The intro, planned: a dark pop-up book of ten spreads: his name, one for each project, and the way home. What stands on each, when each page turns, and where the
// camera is. World units; x runs right, z toward the viewer, an open page lies at y = 0. On wide screens the gutter
// runs away from the viewer and pages turn right to left; on tall ones it runs across, like a flip pad.
import { DATA } from '../../core.js';

export const INTRO_TEXT = 'Vaidant Tyagi designs posts, stories, reels, sites and apps for ACM‑VIT: z0d1ak, Code2Create, OCS, OCS Design, Instagram, ACM Connect, DSP and LOGS.';
export const N = 10, SEG = 0.0785;     // spreads, and how much of the scroll each one gets
export const LIFT = 0.795;            // from here the pictures fly home and the camera goes down to the last page
export const FADE = [0.925, 0.985];   // everything is in place: the home page takes over from the drawing of it

/* A spread: its word, page colour, how its letters are made (skin), which side the word starts from (wx), pictures
   [key, height] in one row at the back, and things [type, x, z, when, options]. Each page has one big object beside the
   word; whatever stands in front of the word is low, so nothing covers a letter or a picture.
   options: s size, r turn, y height, m: [x, z, size] on tall screens (null: not there), p: another page's model. */
export const SPREADS = [
  { id: 'title', word: 'VAIDANT TYAGI', page: '#17302b', a: '#9fc4b4', skin: { c: ['#e8e0d0', '#b9ad97'], kind: 'paper', rough: 0.85 }, cards: [], props: [
    ['pot', -6.3, -3.7, 0, { s: 1.15, m: [-2.9, -4.6, 1] }], ['ruler', -2.75, -4, 0.03, { s: 0.92, r: 0.04, m: [0.6, -5.2, 0.8] }], ['swatches', 5.5, -3.2, 0.06, { s: 1.1, r: -0.5, m: [2.4, -2.9, 0.85] }],
    ['knife', 4.3, 4.35, 0.12, { s: 1.3, r: 2.75, m: [1.2, 5.3, 1.05] }], ['scraps', 1.5, 4.3, 0.16, { s: 0.8, m: [-2.2, 4.5, 0.7] }], ['pencil', -4.3, 4.4, 0.2, { s: 1.05, r: 0.12, m: [-1.2, 6.9, 0.9] }], ['eraser', -1.4, 4.4, 0.24, { s: 0.85, r: 0.4, m: [2.5, 6.9, 0.75] }] ] },
  { id: 'zod', word: 'Z0D1AK', page: '#0d2733', a: '#7fb6c9', skin: { c: ['#a9b7ae', '#7f8d86'], kind: 'stone', rough: 0.9 }, cards: [['z-post7', 3.5], ['z-post-prize', 3.5], ['z-story', 3.9], ['z-post-sponsors1', 3.5]], props: [
    ['wave', -4.3, -4.9, 0, { w: 8.5, h: 4.7, c: '#123a4e', swell: 0.3 }], ['wave', 4.3, -4.9, 0, { w: 8.5, h: 4.5, c: '#123a4e', f: 1.6, swell: 0.3 }], ['kelp', -7.5, -3.6, 0.04, { s: 1.25, m: [-3.6, -7.8, 1] }], ['kelp', 7.5, -3.6, 0.08, { s: 1.3, m: [3.6, -7.8, 1] }],
    ['helmet', 5, 2.5, 0.06, { s: 0.92, r: -0.35, m: [0.5, 5.2, 0.86] }], ['bubbles', 5.9, 1.9, 0.3, { y: 1.9, m: [1.4, 4.7, 1] }], ['fish', 0, -4.2, 0.14, { n: 13, y: 4.05, ph: 0.4, m: [0, -7.75, 1] }],
    ['rocks', -5.9, 4.3, 0.12, { s: 0.75, m: [-2.9, 5.2, 0.6] }], ['coral', -3.9, 4.5, 0.16, { s: 0.72, r: 1, m: [-2.4, 7.3, 0.75] }], ['starfish', -1.7, 4.5, 0.2, { s: 0.72, r: 0.4, m: [2.5, 7.4, 0.75] }], ['tubes', 0.4, 4.6, 0.24, { s: 0.62, m: null }] ] },
  { id: 'c2c', word: 'CODE2CREATE', page: '#26141f', a: '#d59ab2', skin: { c: ['#efc3d2', '#b5637f'], kind: 'plain', rough: 0.3 }, row: [-7.5, 2.95], maxW: 9.6, cards: [['c2c-post', 3.4], ['c2c-teaser', 3.8], ['c2c-landing', 2.75]], props: [
    ['wave', -4.3, -4.9, 0, { w: 8.5, h: 2, c: '#3d2331', f: 0.6 }], ['wave', 4.3, -4.9, 0, { w: 8.5, h: 2.4, c: '#3d2331', f: 0.8 }],
    ['cherry', 5.75, 0.2, 0.05, { s: 1.12, r: 0.5, m: [1.7, 6, 0.74] }], ['mound', 5.75, 0.2, 0.03, { s: 0.7, base: true, m: [1.7, 6, 0.44] }], ['stones', 3.9, 4.2, 0.2, { s: 0.8, r: 0.4, m: [-1.9, 6.6, 0.7] }],
    ...[[-6.6, -4.3, 3.75, 0.62], [-2.7, -4.3, 4.1, 0.5], [1.7, -4.3, 3.6, 0.56]].map(([x, z, y, s], i) => ['skylantern', x, z, 0.12 + i * 0.05, { y, s, m: [[-3.2, -8, 0.6], [0, -8.1, 0.5], [3.1, -8, 0.55]][i] }]), ['petals', 5.6, 1.2, 0.14, { m: [1.6, 5, 1] }] ] },
  { id: 'ocs', word: 'OCS', page: '#1b1c1b', a: '#d8c9a4', skin: { c: ['#e4e6ea', '#a9adb5'], kind: 'cast', rough: 0.36, metal: 0.35 }, wx: 'right', cards: [['ocs-l-events1', 2.35], ['ocs-l-board', 2.35], ['ocs-l-design', 2.35], ['ocs-l-faq2', 2.35]], props: [
    ['token', -4.5, 2.3, 0.05, { s: 1.14, r: 0.45, m: [0.4, 5, 1] }], ['die', -0.9, 1.7, 0.12, { s: 0.92, r: 0.5, m: [-3, 4.7, 0.75] }], ['die', 0.85, 3, 0.16, { s: 0.92, r: -0.35, m: [-2.6, 6.3, 0.75] }],
    ['house', 2.7, 4.5, 0.2, { s: 0.6, r: 0.12, m: [0, 7.5, 0.6] }], ['house', 3.95, 4.5, 0.23, { s: 0.6, r: 0.12, m: [1.2, 7.5, 0.6] }], ['hotel', 5.5, 4.5, 0.26, { s: 0.6, r: 0.12, m: [2.6, 7.5, 0.56] }], ['cards', -1.6, 4.5, 0.3, { s: 0.62, r: 0.2, m: null }] ] },
  { id: 'ocsd', word: 'OCS DESIGN', page: '#2a221b', a: '#e0c39a', skin: { c: ['#5a9c3c', '#e2b92e', '#d9562e', '#7a5fc4', '#3b93c4', '#cf3f3a', '#dd8fb0'], kind: 'wood', rough: 0.5 }, cards: [['ocs-design-landing', 2.35], ['ocs-design-welcome', 2.35], ['ocs-design-aoi', 2.35], ['ocs-design-flow', 1.3]], props: [
    ['tray', 5.1, 2.5, 0.05, { s: 0.98, r: -0.3, m: [0.9, 5.2, 0.9] }], ['camera_figure', -5.2, 4.5, 0.14, { s: 0.64, r: 0.1, m: [-2.9, 7.3, 0.6] }], ['paintpot', -2.3, 4.45, 0.18, { s: 0.7, m: [-3, 4.6, 0.6] }], ['brush', 1.9, 4.5, 0.22, { s: 0.85, r: 0.2, m: [1.5, 7.6, 0.8] }] ] },
  { id: 'screen', word: 'INSTAGRAM', page: '#1c1a1d', a: '#c3b8bd', skin: { c: ['#e6e8ec', '#9fa3ab'], kind: 'brushed', rough: 0.34, metal: 0.35 }, wx: 'right', cards: [['reel1-a', 3.05], ['reel2-a', 3.05]], props: [
    ['cinecam', -5.7, 3, 0.05, { s: 0.82, r: 0.2, m: [-0.6, 4.9, 0.78] }], ['clap', -1.8, 4.5, 0.12, { s: 0.58, r: 0.15, m: [2.3, 6.9, 0.6] }], ['film', 2.7, 4.45, 0.18, { s: 0.86, m: null }], ['filmreel', 6.4, 4.3, 0.22, { s: 0.6, r: -0.4, m: [-2.4, 7.2, 0.6] }] ] },
  { id: 'acm', word: 'ACM CONNECT', page: '#1f2220', a: '#d8ceb0', skin: { c: ['#ecc77e', '#a67f3d'], kind: 'cast', rough: 0.34, metal: 0.4 }, maxW: 9.8, cards: [['acm-app', 2.7], ['acm-splash', 3.8], ['acm-events', 3.8], ['acm-calendar', 3.8], ['acm-login', 3.8]], props: [
    ['hourglass', 5.55, 2.9, 0.05, { s: 0.92, m: [2.3, 5, 0.86] }], ['watch', -5.7, 4.3, 0.12, { s: 0.56, r: 0.15, m: [-2.3, 5.3, 0.62] }], ['lock', -2.7, 4.5, 0.18, { s: 0.62, r: 0.2, m: [-0.1, 6.9, 0.6] }], ['key', 1.5, 4.5, 0.22, { s: 0.75, r: 0.25, m: [1.9, 7.4, 0.68] }] ] },
  { id: 'dsp', word: 'DSP', page: '#111a22', a: '#9fb9cc', skin: { c: ['#bcd3e4', '#5f7f97'], kind: 'plain', rough: 0.16 }, wx: 'right', row: [-3.2, 7.4], cards: [['dsp-landing', 3.5], ['dsp-story', 3.9]], props: [
    ['lectern', -5.9, -2.5, 0.05, { s: 1.5, r: 0.35, m: [-2.8, 5.1, 0.95] }], ['mic', -4.6, 2.5, 0.08, { s: 0.9, r: 0.3, m: [1.7, 5.1, 0.86] }],
    ...[0, 1, 2, 3, 4, 5].map(i => ['chair', 0.7 + i * 1.18, 4.55, 0.14 + i * 0.03, { s: 0.6, r: Math.PI + 0.3 - i * 0.1, m: i < 5 ? [-2.9 + i * 1.45, 7.4, 0.62] : null }]) ] },
  { id: 'logs', word: 'LOGS', step: [0, 0.34, 0.06, 0.6], page: '#1a1d1b', a: '#c9c3a8', skin: { c: ['#e6dcc6', '#a89a7c'], kind: 'paper', rough: 0.7 }, row: [-7.3, 2.1], maxCap: 1.55, cards: [['logs-jiya', 3.5], ['@ereader', 3.5, 0], ['@ereader', 3.5, 1]], light: [4.6, 2.9, -2, '#ffcf8c', 15], props: [
    ['shelf_a', -4.25, -4.75, 0, { s: 1.05, m: [0, -8.1, 1.05] }], ['shelf_a', 4.25, -4.75, 0.03, { s: 1.05, r: 0, flip: true, m: null }],
    ['banker', 5.4, -2.3, 0.07, { s: 1.5, r: -0.2, m: [2.1, 5.2, 0.86] }], ['openbook', 4.7, 2.7, 0.14, { s: 1.12, r: -0.16, m: [-1.9, 5.3, 0.8] }], ['mug', 0.8, 2.6, 0.2, { s: 0.85, r: -0.5, m: [2.3, 7.5, 0.72] }], ['specs', -5.6, 4.6, 0.24, { s: 0.72, r: 0.3, m: null }], ['pen', -2.1, 4.6, 0.28, { s: 0.82, r: 0.1, m: [-1.3, 7.6, 0.75] }] ] },
  { id: 'window', word: 'FOR ACM-VIT', page: '#191a1c', a: '#c9c4ba', skin: { c: ['#e8e0d0', '#b9ad97'], kind: 'paper', rough: 0.85 }, maxCap: 1.5, wz: 2.3, cards: [], props: [
    ['starfish', -6.3, 4.6, 0.08, { p: 'zod', s: 0.62, m: [-3.2, 5.6, 0.62] }], ['stones', -4.1, 4.6, 0.1, { p: 'c2c', s: 0.62, m: null }], ['die', -2, 4.6, 0.12, { p: 'ocs', s: 0.62, r: 0.4, m: [-0.9, 5.6, 0.62] }], ['paintpot', 0.1, 4.6, 0.14, { p: 'ocsd', s: 0.55, m: [1.4, 5.6, 0.55] }], ['clap', 2.4, 4.6, 0.16, { p: 'screen', s: 0.46, r: 0.1, m: [2.9, 5.7, 0.5] }], ['watch', 4.6, 4.4, 0.18, { p: 'acm', s: 0.42, m: null }], ['mug', 6.6, 4.6, 0.2, { p: 'logs', s: 0.6, r: -0.5, m: null }] ] },
];
export const sceneOf = key => DATA.scenes.find(s => s.order.includes(key));

export const smooth = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const YAW = [0, 0.13, -0.12, 0.1, -0.13, 0.12, -0.1, 0.13, -0.11, 0];

/** ratio(word): its width over its cap height. PW: from the gutter to a page's edge; PL: along the gutter. */
export function plan(aspect, ratio) {
  const tall = aspect < 0.95, PW = 8.6, PL = tall ? 8.8 : 10.8, fov = tall ? 36 : 32, T = 2 * Math.tan(fov * Math.PI / 360);
  const spreads = SPREADS.map((s, i) => {
    const mid = i && i < N - 1, at = f => i * SEG + 0.004 + f * SEG * 0.95, items = [], maxW = tall ? 7.9 : mid ? s.maxW || 9.2 : 14.4;
    const cap = Math.min(maxW / ratio(s.word), tall ? 2 : s.maxCap || (i === 0 ? 2.4 : 1.8)), ww = cap * ratio(s.word);
    items.push({ type: 'word', text: s.word, step: s.step, x: tall || !mid ? 0 : s.wx === 'right' ? 7.35 - ww / 2 : -7.35 + ww / 2, z: tall ? (i === 0 ? 0.9 : 2) : s.wz || (i === 0 ? 0.8 : 1.8), h: cap, w: ww, at: i ? at(0) : -1 });
    const cards = s.cards.map(([key, h, from], j) => { const w = DATA.works[key], ar = w ? w.w / w.h2 : 2.62 / 3.5; return { type: w ? 'card' : key.slice(1), key: w && key, o: { from }, s: 1, x: 0, z: -2.7, h, w: h * ar, ar, at: at(0.02 + j * 0.05) }; });
    if (cards.length) { // one row, evenly spaced, drawn in a little if it is too long
      const [a, b] = s.row || [-7.4, 7.4], sum = cards.reduce((q, c) => q + c.w, 0), n = cards.length - 1, k = Math.min(1, (b - a - n * 0.38) / sum), gap = Math.min(0.7, (b - a - sum * k) / Math.max(1, n)); let x = (a + b) / 2 - (sum * k + gap * n) / 2; for (const c of cards) { c.h *= k; c.w *= k; c.s = k; c.x = x + c.w / 2; x += c.w + gap; }
    }
    if (tall) { // two rows on the far page
      const rows = [[]]; let left = 7.9; for (const c of cards) { const h0 = c.h; c.h = c.ar > 1.7 && c.ar < 2 ? 2.5 : c.ar > 1 ? 3.72 / c.ar : 2.75; c.w = c.h * c.ar; c.s *= c.h / h0; if (c.w > left) { rows.push([]); left = 7.9; } rows.at(-1).push(c); left -= c.w + 0.35; }
      rows.forEach((r, k) => { const tw = r.reduce((a, c) => a + c.w + 0.35, -0.35); let x = -tw / 2; for (const c of r) { c.x = x + c.w / 2; x += c.w + 0.35; c.z = rows.length > 1 ? [-6.5, -2.4][k] : -4; } });
    }
    items.push(...cards);
    for (const [type, x, z, f, o = {}] of s.props) {
      if (tall && o.m === null) continue; const p = { type, o, x, z, s: o.s || 1, at: i || f > 0.2 ? at(f) : -1, late: i ? 0 : 0.5 + f * 3 };
      if (tall) { if (type === 'wave') { p.x = x * 0.5; p.z = -8.45; p.narrow = true; } else [p.x, p.z, p.s] = o.m; }
      items.push(p);
    }
    return { ...s, i, items };
  });
  // every picture has a second seat, on the last page, where they all stand together before they fly home
  const all = spreads.flatMap(s => s.items.filter(i => i.type === 'card')), per = tall ? 5 : 9;
  all.forEach((c, i) => { const r = i / per | 0, n = Math.min(per, all.length - r * per), k = i % per; c.seat = tall ? { x: (k - (n - 1) / 2) * 1.62, z: -6.6 + r * 1.85, k: Math.min(1.5 / c.w, 1.7 / c.h) } : { x: (k - (n - 1) / 2) * 1.72, z: -4.5 + r * 1.75, k: Math.min(1.56 / c.w, 0.98 / c.h) }; });

  const D = tall ? Math.max(9.6 / (T * aspect), 24.5) : Math.max(18.4 / (T * aspect), 18.2);
  const inside = tall ? Math.min((PL - 1) / (T * aspect), (2 * PW - 1) / T) : Math.min((2 * PW - 1) / (T * aspect), (PL - 1) / T);
  /** Camera with q spreads turned (0 .. N-1), `turn` 0..1 while a page is in the air, `here` 0..1 through a spread. */
  function cam(q, turn, here, dive) {
    const i = Math.min(N - 2, Math.floor(q)), f = smooth(q - i), u = smooth(dive), last = smooth(q - (N - 2));
    const yaw = (mix(YAW[i], YAW[i + 1], f) + (here - 0.5) * 0.07) * (tall ? 0.5 : 1), pitch = (tall ? 0.86 : 0.6) + turn * 0.05 + last * 0.06;
    return { yaw: yaw * (1 - u), pitch: mix(pitch, Math.PI / 2, u), d: mix(D * (1.015 - 0.045 * here + 0.045 * turn), inside * 0.95, u), y: mix(tall ? 0.9 : 1.25, 0, u), z: mix(tall ? -0.2 : 0, 0, u) };
  }
  return { tall, PW, PL, fov, spreads, cam, D };
}
