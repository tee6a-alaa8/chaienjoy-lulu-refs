// شريط اسم المشروب بالعربي (أسماء المنيو الرسمية) وتحته CHA i ENJOY، ونص شعار الدائرة
const fs=require('fs'),{chromium}=require('playwright');process.chdir(__dirname+'/../work');const R=__dirname+'/../../lulu-card/',b64=p=>fs.readFileSync(R+p).toString('base64');
const ICON=JSON.parse(fs.readFileSync(R+'assets-src/brand-icons.json')),Q=b64('pass-assets/fonts/Quicksand-700.ttf'),T=b64('pass-assets/fonts/Tajawal-800.ttf'),N=b64('public/fonts/cha-name.woff2');
const F=`<style>@font-face{font-family:Q;src:url(data:font/ttf;base64,${Q})}@font-face{font-family:T;src:url(data:font/ttf;base64,${T})}@font-face{font-family:N;src:url(data:font/woff2;base64,${N})}</style>`;
const D={caramel:[['بوبل كراميل بالحليب'],630,['#8A5230','#4F2A12'],61],mango:[['ساغو المانجو'],560,['#F7A52C','#D97708'],80],jasmine:[['شاي الياسمين','والليمون بالنعناع'],545,['#7FAE3C','#4C7F22'],64]};
const pill=([t,w,[a,b],fs_])=>{const L=fs_*(t.length>1?1.27:1.02),h=Math.round(104+fs_+(t.length-1)*L);return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="display:block">${F}<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="${w}" height="${h}" rx="74" fill="url(#g)"/><path d="M80 13H${w-80}" stroke="#fff" stroke-opacity=".38" stroke-width="8" stroke-linecap="round"/>
${t.map((x,i)=>`<text x="${w/2}" y="${24+fs_*.8+L*i}" text-anchor="middle" direction="rtl" font-family="T" font-weight="800" font-size="${fs_}" fill="#FFF8EE">${x}</text>`).join('')}
<text x="${w/2}" y="${h-26}" text-anchor="middle" font-family="Q" font-weight="700" font-size="44" letter-spacing="2" fill="#FFF8EE">CHA i ENJOY</text></svg>`};
// نسخة 3 سم: خط أكبر وفراغات أقل
const DS={caramel:[['بوبل كراميل'],500,['#8A5230','#4F2A12'],80],mango:[['ساغو المانجو'],510,['#F7A52C','#D97708'],72],jasmine:[['شاي الياسمين','والليمون بالنعناع'],520,['#7FAE3C','#4C7F22'],62]};
const pillS=([t,w,[a,b],fs_])=>{const L=fs_*(t.length>1?1.22:1),h=Math.round(82+fs_+(t.length-1)*L);return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="display:block">${F}<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="${w}" height="${h}" rx="56" fill="url(#g)"/>
${t.map((x,i)=>`<text x="${w/2}" y="${12+fs_*.82+L*i}" text-anchor="middle" direction="rtl" font-family="T" font-weight="800" font-size="${fs_}" fill="#FFF8EE">${x}</text>`).join('')}
<text x="${w/2}" y="${h-19}" text-anchor="middle" font-family="Q" font-weight="700" font-size="50" letter-spacing="1" fill="#FFF8EE" stroke="#FFF8EE" stroke-width="1.4">CHA i ENJOY</text></svg>`};
const badgeS=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="640" style="display:block">${F}<g fill="#A4471B"><text x="450" y="190" text-anchor="middle" font-family="Q" font-weight="700" font-size="146" textLength="790" lengthAdjust="spacingAndGlyphs" fill="#4A2A17" stroke="#4A2A17" stroke-width="7">CHA i ENJOY</text>
<text x="450" y="372" text-anchor="middle" font-family="N" font-size="160" letter-spacing="26" stroke="#A4471B" stroke-width="3">茶乙己</text>
<text x="450" y="502" text-anchor="middle" font-family="Q" font-weight="700" font-size="86" textLength="710" lengthAdjust="spacingAndGlyphs" fill="#C93B6D" stroke="#C93B6D" stroke-width="3">@chaienjoy_mosul</text></g></svg>`;
const badge=`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="640" style="display:block">${F}<g fill="#A4471B"><g transform="translate(286,20)">${['gem','star','flower','bloom'].map((k,i)=>`<path transform="translate(${i*88},0) scale(.62)" fill-rule="evenodd" d="${ICON[k]}"/>`).join('')}</g>
<text x="450" y="260" text-anchor="middle" font-family="Q" font-weight="700" font-size="150" textLength="840" lengthAdjust="spacingAndGlyphs" fill="#4A2A17" stroke="#4A2A17" stroke-width="4">CHA i ENJOY</text>
<text x="450" y="424" text-anchor="middle" font-family="N" font-size="140" letter-spacing="26">茶乙己</text>
<text x="450" y="530" text-anchor="middle" font-family="Q" font-weight="700" font-size="60" fill="#DB4C7D">@chaienjoy_mosul</text></g></svg>`;
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:900,height:640},deviceScaleFactor:4});
const shot=async(h,n)=>{await p.setContent(`<body style="margin:0;background:transparent">${h}</body>`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(250);await p.locator('svg').first().screenshot({path:n,omitBackground:true})};
for(const k in D){await shot(pill(D[k]),`pill-${k}.png`);await shot(pillS(DS[k]),`pill-${k}-s.png`)}await shot(badge,'badge-text.png');await shot(badgeS,'badge-text-s.png');await b.close()})();
