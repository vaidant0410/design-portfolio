// The seven tangram pieces and the figures they form in the OCS Design case's 3D figure.
// Plain data and maths, no imports. Units: the classic square is 4 x 4, y points up.
// Piece order and colours match TANGRAM in worlds.js: two large triangles, the medium triangle,
// a small triangle, the square, the other small triangle, the parallelogram.
const R2 = Math.SQRT2;

// Each piece in its own frame, counter-clockwise. Triangles: right angle first, legs on +x and +y.
export const PIECES = [
  { kind: 'lt', c: '#FF793E', v: [[0, 0], [2 * R2, 0], [0, 2 * R2]] },
  { kind: 'lt', c: '#F0A3C2', v: [[0, 0], [2 * R2, 0], [0, 2 * R2]] },
  { kind: 'mt', c: '#F0A3C2', v: [[0, 0], [2, 0], [0, 2]] },
  { kind: 'st', c: '#FFD82E', v: [[0, 0], [R2, 0], [0, R2]] },
  { kind: 'sq', c: '#5AA635', v: [[0, 0], [R2, 0], [R2, R2], [0, R2]] },
  { kind: 'st', c: '#FFD82E', v: [[0, 0], [R2, 0], [0, R2]] },
  { kind: 'pg', c: '#FF793E', v: [[0, 0], [2, 0], [3, 1], [1, 1]] },
];
export const EDGE = '#501E20'; // the dark of his Design-domain palette, on every piece's sides

/**
 * Figures, each piece given by where its corners land (same corner order as PIECES; a triangle
 * may list its two legs either way round, a clockwise parallelogram is the piece turned over).
 * tilt turns the whole figure in its plane (degrees).
 */
export const FIGURES = [
  // the video camera from his "Areas of interest" frame, piece for piece (R = root 2)
  { name: 'Video camera', tilt: 0, v: [
    [[2 * R2, 0], [2 * R2, 2 * R2], [0, 0]],                             // body, lower right
    [[0, 2 * R2], [0, 0], [2 * R2, 2 * R2]],                             // body, upper left
    [[2 * R2, 2 * R2 - 1.05], [3 * R2, 3 * R2 - 1.05], [3 * R2, R2 - 1.05]],   // lens
    [[R2 / 2, 3 * R2], [R2 / 2, 2 * R2], [3 * R2 / 2, 3 * R2]],          // reel
    [[-R2, R2 / 2], [0, R2 / 2], [0, 3 * R2 / 2], [-R2, 3 * R2 / 2]],    // viewfinder
    [[3 * R2 / 2, 2 * R2], [3 * R2 / 2, 3 * R2], [R2 / 2, 2 * R2]],      // reel
    [[2 * R2, 2 * R2 - 1.05], [3 * R2, R2 - 1.05], [3 * R2, -1.05], [2 * R2, R2 - 1.05]],  // lens hood
  ] },
  { name: 'Sailboat', tilt: 0, v: [
    [[5 * R2 / 2, R2], [9 * R2 / 2, R2], [5 * R2 / 2, 3 * R2]],          // sail
    [[5 * R2 / 2, 3 * R2 / 2], [5 * R2 / 2, 7 * R2 / 2], [R2 / 2, 3 * R2 / 2]],      // sail
    [[3 * R2, 0], [4 * R2, R2], [2 * R2, R2]],                            // hull
    [[R2, R2], [0, R2], [R2, 0]],
    [[R2, 0], [2 * R2, 0], [2 * R2, R2], [R2, R2]],
    [[2 * R2, 0], [3 * R2, 0], [2 * R2, R2]],
    [[5 * R2, R2], [4 * R2, 0], [3 * R2, 0], [4 * R2, R2]],
  ] },
  { name: 'Cat', tilt: 0, v: [
    [[2, 2], [0, 4], [0, 0]],            // chest
    [[2, 2], [0, 0], [4, 0]],            // body
    [[4, 2], [2, 2], [4, 0]],            // haunch
    [[1, 5], [0, 6], [0, 4]],            // ear
    [[0, 4], [1, 3], [2, 4], [1, 5]],    // head
    [[1, 5], [2, 4], [2, 6]],            // ear
    [[4, 0], [4 + R2, R2], [4 + R2, 2 * R2], [4, R2]], // tail
  ] },
  { name: 'Square', tilt: 0, v: [
    [[2, 2], [4, 4], [0, 4]],
    [[2, 2], [0, 4], [0, 0]],
    [[4, 0], [4, 2], [2, 0]],
    [[2, 2], [1, 1], [3, 1]],
    [[2, 2], [3, 1], [4, 2], [3, 3]],
    [[3, 3], [4, 2], [4, 4]],
    [[0, 0], [2, 0], [3, 1], [1, 1]],
  ] },
];

const mean = vs => vs.reduce((a, p) => [a[0] + p[0] / vs.length, a[1] + p[1] / vs.length], [0, 0]);
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

/** Local centre of each piece (its geometry is built around this point). */
export const centreOf = i => mean(PIECES[i].v);

/**
 * A figure as one pose per piece: { x, y, a (radians, in plane), f (0 or 1: turned over) },
 * centred on the figure's bounding box, plus its size. err is the largest corner mismatch (for checks).
 */
