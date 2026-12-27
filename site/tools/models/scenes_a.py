"""z0d1ak, Code2Create, OCS and OCS Design."""
from kit import *


# ================================================= z0d1ak: the divers in the posts =================================================
def helmet():
    """A copper and brass diving helmet, the kind the posts' divers would have worn."""
    cu, br, gl = copper(), brass(), M('#0c2a35', .06, .2, 'glass')
    # the breastplate: a wide collar that sits on the page
    def oval(t, y): return 1 + .16 * abs(math.sin(t)) ** 1.6 - .06 * max(0, math.cos(t)) * (1 - y)
    lathe([(1.5, .02), (1.56, .05), (1.55, .12), (1.44, .2), (1.3, .42), (1.12, .66), (.98, .8), (.94, .86), (.9, .8), (1.2, .4), (1.42, .1)], cu, n=72, sm=3, wob=oval)
    torus(1.53, .05, br, (0, .07, 0), (PI / 2, 0, 0), 72, 10, (1.13, 1, 1))
    around(12, 1.4, lambda x, y, z, t: (cyl(.075, .05, br, (x * 1.12, .27, z), (.5 * math.cos(t), 0, -.5 * math.sin(t)), .012, 6), ball(.045, br, (x * 1.13 + .02 * math.sin(t), .335, z + .02 * math.cos(t)), 1, n=12)))
    # the neck ring and its wing nuts
    lathe([(.9, .8), (1.05, .8), (1.08, .84), (1.08, .93), (1.04, .97), (1.04, 1.0), (1.07, 1.03), (1.07, 1.1), (1.03, 1.14), (.9, 1.14)], br, n=64)
    around(8, 1.11, lambda x, y, z, t: (cyl(.035, .3, br, (x, .84, z), n=12), box(.2, .07, .03, br, (x, 1.17, z), (0, t, 0), .012), ball(.05, br, (x, 1.12, z), n=12)))
    # the bonnet
    lathe([(.98, 1.1), (1.04, 1.22), (1.12, 1.45), (1.16, 1.75), (1.13, 2.08), (1.0, 2.42), (.74, 2.7), (.4, 2.86), (.12, 2.9), (0, 2.9)], cu, n=64, sm=3)
    def port(p, r, a, bars):
        q = Euler(r).to_matrix(); at = lambda x, y, z: tuple(V(p) + q @ V((x, y, z)))
        rot = lambda e: tuple((q @ Euler(e).to_matrix()).to_euler())
        lathe([(a * .74, 0), (a * 1.12, 0), (a * 1.16, .04), (a * 1.14, .13), (a * 1.02, .17), (a * .98, .24), (a * .84, .26), (a * .78, .22), (a * .76, .1)], br, at(0, 0, -.1), rot((PI / 2, 0, 0)), n=44)
        lathe([(0, .1), (a * .5, .085), (a * .8, .03)], gl, at(0, 0, 0), rot((PI / 2, 0, 0)), n=36)
        for i in range(8):
            t = i / 8 * TAU + .2; cyl(.04, .06, br, at(math.cos(t) * a * 1.07, math.sin(t) * a * 1.07, .02), rot((PI / 2, 0, 0)), .01, 6)
        for k in (range(-1, 2) if bars else ()):
            h = math.sqrt(1 - (k * .42) ** 2) * a * .86; tube([at(k * a * .42, -h, .14), at(k * a * .42, -h * .6, .27), at(k * a * .42, h * .6, .27), at(k * a * .42, h, .14)], .026, br, 6, 8)
            if bars > 1: tube([at(-h, k * a * .42, .15), at(-h * .6, k * a * .42, .285), at(h * .6, k * a * .42, .285), at(h, k * a * .42, .15)], .022, br, 6, 8)
    port((0, 1.78, 1.13), (0, 0, 0), .52, 0); port((1.12, 1.8, .22), (0, 1.35, 0), .36, 2); port((-1.12, 1.8, .22), (0, -1.35, 0), .36, 2); port((0, 2.58, .72), (-.86, 0, 0), .3, 2)
    # the front glass's hinge and swing bolt, the air elbow, the spit cock
    box(.12, .3, .12, br, (-.66, 1.78, 1.12), b=.03); cyl(.035, .36, br, (-.68, 1.6, 1.17), n=12); tube([(.62, 1.78, 1.16), (.78, 1.78, 1.2), (.84, 1.86, 1.2)], .045, br, 5, 10)
    tube([(.42, 2.3, -.95), (.62, 2.5, -1.2), (.78, 2.35, -1.45), (.8, 2.0, -1.5)], .13, br, 6, 16); torus(.15, .04, br, (.8, 2.02, -1.5), (PI / 2, 0, 0), 24, 8)
    tube([(.8, 2.0, -1.5), (.85, 1.2, -1.75), (1.3, .35, -1.95), (2.1, .14, -1.6), (2.75, .13, -.7), (2.5, .13, .3)], .105, M('#5b2f26', .75, 0, 'cloth'), 12, 14)
    cyl(.05, .3, br, (-.62, 1.3, .93), (1.2, -.5, 0), n=14); box(.2, .04, .05, br, (-.74, 1.37, 1.2), (0, -.5, .3), .015)


