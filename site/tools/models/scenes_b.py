"""The title's desk, Instagram, ACM Connect, DSP and LOGS."""
from kit import *


# ================================================= the desk that made the book =================================================
def knife():
    """The craft knife that cut the letters out of the page."""
    al, br = M('#a4a8b0', .34, 1, 'brushed'), brass()
    lathe([(0, 0), (.1, 0), (.125, .03), (.125, .1), (.105, .13), (.105, .3), (.12, .34), (.13, 1.9), (.12, 1.95)], al, (-2.1, .14, 0), (0, 0, -PI / 2), 1, 32); lathe([(.128, 0), (.14, .02), (.14, .84), (.128, .86)], M('#8d919a', .4, 1, 'knurl'), (-.24, .14, 0), (0, 0, -PI / 2), 1, 36); lathe([(.12, 0), (.15, .02), (.15, .12), (.12, .14)], br, (.62, .14, 0), (0, 0, -PI / 2), 1, 32)
    lathe([(.115, 0), (.115, .1), (.075, .44), (.06, .46), (0, .46)], al, (.76, .14, 0), (0, 0, -PI / 2), 1, 28); box(.4, .012, .012, black(), (1.05, .235, 0), b=0)
    ext([(1.1, -.055), (1.42, -.055), (1.92, .12), (1.36, .12), (1.1, .055)], .016, M('#d3d7dd', .16, 1, 'brushed'), (0, .14, 0), (-PI / 2 + .35, 0, 0), .006, 1)


def ruler():
    o = ext(rrect(5.4, .52, .02), .045, M('#a9adb4', .32, 1, 'brushed'), (0, .035, 0), (-PI / 2, 0, 0), .01, 2, holes=[circle(.07, 2.5, 0, 24)[::-1]]); k = M('#1c1d21', .8)
    for i in range(101): h = .2 if i % 10 == 0 else .14 if i % 5 == 0 else .09; box(.011, .003, h, k, (-2.6 + i * .049, .0592, .25 - h / 2), b=0)
    for i in range(11): text(str(i), .13, k, (-2.6 + i * .49 + (.07 if i < 10 else .1), .0592, -.02), (-PI / 2, 0, 0), .003)


def pencil():
    """Cut to a point with real scallops where the paint meets the wood."""
    c = '#c99a2c'; hexa = [(math.cos(i / 6 * TAU) * .135, math.sin(i / 6 * TAU) * .135) for i in range(6)]; b = apply(ext(hexa, 3.4, M(c, .3), (0, 0, 0), b=.012, n=2)); cone = lathe([(0, -1.72), (.2, -1.72), (.2, 1.02), (.034, 1.66), (0, 1.66)], M('#d3a873', .75, 0, 'wood'), (0, 0, 0), (PI / 2, 0, 0), 1, 40)
    cut(b, cone, op='INTERSECT'); fine(b, .5); b['smooth'] = 30; o = lathe([(.034, 0), (.004, .17), (0, .17)], M('#2a2a2e', .4), (0, 0, 1.655), (PI / 2, 0, 0), 1, 20)
    f = lathe([(.13, 0), (.14, .02), (.14, .06), (.128, .08), (.14, .1), (.14, .14), (.128, .16), (.14, .18), (.14, .3), (.125, .32)], M('#b9a06a', .3, 1, 'brushed'), (0, 0, -1.98), (PI / 2, 0, 0), 1, 28); e = lathe([(0, 0), (.09, 0), (.12, .03), (.122, .22)], M('#b86a62', .9, 0, 'felt'), (0, 0, -2.18), (PI / 2, 0, 0), 1, 24)
    for q in S.objs: q.matrix_world = Matrix.Translation((0, .125, 0)) @ Matrix.Rotation(PI / 2, 4, 'Y') @ q.matrix_world


def pot():
    """A glazed cup of tools: brush, pencil, bone folder, scissors."""
    g = M('#4b4f63', .3, 0, 'glaze'); lathe([(0, .02), (.56, .02), (.6, .05), (.63, .3), (.63, 1.2), (.65, 1.42), (.66, 1.5), (.63, 1.53), (.59, 1.5), (.57, 1.3), (.56, .2), (0, .16)], g, n=56, sm=3, smooth=180); lathe([(.634, .28), (.64, .3), (.64, .36), (.634, .38)], M('#c9a26a', .8, 0, 'stone'), n=56)
    def stick(x, z, tx, tz, fn): m0 = len(S.objs); fn(); T = Matrix.Translation((x, .2, z)) @ Euler((tz, R.uniform(0, 6), tx)).to_matrix().to_4x4(); [setattr(o, 'matrix_world', T @ o.matrix_world) for o in S.objs[m0:]]
    def br(): lathe([(0, 0), (.04, 0), (.055, .9), (.04, 1.7), (.05, 1.72)], M('#7c2f2a', .3, 0, 'wood'), n=16, sm=2, smooth=180); lathe([(.05, 1.72), (.055, 1.9), (.06, 2.05)], M('#c3c6cc', .25, 1, 'brushed'), n=16); lathe([(.056, 2.04), (.085, 2.22), (.06, 2.42), (0, 2.6)], M('#3b2a20', .9, 0, 'bark'), n=16, sm=3, smooth=180)
    def pc(c): return lambda: (ext([(math.cos(i / 6 * TAU) * .065, math.sin(i / 6 * TAU) * .065) for i in range(6)], 2.1, M(c, .35), (0, 1.05, 0), (PI / 2, 0, 0), .006, 1), lathe([(.06, 2.1), (.014, 2.36), (0, 2.36)], M('#d3a873', .75, 0, 'wood'), n=14), lathe([(.015, 2.35), (0, 2.42)], M(c, .4), n=10))
    def fold(): ext([(-.1, 0), (.1, 0), (.1, 2.0), (.04, 2.22), (-.04, 2.2), (-.1, 1.9)], .05, M('#e2d6bb', .4, 0, 'glaze'), b=.02, n=2)
    def sc():
        st = M('#b9bdc4', .22, 1, 'brushed'); [ext([(0, 0), (.12, .2), (.1, 1.5), (0, 1.6)], .03, st, (s * .02, 0, s * .02), (0, 0, s * .06), .008, 1) for s in (-1, 1)]; [torus(.2, .05, M('#26262b', .4), (s * .24, 1.86, 0), (0, 0, 0), 28, 10, (.85, 1.25, 1)) for s in (-1, 1)]
    stick(-.25, .1, .2, .1, br); stick(.12, -.28, -.1, -.2, pc('#3e6f8f')); stick(.26, .2, -.24, .16, pc('#b3503c')); stick(-.05, .3, .06, .24, fold); stick(.05, -.02, -.32, -.06, sc)


