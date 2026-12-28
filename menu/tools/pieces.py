"""المكونات اللي تطير حول الكوب، من صور تصوير واقعي: يقصّها ويصفّها بصور المنيو.
python3 tools/pieces.py <مجلد الصور>
  i/bubble, i/bobo, i/sago   12 خانة: 8 حبات مفردة وبعدها 4 متلاصقات (الساغو 4 وبعدها 8)
  i/grain, i/cocoa, i/biscuit, i/cream, i/violet   3 موجات بودرة، 3 انفجارات بقطعها، وتحتهم 22 فتاتة
  i/bits   سطر لكل نوع قطع · i/f/*   فواكه ومكسرات
  l/*   السوائل، وl/map طريق السائل: أحمر = وين واصل على طول الشريط، أخضر = بعده عن نصه"""
import os
import sys
import cv2
import numpy as np
from scipy import ndimage as nd

SRC = sys.argv[1].rstrip('/') + '/'
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/img/'
step = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def load(n):
    return cv2.imread(SRC + n + '.png')[..., :3].astype(np.float32)


def fill(m, small=0):
    """يسد الفراغات الصغيرة بس. small=0 يسدها كلها"""
    h = nd.binary_fill_holes(m) & ~m
    if small:
        l, n = nd.label(h)
        if n:
            s = nd.sum(h, l, range(1, n + 1))
            h = np.isin(l, 1 + np.nonzero(s < small)[0])
    return m | h


def grey(n):
    """قطعة على خلفية رصاصية ثابتة: شفافية ناعمة، ولون الحافة ينظف من الرصاصي"""
    I = load(n)
    B = np.median(np.concatenate([I[:20].reshape(-1, 3), I[-20:].reshape(-1, 3)]), 0)
    low = cv2.GaussianBlur(I, (0, 0), 60) * 0 + B
    D = cv2.GaussianBlur(np.abs(I - low), (0, 0), 0.8).max(2)
    s = nd.binary_opening(D > 15, iterations=1)
    s = fill(s, 0)
    hole = nd.binary_opening(s & (D < 5), iterations=3)
    l, k = nd.label(hole)
    if k:
        z = nd.sum(hole, l, range(1, k + 1))
        s &= ~np.isin(l, 1 + np.nonzero(z > 900)[0])
    core = nd.binary_erosion(s, iterations=4)
    near = nd.maximum_filter(np.where(core, np.maximum(D, 24), 0), 13)  # فرق القطعة نفسها عن الخلفية يم هاي الحافة: منه نعرف شكد مغطّية النقطة
    a = np.where(core, 1, np.clip((D / np.maximum(near, 24) - 0.16) / 0.74, 0, 1) * nd.binary_dilation(s, iterations=1))
    C = np.clip((I - (1 - a[..., None]) * B) / np.maximum(a[..., None], 0.05), 0, 255)
    return np.dstack([C * a[..., None], a * 255])


def solid(n, cut=20):
    """قطعة شفافة على أسود: لونها هو نفسه، والشفافية من حدودها"""
    I = load(n)
    M = cv2.GaussianBlur(I.max(2), (0, 0), 0.8)
    s = fill(nd.binary_opening(M > cut, iterations=2), 0)
    a = np.where(nd.binary_erosion(s, iterations=2), 1, step(M, 6, 60) * nd.binary_dilation(s, iterations=1))
    return np.dstack([I * (a > 0)[..., None], a * 255])


def dust(n):
    """بودرة على أسود: الكثيف يغطي، والخفيف يشف"""
    I = np.maximum(load(n) - 4, 0)
    M = I.max(2)
    ref = np.percentile(M[M > 40], 80)
    a = np.clip(M / (ref * 0.72), 0, 1) ** 0.9
    if n.startswith('cream'):  # الخفيف ياخذ لون البودرة نفسها، حتى ما يبين رصاصي من ضوه الخلفية
        C = I / np.maximum(a, 0.02)[..., None]
        hue = np.median(C[M > ref * 0.85], axis=0)
        w = np.clip((a - 0.5) / 0.45, 0, 1)
        w = (w * w * (3 - 2 * w))[..., None]
        L = np.clip(C.max(2) / max(hue.max(), 1), 0.86, 1)[..., None]
        I = np.clip(hue * L * (1 - w) + C * w, 0, 255) * a[..., None]
        return np.dstack([I, a * 255])
    return np.dstack([I, np.maximum(a * 255, M)])


