// Work route: #work is the index of the eight projects, #work-<id> is one case study.
// Both live in this module so the index card can grow into the case header (GSAP Flip) and back.
import { html, ensureCss } from '../core.js';
import { byId } from './work/util.js';
import { WorkIndex } from './work/index.js';
import { WorkCase } from './work/case.js';

ensureCss('work.css');

export default function Route({ param }) {
  const id = param && byId(param) ? param : null;
  return id ? html`<${WorkCase} key=${id} id=${id} />` : html`<${WorkIndex} key="index" />`;
}
