# ترتيب 117 ملصق (كل تصميم 3 مرات) على عرض 28 سم: 13 صف، المشاريب والذهبيات بنفس الصفوف لأنها أطول
import json,math,random,os; HERE=os.path.dirname(os.path.abspath(__file__))
from comp import C
W=270; G=2.6; SP=['37','38','39','29','30']; NR=13; SR=[2,6,10]; rest=[k for k in C if k not in SP]
def cost(R):
    c=0
    for i,r in enumerate(R):
        e=sum(C[k]['w'] for k in r)+G*(len(r)-1)-W; c+=max(0,e)**2*4+max(0,-e-14)**2*.2; c+=60*(len(r)-len(set(r)))
        for j in(i-1,):
            if j>=0: c+=12*len(set(r)&set(R[j]))
    return c
best=None
for seed in range(6):
    random.seed(seed); R=[list(SP) if i in SR else [] for i in range(NR)]; pool=rest*3; random.shuffle(pool)
    for k in pool: min(R,key=lambda r:sum(C[x]['w']+G for x in r)).append(k)
    c=cost(R); T=300.
    for it in range(60000):
        a,b=random.sample(range(NR),2); ia=[i for i,k in enumerate(R[a]) if k not in SP]; ib=[i for i,k in enumerate(R[b]) if k not in SP]
        if not ia: continue
        i=random.choice(ia)
        if ib and random.random()<.8: j=random.choice(ib); R[a][i],R[b][j]=R[b][j],R[a][i]; u=lambda:R[a].__setitem__(i,R[b][j])
        else: j=None; k=R[a].pop(i); R[b].append(k)
        n=cost(R)
        if n<=c or random.random()<math.exp((c-n)/T): c=n
        elif j is not None: R[a][i],R[b][j]=R[b][j],R[a][i]
        else: R[b].pop(); R[a].insert(i,k)
        T=max(.02,T*.9998)
        if c==0: break
    if best is None or c<best[0]: best=(c,[r[:] for r in R])
    if c==0: break
c,R=best; print('cost',c)
FAM=lambda k:{'0':'a'}.get(k[0],k[0])
fam={**{k:'lulu' for k in('01','02','03','04','36','27')},**{k:'noor' for k in('05','06','07','10')},**{k:'lin' for k in('08','09')},**{k:'luna' for k in('11','12','13','14','30')},**{k:'ot' for k in('15','16')},**{k:'mimi' for k in('17','18')},**{k:'dj' for k in('19','20','25','26')},**{k:'boy' for k in('21','22')},**{k:'girl' for k in('23','24')},**{k:'yas' for k in('31','32','33','34','35')},**{k:'dr' for k in('37','38','39')},'29':'lulu','28':'b'}
# داخل الصف: نبعد أفراد نفس الشخصية عن بعض، ونبعد المكرر عمودياً
random.seed(1)
def pc(r,prev):
    x=5; s=0; P=[]
    for k in r: P.append((k,x)); x+=C[k]['w']+G
    s+=sum(3 for a,b in zip(r,r[1:]) if fam[a]==fam[b]); s+=sum(1 for k,x in P for q,y in prev if fam[k]==fam[q] and abs(x-y)<22); return s,P
prev=[]
for i,r in enumerate(R):
    b=min((pc(p,prev)[0],p) for p in (random.sample(r,len(r)) for _ in range(4000))); R[i]=b[1]; prev=pc(b[1],prev)[1]
from collections import Counter; n=Counter(k for r in R for k in r); assert len(n)==39 and set(n.values())=={3},n
print([round((W-sum(C[k]['w'] for k in r))/(len(r)-1),2) for r in R],[len(r) for r in R]); json.dump(R,open(HERE+'/layout-35.json','w'))
