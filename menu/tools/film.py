"""يجهّز لقطات المشروب للمسرح: يحسّن القص، ينظف الحواف من لون الخلفية، ويطلع webp شفاف.

الاستعمال:
  python3 tools/film.py film <مجلد اللقطات الأصلية> <مجلد اللقطات المقصوصة> <id> <رقم أول لقطة تفكيك>
  python3 tools/film.py cups <مجلد صور الأكواب بخلفية بيضاء> <مجلد المقصوصة>

القص نفسه يصير قبلها بـ tools/cut.mjs على هذا الجهاز وبدون كلفة.
"""
import json
import shutil
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent


def lab(a):
    """RGB (0-255) إلى Lab."""
    c = a / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    t = (c @ m.T) / np.array([0.9505, 1.0, 1.089])
    t = np.where(t > 0.008856, np.cbrt(t), 7.787 * t + 16 / 116)
    return np.stack([116 * t[..., 1] - 16, 500 * (t[..., 0] - t[..., 1]), 200 * (t[..., 1] - t[..., 2])], -1)


def step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def backdrop(a):
    """لون الخلفية لكل بكسل: من حافتي اللقطة اليمين واليسار."""
    h, w = a.shape[:2]
    y = np.linspace(-1, 1, h)

    def side(s):
        med = np.median(s, 1)
        keep = np.abs(med - np.median(med, 0)).sum(1) < 14
        return np.stack([np.polyval(np.polyfit(y[keep], med[keep, c], 2), y) for c in range(3)], -1)

    left, right = side(a[:, 4:26]), side(a[:, w - 26:w - 4])
    t = np.linspace(0, 1, w)[None, :, None]
    return left[:, None] * (1 - t) + right[:, None] * t


def refine(rgb, alpha, bg, bright=True):
    """يدمج القص ويا الفرق اللوني عن الخلفية، ويرجع RGBA بحواف نظيفة."""
    d = lab(rgb) - lab(bg)
    key = step(np.hypot(d[..., 1], d[..., 2]), 7, 17)
    if bright:
        key = np.maximum(key, step(d[..., 0], 6, 13))
    key = nd.gaussian_filter(key, 0.8)
    al = np.maximum(alpha, key)
    al[al < 0.05] = 0
    solid = al > 0.55
    holes = nd.binary_fill_holes(solid) & ~solid  # فراغات صغيرة داخل السائل
    lb, n = nd.label(holes)
    if n:
        size = nd.sum(holes, lb, range(1, n + 1))
        al[np.isin(lb, np.flatnonzero(size < al.size * 0.0007) + 1)] = 1
    a3 = np.clip(al, 0.06, 1)[..., None]
    col = np.clip((rgb - (1 - a3) * bg) / a3, 0, 255)
    return np.dstack([col, al * 255]).round().astype('uint8')


def bbox(al):
    ys, xs = np.where(al > 110)
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def one_frame(job):
    k, raw, cut, out, width = job
    a = np.asarray(Image.open(raw).convert('RGB')).astype(float)
    al = np.asarray(Image.open(cut).convert('RGBA'))[..., 3] / 255.0
    r = refine(a, al, backdrop(a))
    box = bbox(r[..., 3]) if k == 0 else None
    h, w = r.shape[:2]
    Image.fromarray(r).resize((width, round(width * h / w)), Image.LANCZOS).save(out / f'{k:03d}.webp', quality=70, alpha_quality=75, method=5)
    return k, (out / f'{k:03d}.webp').stat().st_size, box, (w, h)


def film(raws, cuts, pid, cut):
    out = ROOT / 'img/f' / pid
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True)
    fs = sorted(Path(raws).glob('*.png'))
    jobs = [(k, f, Path(cuts) / f.name, out, 840 if k < 20 else 700) for k, f in enumerate(fs)]
    with ProcessPoolExecutor(4) as ex:
        res = list(ex.map(one_frame, jobs))
    x0, y0, x1, y1 = res[0][2]
    w, h = res[0][3]
    meta = dict(n=len(fs), cut=cut, ratio=round(w / h, 4), cup=[round(v, 4) for v in (x0 / w, y0 / h, x1 / w, y1 / h)])
    (ROOT / 'js/films').mkdir(exist_ok=True)
    (ROOT / 'js/films' / f'{pid}.js').write_text('// مولّد بواسطة tools/film.py: cup = مكان الكوب داخل أول لقطة\nexport default ' + json.dumps(meta) + ';\n', encoding='utf8')
    first = Image.open(raws + '/' + fs[0].name)
    r = refine(np.asarray(first.convert('RGB')).astype(float), np.asarray(Image.open(Path(cuts) / fs[0].name).convert('RGBA'))[..., 3] / 255.0, backdrop(np.asarray(first.convert('RGB')).astype(float)))
    save_cup(Image.fromarray(r).crop((x0, y0, x1, y1)), pid)
    print(pid, meta, sum(r[1] for r in res) // 1024, 'KB')


def save_cup(im, pid):
    h = min(1000, im.height * 2)
    im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    rgb = im.convert('RGB').filter(ImageFilter.UnsharpMask(1.6, 70, 2))
    rgb.putalpha(im.getchannel('A'))
    (ROOT / 'img/c').mkdir(exist_ok=True)
    rgb.save(ROOT / 'img/c' / f'{pid}.webp', quality=84, alpha_quality=90, method=6)


def one_cup(job):
    raw, cut = job
    a = np.asarray(Image.open(raw).convert('RGB')).astype(float)
    al = np.asarray(Image.open(cut).convert('RGBA'))[..., 3] / 255.0
    r = refine(a, al, np.full_like(a, 255.0), bright=False)
    save_cup(Image.fromarray(r).crop(bbox(r[..., 3])), raw.stem)
    return raw.stem


def cups(raws, cuts):
    jobs = [(f, Path(cuts) / f.name) for f in sorted(Path(raws).glob('*.png')) if (Path(cuts) / f.name).exists()]
    with ProcessPoolExecutor(4) as ex:
        print(len(list(ex.map(one_cup, jobs))), 'أكواب')


if __name__ == '__main__':
    if sys.argv[1] == 'film':
        film(sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]))
    else:
        cups(sys.argv[2], sys.argv[3])
