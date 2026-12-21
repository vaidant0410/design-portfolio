// refs.js: the Notes tab ("How it's made") and the References tab. Builder D.
// Registers APP.on('/notes') and APP.on('/refs'); both render lazily on first enter.
// Also owns the global 12-column grid overlay (button on Notes, or the G key anywhere).
import { DATA, img } from './data.js';

const W = typeof window !== 'undefined' ? window : globalThis;
const APP = W.APP;
const RM = APP?.RM || (typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false });

/* ------------------------------------------------------------------ data */

// Every place a "Used here" link may point to.
export const ROUTES = ['/', '/work', ...['screen', 'c2c', 'zod', 'ocs', 'ocsd', 'acm', 'dsp', 'logs'].map(id => '/work/' + id), '/about', '/contact', '/notes', '/refs'];

// Labels for destinations, used on "Used here" links.
const PLACE = {
  '/': 'Home screen', '/work': 'Work', '/about': 'About', '/contact': 'Contact', '/notes': 'How it\u2019s made', '/refs': 'References',
  '/work/screen': 'Work, Instagram', '/work/c2c': 'Work, Code2Create', '/work/zod': 'Work, z0d1ak', '/work/ocs': 'Work, OCS',
  '/work/ocsd': 'Work, OCS Design', '/work/acm': 'Work, ACM Connect', '/work/dsp': 'Work, DSP', '/work/logs': 'Work, LOGS',
};

export const KINDS = [['all', 'All'], ['reel', 'Reels'], ['site', 'Sites'], ['craft', 'Craft'], ['tool', 'Tools']];
const BY_LABEL = { reel: 'By', site: 'Effect', craft: 'From', tool: 'Made by' };

