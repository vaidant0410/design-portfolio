// inks.js: his portrait as a two-ink print, deep green and brick red on cream (i/portrait.webp), for the ID card.
export const IW = 511, IH = 747;

let made = null;
/** A canvas of the print, or a rejected promise if the picture is missing. */
export function inkPortrait() {
  return made ||= new Promise((ok, no) => { const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = no; im.src = 'i/portrait.webp'; }).then(im => {
    const c = document.createElement('canvas'); c.width = IW; c.height = IH; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, IW, IH); return c;
  }).catch(e => { made = null; throw e; });
}
