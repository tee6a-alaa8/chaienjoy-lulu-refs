# يضيف حرف «گ» (U+06AF) لخط Tajawal: الخط الأصلي ما بيه، والكلام العراقي بيه «نگدر، يگول، گلّنا».
# نبنيه من «ك» بكل أشكاله: نشيل الهمزة الصغيرة اللي جوّه (بالمنفرد والأخير)، ونضيف الشحطة الثانية فوق.
# الاستعمال: python3 assets-src/patch-gaf.py <ملفات ttf أو woff2>  (يعدّل الملفات بمكانها، ويتجاهل الملف المعدّل من قبل)
import sys
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphCoordinates

FORMS = {'isol': 'uni0643', 'fina': 'uniFEDA', 'init': 'uniFEDB', 'medi': 'uniFEDC'}
NEW = {'isol': 'uni06AF', 'fina': 'uni06AF.fina', 'init': 'uni06AF.init', 'medi': 'uni06AF.medi'}
# الشحطة الثانية تنحسب من شكل الكاف بكل وزن (400، 500، 700، 800):
# موازية لشحطة الكاف المايلة، فوقها بفراغ صغير، وأنحف منها شوية (مثل الگاف بالخطوط الكوفية)

def contours(glyf, name):
    g = glyf[name]
    coords, ends, flags = g.getCoordinates(glyf)
    out, start = [], 0
    for e in ends:
        out.append((list(coords[start:e + 1]), list(flags[start:e + 1])))
        start = e + 1
    return out

def bars(glyf):
    """يرجّع شحطة أول/وسط الكلمة وشحطة المنفرد/الآخر، محسوبة من شكل الكاف بهذا الوزن."""
    pts = [tuple(p) for p in contours(glyf, 'uniFEDB')[0][0]]
    ymax = max(y for _, y in pts)
    top = sorted([p for p in pts if p[1] == ymax])
    tl, tr = top[0], top[-1]
    prev = pts[pts.index(tl) - 1]               # الحافة الخارجية للشحطة المايلة: من prev لـ tl
    k = (tl[1] - prev[1]) / (tl[0] - prev[0])    # الميل
    w = tr[0] - tl[0]                            # عرض الشحطة
    gap, thick = 0.46 * w, 0.82 * w
    lo, hi = ymax - 45, ymax + 145
    x_low = lambda y: prev[0] + (y - prev[1] - gap) / k
    x_up = lambda y: prev[0] + (y - prev[1] - gap - thick) / k
    diag = [(x_up(lo), lo), (x_low(lo), lo), (x_low(hi), hi), (x_up(hi), hi)]
    # العمود (منفرد وآخر): نحط نفس الشحطة فوق راس العمود
    sp = [tuple(p) for p in contours(glyf, 'uni0643')[0][0]]
    smax = max(y for _, y in sp)
    st_tr = [p for p in sp if p[1] == smax][0]
    st_tl = sp[sp.index(st_tr) - 1]
    ws = st_tr[0] - st_tl[0]
    bw, h = thick / k, hi - lo
    x0, y0 = st_tl[0] - 0.5 * ws, st_tl[1] + 0.5 * ws
    stem = [(x0, y0), (x0 + bw, y0), (x0 + bw + h / k, y0 + h), (x0 + h / k, y0 + h)]
    return diag, stem

def patch(path):
    f = TTFont(path)
    if 0x06AF in f.getBestCmap() or any(v not in f.getGlyphOrder() for v in FORMS.values()):
        print('skip', path); return
    glyf, hmtx = f['glyf'], f['hmtx']
    order = f.getGlyphOrder()
    diag, stem = bars(glyf)
    for form, kaf in FORMS.items():
        cs = contours(glyf, kaf)
        body = cs[:1]  # الكونتور الأول = جسم الحرف، والثاني (إذا موجود) = الهمزة الصغيرة
        bar = diag if form in ('init', 'medi') else stem
        # اتجاه الرسم لازم يطابق جسم الحرف حتى ما ينثقب
        allc = body + [(bar[::-1], [1] * 4)]
        g = Glyph(); g.numberOfContours = len(allc)
        pts, fl, ends = [], [], []
        for c in allc:
            pts += [(round(x), round(y)) for x, y in c[0]]; fl += c[1]; ends.append(len(pts) - 1)
        g.coordinates = GlyphCoordinates(pts); g.flags = bytearray(fl); g.endPtsOfContours = ends; g.program = glyf[kaf].program
        name = NEW[form]
        glyf.glyphs[name] = g; order.append(name)
        hmtx.metrics[name] = hmtx.metrics[kaf]
        g.recalcBounds(glyf)
    f.setGlyphOrder(order); glyf.glyphOrder = order
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap[0x06AF] = NEW['isol']
    gs = f['GSUB'].table
    for fr in gs.FeatureList.FeatureRecord:
        if fr.FeatureTag in ('init', 'medi', 'fina'):
            for li in fr.Feature.LookupListIndex:
                for st in gs.LookupList.Lookup[li].SubTable:
                    m = getattr(st, 'mapping', None)
                    if m is not None and 'uni0643' in m:
                        m['uni06AF'] = NEW[fr.FeatureTag]
    if 'GDEF' in f and f['GDEF'].table.GlyphClassDef:
        cd = f['GDEF'].table.GlyphClassDef.classDefs
        for form, kaf in FORMS.items():
            if kaf in cd: cd[NEW[form]] = cd[kaf]
    f['maxp'].numGlyphs = len(order)
    f.save(path)
    print('patched', path)

for p in sys.argv[1:]:
    patch(p)