/*
  k: kind; n: name; by: who / where it comes from; url, url2: links (reels and the listed domains only);
  t: what it taught me; use: [[what, route], ...]  (route must be in ROUTES)
  The lead can edit "use" here if a builder placed something elsewhere.
*/
export const REFS = [
  // Reels he sent
  { k: 'reel', n: '20 signs a design is AI slop', by: '@jonahwest.ai', url: 'https://www.instagram.com/reel/DhJQ9RtoqhE/', url2: 'https://www.instagram.com/reel/Dg_klyMI7AY/',
    t: 'A list of tells that make a page look machine-made. I turned it into a banned list for this page: no eyebrow labels, no pills above headlines, no glow behind the hero, no numbered sections.',
    use: [['The rules on this page', '/notes']] },
  { k: 'reel', n: 'UI tips', by: '@theecommguy', url: 'https://www.instagram.com/reel/DgOXXIOtR2O/',
    t: 'Small habits that make an interface feel looked after. Blur the icon you swap out, dim everything except the thing in focus, make targets at least 44px and answer every tap fast.',
    use: [['Focus dimming', '/work'], ['Icon swap demo', '/notes']] },
  { k: 'reel', n: '10 transitions', by: '@theecommguy', url: 'https://www.instagram.com/reel/DhB18uut7Kn/',
    t: 'Ten ways to move between states. I kept colour spreading out from the tapped control, rolling digits, toasts that pile up, rows you swipe to reveal actions and a snapping carousel.',
    use: [['The grid toggle', '/notes'], ['The rolling count', '/refs'], ['Swipe the contact rows', '/contact']] },
  { k: 'reel', n: '10 website effects', by: 'Instagram reel', url: 'https://www.instagram.com/reel/Dg8l2qnSROo/',
    t: 'Effects that make a scene feel alive. I kept silk, eyes that follow you, twinkling and shooting stars and an object in pieces, and I swapped water ripples for bubbles and fish.',
    use: [['Home screen', '/'], ['The z0d1ak case', '/work/zod']] },
  { k: 'reel', n: 'Design keywords even AI understands', by: '@ux.rao', url: 'https://www.instagram.com/reel/DfX8KrzywnL/',
    t: 'Names for looks, so I can ask for them exactly. Engraving, halftone, fisheye, embossing, thermal, risograph and CRT all ended up somewhere on this page.',
    use: [['Engraving on ACM Connect', '/work/acm'], ['Halftone portrait', '/notes'], ['Embossed ID card', '/about']] },
  { k: 'reel', n: '19 principles of UX & animation', by: '@bendoescareer', url: 'https://www.instagram.com/reel/Df7ehKURrLy/',
    t: 'Rules for timing and layout, from easing and anticipation to Fitts, Hick and peak-end. The Notes tab lists each one next to the place it happens.',
    use: [['Motion notes', '/notes']] },
  { k: 'reel', n: '10 website effects that don\u2019t feel like AI slop', by: '@charles.unemployed', url: 'https://www.instagram.com/reel/DgS-GIaSB0z/',
    t: 'Effects with craft behind them: a liquid reveal under the cursor, a camera that flies through the page, scenes built from particles, objects that spin as you scroll, other people\u2019s cursors. I didn\u2019t fake other visitors; my own cursor, named Vaidant, works on the screens instead.',
    use: [['Home screen', '/'], ['The cursor on Work', '/work']] },
  { k: 'reel', n: 'Warm page, cool accent', by: '@charles.unemployed', url: 'https://www.instagram.com/reel/DfzqwB3y0vS/',
    t: 'A colour rule in one line: a warm page takes a cool accent, and a cool page takes a warm one. Three tabs here follow it, sand with cobalt on Notes, bottle green with vermilion on References and midnight navy with gold on Contact.',
    use: [['Colour notes', '/notes'], ['This page', '/refs'], ['Contact', '/contact']] },
  { k: 'reel', n: '8 high-craft footers', by: 'Instagram reel',
    t: 'Footers that end a page on something worth looking at. Mine sets the link columns on a big scene at the bottom of each tab.',
    use: [['Footer under About', '/about']] },

  // Sites named in the reels. Links only to these exact domains.
  { k: 'site', n: 'Lando Norris', by: 'Liquid cursor reveal',
    t: 'Moving the cursor uncovers a second layer underneath, as if the page were liquid. On my home screen a wireframe shows through under your pointer.',
    use: [['Home screen', '/']] },
  { k: 'site', n: 'Gather by DAO', by: 'Point cloud', url: 'https://gather.be-of-dao.com',
    t: 'A cloud of points where every point has a place in each picture. The points drift off like sand and gather into the next picture, with trackers and links drawn over the top.',
    use: [['Home screen particle cloud', '/']] },
  { k: 'site', n: 'Shopify Editions', by: '3D page flythrough',
    t: 'The camera travels through the page instead of the page sliding past the camera.',
    use: [['Home screen', '/']] },
  { k: 'site', n: 'igloo inc', by: 'Particle scenes', url: 'https://igloo.inc',
    t: 'Whole scenes made of about 150,000 particles. It set the bar for how much can move on screen at once without feeling heavy.',
    use: [['Home screen', '/']] },
  { k: 'site', n: 'Mana Yerba Mate', by: 'Spins as you scroll',
    t: 'Objects turn with the scroll, so your own hand drives the motion.',
    use: [['Home screen', '/'], ['The ID card', '/about']] },
  { k: 'site', n: 'Sahir Veerancheri\u2019s portfolio', by: 'Multiplayer cursors',
    t: 'Other visitors\u2019 cursors show up live. I didn\u2019t fake a crowd; my own Figma-style cursor acts on my screens instead.',
    use: [['Home screen', '/'], ['Work', '/work']] },
  { k: 'site', n: 'Offbrand', by: 'Named in the reels', url: 'https://offbrand.studio',
    t: 'One of the studio sites the reels hold up as the bar for craft. I kept it open while setting the standard for the home screen.',
    use: [['Home screen', '/']] },
  { k: 'site', n: 'Jhey', by: 'Named in the reels', url: 'https://jhey.dev',
    t: 'One of the personal sites the reels hold up as the bar for craft. I kept it open while setting the standard for small interactions here.',
    use: [['How it\u2019s made', '/notes']] },
  { k: 'site', n: 'Synchronized', by: 'Named in the reels', url: 'https://synchronized.studio',
    t: 'One of the studio sites the reels hold up as the bar for craft. I kept it open while setting the standard for the home screen.',
    use: [['Home screen', '/']] },
  { k: 'site', n: 'Josh Puckett', by: 'Named in the reels', url: 'https://joshpuckett.me',
    t: 'One of the personal sites the reels hold up as the bar for craft. I kept it open while setting the standard for small interactions here.',
    use: [['How it\u2019s made', '/notes']] },
  { k: 'site', n: 'Outpace', by: 'Named in the reels', url: 'https://outpacestudios.com',
    t: 'One of the studio sites the reels hold up as the bar for craft. I kept it open while setting the standard for the home screen.',
    use: [['Home screen', '/']] },
  { k: 'site', n: 'Joel Califa', by: 'Named in the reels', url: 'https://joelcalifa.com',
    t: 'One of the personal sites the reels hold up as the bar for craft. I kept it open while setting the standard for the About tab.',
    use: [['About', '/about']] },
  { k: 'site', n: 'Lusion', by: 'Named in the reels',
    t: 'One of the studios the reels hold up as the bar for 3D on the web. I kept it in mind for the 3D on the home screen.',
    use: [['Home screen', '/']] },
  { k: 'site', n: 'Metalab', by: 'Named in the reels',
    t: 'One of the studios the reels hold up as the bar for craft. I kept it in mind while laying out the Work tab.',
    use: [['Work', '/work']] },

  // Craft and visual traditions
  { k: 'craft', n: 'Risograph, two inks', by: 'Print',
    t: 'Two inks printed in separate passes never line up perfectly. Big headings here are two layers of ink nudged slightly apart, pink and blue on most tabs and the tab\u2019s own inks on the coloured ones.',
    use: [['This heading', '/refs'], ['Work', '/work']] },
  { k: 'craft', n: 'Letterpress and embossing', by: 'Print',
    t: 'Type and shapes pressed into paper so they catch the light. The ID card on the lanyard is embossed.',
    use: [['The ID card', '/about']] },
  { k: 'craft', n: 'Copperplate engraving', by: 'Print',
    t: 'Fine line engravings of objects. I built ACM Connect\u2019s look on a library of them: an hourglass, a key, a ticket, a pocket watch and a snow globe.',
    use: [['ACM Connect', '/work/acm']] },
  { k: 'craft', n: 'Halftone', by: 'Print',
    t: 'Tone made from dots of a single ink. My portrait on the Notes tab is redrawn as two screens of dots, and the dots swell where you point.',
    use: [['Halftone portrait', '/notes']] },
  { k: 'craft', n: 'Thermal imaging', by: 'Imaging',
    t: 'Heat mapped onto a colour ramp. The home screen warms up wherever your pointer goes.',
    use: [['Home screen', '/']] },
  { k: 'craft', n: 'CRT switch-on', by: 'Screens',
    t: 'An old tube screen turning on: a bright line that opens out into a picture.',
    use: [['The z0d1ak case', '/work/zod']] },
  { k: 'craft', n: 'Fisheye lens', by: 'Photography',
    t: 'A wide lens that bulges the middle of the frame toward you.',
    use: [['Home screen', '/']] },
  { k: 'craft', n: 'Swiss 12-column grid', by: 'Graphic design',
    t: 'Everything on this page sits on twelve columns. Press G on any tab to see them.',
    use: [['Show the grid', '/notes']] },
  { k: 'craft', n: 'Figma\u2019s canvas', by: 'Software',
    t: 'Selection boxes with frame names, Layers and Inspect panels, named cursors. It\u2019s where I work all day, so the page borrows its look.',
    use: [['Home screen', '/'], ['Inspect panel', '/notes']] },
  { k: 'craft', n: 'Board games', by: 'Games',
    t: 'The OCS home page is a board: domain tiles along the top, dice, and a board that tilts toward the tile you pick.',
    use: [['OCS', '/work/ocs']] },
  { k: 'craft', n: 'Tangram', by: 'Games',
    t: 'Seven pieces that can make any shape. Every page of the OCS Design domain is built from the same seven.',
    use: [['OCS Design', '/work/ocsd']] },
  { k: 'craft', n: 'E-readers', by: 'Devices',
    t: 'The LOGS posts are set like pages on an e-reader.',
    use: [['LOGS', '/work/logs']] },
  { k: 'craft', n: 'Mission control and radar panels', by: 'Interfaces',
    t: 'Dense status panels and sweeping radar screens were on my moodboard for ACM Connect.',
    use: [['ACM Connect', '/work/acm']] },
  { k: 'craft', n: 'Cherry blossom at night', by: 'Scene',
    t: 'Code2Create\u2019s site and posts all sit under a cherry tree at night, with falling petals and paper lanterns.',
    use: [['Code2Create', '/work/c2c']] },
  { k: 'craft', n: 'The deep sea', by: 'Scene',
    t: 'The z0d1ak posts sit at the bottom of the sea. A turtle and a seahorse stand in for two letters of the logo.',
    use: [['z0d1ak', '/work/zod']] },
  { k: 'craft', n: 'OKLCH colour', by: 'Colour science',
    t: 'A colour space where equal steps look equal. Every colour token on this page is written in it, and every gradient blends in it.',
    use: [['Colour tokens', '/notes']] },
  { k: 'craft', n: 'Variable fonts', by: 'Type',
    t: 'One font file with axes you can slide. Archivo\u2019s width runs from 62 to 125, so headings go condensed and small labels go wide.',
    use: [['Type specimen', '/notes']] },

  // Tools
  { k: 'tool', n: 'Figma', by: 'Figma',
    t: 'Where I designed every project on this page.',
    use: [['Work', '/work']] },
  { k: 'tool', n: 'three.js', by: 'Open source, version r170',
    t: 'Draws the 3D on the home screen and the ID card.',
    use: [['Home screen', '/'], ['The ID card', '/about']] },
  { k: 'tool', n: 'Archivo', by: 'Omnibus-Type, on Google Fonts',
    t: 'The only typeface on the page. Its width and weight axes do the job of a whole family.',
    use: [['Type specimen', '/notes']] },
];