def rocks():
    st, sd = M('#4b5a5c', .92, 0, 'stone'), M('#6f6a58', .96, 0, 'stone')
    for x, z, a, h, m in ((0, 0, .62, .8, st), (.72, .28, .4, .7, st), (-.62, .34, .34, .62, sd), (.2, .66, .26, .6, sd), (-.95, -.05, .22, .7, st)):
        o = ball(a, m, (x, a * .32 * h, z), (1.1, h, .95), (0, x * 3, 0), 28); bumps(o, a * .42, a * .85, 4, x * 9 + z); o['smooth'] = 50


def coral():
    """Branches that split and split again, melted together so that no joint shows."""
    m, objs = M('#c8503f', .7, 0, 'stone'), []
    def limb(a, d, l, r, k):
        b = a + d * l; c = a.lerp(b, .5) + V((R.uniform(-.08, .08), 0, R.uniform(-.06, .06))); objs.append(tube([a, c, b], [r, r * .8], m, 4, 9)); objs.append(ball(r * .86, m, b, n=10))
        if k == 0: return
        for i in range(2 if k < 4 else 3): e = (d + V((R.uniform(-1.25, 1.25), R.uniform(.0, .4), R.uniform(-.8, .8)))).normalized(); limb(b, e, l * R.uniform(.72, .95), r * .78, k - 1)
    limb(V((0, -.05, 0)), V((0, 1, 0)), .4, .13, 5); o = fuse(objs, .03, 2, .4); bumps(o, .01, .05, 2); top = max(v.co.y for v in o.data.vertices); tint(o, lambda c: mixc('#b8442f', '#f0c3a2', (c.y / top - .55) * 2.1 + noise.noise(c * 7) * .15))


def tubes():
    m, d = M('#a884b8', .72, 0, 'stone'), M('#3d2a48', .9)
    for i, (x, z, h, a) in enumerate(((0, 0, 1.25, .2), (.34, .1, .9, .17), (-.3, .12, 1.02, .18), (.1, .36, .68, .15), (-.12, -.3, 1.45, .17), (.44, -.24, .6, .14))):
        q = x * .5; lathe([(a * .72, 0), (a * .8, h * .4), (a, h * .85), (a * 1.14, h * .97), (a * 1.1, h), (a * .86, h * .98), (a * .72, h * .8), (0, h * .6)], [m, d], (x, 0, z), (z * .4, 0, -q), n=52, sm=4, smooth=180, wob=lambda t, y: 1 + .045 * math.sin(t * 9) + .03 * math.sin(y * 14 + t * 2), mats=lambda y, r: 0)


