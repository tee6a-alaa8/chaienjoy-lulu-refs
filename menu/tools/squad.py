"""عمر وياسمين يم كوب البروتين: من فيديوهين بخلفية خضرا لملف واحد خفيف.
النص الفوگاني ألوانهم والجوّاني حدودهم (أبيض = يبين)، حتى يشتغل بكل موبايل بدون فيديو شفاف.
الاستعمال: python tools/squad.py <مجلد بيه ofv.mp4 وyfv.mp4>   (يحتاج opencv وnumpy وffmpeg)
يطلّع: img/p/squad.mp4 وimg/p/squad.webp (أول لقطة بنفس الترتيب) وimg/p/omar.webp وimg/p/yasmin.webp (صور شفافة)
ويطبع عرض كل شخصية من ارتفاعها، وهذا اللي ينكتب بـ js/squad.js"""
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np

SRC = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / 'img' / 'p'
CW, CH = 416, 720  # مكان كل شخصية بالملف
FPS = 24


def frames(f):
    c = cv2.VideoCapture(str(f))
    while True:
        ok, a = c.read()
        if not ok:
            return
        yield a


def key(a):
    """يشيل الأخضر: شكد الأخضر أعلى من باقي الألوان = شكد شفاف. ويرجّع اللون الأصلي للحافات"""
    a = a.astype('f4')
    e = np.concatenate([a[:60].reshape(-1, 3), a[:, :24].reshape(-1, 3)])
    bg = np.median(e, 0)
    d = a[..., 1] - np.maximum(a[..., 0], a[..., 2])
    full = bg[1] - max(bg[0], bg[2])
    al = np.clip(1.06 - 1.12 * (d - full * .10) / (full * .78), 0, 1)
    al[al < .05] = 0
    c = (a - (1 - al[..., None]) * bg) / np.maximum(al[..., None], .12)
    c = np.clip(c, 0, 255)
    c[..., 1] = np.minimum(c[..., 1], np.maximum(c[..., 0], c[..., 2]) * .5 + (c[..., 0] + c[..., 2]) * .25 + 2)  # بقايا الأخضر
    return c, al


def solid(al):
    """أكبر قطعة بس: أي نقطة طايرة بعيدة تنمسح"""
    n, lab, st, _ = cv2.connectedComponentsWithStats((al > .1).astype('u1'))
    if n < 2:
        return al
    k = 1 + int(np.argmax(st[1:, 4]))
    return al * (cv2.dilate((lab == k).astype('u1'), np.ones((5, 5), 'u1')) > 0)


def spread(c, al):
    """نمد لون الحافة لبرّه حتى ما يبين خط غامق بعد الضغط"""
    m = (al > .85).astype('f4')
    o, w = c * m[..., None], m.copy()
    out, done = c.copy(), m > 0
    for s in (3, 7, 15, 31, 63):
        b, q = cv2.GaussianBlur(o, (0, 0), s), cv2.GaussianBlur(w, (0, 0), s)
        g = (~done) & (q > .02)
        out[g] = b[g] / q[g][:, None]
        done |= g
    out[~done] = (12, 22, 40)
    k = np.clip((al - .55) / .4, 0, 1)[..., None]
    return c * k + out * (1 - k)


def load(n):
    F = []
    for a in frames(SRC / n):
        c, al = key(a)
        F.append((c, solid(al)))
    F = F[:-1]  # آخر لقطة نفس أولها
    A = np.max([al for _, al in F], 0)
    y, x = np.where(A > .1)
    x0, x1, y0, y1 = x.min() - 6, x.max() + 7, y.min() - 6, y.max() + 7
    s = min((CH - 4) / (y1 - y0), (CW - 8) / (x1 - x0))
    w, h = round((x1 - x0) * s), round((y1 - y0) * s)
    R = []
    for c, al in F:
        c, al = spread(c, al)[max(0, y0):y1, max(0, x0):x1], al[max(0, y0):y1, max(0, x0):x1]
        R.append((cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA), cv2.resize(al, (w, h), interpolation=cv2.INTER_AREA)))
    still = F[0]
    print(n, len(F), 'لقطة، القياس', w, h, 'ارتفاع الشخصية بأول لقطة', round(float((np.where(still[1] > .1)[0].max() - np.where(still[1] > .1)[0].min()) * s)))
    return R


def pack(L, i):
    o = np.zeros((CH * 2, CW * 2, 3), 'f4')
    o[:CH] = (12, 22, 40)
    for k, R in enumerate(L):
        c, al = R[i % len(R)]
        h, w = al.shape
        x, y = k * CW + (CW - w) // 2, CH - 2 - h
        o[y:y + h, x:x + w] = c
        o[CH + y:CH + y + h, x:x + w] = (al * 255)[..., None]
    return np.clip(o + .5, 0, 255).astype('u1')


L = [load('ofv.mp4'), load('yfv.mp4')]
n = max(len(r) for r in L)
p = subprocess.Popen(['ffmpeg', '-y', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{CW * 2}x{CH * 2}', '-r', str(FPS), '-i', '-', '-an',
                      '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '24', '-g', '48', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
                      '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-movflags', '+faststart', str(OUT / 'squad.mp4')], stdin=subprocess.PIPE)
for i in range(n):
    p.stdin.write(pack(L, i).tobytes())
p.stdin.close()
p.wait()
cv2.imwrite(str(OUT / 'squad.webp'), pack(L, 0), [cv2.IMWRITE_WEBP_QUALITY, 88])
for k, name in enumerate(('omar', 'yasmin')):
    c, al = L[k][0]
    y, x = np.where(al > .06)
    b = np.dstack([c, al * 255])[y.min():y.max() + 1, x.min():x.max() + 1]
    cv2.imwrite(str(OUT / f'{name}.webp'), np.clip(b + .5, 0, 255).astype('u1'), [cv2.IMWRITE_WEBP_QUALITY, 88])
for f in ('squad.mp4', 'squad.webp', 'omar.webp', 'yasmin.webp'):
    print(f, (OUT / f).stat().st_size // 1024, 'KB')