// Motion and UX principles (19 principles + UI tips reels), each with where it happens.
export const PRINCIPLES = [
  { n: 'Origin-aware', t: 'Every tab grows out of the thing you tapped, so you can tell where it came from.', go: '/work' },
  { n: 'Under 300ms', t: 'Buttons, filters and icon swaps finish inside 300ms. Only whole tabs take a little longer.', go: '/refs' },
  { n: 'Interruptible', t: 'You can tap away while a tab is still opening. Nothing waits for an animation to finish.', go: '/' },
  { n: 'Slow in, slow out', t: 'Tabs ease in and ease out instead of moving at one flat speed.', go: '/work' },
  { n: 'Anticipation and follow-through', t: 'The ID card swings on its lanyard and settles after you let go.', go: '/about' },
  { n: 'Secondary action', t: 'The lanyard moves with the card, a beat behind it.', go: '/about' },
  { n: 'Squash on press', t: 'Dock items and the filter buttons shrink to 96% under your finger.', go: '/refs' },
  { n: 'Exaggeration on success', t: 'Copying my email draws a tick in the toast that pops up.', go: '/contact' },
  { n: 'Doherty threshold', t: 'Every tap answers well inside 400ms, even when the answer is only a press state.', go: '/contact' },
  { n: 'Von Restorff', t: 'Contact is the only dock item with colour, so it\u2019s the one your eye finds.', go: '/contact' },
  { n: 'Hick\u2019s law', t: 'Six places in the dock, and nothing hidden in a menu.', go: '/' },
  { n: 'Fitts\u2019s law', t: 'Every button is at least 44px tall, including these links.', go: '/refs' },
  { n: 'Staged focus', t: 'When one project is in focus, the rest dim back.', go: '/work' },
  { n: 'Solid drawing', t: 'The ID card is a modelled 3D object you can turn, not a flat picture.', go: '/about' },
  { n: 'Peak-end', t: 'The About tab ends on the ID card, so the visit ends on its best moment.', go: '/about' },
];

// His ten UI rules (SPEC, Design rules).
const RULES = [
  { id: 'nest', n: 'Nested corners', t: 'An inner corner\u2019s radius is the outer radius minus the padding between them, so the two curves stay parallel.' },
  { id: 'alpha', n: 'Borders in alpha', t: 'A border made of see-through white picks up whatever sits behind it. A solid grey border looks right on one background and wrong on the next.' },
  { id: 'ramp', n: 'Palettes in OKLCH', t: 'In OKLCH, equal steps in lightness look equal. Drag the hue and compare it with HSL, which glares around yellow and sinks around blue.' },
  { id: 'grad', n: 'Gradients in oklch', t: 'Blending in sRGB drags the middle of a gradient toward grey. Blending in OKLCH keeps it bright all the way across.' },
  { id: 'stroke', n: 'Icon stroke follows the text', t: 'Heavier text gets a heavier icon. Drag the weight: the top icon keeps up, the bottom one is stuck at 1.5.' },
  { id: 'rail', n: 'Faded rail edges', t: 'Rails fade out at both ends, which tells you there\u2019s more to scroll without a single extra control.' },
  { id: 'swap', n: 'Blur out the old icon', t: 'When an icon changes, the outgoing one blurs by 4px while it fades, so the swap reads as one motion.' },
  { id: 'depth', n: 'Depth from lighter surfaces', t: 'On a dark page, shadows have nowhere to fall. Each raised layer here is a step lighter instead.' },
  { id: 'dvh', n: '100dvh, not 100vh', t: 'On a phone, 100vh is the height with the address bar hidden, so a 100vh screen tucks its bottom edge under the bar. 100dvh follows the bar as it comes and goes.' },
  { id: 'mul', n: 'Multiply on white', t: 'Images with a white background are set to multiply, so the white drops out and only the ink sits on the surface.' },
];

const TOKENS = ['--bg', '--s1', '--s2', '--s3', '--fg', '--fg2', '--fg3', '--line', '--line2', '--pink', '--blue', '--figma', '--ok'];
const TOKEN_NOTE = { '--bg': 'Page', '--s1': 'Surface 1', '--s2': 'Surface 2', '--s3': 'Surface 3', '--fg': 'Text', '--fg2': 'Text 2', '--fg3': 'Text 3',
  '--line': 'Border', '--line2': 'Border, strong', '--pink': 'Riso pink', '--blue': 'Riso blue', '--figma': 'Selection blue', '--ok': 'Done' };
// Warm page, cool accent: the three tabs painted with the rule (values match card.css / refs.css; refs.js reads them live when it can).
export const SCHEMES = [
  { id: 't-notes', go: '/notes', n: 'Notes', d: 'Sand with a cobalt accent', bg: 'oklch(0.815 0.054 64)', fg: 'oklch(0.24 0.035 58)', acc: 'oklch(0.421 0.167 260.7)' },
  { id: 't-refs', go: '/refs', n: 'References', d: 'Bottle green with a vermilion accent', bg: 'oklch(0.292 0.044 174)', fg: 'oklch(0.933 0.019 73)', acc: 'oklch(0.72 0.175 36)' },
  { id: 't-contact', go: '/contact', n: 'Contact', d: 'Midnight navy with a gold accent', bg: 'oklch(0.176 0.030 268)', fg: 'oklch(0.96 0.012 85)', acc: 'oklch(0.84 0.165 84)' },
];
const PAIRS = [['Blue to green', '--blue', '--ok'], ['Pink to green', '--pink', '--ok'], ['Pink to blue', '--pink', '--blue']];

/* --------------------------------------------------------------- helpers */

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const go = (label, route, cls = 'rf-go') => `<a class="${cls}" href="#${route}" data-go="${route}">${esc(label)}</a>`;
const riso = (tag, text, id) => `<${tag} class="rf-riso"${id ? ` id="${id}"` : ''}><span class="rf-k">${esc(text)}</span><span class="rf-p" aria-hidden="true">${esc(text)}</span></${tag}>`;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const short = u => u.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');

/** Parse "oklch(L C H / A)" (L as number or %) to [L, C, H, A]. */
export function parseOklch(s) {
  const m = /oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?\s*(?:\/\s*([\d.]+)(%?))?\s*\)/i.exec(s || '');
  if (!m) return null;
  const L = +m[1] / (m[2] ? 100 : 1), a = m[5] == null ? 1 : +m[5] / (m[6] ? 100 : 1);
  return [L, +m[3], +m[4], a];
}
/** OKLCH to sRGB 0..255 (gamut clipped). */
export function oklchToRgb(L, C, H) {
  const h = H * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
  return lin.map(x => { x = clamp(x, 0, 1); return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)); });
}
const hex2 = n => n.toString(16).padStart(2, '0');
export function oklchToHex(str) {
  const p = parseOklch(str); if (!p) return '';
  const [r, g, b] = oklchToRgb(p[0], p[1], p[2]);
  return ('#' + hex2(r) + hex2(g) + hex2(b) + (p[3] < 1 ? hex2(Math.round(p[3] * 255)) : '')).toUpperCase();
}
function cssVar(name) {
  try { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); } catch { return ''; }
}

