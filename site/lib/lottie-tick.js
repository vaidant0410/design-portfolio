// A tick drawn by Lottie (used in toasts and by CopyButton when a copy works). Colour --ok in OKLCH.
import { html } from '../core.js';
import { LottieView, oklchToRgb, comp, layer, group, path, stroke, trim } from './lottie-player.js';

const OK = oklchToRgb(0.78, 0.15, 150);
export const tickData = (w = 2) => () => comp('tick', 24, 24, 24, [
  layer(1, 'tick', [group('tick', [path([[5, 12.6], [9.4, 17], [19, 7.4]]), stroke(OK, w), trim(2, 18)])], 24),
]);
export const Tick = ({ size = 16, weight = 2 }) => html`<${LottieView} data=${tickData(weight)} className="lottie-tick" style=${{ width: size, height: size }} />`;
