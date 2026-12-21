// Gradient fields for Notes and References. Uses lib/gradient.js (the WebGL2 engine) and lib/gradients.js
// (the presets) when they load; otherwise paints the same colours as a CSS gradient blended in oklch.
import { html } from '../../core.js';
import { hexToOklch } from './color.js';

const [ge, gp] = await Promise.allSettled([import('../../lib/gradient.js'), import('../../lib/gradients.js')]);
const ENGINE = ge.status === 'fulfilled' ? ge.value : {};
const LIB = gp.status === 'fulfilled' ? gp.value : {};

// Our own two page gradients, used when the preset library has no entry for them.
// Notes: sand page, cobalt accent. References: bottle green page, vermilion accent.
const OWN = {
  notes: { kind: 'silk', colors: ['oklch(0.2 0.08 264)', 'oklch(0.36 0.17 262)', 'oklch(0.55 0.17 258)', 'oklch(0.8 0.07 66)', 'oklch(0.7 0.16 42)'] },
  refs: { kind: 'columns', colors: ['oklch(0.17 0.035 174)', 'oklch(0.3 0.05 172)', 'oklch(0.48 0.08 168)', 'oklch(0.72 0.175 36)', 'oklch(0.92 0.04 73)'] },
};
// The getgradients.com presets from SPEC, for when lib/gradients.js is missing.
const hex = (kind, list, extra) => ({ kind, colors: list.map(hexToOklch), ...extra });
const SPEC_PRESETS = {
  violetSheets: hex('silk', ['#1A0B3D', '#33176E', '#5A2FB0', '#8A62E0', '#B9A0F2', '#E0D4FB', '#F6F1FF']),
  moltenGlass: hex('columns', ['#14030A', '#6B0F1A', '#E2342D', '#FF8A3D', '#FFE0B0']),
  auroraSilk: hex('warp', ['#040611', '#0C2847', '#0F7D88', '#6FE3C6', '#EFE0FF']),
  indigoHero: hex('silk', ['#04030C', '#140F3D', '#3A2B8F', '#8F7CF0', '#E6E0FF']),
  ditherEmber: hex('bezier', ['#FFE14D', '#FF8A00', '#A8170A', '#3D0505', '#100202']),
};

export const PRESETS = LIB.PRESETS && Object.keys(LIB.PRESETS).length ? LIB.PRESETS : { ...SPEC_PRESETS, ...OWN };
export const HAS_ENGINE = typeof ENGINE.Gradient === 'function';
export const HAS_PRESETS = !!LIB.PRESETS;

const KIND_NAME = { silk: 'Silk', warp: 'Domain warping', mesh: 'Mesh grid', bezier: 'Soft bezier', columns: 'Fluted columns', aurora: 'Aurora', dither: 'Ordered dither', nebula: 'Nebula' };
// [{ id, name, kind, generator, group }] for the gallery; from lib/gradients.js when it has the list.
export const LIST = Array.isArray(LIB.GRADIENT_LIST) && LIB.GRADIENT_LIST.length ? LIB.GRADIENT_LIST
  : Object.entries(PRESETS).map(([id, p]) => ({ id, name: presetName(id, p), kind: p.kind, generator: KIND_NAME[p.kind] || p.kind, group: OWN[id] ? 'Route' : 'getgradients.com' }));
/** Generator name for a preset, in words ('Soft bezier'). */
export const generatorOf = key => (LIST.find(x => x.id === key)?.generator || KIND_NAME[(PRESETS[key] || OWN[key])?.kind] || 'gradient').toLowerCase();

/** Readable name for a preset key: 'moltenGlass' -> 'Molten Glass', 'ocsd' -> 'ocsd'. */
export function presetName(key, p) {
  if (p?.name) return p.name;
  if (p?.label) return p.label;
  return key.replace(/[-_]/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());
}

/** CSS for a preset: the engine's own gradientCss when it has one, else a linear gradient in oklch. */
export function cssFor(key) {
  try { const s = ENGINE.gradientCss?.(key); if (s) return s; } catch {}
  const p = PRESETS[key] || OWN[key]; if (!p?.colors) return '';
  return `linear-gradient(135deg in oklch, ${p.colors.join(', ')})`;
}

/**
 * A gradient that fills its (position: relative) parent. When the named preset is not in the library,
 * our own colours and kind for it are passed instead.
 */
export function GradientField({ preset, className = '', style, speed = 1, grain = 0.06, interactive = false }) {
  const own = !PRESETS[preset] && OWN[preset];
  if (HAS_ENGINE) {
    const props = own ? { colors: own.colors, kind: own.kind } : { preset };
    return html`<${ENGINE.Gradient} ...${props} speed=${speed} grain=${grain} interactive=${interactive} className=${className} style=${style} />`;
  }
  const bg = own ? `linear-gradient(135deg in oklch, ${own.colors.join(', ')})` : cssFor(preset);
  return html`<div className=${'nt-gfall ' + className} style=${{ position: 'absolute', inset: 0, backgroundImage: bg, ...style }} aria-hidden="true"></div>`;
}