def starfish():
    m, w = M('#c9643a', .8, 0, 'stone'), M('#eecfa6', .8); n = 90; vs, fs = [], []
    ar = lambda t: .2 + .5 * (.5 + .5 * math.cos(5 * t)) ** 1.7
    for j in range(13):
        q = j / 12
        for i in range(n): t = i / n * TAU; a = ar(t) * q; e = max(0, 1 - q ** 2.4) ** .6; vs.append((math.sin(t) * a, .015 + (.17 - .1 * (a / .7)) * e, math.cos(t) * a))
    for j in range(12):
        for i in range(n): k = (i + 1) % n; fs.append((j * n + i, (j + 1) * n + i, (j + 1) * n + k, j * n + k))
    o = put(recalc(frm(vs, fs)), m, smooth=180); bumps(o, .012, .05, 2)
    for k in range(5):
        for i in range(8): u = .06 + i * .078; t = k * TAU / 5; ball(.021 - i * .0012, w, (math.sin(t) * u, .188 - u * .15, math.cos(t) * u), n=8)
        for sd in (-1, 1):
            for i in range(5): u = .14 + i * .09; t = k * TAU / 5 + sd * (.26 - i * .03); ball(.015, w, (math.sin(t) * u, .16 - u * .15, math.cos(t) * u), n=6)


# ================================================= Code2Create: a spring night =================================================
def tree():
    bark, tips = M('#4a3238', .95, 0, 'bark'), []
    def limb(a, d, l, r, k):
        n = 4; P = [a]; q = d.copy()
        for i in range(n): q = (q + V((R.uniform(-.3, .3), R.uniform(-.1, .16), R.uniform(-.3, .3))) * (.7 if k < 5 else .35)).normalized(); P.append(P[-1] + q * l / n)
        tube(P, [r, r * .82, r * .66], bark, 4, 12 if k > 3 else 7, smooth=180)
        if k <= 2:
            for p in P[1:]: tips.append(p)
        if k == 0: return
        c = 3 if k == 5 else 2 + (R.random() < .45)
        for i in range(c):
            t = i / c * TAU + R.uniform(-.5, .5); e = (q * .75 + V((math.cos(t) * .95, R.uniform(-.05, .42), math.sin(t) * .7))).normalized(); limb(P[-1] - q * .02, e, l * R.uniform(.62, .82), r * .62, k - 1)
    limb(V((0, .1, 0)), V((.16, 1, .02)).normalized(), 1.25, .3, 5)
    for i in range(7): t = i / 7 * TAU + .3; tube([(math.cos(t) * .1, .5, math.sin(t) * .1), (math.cos(t) * .3, .16, math.sin(t) * .28), (math.cos(t) * .72, -.02, math.sin(t) * .62)], [.17, .13, .03], bark, 5, 8, smooth=180)
    S.meta['tips'] = [[round(c, 2) for c in p] for p in tips]


def skylantern():
    """The paper lanterns let go in the posts: a tapered paper bag over a wire ring with a flame in it."""
    prof = [(.34, 0), (.4, .22), (.47, .5), (.5, .8), (.47, 1.02), (.36, 1.17), (.18, 1.24), (0, 1.25)]; sq = lambda t, y: 1 + .07 * math.cos(4 * t) + .012 * math.sin(t * 12 + y * 5)
    tint(lathe(prof, M('#ff9f43', .9, 0, 'paper', .62), n=44, sm=4, smooth=180, wob=sq), lambda c: mixc('#ffd07a', '#c8501f', c.y / 1.0 - .02) if c.y < .85 else mixc('#c8501f', '#8a3518', (c.y - .85) / .4)); lathe([(a * .97, y) for a, y in prof[:-1]], M('#ffd58a', .9, 0, 'paper', .95), n=44, sm=2, smooth=180, wob=sq)
    torus(.34, .018, dbrass(), (0, .01, 0), (PI / 2, 0, 0), 36, 8); tube([(-.34, .01, 0), (.34, .01, 0)], .008, iron(), 0, 6); tube([(0, .01, -.34), (0, .01, .34)], .008, iron(), 0, 6); lathe([(0, .02), (.06, .05), (.075, .12), (.04, .22), (0, .34)], M('#fff0c0', .5, 0, 'plain', 1), n=16, sm=3, smooth=180)


