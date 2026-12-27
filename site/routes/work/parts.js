// Shared pieces for the project pages (routes/work/pages/<id>.js): a picture as a print on card, the words, the facts.
import { html } from '../../core.js';
import { WORKS, Img } from './util.js';

/** A print with its caption; opens full size. */
export function Piece({ k, openAt, eager = false, className = '', style, caption = true }) {
  const w = WORKS[k];
  return html`<figure className=${'wk-piece ' + className} data-k=${k} style=${{ '--ar': (w.w / w.h2).toFixed(4), ...style }}>
    <button type="button" className="wk-print" aria-label=${`Open ${w.t} full size`} onClick=${e => openAt(k, e.currentTarget)}><${Img} k=${k} eager=${eager} /></button>
    ${caption && html`<figcaption><span>${w.t}</span><span>${w.m}</span></figcaption>`}
  </figure>`;
}
/** The project in words: the first paragraph leads. */
export const Words = ({ s, text = s.text, wide, children }) => html`<div className=${'wk-words' + (wide ? ' is-wide' : '')}>${text.map((p, i) => html`<p key=${i} className=${i ? undefined : 'lead'}>${p}</p>`)}${children}</div>`;
/** A project's page of the book, as a still. */
export const Poster = ({ id, className }) => html`<span className=${className}><img src=${`i/pop/${id}.webp`} width="1440" height="900" alt="" decoding="async" loading="lazy" draggable="false" /></span>`;
export const Specs = ({ s }) => html`<dl className="wk-specs">${s.specs.map(([a, b]) => html`<div key=${a}><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>`;
