"""صور المكونات الصغيرة i/th.webp (112 بكسل للخانة، 8 بالسطر، بترتيب ING بـ js/data.js)، من نفس صور القصة حتى يتطابقون.
python3 tools/thumbs.py   (اللي ما إله صورة جديدة يبقى مثل ما هو)"""
import json
import os
import subprocess
from PIL import Image

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
I = R + 'img/'
js = "Promise.all([import('" + R + "js/data.js'),import('" + R + "js/scene.js')]).then(([d,s])=>console.log(JSON.stringify([Object.keys(d.ING),s.KIND])))"
K, M = json.loads(subprocess.check_output(['node', '-e', js]))
T = Image.open(I + 'i/th.webp').convert('RGBA')
im = lambda n: Image.open(I + n + '.webp').convert('RGBA')


def put(k, a, s=106):
    a = a.crop(a.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    a.thumbnail((s, s), Image.LANCZOS)
    c = Image.new('RGBA', (112, 112))
    c.paste(a, ((112 - a.width) // 2, (112 - a.height) // 2))
    i = K.index(k)
    T.paste(c, (i % 8 * 112, i // 8 * 112))


def ribbon(n):
    a = im('l/' + n)
    c = a.crop((0, 1173, 1280, 2346))
    c.alpha_composite(a.crop((0, 0, 1280, 1173)))
    return c


def chips(row):
    a, c = im('i/bits'), Image.new('RGBA', (400, 340))
    for n, x, y, s, r in ((0, 20, 10, 190, 10), (3, 190, 20, 180, -20), (1, 10, 150, 170, -30), (5, 200, 160, 170, 35), (2, 110, 90, 180, 0)):
        q = a.crop((n * 176, row * 176, n * 176 + 176, row * 176 + 176)).rotate(r, resample=Image.BICUBIC).resize((s, s), Image.LANCZOS)
        c.alpha_composite(q, (x, y))
    return c


done = []
for k in K:
    if k in ('pistachio', 'peach', 'dragon', 'coconut'):
        a = im('i/f/' + k)
        put(k, a.crop((0, 0, 512, 512)))
    elif k in M['FRUIT']:
        continue
    elif k in M['BALL']:
        n = 9 if k == 'sago' else 8
        put(k, im('i/' + k).crop((n % 6 * 240, n // 6 * 240, n % 6 * 240 + 240, n // 6 * 240 + 240)))
    elif k in M['BITS'] and k != 'hazelnutSauce':
        put(k, chips(M['BITS'][k]))
    elif k in M['DUST']:
        n = 3 if k in ('biscuit', 'biscuitBase', 'cookie', 'goldenTop', 'chocoCake', 'cocoaCake', 'cocoaBiscuit', 'chocolateBits') else 1 if k == 'protein' else 0
        put(k, im('i/' + M['DUST'][k]).crop((n % 3 * 480, n // 3 * 480, n % 3 * 480 + 480, n // 3 * 480 + 480)))
    elif k in M['RIB']:
        put(k, ribbon(M['RIB'][k]))
    else:
        continue
    done.append(k)
T.save(I + 'i/th.webp', quality=90, method=6)
print(len(done), 'من', len(K), '| بقت مثل ما هي:', [k for k in K if k not in done])
