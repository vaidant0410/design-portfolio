"""blender -b -t 6 --python-exit-code 1 --python build.py -- [pages or models]   writes ../../i/3d/<page>.bin (see kit.py)"""
import sys, os, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import kit, scenes_a, scenes_b
want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for page, models in {**scenes_a.PAGES, **scenes_b.PAGES}.items():
    if want and page not in want: continue
    out, t0 = {}, time.time()
    for fn in models:
        kit.begin(fn.__name__); fn(); out[fn.__name__] = kit.finish(); print('  %-10s %6d verts %6d tris' % (fn.__name__, sum(p['v'] for p in out[fn.__name__]['parts'].values()), sum(p['i'] for p in out[fn.__name__]['parts'].values()) // 3))
    a, b = kit.pack(os.path.join(HERE, '..', '..', 'i', '3d', page + '.bin'), out); print('PAGE %s: %d KB, %d KB packed, %.1f s' % (page, a // 1024, b // 1024, time.time() - t0))
