// بوست ترويجي لسلسلة الملصقات 1080×1350
const fs=require('fs'),{chromium}=require('playwright');process.chdir(__dirname+'/../work');const R=__dirname+'/../../lulu-card/',b=(p)=>fs.readFileSync(p).toString('base64');
const D=__dirname+'/../singles/',L=fs.readdirSync(D);const img=n=>`data:image/png;base64,${b(D+L.find(f=>f.startsWith(n)))}`;
// [رقم، مركز x، مركز y، ارتفاع، ميلان، طبقة]
const S=[['19',142,418,235,-8,2],['34',300,402,225,5,1],['12',452,395,222,-4,2],['25',632,400,222,3,1],['31',806,402,232,-5,2],['36',948,420,240,8,1],
['04',146,668,262,-6,3],['05',934,668,262,7,3],['37',132,925,262,-7,3],['39',948,925,262,6,3],
['14',312,1062,216,4,4],['38',478,1066,216,-3,5],['27',640,1066,216,3,4],['23',806,1062,222,-5,4],['29',388,712,385,-5,6],['30',668,716,395,5,7]];
const h=`<style>@font-face{font-family:T;font-weight:800;src:url(data:font/ttf;base64,${b(R+'pass-assets/fonts/Tajawal-800.ttf')})}@font-face{font-family:T;font-weight:500;src:url(data:font/ttf;base64,${b(R+'pass-assets/fonts/Tajawal-500.ttf')})}@font-face{font-family:Q;src:url(data:font/ttf;base64,${b(R+'pass-assets/fonts/Quicksand-700.ttf')})}
*{margin:0;box-sizing:border-box}body{width:1080px;height:1350px;position:relative;overflow:hidden;font-family:T;direction:rtl;text-align:center;background:#FFF8EE}
.bg{position:absolute;inset:0;background:repeating-conic-gradient(from 0deg at 50% 54%,#FFE3E4 0 9deg,#FFF1E8 9deg 18deg)}.bg2{position:absolute;inset:0;background:radial-gradient(circle at 50% 54%,#FFF8EE 0,#FFF8EE00 60%)}
img{position:absolute;filter:drop-shadow(0 10px 12px #4a2a1738)}h1{position:absolute;top:58px;width:100%;font-size:124px;line-height:1;color:#A4471B;font-weight:800}
.s{position:absolute;top:206px;width:100%;font-size:42px;color:#4A2A17;font-weight:500}.s b{font-weight:800;color:#DB4C7D}
.g{position:absolute;z-index:9;left:50%;top:886px;transform:translateX(-50%) translateX(-14px) rotate(-3deg);background:linear-gradient(100deg,#C98A1E,#FFE79A 45%,#D79A2B);color:#4A2A17;font-weight:800;font-size:31px;padding:11px 28px 5px;border-radius:40px;box-shadow:0 6px 14px #4a2a1740}
.f{position:absolute;bottom:0;width:100%;height:158px;background:#A4471B;color:#FFF8EE;display:flex;flex-direction:column;justify-content:center;gap:8px;z-index:8}.f .q{font-family:Q;font-size:52px;letter-spacing:2px;direction:ltr;line-height:1}.f .a{font-size:30px;font-weight:500}</style>
<div class="bg"></div><div class="bg2"></div><h1>منو راح يطلعلكم؟</h1><div class="s"><b>39 ملصق</b> من عائلة لولو، ومنهم <b>2 نادرات</b> بإطار ذهبي</div>
${S.map(([n,x,y,H,r,z])=>`<img src="${img(n)}" style="height:${H}px;left:${x}px;top:${y}px;transform:translate(-50%,-50%) rotate(${r}deg);z-index:${z}">`).join('')}
<div class="g">النادرات ✦</div><div class="f"><div class="q">CHA i ENJOY</div><div class="a">الموصل – سايدين الصديق، مقابل باب طب الأسنان</div></div>`;
(async()=>{const br=await chromium.launch(),p=await br.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:2});await p.setContent(`<body>${h}</body>`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(500);await p.screenshot({path:'promo.png'});await br.close()})();
