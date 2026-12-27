# توليد تصاميم الملصقات بـ fal.ai من designs.json: python3 tools/designs.py 01-lulu-macaron 39-drink-jasmine
import json
from fal import *
J=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'designs.json')))
def one(n): d=J['designs'][n]; return gen(n,[ROOT+r for r in d['refs']],d['prompt']+' '+J['style'],d['aspect'],'4K')
with ThreadPoolExecutor(6) as ex:
    fs={n:ex.submit(one,n) for n in sys.argv[1:]}; tot=0
    for n,f in fs.items():
        try: tot+=f.result()
        except Exception as e: print('ERR',n,str(e)[:400])
print('TOTAL $',round(tot,2))