def mound():
    """The grass bank under the tree, with fallen petals on it."""
    g = M('#2f3b2a', .97, 0, 'felt'); o = lathe([(0, .42), (.6, .38), (1.3, .24), (2.0, .08), (2.35, 0)][::-1], g, n=56, sm=3, smooth=180, wob=lambda t, y: 1 + .09 * math.sin(3 * t + 1) + .06 * math.sin(5 * t)); bumps(o, .05, .3, 3)
    for i in range(230):
        t, a = R.uniform(0, TAU), 2.25 * math.sqrt(R.random()); h = .42 * max(0, 1 - (a / 2.3) ** 1.6); k = R.uniform(.09, .2); q = R.uniform(-.5, .5)
        x, z = math.sin(t) * a, math.cos(t) * a; tube([(x, h - .04, z), (x + q * .05, h + k * .6, z), (x + q * .2, h + k * 1.25, z)], [.03, .022, .003], M(R.choice(['#4b6139', '#5c7443', '#3f5633']), .9), 2, 4, cap=False)
    for i in range(70):
        t, a = R.uniform(0, TAU), 2.2 * math.sqrt(R.random()); h = .42 * max(0, 1 - (a / 2.3) ** 1.6) + .035; lathe([(0, 0), (.07, .006), (.1, .026)], M(R.choice(['#e98fb0', '#f3b6cb', '#d96d97']), .8), (math.sin(t) * a, h, math.cos(t) * a), (R.uniform(-.4, .4), R.uniform(0, 6), R.uniform(-.4, .4)), (1, 1, .7), 7, smooth=180)


def stones():
    for x, z, a in ((0, 0, .42), (.62, .22, .28), (-.5, .26, .22), (.22, .5, .16)):
        o = ball(a, M('#4d474b', .9, 0, 'stone'), (x, a * .34, z), (1.15, .6, .95), (0, x * 4, 0), 26); bumps(o, a * .2, a * 1.1, 4, x * 5); o['smooth'] = 60


# ================================================= OCS: the club's board game =================================================
def die():
    """Cream dice with sunken pips: one red, the rest black, as on the site."""
    o = apply(bevel(box(1, 1, 1, M('#e9dfc8', .32), (0, .5, 0), b=0), .16, 5)); bk, rd = M('#1a1719', .5), M('#c33328', .5)
    P = {1: [(0, 0)], 6: [(-1, -1), (1, 1), (-1, 1), (1, -1), (-1, 0), (1, 0)], 2: [(-1, -1), (1, 1)], 5: [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)], 3: [(-1, -1), (0, 0), (1, 1)], 4: [(-1, -1), (1, 1), (-1, 1), (1, -1)]}
    for n, fx in ((1, lambda a, b: (a, 1, b)), (6, lambda a, b: (a, 0, b)), (2, lambda a, b: (a, b + .5, .5)), (5, lambda a, b: (a, b + .5, -.5)), (3, lambda a, b: (.5, a + .5, b)), (4, lambda a, b: (-.5, a + .5, b))):
        cut(o, *[ball(.145 if n == 1 else .1, rd if n == 1 else bk, fx(x * .255, y * .255), n=16) for x, y in P[n]])
    fine(o, .16); o['smooth'] = 34