def swatches():
    """A fan of paint chips: the colours of the eight projects behind it."""
    for i, c in enumerate(('#d9574b', '#c98a35', '#d9b43c', '#5e9a55', '#3f8f86', '#3b83ad', '#6f62b0', '#c76a92')):
        a = (3.5 - i) * .155; q = Euler((-PI / 2, a, 0), 'XYZ'); f = lambda x, y, h: (math.cos(a) * x - math.sin(a) * y, h, -(math.sin(a) * x + math.cos(a) * y)); h = .03 + i * .032
        ext(rrect(.72, 2.7, .1), .026, M('#e9e3d6', .8, 0, 'paper'), f(0, 1.1, h), q, .006, 1)
        for k in range(4): ext(rrect(.6, .44, .03), .004, M('#%02x%02x%02x' % tuple(int(v) for v in mixc(c, '#f4efe6' if k > 1 else '#16161a', (.0, .22, .3, .55)[(k + 1) % 4 if k < 2 else k])), .7, 0, 'paper'), f(0, .62 + k * .5, h + .0145), q, .0005, 1)
    cyl(.09, .34, brass(), (0, .0, 0), n=24, b=.03)


def eraser():
    box(1.0, .34, .52, M('#e6e1d8', .9, 0, 'felt'), (0, .18, 0), b=.07, n=4); box(.68, .37, .55, M('#2f4b6d', .7, 0, 'paper'), (-.1, .19, 0), b=.02); box(.68, .375, .555, M('#e6e1d8', .7, 0, 'paper'), (-.1, .19, 0), b=.02).scale = (.24, 1, 1)


def scraps():
    """What was left over from cutting: slivers of card, curling."""
    for i in range(9):
        w, l, k = R.uniform(.06, .16), R.uniform(.5, 1.1), R.uniform(.5, 1.6); x, z, a = R.uniform(-1.5, 1.5), R.uniform(-.6, .6), R.uniform(0, 6); n = 12; vs = []
        for s in (0, .022):
            for j in range(n + 1): u = (j / n - .5) * l; y = .02 + u * u * k + s; q = w * (1 - .5 * j / n); vs += [(u, y, -q), (u, y, q)]
        m = (n + 1) * 2; fs = [(t + j * 2, t + j * 2 + 1, t + j * 2 + 3, t + j * 2 + 2) for t in (0, m) for j in range(n)] + [(j * 2 + e, j * 2 + 2 + e, m + j * 2 + 2 + e, m + j * 2 + e) for e in (0, 1) for j in range(n)] + [(e, e + 1, m + e + 1, m + e) for e in (0, n * 2)]; put(recalc(frm(vs, fs)), M('#d9cfbd' if i % 3 else '#3f6f60', .85, 0, 'paper'), (x, 0, z), (0, a, 0))


