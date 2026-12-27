// The stamp: his two-ink portrait (i/portrait.webp) with a frame and perforated edges.
const CREAM = 'rgb(236 228 208)', RED = 'rgb(168 74 50)', SW = 320, SH = 396, EDGE = 22;

export function drawStamp(c, im) {
  const g = c.getContext('2d'), w = SW - EDGE * 2, h = SH - EDGE * 2;
  c.width = SW; c.height = SH;
  g.fillStyle = CREAM; g.fillRect(0, 0, SW, SH);
  if (im) { const sw = im.naturalWidth * 0.86, sh = sw * h / w; g.imageSmoothingQuality = 'high'; g.drawImage(im, im.naturalWidth * 0.07, im.naturalHeight * 0.02, sw, sh, EDGE, EDGE, w, h); } // head and shoulders
  g.strokeStyle = RED; g.lineWidth = 3; g.strokeRect(EDGE - 6, EDGE - 6, w + 12, h + 12);
  // perforations bitten out of the four edges, evenly spaced corner to corner
  g.globalCompositeOperation = 'destination-out';
  const bite = (x, y) => { g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.fill(); };
  const nx = Math.round(SW / 27), ny = Math.round(SH / 27);
  for (let i = 0; i <= nx; i++) { bite(i * SW / nx, 0); bite(i * SW / nx, SH); }
  for (let i = 1; i < ny; i++) { bite(0, i * SH / ny); bite(SW, i * SH / ny); }
  g.globalCompositeOperation = 'source-over';
}