export function solve(fig) {
  const t = (fig.tilt || 0) * Math.PI / 180, ct = Math.cos(t), st = Math.sin(t);
  let err = 0;
  const poses = fig.v.map((W0, i) => {
    let W = W0.map(p => [p[0] * ct - p[1] * st, p[0] * st + p[1] * ct]);
    const P = PIECES[i];
    let f = cross(W[0], W[1], W[2]) < 0 ? 1 : 0;
    if (f && P.kind !== 'pg') { W = P.kind === 'sq' ? [W[0], W[3], W[2], W[1]] : [W[0], W[2], W[1]]; f = 0; }
    const L = P.v.map(([x, y]) => [f ? -x : x, y]);
    const a = Math.atan2(W[1][1] - W[0][1], W[1][0] - W[0][0]) - Math.atan2(L[1][1] - L[0][1], L[1][0] - L[0][0]);
    const c = mean(W), lc = mean(L), ca = Math.cos(a), sa = Math.sin(a);
    L.forEach((p, k) => {
      const q = [p[0] - lc[0], p[1] - lc[1]], x = c[0] + q[0] * ca - q[1] * sa, y = c[1] + q[0] * sa + q[1] * ca;
      err = Math.max(err, Math.hypot(x - W[k][0], y - W[k][1]));
    });
    return { x: c[0], y: c[1], a, f, W };
  });
  const xs = poses.flatMap(p => p.W.map(q => q[0])), ys = poses.flatMap(p => p.W.map(q => q[1]));
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  return { name: fig.name, w: maxX - minX, h: maxY - minY, err, poses: poses.map(p => ({ x: p.x - cx, y: p.y - cy, a: p.a, f: p.f })) };
}

/* ------------------------------------------------------------------------------------------------
   Origami: every piece is one sheet of paper with a crease pattern. A main crease (the axis) runs
   through the piece and the sheet folds along it like a half-open book; secondary creases run from
   a point K on the axis out to the corners off the axis, and K sits a little proud of the sheet, so
   the paper breaks into lit and shaded facets. Folding only moves corners off the axis, so the
   facets always meet (no cracks), whatever the angle. Like real origami pieces, the coloured side
   is outside and the white side of the paper only shows inside a fold.
   ------------------------------------------------------------------------------------------------ */
export const FOLD_REST = 0.13;   // radians: the crease angle a piece keeps when it has landed
export const FOLD_MAX = 3.06;    // radians: how far it closes up in flight (nearly shut on itself)
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const onSeg = (p, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
  if (Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l > 1e-6) return false;
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (l * l);
  return t > -1e-6 && t < 1 + 1e-6;
};

/**
 * The crease pattern of piece i, laid on its outline o (centred, counter-clockwise, same corner order
 * as PIECES). Returns { p: points, axis: [i, j] (two points on the main crease), k: index of the raised
 * point, facets: [[a, b, c]] counter-clockwise, kinds: per facet [edge bc, edge ca, edge ab], 1 crease, 2 cut edge }.
 */
export function creasePattern(i, o) {
  const kind = PIECES[i].kind;
  let p, axis, k, facets;
  if (kind === 'sq') {
    // diagonals: the main crease corner to corner, the other diagonal raised at the centre
    const K = lerp2(o[0], o[2], 0.5);
    p = [o[0], o[1], o[2], o[3], K]; axis = [0, 2]; k = 4;
    facets = [[0, 1, 4], [4, 1, 2], [0, 4, 3], [4, 2, 3]];
  } else if (kind === 'pg') {
    // the short diagonal splits it into two triangles; the centre is raised
    const K = lerp2(o[1], o[3], 0.5);
    p = [o[0], o[1], o[2], o[3], K]; axis = [1, 3]; k = 4;
    facets = [[0, 1, 4], [0, 4, 3], [1, 2, 4], [4, 2, 3]];
  } else {
    // a triangle is a square folded on its diagonal: the crease runs from the right angle to the
    // middle of the long side, with K partway along it
    const M = lerp2(o[1], o[2], 0.5), K = lerp2(o[0], M, 0.56);
    p = [o[0], o[1], o[2], M, K]; axis = [0, 3]; k = 4;
    facets = [[0, 1, 4], [4, 1, 3], [0, 4, 2], [4, 3, 2]];
  }
  const n = o.length, cut = (a, b) => o.some((q, j) => onSeg(p[a], q, o[(j + 1) % n]) && onSeg(p[b], q, o[(j + 1) % n]));
  const kinds = facets.map(([a, b, c]) => [cut(b, c) ? 2 : 1, cut(c, a) ? 2 : 1, cut(a, b) ? 2 : 1]);
  return { p, axis, k, facets, kinds };
}

/**
 * Fold a crease pattern. theta is the angle across the main crease (0 = flat, pi = closed on itself).
 * One half of the sheet (side = +1 or -1, by which side of the axis it lies) swings up towards s * z;
 * the other half stays put, so a sheet closed at pi is the same packet whichever way it was folded.
 * kz is how far K stands off the sheet. Returns one [x, y, z] per point.
 */
export function foldPattern(cp, theta, s, kz, side = 1) {
  const A = cp.p[cp.axis[0]], B = cp.p[cp.axis[1]];
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uy = (B[1] - A[1]) / l, nx = -uy, ny = ux;
  const c = Math.cos(theta), sn = Math.sin(theta);
  return cp.p.map((q, j) => {
    const rx = q[0] - A[0], ry = q[1] - A[1], d = rx * nx + ry * ny, t = rx * ux + ry * uy;
    if (Math.abs(d) < 1e-6) return [q[0], q[1], j === cp.k ? kz : 0];
    if (Math.sign(d) !== side) return [q[0], q[1], 0];
    return [A[0] + ux * t + nx * d * c, A[1] + uy * t + ny * d * c, s * Math.abs(d) * sn];
  });
}
