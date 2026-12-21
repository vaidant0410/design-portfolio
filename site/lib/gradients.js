// Gradient presets for <Gradient> (lib/gradient.js). Every colour is OKLCH (rule 3); the engine mixes them in OKLab.
// The first five are presets read from getgradients.com (Gr8r Studio); their sRGB hex stops were converted to
// OKLCH by hand-written maths (sRGB -> linear -> LMS -> OKLab -> LCh), source hex kept in the comments.
// The project presets use each project's own palette from data.js (DATA.scenes[].pal and .sw).
//
// Shape: { name, kind, colors: [oklch...], stops?: [0..1 per colour], params?: {...}, speed?, grain? }
// Params per kind are listed in KIND_PARAMS in lib/gradient.js.

export const PRESETS = {
  // ------------------------------------------------ from getgradients.com
  // Violet Sheets (Glass Sheets): #1A0B3D #33176E #5A2FB0 #8A62E0 #B9A0F2 #E0D4FB #F6F1FF
  violetSheets: {
    name: 'Violet Sheets', kind: 'silk', grain: 0.05,
    colors: ['oklch(0.210 0.089 290.2)', 'oklch(0.306 0.139 290.4)', 'oklch(0.440 0.190 291.9)', 'oklch(0.598 0.184 294.9)', 'oklch(0.758 0.118 297.5)', 'oklch(0.892 0.054 299.4)', 'oklch(0.966 0.019 302.2)'],
    stops: [0, 0.17, 0.33, 0.5, 0.67, 0.83, 1],
    params: { folds: 1.1, foldAngle: 58, stretch: 2.4, sheen: 0.5, lightFrom: -40, depth: 1.4, warp: 0.6, contrast: 1.3 },
  },
  // Molten Glass (Columns, 16 columns, refraction .95): #14030A #6B0F1A #E2342D #FF8A3D #FFE0B0
  moltenGlass: {
    name: 'Molten Glass', kind: 'columns', grain: 0.07,
    colors: ['oklch(0.138 0.038 353.1)', 'oklch(0.344 0.124 21.3)', 'oklch(0.598 0.211 28.0)', 'oklch(0.750 0.167 50.5)', 'oklch(0.921 0.071 78.5)'],
    params: { columns: 16, refraction: 0.95, highlight: 1, angle: -24, scale: 1 },
  },
  // Aurora Silk (Domain Warping, warp 3.4, detail 4): #040611 #0C2847 #0F7D88 #6FE3C6 #EFE0FF
  auroraSilk: {
    name: 'Aurora Silk', kind: 'warp', grain: 0.07,
    colors: ['oklch(0.126 0.027 271.2)', 'oklch(0.274 0.067 253.4)', 'oklch(0.540 0.089 206.0)', 'oklch(0.840 0.114 174.8)', 'oklch(0.928 0.044 307.3)'],
    params: { scale: 1.1, warp: 3.4, detail: 3, contrast: 1, veins: 0.3 },
  },
  // Indigo Hero (Silk, fold angle 26, folds 1.5, sheen .3, light from -112): #04030C #140F3D #3A2B8F #8F7CF0 #E6E0FF
  indigoHero: {
    name: 'Indigo Hero', kind: 'silk', grain: 0.07,
    colors: ['oklch(0.108 0.026 288.6)', 'oklch(0.210 0.084 281.2)', 'oklch(0.374 0.157 282.6)', 'oklch(0.657 0.168 288.4)', 'oklch(0.921 0.042 294.4)'],
    params: { folds: 1.5, foldAngle: 26, stretch: 1.6, sheen: 0.3, lightFrom: -112 },
  },
  // Dither Ember (Soft Bezier, symmetric, spread 2.2, dither): #FFE14D #FF8A00 #A8170A #3D0505 #100202
  ditherEmber: {
    name: 'Dither Ember', kind: 'bezier', grain: 0,
    colors: ['oklch(0.909 0.163 97.5)', 'oklch(0.747 0.180 57.4)', 'oklch(0.469 0.179 30.1)', 'oklch(0.233 0.085 27.0)', 'oklch(0.120 0.034 23.6)'],
    params: { spread: 2.2, symmetric: 1, dither: 3, levels: 9 },
  },

  // ------------------------------------------------ originals, same spirit
  cobaltSilk: {
    name: 'Cobalt Silk', kind: 'silk', grain: 0.06,
    colors: ['oklch(0.12 0.035 262)', 'oklch(0.24 0.12 262)', 'oklch(0.42 0.21 263)', 'oklch(0.66 0.17 245)', 'oklch(0.93 0.04 230)'],
    params: { folds: 1.1, foldAngle: -34, stretch: 2.2, sheen: 0.45, lightFrom: -60, depth: 1.2 },
  },
  magmaWarp: {
    name: 'Magma', kind: 'warp', grain: 0.07,
    colors: ['oklch(0.11 0.02 30)', 'oklch(0.26 0.1 25)', 'oklch(0.5 0.2 30)', 'oklch(0.7 0.19 48)', 'oklch(0.9 0.12 85)'],
    params: { scale: 1.2, warp: 4.2, detail: 5, contrast: 1.15, veins: 0.5, bias: -0.1 },
  },
  acidFlute: {
    name: 'Acid Flute', kind: 'columns', grain: 0.07,
    colors: ['oklch(0.13 0.03 160)', 'oklch(0.3 0.08 165)', 'oklch(0.55 0.15 150)', 'oklch(0.86 0.2 125)', 'oklch(0.97 0.08 110)'],
    params: { columns: 11, refraction: 1.1, highlight: 1.1, angle: 30, scale: 1.2 },
  },
  jadeAurora: {
    name: 'Jade Aurora', kind: 'aurora', grain: 0.06,
    colors: ['oklch(0.11 0.03 265)', 'oklch(0.22 0.07 250)', 'oklch(0.52 0.13 175)', 'oklch(0.84 0.17 160)', 'oklch(0.9 0.08 320)'],
    params: { bands: 3, height: 0.55, rays: 1, sway: 1, sky: 0.12 },
  },
  sunburnMesh: {
    name: 'Sunburn', kind: 'mesh', grain: 0.07,
    colors: ['oklch(0.3 0.12 20)', 'oklch(0.66 0.22 30)', 'oklch(0.62 0.24 355)', 'oklch(0.85 0.16 80)', 'oklch(0.42 0.17 15)', 'oklch(0.74 0.18 55)'],
    params: { points: 7, softness: 1, drift: 1, warp: 0.8 },
  },
  orchidNebula: {
    name: 'Orchid Nebula', kind: 'nebula', grain: 0.07,
    colors: ['oklch(0.08 0.02 300)', 'oklch(0.22 0.1 330)', 'oklch(0.48 0.2 350)', 'oklch(0.74 0.16 25)', 'oklch(0.94 0.05 60)'],
    params: { scale: 1.3, density: 1, filaments: 1, dust: 0.6 },
  },
  arcadeDither: {
    name: 'Arcade', kind: 'dither', grain: 0,
    colors: ['oklch(0.9 0.17 95)', 'oklch(0.72 0.2 45)', 'oklch(0.6 0.25 355)', 'oklch(0.38 0.2 290)', 'oklch(0.16 0.07 270)'],
    params: { pixel: 4, scale: 1, focus: 0.65 },
  },
  petrolBand: {
    name: 'Petrol Band', kind: 'bezier', grain: 0.07,
    colors: ['oklch(0.13 0.03 230)', 'oklch(0.3 0.08 215)', 'oklch(0.56 0.12 195)', 'oklch(0.86 0.15 120)', 'oklch(0.95 0.07 100)'],
    params: { spread: 1.2, symmetric: 0, curve: 1.1, angle: -12 },
  },
  steelSilk: {
    name: 'Steel Silk', kind: 'silk', grain: 0.08,
    colors: ['oklch(0.12 0.006 250)', 'oklch(0.26 0.012 250)', 'oklch(0.48 0.018 245)', 'oklch(0.78 0.012 240)', 'oklch(0.97 0.004 240)'],
    params: { folds: 2.1, foldAngle: 80, stretch: 2.6, sheen: 0.7, lightFrom: -150, depth: 1.3 },
  },

  // ------------------------------------------------ one per project, from its own palette in data.js
  // screen (reels): pal #2a1830 #0b0710 #f3a5c4 #8f6cf0
  screen: {
    name: 'Reels', kind: 'warp', grain: 0.07,
    colors: ['oklch(0.140 0.021 305.1)', 'oklch(0.244 0.051 317.3)', 'oklch(0.45 0.16 300)', 'oklch(0.630 0.190 292.3)', 'oklch(0.806 0.099 354.1)', 'oklch(0.95 0.03 350)'],
    stops: [0, 0.22, 0.45, 0.62, 0.85, 1],
    params: { scale: 1.3, warp: 3.8, detail: 4, contrast: 1, veins: 0.45 },
  },
  // c2c: night sky + blossom (sw #000000 #49290D #6A4359 #B44E75 #E38AAB, pal #3a1c2e)
  c2c: {
    name: 'Code2Create', kind: 'aurora', grain: 0.07,
    colors: ['oklch(0.08 0.01 340)', 'oklch(0.275 0.054 344.4)', 'oklch(0.435 0.062 345.1)', 'oklch(0.566 0.138 358.5)', 'oklch(0.736 0.115 356.6)', 'oklch(0.93 0.04 350)'],
    stops: [0, 0.3, 0.5, 0.68, 0.85, 1],
    params: { bands: 3, height: 0.48, rays: 1.2, sway: 1.4, sky: 0.06, strength: 1.4 },
  },
  // zod: deep sea (sw #002654 #005A7D #2395C7 #87C9E7 #D6D1C6, pal #001a3d #0a6a8f): light through water, fluted
  zod: {
    name: 'z0d1ak', kind: 'columns', grain: 0.07,
    colors: ['oklch(0.223 0.075 255.7)', 'oklch(0.275 0.094 255.9)', 'oklch(0.440 0.092 233.6)', 'oklch(0.632 0.121 233.3)', 'oklch(0.802 0.079 228.3)', 'oklch(0.862 0.016 86.4)'],
    stops: [0, 0.25, 0.5, 0.72, 0.9, 1],
    params: { columns: 8, refraction: 0.7, highlight: 0.8, angle: -90, scale: 1.1, flow: 0.8, shape: 0 },
  },
  // ocs: board-game warm (pal #1a1612 #5a5046 #e5533d #f2c14e)
  ocs: {
    name: 'OCS', kind: 'bezier', grain: 0.07,
    colors: ['oklch(0.203 0.010 67.2)', 'oklch(0.438 0.021 67.2)', 'oklch(0.635 0.185 31.2)', 'oklch(0.834 0.141 85.4)', 'oklch(0.95 0.06 90)'],
    stops: [0, 0.35, 0.62, 0.86, 1],
    params: { spread: 1.5, symmetric: 0, curve: 1.2, angle: 8 },
  },
  // ocsd: tangram orange, pink, green, yellow on maroon (sw #501E20 #FF793E #F0A3C2 #5AA635 #FFD82E)
  ocsd: {
    name: 'OCS Design', kind: 'mesh', grain: 0.06,
    colors: ['oklch(0.311 0.075 20.1)', 'oklch(0.724 0.179 42.5)', 'oklch(0.799 0.099 353.8)', 'oklch(0.311 0.075 20.1)', 'oklch(0.653 0.166 137.1)', 'oklch(0.890 0.173 94.8)'],
    params: { points: 8, softness: 0.75, drift: 1, warp: 0.9 },
  },
  // acm: stone greys (sw #22201E #555248 #979488 #C4C4B6 #DDD9C8)
  acm: {
    name: 'ACM Connect', kind: 'silk', grain: 0.08,
    colors: ['oklch(0.245 0.005 67.6)', 'oklch(0.32 0.01 80)', 'oklch(0.438 0.016 93.2)', 'oklch(0.666 0.018 95.3)', 'oklch(0.884 0.023 96.0)'],
    params: { folds: 1.2, foldAngle: -18, stretch: 2, sheen: 0.18, lightFrom: -130, depth: 0.8, contrast: 1.2 },
  },
  // dsp: dark wireframe steel (sw #000000 #27201C #334349 #6F8197 #CECFCF)
  dsp: {
    name: 'DSP', kind: 'nebula', grain: 0.08,
    colors: ['oklch(0.06 0.004 243)', 'oklch(0.18 0.012 230)', 'oklch(0.341 0.024 226.6)', 'oklch(0.597 0.040 253.6)', 'oklch(0.854 0.010 230)'],
    stops: [0, 0.2, 0.45, 0.75, 1],
    params: { scale: 1.1, density: 1.25, filaments: 1.5, dust: 0.45 },
  },
  // logs: e-reader greys and greens (sw #172119 #414141 #80716A #B5ADA7 #FFFFFF), dithered like e-ink
  logs: {
    name: 'LOGS', kind: 'dither', grain: 0,
    colors: ['oklch(0.86 0.008 100)', 'oklch(0.753 0.013 59.5)', 'oklch(0.56 0.022 46.6)', 'oklch(0.307 0.028 156.9)', 'oklch(0.235 0.021 150.6)', 'oklch(0.143 0.010 153.5)'],
    params: { pixel: 3, scale: 0.8, focus: 0.85, levels: 11 },
  },

  // ------------------------------------------------ routes
  home: {
    name: 'Home', kind: 'silk', grain: 0.07,
    colors: ['oklch(0.1 0.03 275)', 'oklch(0.2 0.1 285)', 'oklch(0.38 0.19 300)', 'oklch(0.64 0.2 345)', 'oklch(0.86 0.12 40)', 'oklch(0.96 0.04 80)'],
    stops: [0, 0.2, 0.42, 0.68, 0.88, 1],
    params: { folds: 1.3, foldAngle: 34, stretch: 1.8, sheen: 0.35, lightFrom: -120 },
  },
  about: {
    name: 'About', kind: 'mesh', grain: 0.07,
    colors: ['oklch(0.18 0.07 265)', 'oklch(0.52 0.22 262)', 'oklch(0.7 0.17 25)', 'oklch(0.24 0.1 285)', 'oklch(0.86 0.12 70)', 'oklch(0.4 0.2 300)'],
    params: { points: 7, softness: 0.8, drift: 1, warp: 0.8 },
  },
  contact: {
    name: 'Contact', kind: 'silk', grain: 0.07,
    colors: ['oklch(0.12 0.03 260)', 'oklch(0.22 0.08 260)', 'oklch(0.36 0.12 258)', 'oklch(0.68 0.15 78)', 'oklch(0.84 0.165 84)', 'oklch(0.96 0.07 95)'],
    stops: [0, 0.22, 0.5, 0.68, 0.86, 1],
    params: { folds: 1.25, foldAngle: -24, stretch: 1.9, sheen: 0.55, lightFrom: -70 },
  },
  notes: {
    name: 'Notes', kind: 'bezier', grain: 0.07,
    colors: ['oklch(0.92 0.09 200)', 'oklch(0.66 0.15 240)', 'oklch(0.4 0.17 265)', 'oklch(0.2 0.08 270)', 'oklch(0.11 0.03 270)'],
    params: { spread: 1.8, symmetric: 1, curve: 0.9, angle: -18 },
  },
  refs: {
    name: 'References', kind: 'columns', grain: 0.07,
    colors: ['oklch(0.12 0.04 300)', 'oklch(0.3 0.13 320)', 'oklch(0.55 0.22 350)', 'oklch(0.75 0.16 40)', 'oklch(0.93 0.07 90)'],
    params: { columns: 22, refraction: 1, highlight: 0.9, angle: 12, scale: 1.3 },
  },
};

const GROUP = { violetSheets: 'getgradients.com', moltenGlass: 'getgradients.com', auroraSilk: 'getgradients.com', indigoHero: 'getgradients.com', ditherEmber: 'getgradients.com', screen: 'Project', c2c: 'Project', zod: 'Project', ocs: 'Project', ocsd: 'Project', acm: 'Project', dsp: 'Project', logs: 'Project', home: 'Route', about: 'Route', contact: 'Route', notes: 'Route', refs: 'Route' };
const KIND_NAME = { silk: 'Silk', warp: 'Domain warping', mesh: 'Mesh grid', bezier: 'Soft bezier', columns: 'Fluted columns', aurora: 'Aurora', dither: 'Ordered dither', nebula: 'Nebula' };

// For the Notes gallery: [{ id, name, kind, generator, group, colors }]
export const GRADIENT_LIST = Object.entries(PRESETS).map(([id, p]) => ({
  id, name: p.name, kind: p.kind, generator: KIND_NAME[p.kind] + (p.params?.dither ? ' + dither' : ''), group: GROUP[id] || 'Original', colors: p.colors,
}));
