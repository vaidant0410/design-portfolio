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
  { name: 'Runner', tilt: -14, v: [
    [[3, 5], [5, 7], [1, 7]],            // body
    [[5, 3], [7, 5], [3, 5]],            // front thigh
    [[5, 3], [5, 1], [3, 3]],            // front shin
    [[6, 7], [5, 6], [5, 8]],            // arm
    [[4, 7], [5, 8], [4, 9], [3, 8]],    // head
    [[0, 4], [1, 5], [-1, 5]],           // back foot
    [[3, 5], [1, 5], [0, 4], [2, 4]],    // back leg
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
  { name: 'Bird', tilt: 0, v: [
    [[3, 2], [1, 0], [5, 0]],            // body
    [[3, 2], [5, 0], [5, 4]],            // wing
    [[5, 0], [7, 0], [5, 2]],            // tail
    [[0, 3], [-1, 2], [1, 2]],           // beak
    [[1, 2], [2, 3], [1, 4], [0, 3]],    // head
    [[6, 3], [5, 4], [5, 2]],            // feather
    [[1, 0], [1, 2], [2, 3], [2, 1]],    // neck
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
