// البوست الترويجي 1080×1350، ونسخة A5 للكاونتر: node tools/promo.js
const fs=require('fs'),{chromium}=require('playwright');process.chdir(__dirname+'/../work');const R=__dirname+'/../../lulu-card/',b=(p)=>fs.readFileSync(p).toString('base64');
const D=__dirname+'/../singles/',L=fs.readdirSync(D);const img=n=>`data:image/png;base64,${b(D+L.find(f=>f.startsWith(n)))}`;
// [رقم، مركز x، مركز y، ارتفاع، ميلان، طبقة]
const S=[['19',142,418,235,-8,2],['34',300,402,225,5,1],['12',452,395,222,-4,2],['25',632,400,222,3,1],['31',806,402,232,-5,2],['36',948,420,240,8,1],
['04',146,668,262,-6,3],['05',934,668,262,7,3],['37',132,925,262,-7,3],['39',948,925,262,6,3],
['14',312,1082,196,4,4],['38',478,1084,200,-3,5],['27',640,1084,200,3,4],['23',806,1082,202,-5,4],['29',392,694,358,-5,6],['30',664,696,366,5,7]];
// الجائزة: [السطر الجبير، السطر الصغير]. الأولى هي المعتمدة، والثانية تشمل كل المشاريب
const PRIZE={'':['طلعتلكم الذهبية؟ ترقية حجم مجانية','على المشاريب اللي بيها حجمين'],'-all-drinks':['الذهبية؟ ترقية حجم أو إضافة مجانية','بوبل، ساغو، كوكونات جلي، أو بوبو بوبس']};
const page=(PH,dy,z)=>`<style>@font-face{font-family:T;font-weight:800;src:url(data:font/ttf;base64,${b(R+'pass-assets/fonts/Tajawal-800.ttf')})}@font-face{font-family:T;font-weight:500;src:url(data:font/ttf;base64,${b(R+'pass-assets/fonts/Tajawal-500.ttf')})}@font-face{font-family:Q;src:url(data:font/ttf;base64,${b(R+'pass-assets/fonts/Quicksand-700.ttf')})}
*{margin:0;box-sizing:border-box}body{width:1080px;height:${PH}px;position:relative;overflow:hidden;font-family:T;direction:rtl;text-align:center;background:#FFF8EE}
.bg{position:absolute;inset:0;background:repeating-conic-gradient(from 0deg at 50% 54%,#FFE3E4 0 9deg,#FFF1E8 9deg 18deg)}.bg2{position:absolute;inset:0;background:radial-gradient(circle at 50% 54%,#FFF8EE 0,#FFF8EE00 60%)}
img{position:absolute;filter:drop-shadow(0 10px 12px #4a2a1738)}h1{position:absolute;top:${40+dy*.35}px;width:100%;font-size:116px;line-height:1;color:#A4471B;font-weight:800}
.o{position:absolute;top:${176+dy*.5}px;left:50%;transform:translateX(-50%) rotate(-1.5deg);white-space:nowrap;background:#DB4C7D;color:#fff;font-weight:800;font-size:50px;line-height:1;padding:17px 44px 9px;border-radius:50px;box-shadow:0 6px 14px #4a2a1730;z-index:9}
.s{position:absolute;top:${266+dy*.62}px;width:100%;font-size:34px;line-height:1;color:#4A2A17;font-weight:500}.s b{font-weight:800;color:#A4471B}
.g{position:absolute;z-index:9;left:50%;top:${914+dy*.8}px;white-space:nowrap;transform:translateX(-50%) rotate(-1.5deg);background:linear-gradient(100deg,#C98A1E,#FFE79A 45%,#D79A2B);color:#4A2A17;font-weight:800;font-size:36px;line-height:1;padding:15px 34px 8px;border-radius:40px;box-shadow:0 6px 14px #4a2a1740}
.g small{display:block;font-size:23px;font-weight:500;line-height:1;margin-top:7px}
.f{position:absolute;bottom:0;width:100%;height:${134+dy*.12}px;background:#A4471B;color:#FFF8EE;display:flex;flex-direction:column;justify-content:center;gap:8px;z-index:8}.f .q{font-family:Q;font-size:48px;letter-spacing:2px;direction:ltr;line-height:1}.f .a{font-size:29px;font-weight:500}</style>
<div class="bg"></div><div class="bg2"></div><h1>منو راح يطلعلكم؟</h1><div class="o">ملصق هدية مع كل طلب</div><div class="s"><b>39 شكل</b> من عائلة لولو، ومنهم <b>2 نادرات</b> بإطار ذهبي</div>
${S.map(([n,x,y,H,r,z])=>`<img src="${img(n)}" style="height:${H}px;left:${x}px;top:${y+28+dy*(.62+.24*(y-395)/670)}px;transform:translate(-50%,-50%) rotate(${r}deg);z-index:${z}">`).join('')}
<div class="g">${z[0]}<small>${z[1]}</small></div><div class="f"><div class="q">CHA i ENJOY</div><div class="a">الموصل – سايدين الصديق، مقابل باب طب الأسنان</div></div>`;
(async()=>{const br=await chromium.launch();
await Promise.all(Object.entries(PRIZE).flatMap(([v,z])=>[['post-1080x1350',1350],['counter-a5',1528]].map(async([n,PH])=>{const p=await br.newPage({viewport:{width:1080,height:PH},deviceScaleFactor:2});await p.setContent(`<body>${page(PH,PH-1350,z)}</body>`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);await p.screenshot({path:`${__dirname}/../promo/${n}${v}.jpg`,type:'jpeg',quality:94})})));
await br.close()})();
