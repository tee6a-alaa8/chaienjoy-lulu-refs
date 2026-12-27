import json,base64,io,sys,time,os,urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))+'/'; G=ROOT+'stickers/work/'; os.makedirs(G+'raw',exist_ok=True)
L=ROOT+'lulu-card/public/img/live/'; C=ROOT+'menu/img/c/'
def uri(p,mx=1400):
    im=Image.open(p).convert('RGBA'); im.thumbnail((mx,mx),Image.LANCZOS)
    bg=Image.new('RGBA',(im.width+80,im.height+80),(255,255,255,255)); bg.alpha_composite(im,(40,40))
    b=io.BytesIO(); bg.convert('RGB').save(b,'JPEG',quality=95); return 'data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()
def req(url,data=None):
    r=urllib.request.Request(url,data=json.dumps(data).encode() if data is not None else None,headers={'Content-Type':'application/json','Authorization':'Key '+os.environ.get('FAL_KEY','dummy')})
    try: return json.load(urllib.request.urlopen(r,timeout=120))
    except urllib.error.HTTPError as e: raise RuntimeError(f'{e.code} {e.read()[:600]}')
def gen(name,refs,prompt,aspect='1:1',res='2K',seed=None,n=1,model='google/nano-banana-3/edit'):
    body=dict(prompt=prompt,image_urls=[uri(r) for r in refs],aspect_ratio=aspect,resolution=res,background='transparent',output_format='png',thinking_level='high',num_images=n)
    if seed is not None: body['seed']=seed
    q=req('https://queue.fal.run/'+model,body); t=time.time()
    while True:
        s=req(q['status_url'])
        if s['status']=='COMPLETED': break
        if time.time()-t>900: raise RuntimeError('timeout '+q['request_id'])
        time.sleep(4)
    r=req(q['response_url']); out=[]
    for i,im in enumerate(r['images']):
        p=f'{G}raw/{name}{"" if n==1 else "-"+str(i)}.png'; urllib.request.urlretrieve(im['url'],p); out.append(p)
    print(name,round(time.time()-t),'s cost',r.get('usage',{}).get('cost'),[Image.open(p).size+(Image.open(p).mode,) for p in out],flush=True)
    return r.get('usage',{}).get('cost') or 0