/* ------------------------------------------------------------- halftone */

// Two inks sampled from the portrait (pink 254,92,137; blue about 82,153,255), as 0..1 vectors.
const INK_P = [1, 0.36, 0.54], INK_B = [0.33, 0.6, 1];
const dot3 = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
const PP = dot3(INK_P, INK_P), BB = dot3(INK_B, INK_B), PB = dot3(INK_P, INK_B), DET = PP * BB - PB * PB;
/** Split an RGB pixel (0..1) into amounts of pink and blue ink (least squares, additive on black). */
export function separate(r, g, b) {
  const xp = r * INK_P[0] + g * INK_P[1] + b * INK_P[2], xb = r * INK_B[0] + g * INK_B[1] + b * INK_B[2];
  return [clamp((xp * BB - xb * PB) / DET, 0, 1), clamp((xb * PP - xp * PB) / DET, 0, 1)];
}
/** Build ink maps from RGBA pixel data. */
export function sepMap(data, w, h) {
  const p = new Float32Array(w * h), q = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const [a, b] = separate(data[i * 4] / 255, data[i * 4 + 1] / 255, data[i * 4 + 2] / 255);
    p[i] = a; q[i] = b;
  }
  return { w, h, p, q };
}
/**
 * Draw the two-ink halftone. All sizes in device pixels.
 * o: { W, H, cell, px, py (pointer or null), sigma, gain, bg, inkP, inkB, mis (misregistration px) }
 */
export function drawHalftone(ctx, map, o) {
  const { W, H, cell } = o;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = o.bg; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'screen';
  const inks = [[15, o.inkP, map.p, 0, 0], [75, o.inkB, map.q, o.mis, -o.mis * 0.6]];
  const n = Math.ceil(Math.hypot(W, H) / cell / 2) + 1, cx = W / 2, cy = H / 2, two = 2 * o.sigma * o.sigma;
  let dots = 0;
  for (const [deg, col, f, ox, oy] of inks) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const x = cx + (i * c - j * s) * cell, y = cy + (i * s + j * c) * cell;
      if (x < -cell || y < -cell || x > W + cell || y > H + cell) continue;
      const u = clamp((x / W * map.w) | 0, 0, map.w - 1), v = clamp((y / H * map.h) | 0, 0, map.h - 1);
      const amt = f[v * map.w + u]; if (amt < 0.03) continue;
      let k = 1;
      if (o.px != null) { const dx = x - o.px, dy = y - o.py; k += o.gain * Math.exp(-(dx * dx + dy * dy) / two); }
      const r = Math.min(cell * 0.92, 0.5 * cell * Math.sqrt(amt) * 0.86 * k);
      if (r < 0.35) continue;
      ctx.moveTo(x + ox + r, y + oy); ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2); dots++;
    }
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  return dots;
}

/* ------------------------------------------------------------ grid overlay */

let gridEl = null, gridOn = false;
function ensureGrid() {
  if (gridEl) return gridEl;
  gridEl = document.createElement('div');
  gridEl.id = 'rf-grid'; gridEl.hidden = true; gridEl.setAttribute('aria-hidden', 'true');
  gridEl.innerHTML = '<i></i>'.repeat(12) + '<b>12 columns, gutters to match, margins of 20px. Press G to hide.</b>';
  document.body.append(gridEl);
  return gridEl;
}
function syncGridButtons() {
  document.querySelectorAll('[data-rf="grid"]').forEach(b => {
    b.setAttribute('aria-pressed', String(gridOn));
    const l = b.querySelector('.rf-gl'); if (l) l.textContent = gridOn ? 'Hide the grid' : 'Show the grid';
  });
}
/** Toggle the 12-column overlay; the new state spreads as a circle from `from` (view transition). */
export function toggleGrid(from) {
  const g = ensureGrid();
  const apply = () => { gridOn = !gridOn; g.hidden = !gridOn; document.documentElement.classList.toggle('rf-grid-on', gridOn); syncGridButtons(); };
  if (RM.matches || typeof document.startViewTransition !== 'function') { apply(); return; }
  let x = innerWidth / 2, y = innerHeight / 2;
  if (from && from.getBoundingClientRect) { const r = from.getBoundingClientRect(); if (r.width) { x = r.left + r.width / 2; y = r.top + r.height / 2; } }
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const root = document.documentElement;
  root.classList.add('rf-vt');
  let vt;
  try { vt = document.startViewTransition(apply); } catch { root.classList.remove('rf-vt'); apply(); return; }
  vt.ready.then(() => {
    root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] },
      { duration: 300, easing: 'cubic-bezier(.2,.7,.1,1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => {});
  vt.finished.finally(() => root.classList.remove('rf-vt'));
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && gridOn && !document.getElementById('lb')?.open) { toggleGrid(null); return; }
    if (e.key !== 'g' && e.key !== 'G') return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
    if (document.getElementById('lb')?.open) return;
    const btn = [...document.querySelectorAll('[data-rf="grid"]')].find(b => b.offsetParent);
    toggleGrid(btn || null);
  });
}

/* ------------------------------------------------------------------ Notes */

