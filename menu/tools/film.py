"""يحوّل فيديو المشروب للقطات خفيفة يحركها الزبون بإصبعه.
الاستعمال: python3 tools/film.py <فيديو> <id المشروب> <رقم أول لقطة يبدي بيها التفكيك>
يكتب: img/f/<id>/000.webp ... و js/films/<id>.js"""
import sys, os, glob, json, subprocess, tempfile, shutil
import numpy as np
from PIL import Image
src, pid, cut = sys.argv[1], sys.argv[2], int(sys.argv[3])
root = os.path.join(os.path.dirname(__file__), '..'); out = f'{root}/img/f/{pid}'
shutil.rmtree(out, ignore_errors=True); os.makedirs(out); os.makedirs(f'{root}/js/films', exist_ok=True)
with tempfile.TemporaryDirectory() as t:
    subprocess.run(['ffmpeg', '-v', 'error', '-i', src, f'{t}/%04d.png'], check=True)
    fs = sorted(glob.glob(f'{t}/*.png')); n = len(fs)
    # الفتل لقطة وترك لقطة، والتفكيك أغلب اللقطات لأن حركته أسرع
    pick = sorted(set([i for i in range(0, cut, 2)] + [i for i in range(cut, n) if (i-cut) % 5 != 4] + [n-1]))
    pick = [i for i in pick if i < cut or i <= n-1]
    bg = []; tot = 0
    for k, i in enumerate(pick):
        im = Image.open(fs[i]).convert('RGB'); a = np.asarray(im).astype(float); w = a.shape[1]
        s = np.concatenate([a[40:, 2:14].reshape(-1, 3), a[40:, w-14:w-2].reshape(-1, 3)]); bg.append('#%02x%02x%02x' % tuple(int(round(v)) for v in np.median(s, 0)))
        W = 1080 if i < 34 else 720  # البداية يقترب بيها الكوب، فتحتاج دقة أعلى
        im = im.resize((W, round(W*im.height/im.width)), Image.LANCZOS); f = f'{out}/{k:03d}.webp'; im.save(f, quality=74, method=5); tot += os.path.getsize(f)
open(f'{root}/js/films/{pid}.js', 'w').write('// مولّد بواسطة tools/film.py\nexport default ' + json.dumps(dict(n=len(pick), cut=next(k for k, i in enumerate(pick) if i >= cut), w=720, h=round(720*im.height/im.width), bg=bg)) + ';\n')
print(len(pick), tot//1024, 'KB', bg[0], bg[len(bg)//2], bg[-1])
