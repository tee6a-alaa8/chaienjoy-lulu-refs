// شريط الاسم CHA i ENJOY بخط الهوية (Quicksand) ورموز المحل، بألوان كل ملصق
const fs=require('fs'),{chromium}=require('playwright');const ROOT=__dirname+'/../../lulu-card/',OUT=__dirname+'/../work/';fs.mkdirSync(OUT,{recursive:true});
const ICON=JSON.parse(fs.readFileSync(ROOT+'assets-src/brand-icons.json')),F=fs.readFileSync(ROOT+'pass-assets/fonts/Quicksand-700.ttf').toString('base64');
const COL={rose:['#F47FA6','#DB4C7D'],rust:['#C4602F','#9A3F16'],matcha:['#86AE48','#5A8427'],lav:['#AE90DB','#8462BA'],brown:['#74482C','#4A2A17'],red:['#DE3B3F','#B01F27'],gold:['#E9A93A','#C47F14']};
const small=([a,b])=>`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="152" viewBox="0 0 600 152" style="display:block"><style>@font-face{font-family:Q;src:url(data:font/ttf;base64,${F})}</style><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="600" height="152" rx="76" fill="url(#g)"/><text x="300" y="109" text-anchor="middle" font-family="Q" font-weight="700" font-size="93" textLength="510" lengthAdjust="spacingAndGlyphs" fill="#FFF8EE" stroke="#FFF8EE" stroke-width="3">CHA i ENJOY</text></svg>`;
const svg=([a,b])=>`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="132" viewBox="0 0 600 132" style="display:block"><style>@font-face{font-family:Q;src:url(data:font/ttf;base64,${F})}</style>
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="600" height="132" rx="66" fill="url(#g)"/><path d="M66 13H534" stroke="#fff" stroke-opacity=".38" stroke-width="8" stroke-linecap="round"/>
<g fill="#FFF8EE"><path transform="translate(28,44) scale(.46)" fill-rule="evenodd" d="${ICON.star}"/><path transform="translate(526,44) scale(.46)" d="${ICON.flower}"/>
<text x="300" y="93" text-anchor="middle" font-family="Q" font-weight="700" font-size="74" textLength="416" lengthAdjust="spacingAndGlyphs" stroke="#FFF8EE" stroke-width="1.6">CHA i ENJOY</text></g></svg>`;
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:600,height:160},deviceScaleFactor:4});
for(const k in COL)for(const [f,x] of [[svg,''],[small,'-s']]){await p.setContent(`<body style="margin:0;background:transparent">${f(COL[k])}</body>`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);await p.locator('svg').first().screenshot({path:`${OUT}pill-${k}${x}.png`,omitBackground:true})}
await b.close()})();