const ICON_COPY = '<path d="M9 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z"/><path d="M4 15V5a2 2 0 0 1 2-2h10"/>';
const ICON_TICK = '<path d="M5 12.5l4.5 4.5L19 7.5"/>';
const svg = (paths, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

function swatchesHTML() {
  return TOKENS.map(t => {
    const v = cssVar(t) || '';
    const hex = oklchToHex(v);
    return `<li><button type="button" class="rf-sw" data-rf="copy" data-v="${esc(v)}" aria-label="Copy ${esc(t)}, ${esc(v)}">
      <span class="rf-chip" style="background:${v ? esc(v) : `var(${t})`}"></span>
      <span class="rf-swn">${esc(TOKEN_NOTE[t])}</span>
      <code class="rf-mono">${esc(t)}</code>
      <code class="rf-mono rf-dim">${esc(v || 'not set')}</code>
      ${hex ? `<code class="rf-mono rf-dim">${hex}</code>` : ''}
    </button></li>`;
  }).join('');
}

function schemeHTML(c) {
  const val = (k, v, cls = '') => `<div><dt>${k}</dt><dd class="${cls}" data-wc="${k}">${esc(v)} ${oklchToHex(v)}</dd></div>`;
  return `<li class="rf-wcb" data-tab="${c.id}" style="--bg:${c.bg};--fg:${c.fg};--acc:${c.acc}">
    <div><p class="rf-wcn" translate="no">${esc(c.n)}</p><p class="rf-wcd"><span class="rf-wck" aria-hidden="true"></span><span>${esc(c.d)}</span></p></div>
    <dl class="rf-wcv">${val('Page', c.bg)}${val('Type', c.fg)}${val('Accent', c.acc, 'rf-wcx')}</dl>
    ${c.go === '/notes' ? '' : go('See it on ' + PLACE[c.go], c.go)}
  </li>`;
}
/** Read a tab's own tokens from its computed style; falls back to SCHEMES when the browser can't say. */
function tabVar(id, name) {
  try { const e = document.getElementById(id); return e ? getComputedStyle(e).getPropertyValue(name).trim() : ''; } catch { return ''; }
}

function ruleDemo(id) {
  switch (id) {
    case 'nest': return `<div class="rf-d rf-nest" style="--p:8px">
      <div class="rf-pair">
        <figure><div class="rf-no"><div class="rf-ni"></div></div><figcaption>inner = outer \u2212 padding</figcaption></figure>
        <figure><div class="rf-no rf-bad"><div class="rf-ni"></div></div><figcaption>inner = outer</figcaption></figure>
      </div>
      <label class="rf-sl"><span>Padding</span><input type="range" min="2" max="22" value="8" data-rf="pad"><output class="rf-mono">8px</output></label>
      <p class="rf-mono rf-dim" data-out="nest">outer 24, padding 8, inner 16</p></div>`;
    case 'alpha': return `<div class="rf-d rf-alpha">
      <div class="rf-ab rf-ab1"><span class="rf-bd rf-bd-a">oklch(1 0 0 / 0.2)</span><span class="rf-bd rf-bd-h">#3A3A40</span></div>
      <div class="rf-ab rf-ab2" style="background-image:url('${img('c2c-post')}')"><span class="rf-bd rf-bd-a">oklch(1 0 0 / 0.2)</span><span class="rf-bd rf-bd-h">#3A3A40</span></div></div>`;
    case 'ramp': return `<div class="rf-d rf-ramp">
      <div class="rf-rr"><span class="rf-mono rf-dim">OKLCH</span><div class="rf-row9" data-r="ok"></div></div>
      <div class="rf-rr"><span class="rf-mono rf-dim">HSL</span><div class="rf-row9" data-r="hsl"></div></div>
      <label class="rf-sl"><span>Hue</span><input type="range" min="0" max="359" value="262" data-rf="hue"><output class="rf-mono">262</output></label></div>`;
    case 'grad': return `<div class="rf-d rf-gh2">
      <div class="rf-strip" data-g2="srgb"><span class="rf-mono">sRGB</span></div>
      <div class="rf-strip" data-g2="oklch"><span class="rf-mono">in oklch</span></div>
      <label class="rf-sl"><span>Second hue</span><input type="range" min="0" max="359" value="95" data-rf="hue2"><output class="rf-mono">95</output></label></div>`;
    case 'stroke': return `<div class="rf-d rf-stroke" style="--wg:500">
      <p class="rf-ln"><span class="rf-ico" data-sw="match">${svg(ICON_COPY)}</span><span>Copy email</span><code class="rf-mono rf-dim" data-out="sw">stroke 1.7</code></p>
      <p class="rf-ln"><span class="rf-ico" data-sw="fixed">${svg(ICON_COPY)}</span><span>Copy email</span><code class="rf-mono rf-dim">stroke 1.5</code></p>
      <label class="rf-sl"><span>Weight</span><input type="range" min="200" max="850" value="500" data-rf="wg"><output class="rf-mono">500</output></label></div>`;
    case 'rail': {
      const keys = DATA.scenes.map(s => s.key).filter(k => DATA.works[k]);
      return `<div class="rf-d"><div class="rf-rail is-mask"><ul>${keys.map(k => {
        const w = DATA.works[k];
        return `<li><img src="${img(k)}" alt="${esc(w.a || w.t)}" width="${w.w}" height="${w.h2}" loading="lazy" decoding="async"></li>`;
      }).join('')}</ul></div>
      <div class="rf-row2"><button type="button" class="rf-btn" data-rf="mask" aria-pressed="true">Edge mask</button>
      <code class="rf-mono rf-dim rf-code">mask-image: linear-gradient(90deg, transparent, black 15% 85%, transparent)</code></div></div>`;
    }
    case 'swap': return `<div class="rf-d rf-swapd">
      <div class="rf-row2"><button type="button" class="rf-btn rf-swap" data-rf="swap"><span class="rf-ic">${svg(ICON_COPY, 'a')}${svg(ICON_TICK, 'b')}</span><span class="rf-swl">Copy the pink</span></button>
      <button type="button" class="rf-btn" data-rf="slow" aria-pressed="false">Slow motion</button></div>
      <code class="rf-mono rf-dim rf-code">outgoing: opacity 0, filter blur(4px), scale .6, 200ms</code></div>`;
    case 'depth': return `<div class="rf-d rf-depth">
      <figure><div class="rf-dp rf-dp-l"><div><div><div><code class="rf-mono">--s3</code></div></div></div></div><figcaption>Lighter surfaces</figcaption></figure>
      <figure><div class="rf-dp rf-dp-s"><div><div><div><code class="rf-mono">--bg</code></div></div></div></div><figcaption>Shadows on dark</figcaption></figure></div>`;
    case 'dvh': return `<div class="rf-d rf-dvh">
      <dl class="rf-insp rf-insp-s"><div><dt>100vh</dt><dd class="rf-mono" data-v="vh">\u2026</dd></div><div><dt>100dvh</dt><dd class="rf-mono" data-v="dvh">\u2026</dd></div><div><dt>Window now</dt><dd class="rf-mono" data-v="win">\u2026</dd></div></dl>
      <p class="rf-dim rf-small" data-v="say">Measured live on this screen. Scroll on a phone and watch them split.</p>
      <i class="rf-probe" data-p="vh" style="height:100vh"></i><i class="rf-probe" data-p="dvh" style="height:100dvh"></i></div>`;
    case 'mul': return `<div class="rf-d rf-mul is-mul">
      <div class="rf-pair">
        <figure><div class="rf-mt rf-mt-g"><img src="i/x-engravings.webp" alt="Sheet of engravings from my ACM Connect file: a violin, a pocket watch, a key, an hourglass and more" width="1024" height="821" loading="lazy" decoding="async"></div><figcaption>Light grey tile</figcaption></figure>
        <figure><div class="rf-mt rf-mt-p"><img src="i/x-engravings.webp" alt="" width="1024" height="821" loading="lazy" decoding="async"></div><figcaption>Riso pink tile</figcaption></figure>
      </div>
      <div class="rf-row2"><button type="button" class="rf-btn" data-rf="mul" aria-pressed="true">Multiply</button><code class="rf-mono rf-dim rf-code">mix-blend-mode: multiply</code></div></div>`;
  }
  return '';
}

export function notesHTML() {
  const name = 'Vaidant Tyagi';
  return `<div class="rf-wrap">
  <header class="rf-head">
    ${riso('h1', 'How it\u2019s made')}
    <p class="rf-lede">I gave myself a short list of rules for this page. Each one is below and running, so you can push on it instead of taking my word for it.</p>
    <div class="rf-tools"><button type="button" class="rf-btn rf-gridbtn" data-rf="grid" aria-pressed="false"><span class="rf-gl">Show the grid</span><kbd>G</kbd></button></div>
  </header>

  <section class="rf-sec" aria-labelledby="rf-h-col">
    ${riso('h2', 'Colour', 'rf-h-col')}
    <div class="rf-body">
      <p class="rf-p1">Every colour on the page is a token written in OKLCH. This list reads the site-wide ones straight from the stylesheet, so it can\u2019t drift from what you see on the dark tabs. Tap one to copy it.</p>
      <ul class="rf-sws" data-rf-sw>${swatchesHTML()}</ul>
      <div class="rf-grad">
        <div class="rf-seg" role="group" aria-label="Gradient colours">${PAIRS.map((p, i) => `<button type="button" class="rf-btn" data-rf="pair" data-i="${i}" aria-pressed="${i === 0}">${esc(p[0])}</button>`).join('')}</div>
        <div class="rf-strip" data-g="srgb"><span class="rf-mono">sRGB</span></div>
        <div class="rf-strip" data-g="oklch"><span class="rf-mono">in oklch</span></div>
        <code class="rf-mono rf-dim rf-code" data-out="grad"></code>
      </div>
      <div class="rf-wc">
        <h3>Warm page, cool accent</h3>
        <p class="rf-p1">I took this rule from a <a href="https://www.instagram.com/reel/DfzqwB3y0vS/" target="_blank" rel="noopener">reel by @charles.unemployed</a>: a warm page takes a cool accent, and a cool page takes a warm one. Three tabs are painted with it. Each band below is that tab\u2019s page, type and accent, read from its stylesheet.</p>
        <ul class="rf-wcs">${SCHEMES.map(schemeHTML).join('')}</ul>
      </div>
    </div>
  </section>

  <section class="rf-sec" aria-labelledby="rf-h-type">
    ${riso('h2', 'Type', 'rf-h-type')}
    <div class="rf-body">
      <p class="rf-p1">One family, Archivo by Omnibus-Type, with two axes. Width runs from 62 to 125 and weight from 100 to 900. Condensed for headings, wide for small labels.</p>
      <p class="rf-spec" translate="no" style="--w:88;--g:650">${name}</p>
      <div class="rf-ctl">
        <label class="rf-sl"><span>Width</span><input type="range" min="62" max="125" step="1" value="88" data-rf="w"><output class="rf-mono">88</output></label>
        <label class="rf-sl"><span>Weight</span><input type="range" min="100" max="900" step="1" value="650" data-rf="g"><output class="rf-mono">650</output></label>
      </div>
      <dl class="rf-insp" aria-label="Inspect">
        <div><dt>Font</dt><dd class="rf-mono">Archivo</dd></div>
        <div><dt>Weight</dt><dd class="rf-mono" data-i="g">650</dd></div>
        <div><dt>Width</dt><dd class="rf-mono" data-i="w">88</dd></div>
        <div><dt>Size</dt><dd class="rf-mono" data-i="size">\u2026</dd></div>
        <div><dt>Line height</dt><dd class="rf-mono" data-i="lh">\u2026</dd></div>
        <div><dt>Letter spacing</dt><dd class="rf-mono" data-i="ls">\u2026</dd></div>
      </dl>
      <ul class="rf-wf" aria-label="Width waterfall">${[62, 75, 88, 100, 112, 125].map(w => `<li><span class="rf-wft" style="--w:${w}" translate="no">Vaidant</span><code class="rf-mono rf-dim">wdth ${w}</code></li>`).join('')}</ul>
    </div>
  </section>

  <section class="rf-sec" aria-labelledby="rf-h-rules">
    ${riso('h2', 'Rules', 'rf-h-rules')}
    <div class="rf-body">
      <p class="rf-p1">Ten rules I follow in every interface I build. Each comes with a small working copy.</p>
      <ul class="rf-rules">${RULES.map(r => `<li class="rf-rule" data-rule="${r.id}"><div class="rf-rt"><h3>${esc(r.n)}</h3><p>${esc(r.t)}</p></div>${ruleDemo(r.id)}</li>`).join('')}</ul>
    </div>
  </section>

  <section class="rf-sec" aria-labelledby="rf-h-mo">
    ${riso('h2', 'Motion', 'rf-h-mo')}
    <div class="rf-body">
      <p class="rf-p1">Principles from two reels I keep going back to, and where each one happens on this page.</p>
      <ul class="rf-prs">${PRINCIPLES.map(p => `<li><h3>${esc(p.n)}</h3><p>${esc(p.t)}</p>${go('See it on ' + PLACE[p.go], p.go)}</li>`).join('')}</ul>
    </div>
  </section>

  <section class="rf-sec" aria-labelledby="rf-h-ht">
    ${riso('h2', 'Halftone', 'rf-h-ht')}
    <div class="rf-body rf-htb">
      <div class="rf-ht"><canvas width="511" height="747" role="img" aria-label="My portrait drawn as pink and blue halftone dots"></canvas></div>
      <div class="rf-htt">
        <p class="rf-p1">My portrait, redrawn as two screens of dots. Pink is set at 15 degrees and blue at 75, printed slightly out of line the way a riso would. Move over it and the dots swell where you point.</p>
        <label class="rf-sl"><span>Dot pitch</span><input type="range" min="4" max="14" step="0.5" value="7" data-rf="pitch"><output class="rf-mono">7px</output></label>
      </div>
    </div>
  </section>
  </div>`;
}

function initNotes(el) {
  const $ = s => el.querySelector(s), $$ = s => [...el.querySelectorAll(s)];
  syncGridButtons();
  const supOk = typeof CSS !== 'undefined' && CSS.supports?.('background-image', 'linear-gradient(90deg in oklch, red, blue)');

  // gradient pairs
  const setPair = i => {
    const [, a, b] = PAIRS[i];
    $('[data-g="srgb"]').style.backgroundImage = `linear-gradient(90deg, var(${a}), var(${b}))`;
    $('[data-g="oklch"]').style.backgroundImage = `linear-gradient(90deg in oklch, var(${a}), var(${b}))`;
    $('[data-out="grad"]').textContent = supOk ? `linear-gradient(90deg in oklch, var(${a}), var(${b}))` : 'This browser can\u2019t blend in oklch yet, so both strips look the same here.';
    $$('[data-rf="pair"]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.i === i)));
  };
  setPair(0);

  // warm page, cool accent: bands follow the tabs' stylesheets
  $$('.rf-wcb').forEach(b => {
    const c = SCHEMES.find(x => x.id === b.dataset.tab); if (!c) return;
    const v = { bg: tabVar(c.id, '--bg') || c.bg, fg: tabVar(c.id, '--fg') || c.fg, acc: tabVar(c.id, '--acc') || c.acc };
    b.style.setProperty('--bg', v.bg); b.style.setProperty('--fg', v.fg); b.style.setProperty('--acc', v.acc);
    const out = { Page: v.bg, Type: v.fg, Accent: v.acc };
    b.querySelectorAll('[data-wc]').forEach(d => { const x = out[d.dataset.wc]; d.textContent = `${x} ${oklchToHex(x)}`.trim(); });
  });

  // type specimen
  const spec = $('.rf-spec');
  const inspect = () => {
    const cs = getComputedStyle(spec), fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight), ls = parseFloat(cs.letterSpacing) || 0;
    $('[data-i="size"]').textContent = Math.round(fs) + 'px';
    $('[data-i="lh"]').textContent = isFinite(lh) ? `${Math.round(lh)}px, ${(lh / fs).toFixed(2)}` : 'auto';
    $('[data-i="ls"]').textContent = `${(ls / fs * 100).toFixed(1)}%, ${ls.toFixed(1)}px`;
  };
  inspect();

  // rule demos
  const ramp = h => {
    $('[data-r="ok"]').innerHTML = Array.from({ length: 9 }, (_, i) => `<i style="background:oklch(${(0.3 + i * 0.08).toFixed(2)} 0.11 ${h})"></i>`).join('');
    $('[data-r="hsl"]').innerHTML = Array.from({ length: 9 }, (_, i) => `<i style="background:hsl(${h} 70% ${12 + i * 10}%)"></i>`).join('');
  };
  ramp(262);
  const grad2 = h => {
    const b = `oklch(0.82 0.15 ${h})`;
    $('[data-g2="srgb"]').style.backgroundImage = `linear-gradient(90deg, var(--blue), ${b})`;
    $('[data-g2="oklch"]').style.backgroundImage = `linear-gradient(90deg in oklch, var(--blue), ${b})`;
  };
  grad2(95);
  const strokeFor = g => +(0.9 + (g - 100) / 800 * 1.9).toFixed(2);
  const stroke = g => {
    $('.rf-stroke').style.setProperty('--wg', g);
    const sw = strokeFor(g);
    $('[data-sw="match"] svg').setAttribute('stroke-width', sw);
    $('[data-sw="fixed"] svg').setAttribute('stroke-width', 1.5);
    $('[data-out="sw"]').textContent = 'stroke ' + sw;
  };
  stroke(500);
  const nest = p => {
    $('.rf-nest').style.setProperty('--p', p + 'px');
    $('[data-out="nest"]').textContent = `outer 24, padding ${p}, inner ${Math.max(0, 24 - p)}`;
  };

  el.addEventListener('input', e => {
    const t = e.target, k = t.dataset?.rf; if (!k) return;
    const v = +t.value, out = t.parentElement.querySelector('output');
    if (k === 'w' || k === 'g') { spec.style.setProperty('--' + k, v); $(`[data-i="${k}"]`).textContent = v; if (out) out.textContent = v; inspect(); return; }
    if (k === 'pad') { nest(v); if (out) out.textContent = v + 'px'; }
    if (k === 'hue') { ramp(v); if (out) out.textContent = v; }
    if (k === 'hue2') { grad2(v); if (out) out.textContent = v; }
    if (k === 'wg') { stroke(v); if (out) out.textContent = v; }
    if (k === 'pitch') { HT.pitch = v; HT.draw(); if (out) out.textContent = v + 'px'; }
  });

  let swapT = 0;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-rf]'); if (!b || !el.contains(b)) return;
    const k = b.dataset.rf;
    if (k === 'grid') toggleGrid(b);
    else if (k === 'copy') APP?.copy?.(b.dataset.v, 'Copied ' + b.dataset.v);
    else if (k === 'pair') setPair(+b.dataset.i);
    else if (k === 'mask' || k === 'mul' || k === 'slow') {
      const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on));
      if (k === 'mask') $('.rf-rail').classList.toggle('is-mask', on);
      if (k === 'mul') $('.rf-mul').classList.toggle('is-mul', on);
      if (k === 'slow') $('.rf-swapd').classList.toggle('is-slow', on);
    } else if (k === 'swap') {
      const was = b.hasAttribute('data-on');
      if (!was) APP?.copy?.('oklch(0.72 0.17 2)', 'Copied the pink');
      b.toggleAttribute('data-on', !was);
      b.querySelector('.rf-swl').textContent = was ? 'Copy the pink' : 'Copied';
      clearTimeout(swapT);
      if (!was) swapT = setTimeout(() => { b.removeAttribute('data-on'); b.querySelector('.rf-swl').textContent = 'Copy the pink'; }, $('.rf-swapd').classList.contains('is-slow') ? 4000 : 1600);
    }
  });

  // 100vh vs 100dvh, live
  const measure = () => {
    const vh = Math.round($('[data-p="vh"]').getBoundingClientRect().height), dvh = Math.round($('[data-p="dvh"]').getBoundingClientRect().height);
    $('[data-v="vh"]').textContent = vh + 'px'; $('[data-v="dvh"]').textContent = dvh + 'px'; $('[data-v="win"]').textContent = Math.round(innerHeight) + 'px';
    $('[data-v="say"]').textContent = vh === dvh
      ? 'Measured live on this screen, where both match. On a phone, scroll so the address bar moves and they split.'
      : `Measured live: a 100vh screen here would hide ${Math.abs(vh - dvh)}px under the browser bar.`;
  };
  measure();
  let rT = 0;
  const onResize = () => { cancelAnimationFrame(rT); rT = requestAnimationFrame(() => { if (!el.hidden) { measure(); inspect(); } }); };
  addEventListener('resize', onResize);
  W.visualViewport?.addEventListener('resize', onResize);

  // halftone
  const HT = halftone($('.rf-ht canvas'));
  return { measure, inspect, HT };
}