def token():
    """The biplane from the site's board, cast in pewter like a playing piece."""
    m, d = M('#a9adb5', .34, 1, 'cast'), M('#74777f', .45, 1, 'cast')
    lathe([(0, 0), (.1, .02), (.2, .12), (.25, .35), (.26, .8), (.22, 1.4), (.15, 2.0), (.09, 2.45), (.05, 2.6), (0, 2.62)], m, (0, 1.02, 1.05), (-PI / 2 + .1, 0, 0), (1, 1, 1.12), 30, 4, 180)
    lathe([(0, 0), (.22, .01), (.27, .06), (.27, .2), (.24, .24)], d, (0, 1.0, 1.16), (-PI / 2 + .1, 0, 0), 1, 30)
    around(9, .2, lambda x, y, z, t: cyl(.045, .16, m, (x, 1.0 + z, .97), (0, 0, -t), .01, 10))
    for y, w, z in ((.82, 1.52, .42), (1.62, 1.66, .56)):
        o = ext(rrect(w * 2, .62, .26, 8), .07, m, (0, y, z), (-PI / 2 + .07, 0, 0), .028, 3); shape(o, lambda c, n: V((c.x, c.y, c.z + .05 * (1 - (c.y / .31) ** 2) + abs(c.x) * .07)))
        for i in range(-5, 6): box(.018, .012, .52, d, (i * w * .165, y + .062 + abs(i) * w * .165 * .07 + .025, z), (.07, 0, 0), b=0)
    for x in (-1.15, -.5, .5, 1.15):
        for z in (.28, .72): tube([(x, .87 + abs(x) * .07, z - .06), (x, 1.62 + abs(x) * .07, z + .06)], .024, m, 0, 8)
    for s in (-1, 1): tube([(s * .5, .88, .5), (s * 1.15, 1.66, .5)], .008, d, 0, 5); tube([(s * .5, 1.62, .5), (s * 1.15, .92, .5)], .008, d, 0, 5)
    ext([(-.02, 0), (.0, .42), (.14, .56), (.34, .52), (.42, .3), (.4, 0)], .05, m, (0, 1.2, -1.18), (0, PI / 2, 0), .02, 2); o = ext(rrect(1.15, .34, .15, 6), .05, m, (0, 1.24, -1.36), (-PI / 2 + .1, 0, 0), .02, 2)
    for s in (-1, 1):
        torus(.17, .075, d, (s * .44, .245, .62), (0, PI / 2, 0), 28, 12); cyl(.13, .09, m, (s * .44 - .045, .245, .62), (0, 0, -PI / 2), .02, 20); tube([(s * .16, .84, .5), (s * .4, .26, .62)], .028, m, 0, 8); tube([(s * .16, .84, .78), (s * .4, .26, .62)], .028, m, 0, 8)
    tube([(-.42, .245, .62), (.42, .245, .62)], .022, m, 0, 8); tube([(0, 1.0, -1.35), (0, .5, -1.45), (0, .1, -1.55)], .03, m, 4, 8); ball(.07, d, (0, .075, -1.56), n=12); cut(S.objs[0], ball(.17, d, (0, 1.36, .12), (1, .7, 1.3), n=20)); tube([(-.1, 1.36, .32), (0, 1.5, .34), (.1, 1.36, .32)], .015, m, 5, 6)
    part('prop', (0, 1.0, 1.27)); ball(.09, m, (0, 1.0, 1.27), (1, 1, 1.4), n=18)
    for s in (-1, 1): o = ext(rrect(.17, .66, .08, 6), .035, m, (s * .02, 1.0 + s * .37, 1.29), (0, s * .5, 0), .014, 2)


def house():
    """A moulded playing piece: one solid with real eaves, a grooved door and windows, a stub of chimney."""
    m = M('#2f7d4a', .3); solid_house(m, 1.0, .9, .62, .46, 1)


def hotel():
    m = M('#a93228', .3); solid_house(m, 1.7, 1.0, .95, .52, 3)


def solid_house(m, w, d, h, rf, n):
    o = apply(box(w, h, d, m, (0, h / 2, 0), b=0)); e = .1; roof = apply(ext([(-d / 2 - e, h - .03), (-d / 2 - e, h + .04), (0, h + rf), (d / 2 + e, h + .04), (d / 2 + e, h - .03)], w + e * 2, m, (0, 0, 0), (0, PI / 2, 0), 0.0005, 1)); ch = apply(box(.2, .5, .2, m, (w * .28, h + rf * .72, -.1), b=0)); cut(o, roof, ch, op='UNION')
    k = [ext([(-.13, 0), (.13, 0), (.13, .3), (.09, .38), (0, .42), (-.09, .38), (-.13, .3)], .1, m, (0, -.001, d / 2), b=.001, n=1)]
    for i in range(n): x = (i + 1) * (w / 2) / (n + .55) + .1 * (n == 1); k += [ext(rrect(.19, .22, .02, 2), .07, m, (s * x, h * .6, d / 2), b=.001, n=1) for s in (-1, 1)]
    k += [ext(rrect(.24, .22, .02, 2), .07, m, (s * w / 2, h * .6, 0), (0, PI / 2, 0), b=.001, n=1) for s in (-1, 1)]
    cut(o, *k); bevel(o, .022, 3, 30); fine(o, .3); o['smooth'] = 40


