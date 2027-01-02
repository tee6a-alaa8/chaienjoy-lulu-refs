# يلزگ جمل الجرس بملف واحد snd/orders.mp3 ويكتب مكان كل جملة بـ js/say-at.js. الاستعمال: python3 say-pack.py <مجلد بيه delivery.wav, t1.wav …>
import subprocess, sys, pathlib
SRC = pathlib.Path(sys.argv[1]); MENU = pathlib.Path(__file__).resolve().parent.parent
KEYS = ['delivery', 'pickup', 'said', 'hall', 't1', 't2', 't3', 't4', 't5', 't11', 't12', 't13', 't14']
FX = 'silenceremove=start_periods=1:start_threshold=-46dB,highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=5:release=90:makeup=3,loudnorm=I=-13:TP=-1.2:LRA=7,aresample=44100,adelay=120,apad=pad_dur=0.35'
out, at = b'', {}
for k in KEYS:
    b = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SRC / f'{k}.wav'), '-af', FX, '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], capture_output=True, check=True).stdout
    at[k] = [len(out), len(out) + len(b)]; out += b
(MENU / 'snd').mkdir(exist_ok=True); (MENU / 'snd/orders.mp3').write_bytes(out)
(MENU / 'js/say-at.js').write_text('// مكان كل جملة بـ snd/orders.mp3 بالبايت. يكتبه tools/say-pack.py\nexport const AT = {' + ', '.join(f"{k}: [{a}, {b}]" for k, (a, b) in at.items()) + '};\n', encoding='utf-8')
print(len(out) // 1024, 'KB', at)
