# يضيف حرف «چ» (U+0686) لخط Tajawal: الخط الأصلي ما بيه هذا الحرف، والكارت مليان «كوبچ، عندچ، إلچ».
# نبنيه من «ج» بكل أشكاله (منفرد، أول، وسط، آخر) ونبدّل نقطته بالنقاط الثلاث مال «پ».
# الاستعمال: python3 assets-src/patch-che.py <ملفات ttf أو woff2>  (يعدّل الملفات بمكانها، ويتجاهل الملف المعدّل من قبل)
import sys
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates

FORMS = {'isol': ('uni062C', 'uni067E'), 'fina': ('uniFE9E', 'uniFB57'), 'init': ('uniFE9F', 'uniFB58'), 'medi': ('uniFEA0', 'uniFB59')}
NEW = {'isol': 'uni0686', 'fina': 'uni0686.fina', 'init': 'uni0686.init', 'medi': 'uni0686.medi'}

def contours(glyf, name):
    g = glyf[name]
    coords, ends, flags = g.getCoordinates(glyf)
    out, start = [], 0
    for e in ends:
        out.append((list(coords[start:e + 1]), list(flags[start:e + 1])))
        start = e + 1
    return out

def bbox(pts):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return min(xs), min(ys), max(xs), max(ys)

def area(c):
    x0, y0, x1, y1 = bbox(c[0]); return (x1 - x0) * (y1 - y0)

def center(cs):
    pts = [p for c in cs for p in c[0]]
    x0, y0, x1, y1 = bbox(pts); return (x0 + x1) / 2, (y0 + y1) / 2

def patch(path):
    f = TTFont(path)
    cmap = f.getBestCmap()
    if 0x0686 in cmap or 'uni062C' not in f.getGlyphOrder() or 'uni067E' not in f.getGlyphOrder():
        print('skip', path); return
    glyf, hmtx = f['glyf'], f['hmtx']
    # إذا الملف جزء (subset) وما بيه بعض الأشكال، نكتفي باللي موجود
    forms = {k: v for k, v in FORMS.items() if v[0] in glyf.glyphs and v[1] in glyf.glyphs}
    order = f.getGlyphOrder()
    for form, (jeem, peh) in forms.items():
        jc = contours(glyf, jeem); pc = contours(glyf, peh)
        jc_sorted = sorted(jc, key=area)
        dot = jc_sorted[0]; body = [c for c in jc if c is not dot]
        dots = sorted(pc, key=area)[:3]
        (dx, dy), (px, py) = center([dot]), center(dots)
        moved = [([(x - px + dx, y - py + dy) for x, y in c[0]], c[1]) for c in dots]
        allc = body + moved
        g = Glyph(); g.numberOfContours = len(allc)
        pts, fl, ends = [], [], []
        for c in allc:
            pts += [(round(x), round(y)) for x, y in c[0]]; fl += c[1]; ends.append(len(pts) - 1)
        g.coordinates = GlyphCoordinates(pts); g.flags = bytearray(fl); g.endPtsOfContours = ends; g.program = glyf[jeem].program
        name = NEW[form]
        glyf.glyphs[name] = g; order.append(name)
        hmtx.metrics[name] = hmtx.metrics[jeem]
        g.recalcBounds(glyf)
    f.setGlyphOrder(order)
    glyf.glyphOrder = order
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap[0x0686] = NEW['isol']
    gs = f['GSUB'].table
    for fr in gs.FeatureList.FeatureRecord:
        if fr.FeatureTag in ('init', 'medi', 'fina'):
            for li in fr.Feature.LookupListIndex:
                for st in gs.LookupList.Lookup[li].SubTable:
                    m = getattr(st, 'mapping', None)
                    if m is not None and 'uni062C' in m and fr.FeatureTag in forms:
                        m['uni0686'] = NEW[fr.FeatureTag]
    # GDEF: نخلي الحرف الجديد "حرف أساسي" مثل ج
    if 'GDEF' in f and f['GDEF'].table.GlyphClassDef:
        cd = f['GDEF'].table.GlyphClassDef.classDefs
        for form, (jeem, _) in forms.items():
            if jeem in cd: cd[NEW[form]] = cd[jeem]
    f['maxp'].numGlyphs = len(order)
    f.save(path)
    print('patched', path, sorted(forms))

for p in sys.argv[1:]:
    patch(p)