def cards():
    """The site's chance cards, fanned out: a cream edge, a drawn frame, the project's colour."""
    cream, ink = M('#efe4c9', .75, 0, 'paper'), M('#2a2622', .8)
    for i, (c, t) in enumerate((('#e0683f', '?'), ('#3a78b8', 'ACM'), ('#3fae8c', '?'), ('#8a68b8', 'ACM'), ('#cf2f6b', '?'))):
        a = (2 - i) * .27; f = lambda x, y: (math.cos(a) * x - math.sin(a) * (y + 1.5), .03 + i * .034, -(math.sin(a) * x + math.cos(a) * (y + 1.5)) + 1.5); r = (-PI / 2, 0, a)
        ext(rrect(1.15, 1.65, .1), .028, cream, f(0, 0), Euler((-PI / 2, a, 0), 'XYZ'), .006, 1); q = Euler((-PI / 2, a, 0), 'XYZ'); up = lambda x, y, h: tuple(V(f(x, y)) + V((0, h, 0)))
        ext(rrect(1.0, 1.5, .06), .004, ink, up(0, 0, .015), q, 0.0005, 1, holes=[rrect(.96, 1.46, .05)[::-1]]); ext(rrect(.86, .5, .04), .005, M(c, .7, 0, 'paper'), up(0, .42, .016), q, .0005, 1); text(t, .62 if t == '?' else .3, ink if t != '?' else M(c, .7), up(0, -.24 if t == '?' else -.2, .0165), q, .004)
        for y in (-.42, -.52) if t != '?' else (): box(.6, .004, .025, ink, up(0, y, .017), (0, a, 0), b=0)


# ================================================= OCS Design: a tangram =================================================
TAN = [([(0, 1), (1, 1), (.5, .5)], '#5a9a3c'), ([(0, 1), (.5, .5), (0, 0)], '#d8572b'), ([(1, 1), (1, .5), (.75, .75)], '#6d55b5'), ([(.75, .75), (1, .5), (.75, .25), (.5, .5)], '#dcb71c'), ([(.5, .5), (.75, .25), (.25, .25)], '#d98aac'), ([(.25, .25), (.75, .25), (.5, 0), (0, 0)], '#2e90c8'), ([(1, .5), (1, 0), (.5, 0)], '#b8332e')]


def paint(c): return M(c, .42, 0, 'wood')


def inset(q, g):
    c = V((sum(p[0] for p in q) / len(q), sum(p[1] for p in q) / len(q), 0)); area = sum(q[i][0] * q[(i + 1) % len(q)][1] - q[(i + 1) % len(q)][0] * q[i][1] for i in range(len(q))); q = q if area > 0 else q[::-1]; n = len(q); out = []
    for i in range(n):
        a, b, d = V((*q[i - 1], 0)), V((*q[i], 0)), V((*q[(i + 1) % n], 0)); u, v = (b - a).normalized(), (d - b).normalized(); n1, n2 = V((-u.y, u.x, 0)), V((-v.y, v.x, 0)); k = (n1 + n2) / (1 + n1.dot(n2)); out.append((b.x + k.x * g, b.y + k.y * g))
    return out


def tray():
    """The landing page's puzzle as the real thing: seven painted wooden pieces in a beech tray."""
    w, S_ = M('#a77c4c', .55, 0, 'wood'), 3.1; box(S_ + .5, .1, S_ + .5, M('#6e4c2c', .7, 0, 'wood'), (0, .05, 0), b=.02)
    for s in (-1, 1): box(S_ + .5, .34, .19, w, (0, .2, s * (S_ / 2 + .155)), b=.045, n=3); box(.19, .34, S_ + .12, w, (s * (S_ / 2 + .155), .2, 0), b=.045, n=3)
    for i, (q, c) in enumerate(TAN):
        if i == 3: continue
        ext(inset([(x * S_ - S_ / 2, y * S_ - S_ / 2) for x, y in q], .022), .26, paint(c), (0, .235, 0), (-PI / 2, 0, 0), .035, 3)
    q = inset([(x * S_ - S_ / 2, y * S_ - S_ / 2) for x, y in TAN[3][0]], .022); c = [sum(p[k] for p in q) / 4 for k in (0, 1)]; ext([(x - c[0], y - c[1]) for x, y in q], .26, paint(TAN[3][1]), (c[0] + .28, .52, -c[1] + .1), (-PI / 2 - .2, .32, .12), .035, 3) # the last piece, going in