function halftone(cv) {
  const ctx = cv.getContext('2d');
  const tok = n => { const p = parseOklch(cssVar(n)); return p ? `rgb(${oklchToRgb(p[0], p[1], p[2]).join(' ')})` : null; };
  const st = { pitch: 7, map: null, px: null, py: null, raf: 0, draw };
  let dpr = 1, Wc = 0, Hc = 0;
  const im = new Image(); im.decoding = 'async'; im.src = 'i/x-face-c.webp';
  im.onload = () => {
    const sw = 170, sh = Math.round(170 * im.naturalHeight / im.naturalWidth);
    const off = document.createElement('canvas'); off.width = sw; off.height = sh;
    const o = off.getContext('2d'); o.drawImage(im, 0, 0, sw, sh);
    try { st.map = sepMap(o.getImageData(0, 0, sw, sh).data, sw, sh); } catch { return; }
    size(); draw();
  };
  function size() {
    const r = cv.getBoundingClientRect(); if (!r.width) return false;
    const coarse = matchMedia('(pointer: coarse)').matches || innerWidth <= 900;
    dpr = Math.min(W.devicePixelRatio || 1, coarse ? 1.5 : 2);
    Wc = Math.round(r.width * dpr); Hc = Math.round(r.width * 747 / 511 * dpr);
    if (cv.width !== Wc || cv.height !== Hc) { cv.width = Wc; cv.height = Hc; }
    return true;
  }
  function draw() {
    if (!st.map) return;
    cancelAnimationFrame(st.raf);
    st.raf = requestAnimationFrame(() => {
      if (!Wc && !size()) return;
      drawHalftone(ctx, st.map, { W: Wc, H: Hc, cell: st.pitch * dpr, px: st.px, py: st.py, sigma: 64 * dpr, gain: 1.1,
        bg: tok('--bg') || 'rgb(14 14 17)', inkP: tok('--pink') || 'rgb(254 92 137)', inkB: tok('--blue') || 'rgb(82 120 255)', mis: 1.6 * dpr });
    });
  }
  const at = e => { const r = cv.getBoundingClientRect(); st.px = (e.clientX - r.left) * dpr; st.py = (e.clientY - r.top) * dpr; draw(); };
  cv.addEventListener('pointermove', at);
  cv.addEventListener('pointerdown', at);
  cv.addEventListener('pointerleave', () => { st.px = st.py = null; draw(); });
  cv.addEventListener('pointercancel', () => { st.px = st.py = null; draw(); });
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => { if (size()) draw(); }).observe(cv);
  return st;
}