# ================================================= Instagram: cutting the reels =================================================
def cinecam():
    """A cinema camera on its tripod: lens, matte box, handle, finder."""
    b, d, al, rb = M('#2b2c31', .5, 0, 'leather'), M('#1a1b1e', .42), M('#8b8f97', .34, 1, 'brushed'), M('#151517', .7, 0, 'knurl'); y = 2.72
    box(1.35, .86, .72, b, (0, y, 0), b=.07, n=3); box(1.1, .6, .03, d, (-.05, y, .37), b=.012); box(.5, .34, .02, M('#22405a', .12, 0, 'plain', .25), (-.24, y + .06, .39), b=.008); [cyl(.03, .02, al, (.16 + i % 2 * .13, y + .15 - i // 2 * .14, .385), (PI / 2, 0, 0), .006, 14) for i in range(6)]; ball(.028, M('#e0362c', .3, 0, 'plain', .9), (.42, y + .26, .37), n=10)
    [box(.06, .025, .5, al, (-.35 + i * .12, y + .435, 0), b=.008) for i in range(7)]; box(.52, .72, .56, d, (-.92, y - .02, 0), b=.05, n=3); box(.05, .5, .44, al, (-.665, y, 0), b=.01)
    r = lambda pr, m, x, k=40: lathe(pr, m, (x, y, 0), (0, 0, -PI / 2), 1, k); r([(0, 0), (.36, 0), (.36, .08), (.33, .1)], al, .67); r([(.31, 0), (.31, .16), (.34, .18), (.34, .24)], d, .76); r([(.35, 0), (.36, .02), (.36, .2), (.35, .22)], rb, .98); r([(.33, 0), (.33, .06)], M('#b9552f', .4), 1.2); r([(.36, 0), (.37, .02), (.37, .22), (.36, .24)], rb, 1.26); r([(.34, 0), (.4, .06), (.41, .26), (.37, .27), (.35, .2), (.3, .14)], d, 1.5); r([(.3, .0), (.2, .07), (0, .1)][::1], M('#182a4a', .04, .5, 'glass'), 1.56)
    q = apply(box(.5, .92, 1.12, d, (2.02, y, 0), b=.02)); cut(q, box(.6, .66, .88, d, (2.06, y, 0), b=.02)); box(.36, .02, 1.14, d, (2.34, y + .6, 0), (0, 0, .5), .006); [box(.36, .7, .02, d, (2.42, y, s * .66), (0, s * -.5, 0), .006) for s in (-1, 1)]
    [cyl(.028, 2.5, al, (-.3, y - .56, s * .17), (0, 0, -PI / 2), n=14) for s in (-1, 1)]; [box(.12, .16, .5, d, (x, y - .52, 0), b=.02) for x in (-.1, .95, 1.9)]
    tube([(-.45, y + .44, 0), (-.45, y + .74, 0), (-.3, y + .84, 0), (.35, y + .84, 0), (.55, y + .7, 0), (.55, y + .44, 0)], .055, M('#1c1c20', .65, 0, 'leather'), 6, 12); tube([(-.2, y + .5, .38), (-.32, y + .52, .62), (-.6, y + .5, .72)], .04, al, 5, 10); r([(.1, 0), (.13, .02), (.13, .42), (.17, .46), (.18, .6), (.12, .6)], d, 0, 24); S.objs[-1].matrix_world = Matrix.Translation((-.45, y + .5, .74)) @ Euler((0, 0, PI / 2)).to_matrix().to_4x4()
    # the head, its arm, and three legs in two stages
    box(.9, .1, .5, al, (.1, y - .68, 0), b=.03); cyl(.24, .24, d, (.1, y - .98, 0), n=32); tube([(-.15, y - .8, .22), (-.9, y - 1.05, .5), (-1.35, y - 1.2, .65)], .03, al, 0, 10); tube([(-1.2, y - 1.15, .605), (-1.6, y - 1.285, .74)], .05, rb, 0, 12); cyl(.17, .22, al, (.1, y - 1.2, 0), n=28); ball(.14, d, (.1, y - 1.22, 0))
    for i in range(3):
        t = i / 3 * TAU + .5; a, e = V((.1 + math.sin(t) * .13, y - 1.14, math.cos(t) * .13)), V((.1 + math.sin(t) * 1.02, .06, math.cos(t) * 1.02)); s = V((math.cos(t), 0, -math.sin(t))) * .07; k = a.lerp(e, .56)
        for g in (-1, 1): tube([a + s * g, k + s * g], .028, al, 0, 8)
        box(.26, .1, .1, d, k, (0, t, 0), .02); box(.24, .1, .12, d, a, (0, t, 0), .02); tube([a.lerp(e, .42), e], .034, M('#26272b', .4), 0, 10); ball(.06, rb, e, n=12)


def clap():
    """A slate for the z0d1ak teaser, hinged sticks and all."""
    w, k, ch = M('#e6dcc8', .6, 0, 'wood'), M('#1c1b1f', .55, 0, 'wood'), M('#e2ddd2', .85, 0, 'paper'); tl = -.16
    m0 = len(S.objs); box(2.5, 1.62, .1, M('#1f2024', .5), (0, .83, 0), b=.02); box(2.5, .3, .13, k, (0, 1.79, 0), b=.015)
    def stripes(y, d, p): [ext([(x, -.145), (x + .22, -.145), (x + .22 + d, .145), (x + d, .145)], .006, w, (0, y, .067), b=.0005, n=1) for x in np.arange(-1.18, 1.0, .46)]
    stripes(1.79, .16, 0); f = .054
    for y in (1.28, .92, .52): box(2.3, .014, .004, ch, (0, y, f), b=0)
    for x, a, b in ((-.42, .52, .92), (.42, .52, .92), (.0, .1, .52)): box(.014, b - a, .004, ch, (x, (a + b) / 2, f), b=0)
    text('z0d1ak CTF', .3, ch, (-1.08, 1.44, f), align='LEFT', d=.003); text('teaser', .24, ch, (-1.08, 1.09, f), align='LEFT', d=.003)
    for x, t, v in ((-1.08, 'scene', '1'), (-.32, 'take', '3'), (.52, 'roll', '2')): text(t, .11, ch, (x, .82, f), align='LEFT', d=.003); text(v, .25, ch, (x + .3, .66, f), align='LEFT', d=.003)
    text('Vaidant Tyagi', .17, ch, (-1.08, .31, f), align='LEFT', d=.003); text('ACM-VIT', .17, ch, (.12, .31, f), align='LEFT', d=.003)
    for x, y in ((-1.13, 1.72), (-1.13, 1.88), (-.98, 1.72)): cyl(.03, .02, steel(), (x, y, .066), (PI / 2, 0, 0), .006, 12)
    part('arm', (-1.17, 1.95, 0)); box(2.5, .3, .13, k, (0, 2.1, 0), b=.015); [ext([(x + .16, -.145), (x + .38, -.145), (x + .22, .145), (x, .145)], .006, w, (0, 2.1, .067), b=.0005, n=1) for x in np.arange(-1.18, 1.0, .46)]; cyl(.05, .16, steel(), (-1.14, 1.98, -.08), (PI / 2, 0, 0), .01, 16)


def filmreel():
    """A projector reel with film on it, and the loose end running off across the page."""
    al, fm = M('#a7abb3', .3, 1, 'brushed'), M('#241d22', .28); Y = 1.13
    for z in (-.2, .2):
        holes = []
        for i in range(6):
            t = i / 6 * TAU; q = [(math.cos(t + a) * r, math.sin(t + a) * r) for a, r in ((-.32, .42), (0, .36), (.32, .42), (.4, .66), (.36, .9), (.2, .96), (0, .98), (-.2, .96), (-.36, .9), (-.4, .66))]; holes.append([tuple(p) for p in spline([(*p, 0) for p in q], 3, True)]); holes[-1] = [(p[0], p[1]) for p in holes[-1]][::-1]
        ext(circle(1.1, n=64), .03, al, (0, Y, z), b=.01, n=2, holes=holes + [circle(.07, n=16)[::-1]]); torus(1.1, .025, al, (0, Y, z), n=64, m=8)
    lathe([(.3, 0), (.84, 0), *[(.84 - .006 * (i % 2), .02 + i * .014) for i in range(24)], (.84, .36), (.3, .36)], fm, (0, Y, -.18), (PI / 2, 0, 0), 1, 64); cyl(.27, .5, al, (0, Y, -.25), (PI / 2, 0, 0), n=32); [cyl(.03, .02, dbrass(), (math.cos(i * TAU / 3) * .17, Y + math.sin(i * TAU / 3) * .17, .245), (PI / 2, 0, 0), .006, 10) for i in range(3)]


def film():
    """The loose end: a length of film standing on its edge, frame after frame."""
    base, fr = M('#211a1f', .25), [M(c, .3) for c in ('#5a4a66', '#74455a', '#3f5a6e')]; hole = M('#b9aeb4', .7); P = spline([(-3.3, .02, -.25), (-2.5, .02, .28), (-1.5, .02, -.12), (-.4, .02, -.34), (.7, .02, .16), (1.8, .02, .3), (2.6, .02, -.18), (3.05, .02, -.62), (2.75, .02, -.95), (2.35, .02, -.7)], 26); H = .62; T = .012
    L = [0]; [L.append(L[-1] + (b - a).length) for a, b in zip(P, P[1:])]; at = lambda s: (lambda i, u: (P[i].lerp(P[i + 1], u), (P[i + 1] - P[i]).normalized()))(*(lambda i: (i, (s - L[i]) / max(1e-6, L[i + 1] - L[i])))(max(0, min(len(P) - 2, int(np.searchsorted(L, s)) - 1))))
    vs = []; n = len(P)
    for i, p in enumerate(P): t = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); s = V((-t.z, 0, t.x)) * T; vs += [p + s, p - s, p - s + V((0, H, 0)), p + s + V((0, H, 0))]
    put(recalc(frm(vs, [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(n - 1) for j in range(4)])), base, smooth=50); k = 0
    for s in np.arange(.2, L[-1] - .3, .46):
        k += 1
        for sd in (-1, 1):
            q = []
            for u in np.linspace(0, .38, 5): p, t = at(s + u); e = V((-t.z, 0, t.x)) * (T + .003) * sd; q += [p + e + V((0, .13, 0)), p + e + V((0, H - .13, 0))]
            put(frm(q, [(j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2)[::-sd] for j in range(4)]), fr[k % 3], smooth=180)
            for h in (.055, H - .055):
                for u in (.03, .15, .27, .39): p, t = at(s + u); e = V((-t.z, 0, t.x)) * (T + .003) * sd; a = t * .026; c = p + e + V((0, h, 0)); put(frm([c - a - V((0, .022, 0)), c + a - V((0, .022, 0)), c + a + V((0, .022, 0)), c - a + V((0, .022, 0))], [(0, 1, 2, 3)[::sd]]), hole)


# ================================================= ACM Connect: the engravings on its screens =================================================
def hourglass():
    w, br = M('#6b4025', .38, 0, 'wood'), brass(); disc = [(0, 0), (.86, 0), (.92, .03), (.93, .08), (.88, .12), (.84, .14), (.84, .18), (.78, .22), (.6, .24), (0, .24)]
    lathe(disc, w, n=56, sm=2, smooth=60); lathe([(a, 3.1 - y) for a, y in disc][::-1], w, n=56, sm=2, smooth=60)
    post = [(.05, 0), (.09, .05), (.06, .12), (.1, .3), (.075, .55), (.055, .75), (.085, 1.2), (.1, 1.31), (.085, 1.42), (.055, 1.87), (.075, 2.07), (.1, 2.32), (.06, 2.5), (.09, 2.57), (.05, 2.62)]
    around(4, .7, lambda x, y, z, t: lathe(post, w, (x, .24, z), n=20, sm=3, smooth=180), t0=PI / 4); around(4, .7, lambda x, y, z, t: (ball(.07, br, (x, 3.12, z), n=14)), t0=PI / 4)
    for y in (.27, 2.83): torus(.54, .03, br, (0, y, 0), (PI / 2, 0, 0), 48, 8)
    torus(.1, .032, br, (0, 1.55, 0), (PI / 2, 0, 0), 28, 10); sand = M('#c8a066', .95, 0, 'felt'); lathe([(0, .28), (.46, .28), (.485, .4), (.42, .56), (.2, .72), (.05, .8), (0, .8)], sand, n=40, sm=3, smooth=180); lathe([(0, 1.6), (.05, 1.64), (.24, 1.86), (.36, 2.0), (.3, 2.02), (.1, 1.95), (0, 1.93)], sand, n=40, sm=2, smooth=180); cyl(.011, .8, sand, (0, .78, 0), n=8, b=.001)
    part('glass'); lathe([(.5, .27), (.53, .5), (.44, .95), (.2, 1.3), (.055, 1.5), (.05, 1.55), (.055, 1.6), (.2, 1.8), (.44, 2.15), (.53, 2.6), (.5, 2.83)], M('#dfeae6', .05, 0, 'glass'), n=48, sm=4, smooth=180)


def watch():
    """An open-faced pocket watch leaning on its own lid, chain in front."""
    br, k = brass(.24), M('#1f1c18', .7); T = Matrix.Translation((0, .06, 0)) @ Matrix.Rotation(-.62, 4, 'X'); C = V((0, 1.32, 0)); m0 = len(S.objs); r = (PI / 2, 0, 0)
    lathe([(0, 0), (.7, .0), (1.05, .05), (1.24, .14), (1.3, .22), (1.3, .27), (1.24, .33), (1.12, .37), (1.08, .34), (1.07, .28)], br, C - V((0, 0, .22)), r, 1, 72, 3, 60); around(72, 0, lambda *a: None)
    lathe([(0, .0), (1.08, .0)], M('#e6dcc4', .5, 0, 'glaze'), C + V((0, 0, .06)), r, 1, 64); f = .064
    for i in range(60): t = i / 60 * TAU; L = .1 if i % 5 == 0 else .05; box(.02 if i % 5 == 0 else .009, L, .004, k, C + V((math.sin(t) * (1.02 - L / 2), math.cos(t) * (1.02 - L / 2), f)), (0, 0, -t), 0)
    for i, n in enumerate(('XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI')): t = i / 12 * TAU; text(n, .23, k, C + V((math.sin(t) * .78, math.cos(t) * .78, f)), (0, 0, -t), .004)
    torus(.23, .006, k, C + V((0, -.42, f)), n=36, m=6); [box(.008, .05, .004, k, C + V((math.sin(i / 12 * TAU) * .2, -.42 + math.cos(i / 12 * TAU) * .2, f)), (0, 0, -i / 12 * TAU), 0) for i in range(12)]; box(.012, .2, .006, k, C + V((.05, -.35, .075)), (0, 0, -.6), 0)
    cyl(.09, .26, br, C + V((0, 1.26, 0)), n=20); lathe([(0, 0), (.13, 0), (.17, .04), (.17, .16), (.13, .22), (0, .23)], M('#c9974a', .3, 1, 'knurl'), C + V((0, 1.48, 0)), n=28); torus(.25, .035, br, C + V((0, 1.68, 0)), n=36, m=10)
    torus(1.19, .02, br, C + V((0, 0, .13)), n=72, m=8)
    for o in S.objs[m0:]: o.matrix_world = T @ o.matrix_world
    m1 = len(S.objs); lathe([(0, 0), (.8, .03), (1.1, .09), (1.26, .17), (1.3, .24), (1.24, .24), (1.05, .16), (.75, .1), (0, .07)], br, (0, .0, -1.55), (0, 0, 0), 1, 64, 3, 60); torus(.7, .018, dbrass(), (0, .11, -1.55), r, 60, 8)
    q = spline([(.02, 2.42, -1.42), (.9, 1.3, -1.35), (1.62, .3, -.6), (1.7, .07, .35), (1.15, .06, 1.0), (.4, .06, .95), (.0, .06, 1.32), (-.7, .06, 1.35)], 12); d = 0; last = q[0]; i = 0
    for a, b in zip(q, q[1:]):
        d += (b - a).length
        if d > .112: d = 0; t = (b - a).normalized(); e = t.to_track_quat('X', 'Y').to_euler(); o = torus(.075, .02, br, (0, 0, 0), n=16, m=7, s=(1.25, .8, 1)); o.matrix_world = Matrix.LocRotScale(b, (t.to_track_quat('X', 'Y') @ Euler((PI / 2 * (i % 2) + .3, 0, 0)).to_quaternion()), V((1.25, .8, 1))); i += 1
    box(.34, .045, .06, br, (-.88, .05, 1.36), (0, .15, 0), .015)
    c = lambda p: T @ (C + V(p)); S.meta['hands'] = dict(at=[round(v, 3) for v in c((0, 0, .1))], tilt=-.62)
    part('hour', c((0, 0, .085))); [setattr(o, 'matrix_world', T @ o.matrix_world) for o in (ext([(-.025, -.14), (.025, -.14), (.018, .3), (.07, .42), (0, .58), (-.07, .42), (-.018, .3)], .012, k, C + V((0, 0, .085)), b=.003, n=1),)]
    part('minute', c((0, 0, .105))); [setattr(o, 'matrix_world', T @ o.matrix_world) for o in (ext([(-.02, -.18), (.02, -.18), (.014, .6), (.045, .7), (0, .93), (-.045, .7), (-.014, .6)], .012, k, C + V((0, 0, .105)), b=.003, n=1), cyl(.04, .03, br, C + V((0, 0, .1)), r, .008, 16))]
    part('glass'); o = lathe([(0, .2), (.6, .17), (1.0, .08), (1.1, .02)][::-1], M('#ffffff', .03, 0, 'glass'), C + V((0, 0, .1)), r, 1, 48, 3, 180); o.matrix_world = T @ o.matrix_world


def lock():
    """The padlock from the log in screen, with its key beside it."""
    ir, br = M('#4a4b50', .42, 1, 'cast'), brass(); s = [(-.62, .1), (-.4, .0), (0, -.04), (.4, .0), (.62, .1), (.72, .5), (.7, .95), (.5, 1.2), (0, 1.27), (-.5, 1.2), (-.7, .95), (-.72, .5)]; q = [(p.x, p.y) for p in spline([(*a, 0) for a in s], 5, True)]
    ext(q, .46, ir, (0, .08, 0), b=.07, n=4); ext([(x * .82, .6 + (y - .6) * .82) for x, y in q], .05, br, (0, .08, .225), b=.018, n=2); [cyl(.045, .04, br, (x, y, .245), (PI / 2, 0, 0), .014, 14) for x, y in ((-.42, .36), (.42, .36), (-.42, 1.0), (.42, 1.0))]
    tube([(-.42, 1.15, 0), (-.44, 1.6, 0), (-.3, 1.98, 0), (0, 2.12, 0), (.3, 1.98, 0), (.44, 1.6, 0), (.42, 1.15, 0)], .1, M('#8f9298', .25, 1, 'brushed'), 8, 16); torus(.13, .025, dbrass(), (0, .74, .26), n=28, m=8); cyl(.085, .02, black(), (0, .76, .243), (PI / 2, 0, 0), .004, 20); ext([(-.035, 0), (.035, 0), (.06, -.24), (-.06, -.24)], .02, black(), (0, .74, .255), b=.003, n=1)


def key():
    br = M('#b98a45', .3, 1, 'cast'); K = Matrix.Translation((0, .1, 0)) @ Matrix.Rotation(PI / 2, 4, 'X')
    for t in (0, 1, 2): torus(.2, .05, br, (-1.0 + math.cos(t * TAU / 3 + PI) * .22, math.sin(t * TAU / 3 + PI) * .22, 0), n=30, m=10)
    lathe([(.05, 0), (.1, .03), (.1, .1), (.06, .14), (.09, .2), (.055, .26), (.055, 1.72), (.075, 1.76), (.075, 1.84), (.03, 1.9), (0, 1.9)], br, (-.74, 0, 0), (0, 0, -PI / 2), 1, 22); cut(ext(rrect(.36, .46, .03), .07, br, (.88, -.3, 0), b=.012), box(.07, .22, .2, br, (.84, -.44, 0), b=0), box(.2, .06, .2, br, (1.02, -.26, 0), b=0))
    for o in S.objs: o.matrix_world = K @ o.matrix_world


# ================================================= DSP: someone gives a talk =================================================
def lectern():
    w, d = M('#7a5233', .45, 0, 'wood'), M('#4a2f1d', .5, 0, 'wood'); o = box(1.5, 1.72, .72, w, (0, .98, 0), b=.02, taper=.92); fine(o, .5); box(1.72, .14, .98, d, (0, .07, 0), b=.035, n=3); box(1.24, 1.26, .02, d, (0, .98, .366), (-.035, 0, 0), .01); box(1.12, 1.14, .025, w, (0, .98, .374), (-.035, 0, 0), .01)
    box(1.74, .09, 1.02, d, (0, 1.98, .04), (.3, 0, 0), .025, 3); box(1.74, .1, .05, d, (0, 1.88, .53), (.3, 0, 0), .015); [box(1.0, .012 + i * .006, .72, M('#e9e2d2', .85, 0, 'paper'), (-.12 + i * .03, 2.04 + i * .012, .06), (.3, .02 - i * .05, 0), 0) for i in range(3)]; [box(.7 - (i == 5) * .3, .004, .02, M('#5b564e', .9), (-.1 - (i == 5) * .15, 2.085 - (i - 2.5) * .026, .08 + (i - 2.5) * .1), (.3, 0, 0), 0) for i in range(6)]
    ext([(0, .34), (.34, 0), (0, -.34), (-.34, 0)], .04, M('#c9ccd2', .3, 1, 'brushed'), (0, 1.12, .4), (-.035, 0, 0), .012, 2); text('acm', .22, M('#1b2028', .6), (0, 1.12, .424), (-.035, 0, 0), .006)
    cyl(.07, .05, black(), (.6, 2.07, -.24), (.3, 0, 0), n=18); tube([(.6, 2.08, -.24), (.62, 2.5, -.26), (.5, 2.82, -.06), (.3, 2.86, .2)], .022, M('#2a2b30', .4, 1, 'brushed'), 8, 8); lathe([(0, 0), (.04, .01), (.055, .08), (.055, .22), (.03, .27), (0, .28)], M('#1c1d21', .8, 0, 'knurl'), (.31, 2.86, .19), (1.35, -.5, 0), n=16, sm=2, smooth=180)


def mic():
    """A chrome stage microphone, ribs and all."""
    ch, dk = M('#c3c7ce', .16, 1, 'plain'), M('#101216', .7); z = lambda y: .3 + .08 * math.sin(y * PI); Y = 2.0
    out = [(p.x, p.y) for p in spline([(-.52, 0, 0), (-.6, .4, 0), (-.6, .9, 0), (-.46, 1.3, 0), (0, 1.48, 0), (.46, 1.3, 0), (.6, .9, 0), (.6, .4, 0), (.52, 0, 0), (.3, -.12, 0), (-.3, -.12, 0)], 6, True)]
    ext([(x * .9, y * .92 + .05) for x, y in out], .5, dk, (0, Y, 0), b=.12, n=4)
    for i in range(-4, 5):
        x = i * .125; q = [p[1] for p in out if abs(p[0] - x) < .07]; hi, lo = max(q) - .03, min(q) + .03; tube([(x, Y + lo, .0), (x, Y + lo + .06, .3), (x, Y + (lo + hi) / 2, .39 - abs(x) * .16), (x, Y + hi - .06, .28), (x, Y + hi, 0), (x, Y + hi - .06, -.28), (x, Y + (lo + hi) / 2, -.39 + abs(x) * .16), (x, Y + lo + .06, -.3)], .034, ch, 7, 10, True)
    for k, d in ((.0, .0),): ext(out, .16, ch, (0, Y, 0), b=.05, n=3, holes=[[(x * .86, y * .88 + .07) for x, y in out][::-1]])
    for y in (.44, .66, .88): h = .6; tube([(-h, Y + y, 0), (-h * .8, Y + y, .3), (0, Y + y, .425), (h * .8, Y + y, .3), (h, Y + y, 0), (h * .8, Y + y, -.3), (0, Y + y, -.425), (-h * .8, Y + y, -.3)], .03 if y != .66 else .055, ch, 8, 10, True, flat=1)
    box(.34, .16, .05, ch, (0, Y + .66, .45), b=.02, n=3); text('DSP', .11, dk, (0, Y + .66, .478), d=.004)
    lathe([(.2, 0), (.24, .03), (.24, .16), (.16, .2), (.12, .3)], ch, (0, Y - .4, 0), n=32); tube([(-.3, Y - .1, 0), (-.28, Y - .28, 0), (-.14, Y - .36, 0)], .05, ch, 5, 10); tube([(.3, Y - .1, 0), (.28, Y - .28, 0), (.14, Y - .36, 0)], .05, ch, 5, 10)
    cyl(.055, 1.5, ch, (0, .14, 0), n=22); lathe([(0, 0), (.86, 0), (.9, .03), (.9, .07), (.84, .11), (.5, .15), (.2, .2), (.1, .28), (.07, .36), (0, .36)], M('#24262c', .4, 1, 'cast'), n=56, sm=2, smooth=60); torus(.88, .022, ch, (0, .05, 0), (PI / 2, 0, 0), 56, 8)


def chair():
    """A plain bent-ply chair, for the audience."""
    w, st = M('#a87a4a', .45, 0, 'wood'), M('#9a9ea6', .26, 1, 'brushed'); o = ext(rrect(.8, .74, .16), .05, w, (0, .8, 0), (-PI / 2, 0, 0), .018, 2); shape(fine(o, .14), lambda c, n: c + V((0, 0, .1 * (abs(c.x) / .4) ** 2.4 - .03 - .05 * max(0, c.y + .1)))); b = ext(rrect(.8, .46, .16), .045, w, (0, 1.42, -.42), (-.16, 0, 0), .016, 2); shape(fine(b, .14), lambda c, n: c + V((0, 0, .13 * (abs(c.x) / .4) ** 2)))
    for s in (-1, 1): tube([(s * .4, .02, .4), (s * .33, .76, .27), (s * .33, .77, -.26), (s * .36, .9, -.36), (s * .34, 1.5, -.47)], .026, st, 5, 8); tube([(s * .33, .74, -.2), (s * .4, .02, -.5)], .026, st, 0, 8); [ball(.036, black(), (s * .4, .03, z), n=10) for z in (.4, -.5)]
    tube([(-.33, .76, .05), (.33, .76, .05)], .02, st, 0, 8)


# ================================================= LOGS: a room to read in =================================================
CL = ['#2f5a48', '#7a3b34', '#8a6a35', '#35505e', '#4d4066', '#b39a68', '#24443a', '#6a4a30']


def bookshape(w, h, d, c, p, r=(0, 0, 0), bands=True):
    """A bound book standing up, spine to the viewer: rounded back, boards, page block. w thick, h tall, d deep."""
    m, pg, gd = M(c, .62, 0, 'leather'), M('#d8cbb0', .9, 0, 'paper'), M('#b08c48', .4, 1, 'cast'); m0 = len(S.objs); q = [(-w / 2, -d + .04), (-w / 2, 0), (-w * .32, w * .13), (0, w * .18), (w * .32, w * .13), (w / 2, 0), (w / 2, -d + .04), (w / 2 - .022, -d + .04), (w / 2 - .022, -.02), (-w / 2 + .022, -.02), (-w / 2 + .022, -d + .04)]
    ext(q, h, m, (0, h / 2, 0), (PI / 2, 0, 0), .008, 1, smooth=50); box(w - .044, h - .05, d - .07, pg, (0, h / 2, -d / 2 + .01), b=0)
    if bands:
        for y in ((.16, .19, .8, .83) if w > .16 else (.2, .78)): tube([(-w * .49, h * y, .002), (-w * .3, h * y, w * .135), (0, h * y, w * .19), (w * .3, h * y, w * .135), (w * .49, h * y, .002)], .009, gd, 3, 5, cap=False)
    for o in S.objs[m0:]: o.matrix_world = Matrix.LocRotScale(V(p), Euler(r), V((1, 1, 1))) @ Matrix.Rotation(0, 4, 'Y') @ o.matrix_world


def shelf_a(): shelf(3)


def shelf(seed):
    R.seed(seed); w, W, D = M('#4a3020', .5, 0, 'wood'), 7.7, .74
    for y in (.06, 1.5, 2.94): fine(box(W, .11, D, w, (0, y, 0), b=.02), .7)
    for s in (-1, 1): fine(box(.13, 3.06, D + .04, w, (s * W / 2, 1.53, 0), b=.02), .7)
    fine(box(W, 2.9, .03, M('#2a1c14', .8, 0, 'wood'), (0, 1.5, -D / 2 + .02), b=0), .6)
    for y in (.115, 1.555):
        x = -W / 2 + .12
        while x < W / 2 - .42:
            if R.random() < .06 and x > -W / 2 + .5: # a few lying flat
                n = 3; hh = 0
                for i in range(n): t = R.uniform(.14, .22); bookshape(t, .92 - i * .05, .5, R.choice(CL), (x + .47, y + hh + t / 2, .22), (0, 0, PI / 2)); S; hh += t + .004
                for o in S.objs[-1:]: pass
                x += 1.02; continue
            t = R.uniform(.12, .27); h = R.uniform(.88, 1.27); lean = -.12 if R.random() < .06 else 0; bookshape(t, h, .5, R.choice(CL), (x + t / 2 + (.13 if lean else 0), y, .22), (0, 0, -lean)); x += t + .008 + (.16 if lean else 0)


def step1(): steps(1)
def step2(): steps(2)
def step3(): steps(3)


def steps(n):
    """What the raised letters of the name stand on. 1 wide, one book 0.3 high."""
    for i in range(n): bookshape(.296, 1.0 - i * .02, .86, CL[(n * 2 + i * 3) % 8], (.5 - i * .01, .15 + i * .3, .42), (0, 0, PI / 2))


def banker():
    """A banker's lamp: brass, and a green glass shade with a warm bulb under it."""
    br = brass(.24); lathe([(0, 0), (.62, 0), (.68, .03), (.68, .08), (.6, .12), (.42, .16), (.2, .24), (.1, .36), (.07, .5), (.055, .9), (.085, 1.2), (.1, 1.28), (.07, 1.36), (.05, 1.6), (.05, 2.3), (.08, 2.38), (.04, 2.44), (0, 2.45)], br, n=52, sm=2, smooth=60)
    tube([(-.0, 2.36, 0), (-.3, 2.56, -.1), (-.78, 2.4, -.1), (-.86, 2.2, .1)], .035, br, 8, 10); tube([(0, 2.36, 0), (.3, 2.56, -.1), (.78, 2.4, -.1), (.86, 2.2, .1)], .035, br, 8, 10)
    n, k = 22, 16; vs = []; A = lambda i: (-.15 + i / k * 1.15) * PI # an arc, swept along x, open below
    for s in (0, 1):
        for i in range(k + 1):
            a = -.35 + i / k * 2.75
            for j in range(n + 1): u = j / n * 2 - 1; r = (.46 - .025 * s) * (1 - .16 * abs(u) ** 5); vs.append((u * (1.16 - .03 * s), 2.1 + math.sin(a) * r * .92, .12 + math.cos(a) * r))
    N = (k + 1) * (n + 1); q = lambda i, j, s: s * N + i * (n + 1) + j; fs = [(q(i, j, s), q(i, j + 1, s), q(i + 1, j + 1, s), q(i + 1, j, s))[::(1 if s else -1)] for s in (0, 1) for i in range(k) for j in range(n)]
    for i in range(k): fs += [(q(i, 0, 0), q(i, 0, 1), q(i + 1, 0, 1), q(i + 1, 0, 0)), (q(i, n, 0), q(i + 1, n, 0), q(i + 1, n, 1), q(i, n, 1))]
    for j in range(n): fs += [(q(0, j, 0), q(0, j + 1, 0), q(0, j + 1, 1), q(0, j, 1)), (q(k, j, 0), q(k, j, 1), q(k, j + 1, 1), q(k, j + 1, 0))]
    o = put(recalc(frm(vs, fs)), [M('#1f7a52', .1, 0, 'plain', .16)], smooth=60)
    for a in (-.35, 2.4): r = .45; tube([(-1.12, 2.1 + math.sin(a) * r * .92 * .86, .12 + math.cos(a) * r * .86), (-.6, 2.1 + math.sin(a) * r * .92, .12 + math.cos(a) * r), (.6, 2.1 + math.sin(a) * r * .92, .12 + math.cos(a) * r), (1.12, 2.1 + math.sin(a) * r * .92 * .86, .12 + math.cos(a) * r * .86)], .018, br, 6, 8)
    cyl(.07, 1.3, M('#ffdf9e', .5, 0, 'plain', 1), (-.65, 2.12, .1), (0, 0, -PI / 2), n=16); tube([(.18, .55, .02), (.18, .3, .06)], .008, br, 0, 6); ball(.03, br, (.18, .28, .06), n=10)


def openbook():
    """Open at the middle, with the page edges fanned and the text set in lines."""
    pg, ink = M('#e4d9c2', .88, 0, 'paper'), M('#6a6256', .9); D = 2.1; f = lambda u: .13 + .2 * math.sin(min(1, u * 1.9 + .06) * PI / 2) * (1 - u) ** .55 + .05 * (1 - u); box(3.2, .05, D + .14, M('#7a3b34', .6, 0, 'leather'), (0, .025, 0), b=.02)
    for s in (-1, 1):
        n = 20; top = [(i / n, f(i / n)) for i in range(n + 1)]; q = [(0, .05), *[(s * u * 1.5, y) for u, y in top], (s * (1.5 + .05), .05)]; o = ext(q if s < 0 else q[::-1], D, pg, b=.004, n=1, smooth=50)
        for i in range(5): h = .055 + i * .016; [box(1.48, .003, .002, M('#b3a78e', .9), (s * .76, h, z), b=0) for z in (D / 2 + .001,)]
        for i in range(15):
            a, b = .14, .9 if i % 5 != 4 else .5; vs = []
            for j in range(11): u = a + (b - a) * j / 10; u = u if s > 0 else 1.04 - u; vs += [(s * u * 1.5, f(u) + .003, -.82 + i * .116), (s * u * 1.5, f(u) + .003, -.82 + i * .116 + .034)]
            put(frm(vs, [(j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2) for j in range(10)]), ink, smooth=180)
    tube([(.02, .36, -1.04), (.03, .37, .4), (.08, .3, 1.12), (.14, .03, 1.42), (.2, .02, 1.75)], .03, M('#8a2f2a', .7, 0, 'cloth'), 8, 6, flat=.18)


def specs():
    fr, gl = M('#2c1d14', .22, 0, 'glaze'), M('#d9e6e0', .03, 0, 'glass'); y = .4
    for s in (-1, 1):
        q = [(s * .5 + math.cos(a) * .42 * (1 + .06 * math.cos(2 * a)), y + math.sin(a) * .36) for a in np.linspace(0, TAU, 40, endpoint=False)]; tube([(a, b, .04 * (1 - (a - s * .5) ** 2 * 3)) for a, b in q], .042, fr, 0, 10, True); tube([(s * .92, y + .12, 0), (s * 1.0, y + .13, -.1), (s * .98, y + .1, -1.0), (s * .95, y - .1, -1.45), (s * .92, .03, -1.6)], .034, fr, 6, 8, flat=.7); cyl(.02, .02, steel(), (s * .95, y + .12, .03), (PI / 2, 0, 0), .004, 10)
    tube([(-.1, y + .1, .03), (0, y + .17, .07), (.1, y + .1, .03)], .036, fr, 6, 10)
    part('glass'); [ext([(s * .5 + math.cos(a) * .4, y + math.sin(a) * .34) for a in np.linspace(0, TAU, 32, endpoint=False)], .012, gl, (0, 0, .03), b=.004, n=1) for s in (-1, 1)]


def mug():
    g, co = M('#cfc3aa', .26, 0, 'glaze'), M('#1d100a', .08); lathe([(0, .03), (.42, .03), (.47, .0), (.5, .03), (.54, .14), (.55, .5), (.54, .96), (.56, 1.02), (.53, 1.05), (.49, 1.01), (.48, .5), (.46, .16), (0, .1)], g, n=60, sm=3, smooth=180); tint(S.objs[-1], lambda c: mixc('#2e5e49', '#cfc3aa', (c.y - .36 - .03 * math.sin(math.atan2(c.x, c.z) * 5)) * 30)); lathe([(0, .885), (.3, .885), (.482, .895)], co, n=40, smooth=180); tube([(.52, .82, 0), (.78, .86, 0), (.92, .66, 0), (.88, .38, 0), (.7, .24, 0), (.52, .26, 0)], [.075, .065, .06, .06, .065, .08], g, 8, 14, smooth=180); lathe([(0, 0), (.72, .0), (.8, .03), (.82, .06), (.78, .06), (.5, .035), (0, .035)], M('#7a5233', .5, 0, 'wood'), n=48)
    S.objs[-1].matrix_world = Matrix.Translation((0, 0, 0)); [setattr(o, 'matrix_world', Matrix.Translation((0, .04, 0)) @ o.matrix_world) for o in S.objs[:-1]]


def pen():
    """A fountain pen, uncapped, its cap beside it."""
    b, gd = M('#1f4a3a', .16, 0, 'glaze'), M('#c9a052', .2, 1, 'plain'); r = (0, 0, -PI / 2); lathe([(0, 0), (.08, .01), (.13, .08), (.165, .6), (.17, 1.3), (.16, 1.7)], b, (-1.7, .17, 0), r, 1, 32, 3, 180); lathe([(.165, 0), (.172, .015), (.172, .07), (.165, .085)], gd, (-.02, .17, 0), r, 1, 32); lathe([(.14, 0), (.115, .3), (.105, .5), (.12, .56), (.1, .58), (0, .58)], M('#141416', .2), (.06, .17, 0), r, 1, 28, 2, 60)
    o = ext([(0, -.105), (.2, -.115), (.38, -.07), (.66, 0), (.38, .07), (.2, .115), (0, .105)], .02, gd, (.6, .2, 0), (-PI / 2, 0, 0), .006, 1, holes=[circle(.024, .26, 0, 12)[::-1]]); shape(fine(o, .08), lambda c, n: c - V((0, 0, c.y * c.y * 5))); box(.36, .003, .008, black(), (1.05, .214, 0), b=0)
    lathe([(0, 0), (.07, .01), (.13, .07), (.18, .3), (.185, .9), (.19, 1.12), (.17, 1.12)], b, (-.9, .19, .62), (0, .16, -PI / 2), 1, 32, 2, 60); lathe([(.186, 0), (.198, .015), (.198, .1), (.186, .115)], gd, (.02, .19, .47), (0, .16, -PI / 2), 1, 32); box(.8, .025, .06, gd, (-.45, .395, .54), (0, .16, 0), .01); ball(.045, gd, (-.07, .39, .48), n=12)


PAGES = {'title': [knife, ruler, pencil, pot, swatches, eraser, scraps], 'screen': [cinecam, clap, filmreel, film], 'acm': [hourglass, watch, lock, key], 'dsp': [lectern, mic, chair], 'logs': [shelf_a, step1, step2, step3, banker, openbook, specs, mug, pen]}