def camera_figure():
    """The film camera the site builds from the seven pieces for its video editing team."""
    k = 1.2; P = lambda q, c: ext(inset([(x * k, y * k) for x, y in q], .012), .42, paint(c), b=.04, n=3)
    P([(.5, .02), (1.5, .02), (.5, 1.02)][:3], '#5a9a3c'); P([(1.5, .02), (1.5, 1.02), (.5, 1.02)], '#d8572b'); P([(0, .32), (.5, .32), (.5, .82), (0, .82)], '#dcb71c'); P([(.75, 1.02), (1.25, 1.02), (.75, 1.52)], '#d98aac'); P([(1.25, 1.02), (1.25, 1.52), (.75, 1.52)], '#6d55b5'); P([(1.5, .74), (1.98, .34), (1.98, 1.2)], '#b8332e'); P([(1.5, .72), (1.5, .4), (1.98, .0), (1.98, .32)], '#2e90c8')
    for o in S.objs: o.matrix_world = Matrix.Translation((-k, 0, 0)) @ o.matrix_world


def paintpot():
    tin = M('#a9abae', .32, 1, 'brushed'); c = '#dcb71c'; wet = M(c, .16, 0, 'plain'); lathe([(0, 0), (.6, 0), (.63, .03), (.61, .06), (.61, 1.02), (.64, 1.06), (.64, 1.1), (.57, 1.1), (.55, 1.06), (.57, 1.0), (.57, .86)], tin, n=48); lathe([(0, .9), (.4, .895), (.57, .915)], wet, n=40, sm=3, smooth=180)
    o = lathe([(.614, .22), (.622, .24), (.622, .84), (.614, .86)], M('#efe6d2', .8, 0, 'paper'), n=48); pass
    for t, l in ((.5, .5), (.78, .3), (.25, .22), (-.9, .36)): tube([(math.sin(t) * .6, 1.1, math.cos(t) * .6), (math.sin(t) * .655, 1.06, math.cos(t) * .655), (math.sin(t) * .635, 1.04 - l * .6, math.cos(t) * .635), (math.sin(t) * .635, 1.04 - l, math.cos(t) * .635)], [.05, .05, .035, .055], wet, 6, 10, smooth=180)
    tube([(-.63, .9, 0), (-.75, .5, .5), (0, .28, .78), (.75, .5, .5), (.63, .9, 0)], .018, tin, 10, 8)


def brush():
    """A flat brush laid down wet."""
    lathe([(0, 0), (.05, .02), (.075, .2), (.07, .9), (.1, 1.55), (.085, 1.9), (0, 1.92)], M('#23415f', .35, 0, 'wood'), (-1.6, .11, 0), (0, 0, -PI / 2), 1, 20, 4, 180); o = lathe([(.088, 0), (.092, .05), (.088, .08), (.092, .3), (.088, .34), (.094, .5), (0, .5)], M('#b9a06a', .3, 1, 'brushed'), (.28, .11, 0), (0, 0, -PI / 2), (1.0, 1, 1.35), 24)
    for i in range(46): z = R.uniform(-1, 1) * .115; y = R.uniform(-.06, .06); tube([(.76, .11 + y, z), (1.05, .1 + y * .9, z * 1.12), (1.3 + R.uniform(-.03, .03) - abs(z) * .3, .06 + y * .5, z * .95)], [.014, .012, .005], M('#8a6a44' if i % 3 else '#6b4e30', .8), 3, 5)
    lathe([(0, 0), (.09, .04), (.1, .2), (.05, .33), (0, .36)], M('#dcb71c', .18), (1.0, .085, 0), (0, 0, -PI / 2), (.62, 1, 1.2), 18, 4, 180)


PAGES = {'zod': [helmet, rocks, coral, tubes, starfish], 'c2c': [tree, skylantern, mound, stones], 'ocs': [die, token, house, hotel, cards], 'ocsd': [tray, camera_figure, paintpot, brush]}
