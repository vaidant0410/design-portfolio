// Work route: #work is the contents page, #work-<id> is one project. One 3D book (work/book.js) lies under both: it
// turns to the project you point at, and stays open there as the header when you go in.
import { html, useState, ensureCss } from '../core.js';
import { byId, SCENES } from './work/util.js';
import { Book } from './work/book.js';
import { Motes } from '../lib/motes.js';
import { WorkIndex } from './work/index.js';
import { WorkCase } from './work/case.js';

ensureCss('work.css');

export default function Route({ param }) {
  const id = param && byId(param) ? param : null;
  const [hot, setHot] = useState(id || SCENES[0].id);
  if (id && id !== hot) setHot(id); // back on the contents page, the book is still open where you were
  return html`<div className=${'r-work ' + (id ? 'is-case' : 'is-index')}>
    <${Book} id=${id} hot=${hot} />
    ${!id && html`<div className="air wk-toc-air"><${Motes} kind=${hot} amount=${0.8} /></div>`}
    ${id ? html`<${WorkCase} key=${id} id=${id} />` : html`<${WorkIndex} hot=${hot} setHot=${setHot} />`}
  </div>`;
}
