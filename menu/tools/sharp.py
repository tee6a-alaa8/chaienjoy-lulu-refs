"""نسخة الكوب بأعلى دقة موجودة، للقطة القريبة بس (img/h/<id>.webp). نفس صورة img/c بالضبط، بس بدون تصغير.
ياخذ الأصل إذا كان مطابق للي بالمنيو ودقته أعلى، وغيره ما ينلمس: python3 tools/sharp.py <مجلد الأصول>
ويكتب js/hd.js: أسماء الأكواب اللي إلها نسخة عالية."""
import glob, os, sys
import numpy as np
from PIL import Image

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
SRC = sys.argv[1].rstrip('/') + '/'
os.makedirs(R + 'img/h', exist_ok=True)


def flat(im):
    a = np.asarray(im, np.float32)
    return a[..., :3] * a[..., 3:] / 255


ids, skip = [], []
for f in sorted(glob.glob(R + 'img/c/*.webp')):
    i = os.path.basename(f)[:-5]
    m = SRC + i + '.png'
    if not os.path.exists(m):
        continue
    c, a = Image.open(f).convert('RGBA'), Image.open(m).convert('RGBA')
    gain = a.height / c.height
    if gain < 1.1 or abs(a.width / a.height - c.width / c.height) > 0.004:
        skip.append((i, round(gain, 2)))
        continue
    d = float(np.abs(flat(a.resize(c.size, Image.LANCZOS)) - flat(c)).mean())
    if d > 2.5:
        skip.append((i, 'diff', round(d, 1)))
        continue
    a.save(R + f'img/h/{i}.webp', quality=88, method=6, alpha_quality=95, exact=False)
    ids.append(i)
for f in glob.glob(R + 'img/h/*.webp'):
    if os.path.basename(f)[:-5] not in ids:
        print('ملف زايد:', f)
open(R + 'js/hd.js', 'w', encoding='utf8').write('// يكتبه tools/sharp.py: الأكواب اللي إلها نسخة بأعلى دقة للقطة القريبة (img/h)\nexport const HD = new Set(' + str(ids).replace('"', "'") + ');\n')
print(len(ids), 'نسخة عالية', sum(os.path.getsize(R + f'img/h/{i}.webp') for i in ids) // 1024, 'KB')
print('بدون:', skip)