/* ------------------------------------------------------------------- Refs */

function rowHTML(r) {
  const name = r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.n)}</a>` : esc(r.n);
  const links = [r.url, r.url2].filter(Boolean).map((u, i) => `<a class="rf-ext" href="${esc(u)}" target="_blank" rel="noopener">${esc(short(u))}${i ? ', earlier copy' : ''}</a>`).join('');
  return `<li class="rf-row" data-kind="${r.k}">
    <h3 class="rf-nm">${name}</h3>
    <dl class="rf-meta"><div><dt>${BY_LABEL[r.k]}</dt><dd>${esc(r.by)}</dd></div>${links ? `<div><dt>Link</dt><dd>${links}</dd></div>` : ''}</dl>
    <p class="rf-tt">${esc(r.t)}</p>
    <div class="rf-used"><span class="rf-lab">Used here</span>${r.use.map(([l, rt]) => go(l, rt)).join('')}</div>
  </li>`;
}

export function refsHTML() {
  const count = k => k === 'all' ? REFS.length : REFS.filter(r => r.k === k).length;
  return `<div class="rf-wrap rf-cat">
  <header class="rf-head rf-chead">
    ${riso('h1', 'References')}
    <p class="rf-lede">What I learned from while making this page: the reels I saved, the sites they pointed to, old crafts and the tools. Each entry says where it shows up here.</p>
    <p class="rf-count"><span class="rf-roll" aria-hidden="true"></span><span class="rf-cl" data-rf-cl>entries</span><span class="vh" aria-live="polite" data-rf-live></span></p>
  </header>
  <div class="rf-filter" role="group" aria-label="Filter references">${KINDS.map(([k, l]) => `<button type="button" class="rf-fb" data-f="${k}" aria-pressed="${k === 'all'}"><span>${l}</span><span class="rf-fc">${count(k)}</span></button>`).join('')}</div>
  <div class="rf-list">${KINDS.slice(1).map(([k, l]) => `<section class="rf-grp" data-kind="${k}" aria-labelledby="rf-g-${k}">
    <h2 class="rf-gh" id="rf-g-${k}">${riso('span', l)}<span class="rf-mono rf-dim rf-gc">${count(k)}</span></h2>
    <ul class="rf-idx">${REFS.filter(r => r.k === k).map(rowHTML).join('')}</ul></section>`).join('')}</div>
  </div>`;
}

/** Rolling digits: one column of 0-9 per digit, translated to the right row. */
function roll(host, n, instant) {
  const s = String(n);
  while (host.children.length < s.length) {
    const d = document.createElement('span'); d.className = 'rf-dg';
    d.innerHTML = '<span>' + Array.from({ length: 10 }, (_, i) => `<b>${i}</b>`).join('') + '</span>';
    host.append(d);
  }
  while (host.children.length > s.length) host.lastElementChild.remove();
  [...host.children].forEach((d, i) => {
    const col = d.firstElementChild;
    if (instant) col.style.transition = 'none';
    col.style.translate = `0 ${-Number(s[i]) * 10}%`;
    if (instant) { void col.offsetWidth; col.style.transition = ''; }
  });
}

function initRefs(el) {
  const list = el.querySelector('.rf-list'), rollEl = el.querySelector('.rf-roll'), live = el.querySelector('[data-rf-live]'), cl = el.querySelector('[data-rf-cl]');
  let cur = 'all', anim = null, tok = 0;
  roll(rollEl, REFS.length, true);
  const apply = f => {
    el.querySelectorAll('.rf-grp').forEach(g => { g.hidden = f !== 'all' && g.dataset.kind !== f; });
    const n = f === 'all' ? REFS.length : REFS.filter(r => r.k === f).length;
    roll(rollEl, n);
    cl.textContent = n === 1 ? 'entry' : 'entries';
    live.textContent = `${n} ${n === 1 ? 'entry' : 'entries'}`;
  };
  el.querySelector('.rf-filter').addEventListener('click', e => {
    const b = e.target.closest('.rf-fb'); if (!b) return;
    const f = b.dataset.f; if (f === cur) return;
    cur = f;
    el.querySelectorAll('.rf-fb').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const my = ++tok;
    const bar = el.querySelector('.rf-filter');
    const keep = () => { if (el.scrollTop > bar.offsetTop) el.scrollTop = bar.offsetTop - 1; };
    if (RM.matches || typeof list.animate !== 'function') { apply(f); keep(); return; }
    anim?.cancel();
    anim = list.animate([{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(4px)' }], { duration: 110, easing: 'ease-in', fill: 'forwards' });
    anim.finished.then(() => {
      if (my !== tok) return;
      apply(f); keep();
      anim.cancel();
      anim = list.animate([{ opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0px)' }], { duration: 170, easing: 'cubic-bezier(.2,.7,.1,1)' });
    }).catch(() => {});
  });
}

/* --------------------------------------------------------------- register */

// The footer goes straight into the tab, after everything else, so card.css's `.tab > .cf` rule
// runs it the full width of the tab (cancelling the tab's side padding and safe areas) and down under the dock.
function mountFoot(el) {
  if (!el) return;
  const has = () => [...el.children].some(c => c.classList?.contains('cf'));
  if (has()) return;
  import('./card.js').then(m => { if (!has()) m.mountFooter?.(el); }).catch(() => {});
}

const made = { notes: null, refs: null };
if (APP?.on) {
  APP.on('/notes', {
    enter(el) {
      if (!made.notes) { el.innerHTML = notesHTML(); made.notes = initNotes(el); mountFoot(el); }
      else { made.notes.measure(); made.notes.inspect(); made.notes.HT.draw(); syncGridButtons(); }
    },
    leave() {},
  });
  APP.on('/refs', {
    enter(el) {
      if (!made.refs) { el.innerHTML = refsHTML(); initRefs(el); mountFoot(el); made.refs = true; }
    },
    leave() {},
  });
}