def pieces(P, join=24):
    """القطع مرتبة سطر سطر"""
    m = P[..., 3] > 60
    l, n = nd.label(nd.binary_dilation(m, iterations=join))
    B = []
    for i, (y, x) in enumerate(nd.find_objects(l)):
        q = (l[y, x] == i + 1) & m[y, x]
        if q.sum() < 400:
            continue
        yy, xx = np.nonzero(q)
        B.append([y.start + yy.min(), y.start + yy.max() + 1, x.start + xx.min(), x.start + xx.max() + 1, i + 1])
    B.sort(key=lambda b: b[0] + b[1])
    rows = []
    for b in B:
        c = (b[0] + b[1]) / 2
        if rows and c - rows[-1][0] < 0.09 * P.shape[0]:
            rows[-1][1].append(b)
        else:
            rows.append([c, [b]])
    out = []
    for _, r in rows:
        for b in sorted(r, key=lambda b: b[2]):
            y0, y1, x0, x1 = max(0, b[0] - 3), b[1] + 3, max(0, b[2] - 3), b[3] + 3
            out.append(P[y0:y1, x0:x1] * (l[y0:y1, x0:x1] == b[4])[..., None])
    return out


def cell(p, s, pad=3, scale=None):
    h, w = p.shape[:2]
    k = scale or (s - 2 * pad) / max(h, w)
    q = cv2.resize(p, (max(1, round(w * k)), max(1, round(h * k))), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
    c = np.zeros((s, s, 4), np.float32)
    y, x = (s - q.shape[0]) // 2, (s - q.shape[1]) // 2
    c[y:y + q.shape[0], x:x + q.shape[1]] = np.clip(q, 0, 255)
    return c


def sheet(cells, cols):
    s = cells[0].shape[0]
    n = -(-len(cells) // cols)
    W = np.zeros((n * s, cols * s, 4), np.float32)
    for i, c in enumerate(cells):
        W[i // cols * s:(i // cols + 1) * s, i % cols * s:(i % cols + 1) * s] = c
    return W


def straight(P):
    a = P[..., 3:]
    return np.dstack([np.clip(P[..., :3] / np.maximum(a / 255, 1 / 255), 0, 255) * (a > 0), a]).round().astype(np.uint8)


def save(P, n, q=88):
    cv2.imwrite(R + n + '.webp', straight(P), [cv2.IMWRITE_WEBP_QUALITY, q])
    print(n, P.shape[1], 'x', P.shape[0], os.path.getsize(R + n + '.webp') // 1024, 'KB')


def tint(P, bgr, g=1.0):
    return np.dstack([np.clip(255 * (P[..., :3] / 255) ** g * np.array(bgr), 0, 255), P[..., 3]])


def balls():
    for src, n, order in (('boba2', 'bubble', None), ('bobo1', 'bobo', None), ('sago1', 'sago', 'rows')):
        L = pieces(solid(src) if src == 'sago1' else grey(src))
        assert len(L) == 12, (src, len(L))
        if not order:
            area = [(p[..., 3] > 128).sum() for p in L]
            L = [L[i] for i in np.argsort(area)]
        save(sheet([cell(p, 240) for p in L], 6), 'i/' + n)


def powders():
    keep = {}
    for src, n in (('matcha1', 'grain'), ('cocoa1', 'cocoa'), ('crumb1', 'biscuit'), ('cream1', 'cream')):
        P = dust(src)
        h, w = P.shape[0] // 2, P.shape[1] // 3
        C = []
        for r in range(2):
            for c in range(3):
                q = P[r * h:(r + 1) * h, c * w:(c + 1) * w].copy()
                y, x = np.ogrid[:h, :w]
                e = np.minimum(np.minimum(y, h - 1 - y) / (h * 0.07), np.minimum(x, w - 1 - x) / (w * 0.07))
                C.append(cell(q * np.clip(e, 0, 1)[..., None], 480, 0))
        A = sheet(C, 3)
        # فتات مفردة من نفس الصورة
        m = P[..., 3] > 150
        m[:h] = False
        l, k = nd.label(nd.binary_opening(m, iterations=1))
        big = []
        for i, (y, x) in enumerate(nd.find_objects(l)):
            q = l[y, x] == i + 1
            s = max(q.shape)
            if 14 < s < 260 and q.mean() > 0.45:
                big.append((q.sum(), i + 1, y, x))
        big.sort(key=lambda b: -b[0])
        keep[n] = []
        for _, i, y, x in big:  # الحافة تاخذ لون القطعة من جوّه، حتى ما يبقى إطار غامق
            q = np.pad(l[y, x] == i, 3)
            c = np.pad(P[y, x, :3] / np.maximum(P[y, x, 3:] / 255, 0.6), ((3, 3), (3, 3), (0, 0)), 'edge')
            core = nd.binary_erosion(q, iterations=2)
            j = nd.distance_transform_edt(~(core if core.any() else q), return_distances=False, return_indices=True)
            keep[n].append(np.dstack([np.clip(c[j[0], j[1]], 0, 255), np.full(q.shape, 255.)]) * nd.gaussian_filter(q.astype(np.float32), 0.8)[..., None])
        S = [p for p in keep[n] if max(p.shape[:2]) < 150][:22]
        while len(S) < 22:
            S.append(S[len(S) % max(1, len(S))][:, ::-1])
        row = np.zeros((64, 1440, 4), np.float32)
        for i, p in enumerate(S):
            row[:, i * 64:(i + 1) * 64] = cell(p, 64, 2, min(60 / max(p.shape[:2]), 1.5))
        A = np.vstack([A, row])
        if n == 'cream':
            save(tint(A, (0.93, 0.66, 0.8), 1.05), 'i/violet', 78)
            A[..., :3] = np.minimum(A[..., :3] * np.array([1.16, 1.28, 1.34]), A[..., 3:])  # كريمي دافي وفاتح، حتى ما يبين رصاصي على خلفية المنيو البنية
        save(A, 'i/' + n, 78)
    return keep


def bits(keep):
    s, old = 176, cv2.imread(R + 'i/bits.webp', -1).astype(np.float32)
    old[..., :3] *= old[..., 3:] / 255
    pist, nut, rose, shard = (pieces(grey(n), j) for n, j in (('pist1', 30), ('nut1', 24), ('rose1', 24), ('shard1', 20)))
    assert (len(pist), len(nut), len(rose), len(shard)) == (12, 12, 12, 16), (len(pist), len(nut), len(rose), len(shard))
    lotus = [tint(p, (0.52, 0.72, 0.9), 1.12) for p in keep['biscuit'][:8]]
    top = old[-132:] if old.shape[0] == 792 else old[5 * s:6 * s]
    t = top.shape[0]
    G = [
        [pist[i] for i in (4, 5, 6, 7, 8, 9, 10, 11)],
        lotus,
        [nut[i] for i in (0, 1, 3, 4, 5, 6, 7, 2)],
        [rose[i] for i in (0, 1, 2, 5, 6, 8, 10, 11)],
        [shard[i] for i in (0, 1, 2, 5, 6, 3, 9, 14)],
        [top[:, i * t:(i + 1) * t] for i in range(8)],
        [nut[i] for i in (8, 9, 10, 11)] + [nut[i][:, ::-1] for i in (8, 9, 10, 11)],
    ]
    save(sheet([cell(p, s) for g in G for p in g], 8), 'i/bits')
    fruit = lambda L, n: save(sheet([cell(p, 512, 4) for p in L], len(L)), 'i/f/' + n)
    fruit([pist[0], pist[3], pist[6], pist[1]], 'pistachio')
    fruit(pieces(grey('peach2')), 'peach')
    fruit(pieces(grey('dragon1'), 12), 'dragon')
    fruit(pieces(solid('coco1', 26), 10), 'coconut')
    return G


# ───── السوائل: نفس الشريط بكل الصور. الإحداثيات على صورة 2048
O = np.array([250, 280])
UP = [(1440, 80), (1400, 115), (1300, 190), (1180, 235), (1050, 270), (900, 310), (720, 340), (540, 375), (360, 420), (220, 450), (110, 455)]
BACK = [(110, 455), (180, 530), (300, 570), (420, 585), (600, 585), (800, 570), (1000, 605), (1150, 665), (1240, 720), (1300, 740)]
LOW = [(1330, 610), (1352, 720), (1345, 820), (1300, 920), (1200, 1020), (1000, 1120), (800, 1190), (600, 1220), (440, 1215), (330, 1180), (250, 1150), (180, 1100), (105, 1072), (60, 1040)]
CREASE1 = [(-250, 600), (205, 600), (232, 613), (250, 608), (290, 582), (340, 570), (400, 552), (470, 525), (560, 495), (640, 472), (720, 452), (800, 425), (870, 393), (960, 365), (1100, 300), (1200, 255), (1290, 238), (1798, 160), (1798, -280), (-250, -280)]
CREASE2 = [(-250, 930), (1100, 880), (1193, 850), (1240, 812), (1283, 770), (1305, 725), (1315, 680), (1320, 640), (1326, 617), (1345, 604), (1798, 560), (1798, 1768), (-250, 1768)]
HID = [(205, 640), (150, 560), (122, 455), (135, 410), (250, 392), (420, 380), (640, 378), (870, 385), (900, 420), (640, 480), (400, 560), (250, 615)]


def poly(P):
    m = np.zeros((2048, 2048), np.uint8)
    cv2.fillPoly(m, [np.round((np.array(P) + O) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return m.astype(np.float32) / 255


def dense(P):
    P = np.array(P, np.float32) + O
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    t = np.arange(0, d[-1], 2.)
    c = np.stack([nd.gaussian_filter1d(np.interp(t, d, P[:, i]), 26, mode='nearest') for i in (0, 1)], 1)
    return c


def path(m, C, a, b):
    """لكل نقطة: وين واصلة على الخط (a إلى b)، وشگد بعيدة عنه بنسبة نص عرض الشريط"""
    g = np.ones((2048, 2048), np.uint8)
    xy = np.round(C).astype(int)
    lab = np.zeros_like(g, np.int32)
    lab[np.clip(xy[:, 1], 0, 2047), np.clip(xy[:, 0], 0, 2047)] = np.arange(1, len(C) + 1)
    dist, (iy, ix) = nd.distance_transform_edt(lab == 0, return_indices=True)
    k = lab[iy, ix] - 1
    w = np.zeros(len(C), np.float32)
    np.maximum.at(w, k[m], dist[m])
    w = np.maximum(nd.gaussian_filter1d(nd.maximum_filter1d(w, 31), 18), 14)
    r = a + (b - a) * k / (len(C) - 1)
    q = np.clip(dist / w[k], 0, 1)
    f = m.astype(np.float32)
    n = cv2.GaussianBlur(f, (0, 0), 30)
    r = np.where(m, cv2.GaussianBlur(r.astype(np.float32) * f, (0, 0), 30) / np.maximum(n, 1e-3), r)
    i = nd.distance_transform_edt(~m, return_distances=False, return_indices=True)
    return r[i[0], i[1]], q[i[0], i[1]]


def panel(P):
    """من 2048 مربعة لشباك المنيو 1280x1173"""
    return cv2.resize(P[85:1963], (1280, 1173), interpolation=cv2.INTER_AREA)


def liquids():
    f1, f2 = poly(CREASE1), poly(CREASE2)
    hid = poly(HID)
    base = None
    look = {'milk1': (1, 0, 26), 'choco1': (1, 0, 12), 'caramel1': (0.8, 0.5, 12), 'coffee1': (0.82, 0.5, 10), 'tea1': (0.6, 0.6, 10), 'water1': (0.13, 1.15, 10)}
    made = {}
    for n, (a0, a1, cut) in look.items():
        I = np.maximum(load(n) - 2, 0)
        M = cv2.GaussianBlur(I.max(2), (0, 0), 1)
        s = nd.binary_closing(M > cut, iterations=6)
        s = fill(s, 60000)
        l, k = nd.label(s)
        z = nd.sum(s, l, range(1, k + 1))
        s = np.isin(l, 1 + np.nonzero(z > 40)[0])
        if base is None:
            base = s
        print(n, 'same shape as milk %.3f' % ((s & base).sum() / (s | base).sum()))
        s = s & nd.binary_dilation(base, iterations=10) if n != 'milk1' else s
        edge = step(nd.distance_transform_edt(s), 0, 2.6)
        A = np.clip(a0 + a1 * I.max(2) / 255, 0, 1) * edge
        A = np.maximum(A, I.max(2) / 255 * edge)
        P = np.dstack([I * edge[..., None], A * 255])
        fr = np.maximum(f1, f2)
        F = P * cv2.GaussianBlur(fr, (0, 0), 0.8)[..., None]
        bk = (1 - fr) > 0.5
        B = P.copy()
        known = nd.binary_erosion(bk & s & (hid < 0.5), iterations=12)
        hole = (hid > 0.5) & ~bk
        i = nd.distance_transform_edt(~known, return_distances=False, return_indices=True)
        G = cv2.GaussianBlur(P[i[0], i[1]], (0, 0), 30)
        soft = cv2.GaussianBlur((hid > 0.5).astype(np.float32), (0, 0), 2)
        B = np.where(bk[..., None], P, np.where(hole[..., None], G * soft[..., None], 0))
        made[n] = np.vstack([panel(F), panel(B)]).astype(np.float32)
        if n == 'milk1':
            on = s
    save(made['milk1'], 'l/milk', 86)
    save(made['choco1'], 'l/choco', 86)
    save(made['caramel1'], 'l/caramel', 86)
    save(made['coffee1'], 'l/coffee', 86)
    save(made['tea1'], 'l/tea', 86)
    save(made['water1'], 'l/water', 86)
    # نفس قوام الحليب والشاي والقهوة الحقيقي بلون ثاني
    m, t, c = made['milk1'], made['tea1'], made['coffee1']
    save(tint(m, (0.9, 0.7, 0.82), 1.15), 'l/berry', 86)
    save(tint(m, (0.42, 0.86, 0.76), 1.25), 'l/pistachio', 86)
    save(tint(m, (0.34, 0.62, 0.86), 1.3), 'l/lotus', 86)
    save(tint(m, (0.42, 0.68, 1.0), 1.15), 'l/spicy', 86)
    g = t[..., :3].max(2)
    gold = np.dstack([g * 0.34, g * 0.86, g * 1.0, np.maximum(t[..., 3] * 0.72, g)])
    save(np.clip(gold, 0, 255), 'l/jasmine', 86)
    save(np.dstack([np.clip(c[..., :3] * 0.62, 0, 255), np.maximum(c[..., 3], 236 * (c[..., 3] > 200) + 0)]), 'l/soy', 86)
    # الطريق
    A = [dense(UP), dense(BACK), dense(LOW)]
    L = np.cumsum([0] + [len(a) for a in A])
    L = L / L[-1]
    fr1, fr2 = f1 > 0.5, f2 > 0.5
    # رگعة صغيرة من الشريط الأول واقعة بحدود الثاني: ترجع لصاحبها، حتى ما تبقى خط رفيع بعد ما يروح
    for me, other in ((fr2, fr1), (fr1, fr2)):
        l, k = nd.label(on & me)
        near = nd.binary_dilation(on & other, iterations=3)
        for i, z in enumerate(nd.find_objects(l)):
            q = l[z] == i + 1
            if q.sum() < 20000 and (q & near[z]).any():
                other[z] |= q
                me[z] &= ~q
    r1, q1 = path(on & fr1, A[0], L[0], L[1])
    r2, q2 = path((on & ~fr1 & ~fr2) | ((hid > 0.5) & ~fr2), A[1], L[1], L[2])
    r3, q3 = path(on & fr2, A[2], L[2], L[3])
    one = nd.distance_transform_edt(~(on & fr1)) <= nd.distance_transform_edt(~(on & fr2))  # كل نقطة تتبع أقرب شريط إلها
    top = np.dstack([np.zeros((2048, 2048)), np.where(one, q1, q3), np.where(one, r1, r3)])
    bot = np.dstack([np.zeros((2048, 2048)), q2, r2])
    m = np.vstack([cv2.resize(x[85:1963].astype(np.float32), (960, 880), interpolation=cv2.INTER_AREA) for x in (top, bot)])
    cv2.imwrite(R + 'l/map.webp', np.clip(m * 255 + (np.random.default_rng(5).random(m.shape) - 0.5) * (m[..., 1:2] < 0.97), 0, 255).round().astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 101])
    print('map', os.path.getsize(R + 'l/map.webp') // 1024, 'KB', 'joins', L.round(3))


if __name__ == '__main__':
    what = sys.argv[2:] or ['balls', 'powders', 'liquids']
    if 'balls' in what:
        balls()
    if 'powders' in what:
        bits(powders())
    if 'liquids' in what:
        liquids()
