// بطاقة الزبون الشخصية (SVG): نفسها تنرسل ويا رسائل الواتساب وتطلع بـ Google Wallet. مشترك بين السيرفر (resvg) والنسخة التجريبية (المتصفح).
// كل رسالة تطلع بشكل مختلف (variant): لون الخلفية، الحرف الصيني، ترتيب أيقونات البراند، والعنوان.
import { tierInfo, firstName, stampsWord, pointsInfo } from './program.js';
import { ICON_PATHS, ICON_KEYS } from './brand-icons.js';
import { sealCupSvg, moonRingSvg, zhSvg, CLOUD } from './art.js';

export const W = 1200; export const H = 628;
// المقاسات: wide لرسائل الواتساب، و wallet لـ Google Wallet (المقاس الرسمي 1032×812، البطاقة مدورة والباقي شفاف)
const LAYOUTS = {
  wide: { w: W, h: H, box: [0, 0, W, H], r: 0, right: 1130, av: [250, 292, 352], tag: 472, logo: 92, title: 196, titleMax: 660, name: 256, next: 300, cups: [448, 1130, 364, 56], line: 472, bar: [420, 492], pts: 536, addr: 574, base: 60 },
  wallet: { w: 1032, h: 812, box: [36, 50, 960, 698], r: 64, right: 946, av: [246, 250, 312], tag: 410, logo: 136, title: 238, titleMax: 486, name: 300, next: 346, cups: [86, 946, 464, 70], line: 598, bar: [860, 618], pts: 666, addr: 703, base: 56 },
};

// الأشكال: ورنيش أحمر، يشم، ليل الفوانيس، صدأ البراند، وكريمي الشاي
export const VARIANTS = [
  { key: 'lacquer', bg: ['#9A2A1C', '#4E0F0A'], grad: ['#C2471E', '#9A2416', '#6E1610', '#3E0A08'], ink: '#FFF8EE', accent: '#FFC46B', soft: '#FFE3B0', glyph: '茶', seal: '#C8961E' },
  { key: 'jade', bg: ['#1C7563', '#0A3029'], grad: ['#2E9A7F', '#1C7563', '#0E463B', '#06251F'], ink: '#FFF8EE', accent: '#FFC46B', soft: '#CFEBDD', glyph: '玉', seal: '#B3261E' },
  { key: 'night', bg: ['#33244A', '#120D1C'], grad: ['#6A4A92', '#3A2A5C', '#21173A', '#0E0A18'], ink: '#FFF8EE', accent: '#FFC46B', soft: '#F5C2CF', glyph: '乙', seal: '#B3261E' },
  { key: 'rust', bg: ['#B04E1F', '#5A2410'], grad: ['#DB7A30', '#B04E1F', '#7C3213', '#45190A'], ink: '#FFF8EE', accent: '#FFD27F', soft: '#FFE3B0', glyph: '己', seal: '#7A1B12' },
  { key: 'tea', bg: ['#FFF8EE', '#F1DABB'], grad: ['#EBC792', '#F6E1C0', '#FCEFDB', '#FFF8EE'], ink: '#4A2A17', accent: '#A4471B', soft: '#8A5A3A', glyph: '茶', seal: '#B3261E' },
];
export const variantFor = (n) => VARIANTS[((Number(n) || 0) % VARIANTS.length + VARIANTS.length) % VARIANTS.length];

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// السطر عربي حتى لو بدى باسم إنكليزي أو رقم (RLE … PDF)، بالسيرفر والمتصفح
const rtl = (s) => `\u202B${esc(s)}\u202C`;
// resvg ما يرسم الإيموجي الملوّن: نشيلها من النص (الأيقونات ترسم بدلها)
export const stripEmoji = (s) => String(s ?? '').replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}️‍⃣]/gu, '').replace(/\s{2,}/g, ' ').trim();

// عنوان البطاقة حسب نوع الرسالة (ويتبدل ويا كل رسالة)
export function headlineFor(kind, card, settings, n = 0) {
  const f = card.gender === 'f';
  const g = (m, fem) => (f ? fem : m);
  const per = Number(settings.stamps_per_reward);
  const t = tierInfo(card.cards_done || 0, card.stamps || 0, per, settings, card.gender);
  const name = firstName(card.name) || g('صديقنا', 'صديقتنا');
  const left = stampsWord(per - (card.stamps || 0));
  const lists = {
    reward: [g('كوبك المجاني جاهز!', 'كوبچ المجاني جاهز!'), g('مبروك! كمّلت كارتك', 'مبروك! كمّلتي كارتچ')],
    rankup: [g(`صرت ${t.name}!`, `صرتي ${t.name}!`), 'مبروك الرتبة الجديدة!'],
    birthday: [g('كل عام وانت بخير', 'كل عام وانتِ بخير'), `عيد ميلاد سعيد يا ${name}`],
    monthly: [g('كوب الإمبراطور الشهري', 'كوب الإمبراطورة الشهري')],
    winback: [g(`اشتقنالك يا ${name}`, `اشتقنالچ يا ${name}`), g('مكانك فاضي بلياك', 'مكانچ فاضي بلياچ')],
    nudge: [`باقي ${left === 1 ? 'ختم' : left === 2 ? 'ختمين' : left} بس!`, g('قربت على الكوب المجاني', 'قربتي على الكوب المجاني')],
    points: [g('نقاطك عبّت الكوب', 'نقاطچ عبّت الكوب'), 'ختم هدية من النقاط'],
    gift: [g('هدية إلك من عائلة لولو', 'هدية إلچ من عائلة لولو')],
    welcome: [g('أهلاً بيك بعائلتنا!', 'أهلاً بيچ بعائلتنا!')],
    // بطاقة المحفظة: عنوانها يتبدل حسب وين وصل الزبون
    wallet: [(card.rewards || 0) > 0 ? g('كوبك المجاني جاهز!', 'كوبچ المجاني جاهز!')
      : !card.stamps && !card.cards_done ? g('أهلاً بيك بعائلتنا!', 'أهلاً بيچ بعائلتنا!')
        : per - (card.stamps || 0) <= 3 ? g('قربت على المجاني!', 'قربتي على المجاني!') : g('منوّرنا دائماً!', 'منوّرتنا دائماً!')],
    broadcast: [g('عرض خاص بس إلك', 'عرض خاص بس إلچ'), g('عائلة لولو تسلم عليك', 'عائلة لولو تسلم عليچ'), 'خبر حلو من CHA i ENJOY'],
  };
  const list = lists[kind] || lists.broadcast;
  return list[(Number(n) || 0) % list.length];
}

const icon = (key, x, y, size, fill, opacity = 1) =>
  `<path transform="translate(${x} ${y}) scale(${size / 100})" d="${ICON_PATHS[key]}" fill="${fill}" fill-rule="evenodd"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;

// SVG جاهز (كوب، إطار، حرف) بمكانه وقياسه
export const place = (svg, x, y, w, h) => svg.replace(/^<svg([^>]*)>/, (_, a) => `<svg${a.replace(/ (width|height|style|aria-hidden)="[^"]*"/g, '')} x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}">`);
// إطار البوابة القمرية: نوسّع حدوده شوية حتى ميداليات الجوانب ما تنقص
export const ringAt = (cx, cy, d) => place(moonRingSvg(100).replace('viewBox="0 0 100 100"', 'viewBox="-3 -3 106 106"'), cx - d * 0.53, cy - d * 0.53, d * 1.06, d * 1.06);
const n1 = (v) => Math.round(v * 10) / 10;
export const GILT = '<stop offset="0" stop-color="#FFE3A1"/><stop offset=".18" stop-color="#C68A2E"/><stop offset=".36" stop-color="#FFF3CF"/><stop offset=".55" stop-color="#A66E22"/><stop offset=".76" stop-color="#FFE3A1"/><stop offset="1" stop-color="#8A5A1C"/>';
export const cloudField = (w, h, s, color, opacity) => {
  let o = '';
  for (let y = -10, r = 0; y < h; y += 118 * s, r++) for (let x = r % 2 ? -60 * s : 30 * s, c = 0; x < w; x += 236 * s, c++) o += `<g transform="translate(${n1(x)} ${n1(y + (c % 2) * 26 * s)}) scale(${n1((2 + ((r + c) % 3) * 0.35) * s)})"><path d="${CLOUD}"/></g>`;
  return `<g fill="none" stroke="${color}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}">${o}</g>`;
};
// حروف كردية وفارسية مو موجودة بخط Tajawal
export const EXTRA_AR = /[ٱٹڈڑژکھہیےۀەۆۇۈۋێڕڵ]/;
// تقدير عرض النص (بدون قياس، حتى يشتغل بالسيرفر والمتصفح): الطويل يصغر حتى ما يطلع برا
const fit = (s, size, max) => Math.min(size, Math.round(max / Math.max(1, [...s].length * 0.52)));

// يبني SVG البطاقة
// avatarHref: صورة الزبون أو شخصيته (data URI)، brand: العنوان والرقم، layout: wide أو wallet
export function buildCardSvg(card, { kind = 'broadcast', variant = 0, settings, headline, avatarHref, brand, layout = 'wide' } = {}) {
  const v = variantFor(variant); const L = LAYOUTS[layout]; const light = v.key === 'tea'; const wide = layout === 'wide';
  const per = Number(settings.stamps_per_reward); const stamps = Math.min(card.stamps || 0, per);
  const t = tierInfo(card.cards_done || 0, card.stamps || 0, per, settings, card.gender);
  const f = card.gender === 'f'; const g = (m, fem) => (f ? fem : m);
  let name = firstName(card.name) || g('صديقنا', 'صديقتنا'); if ([...name].length > 14) name = `${[...name].slice(0, 13).join('')}…`;
  const title = stripEmoji(headline || headlineFor(kind, card, settings, card.wa_count || 0));
  const shift = (Number(variant) || 0) % ICON_KEYS.length;
  const [bx, by, bw, bh] = L.box; const R = L.right;
  const text = (s, y, size, { weight = 800, fill = v.ink, opacity = 1, x = R, anchor = 'end' } = {}) => `<text x="${n1(x)}" y="${n1(y)}" text-anchor="${anchor}" font-family="${EXTRA_AR.test(s) ? "'Noto Sans Arabic', Tajawal" : 'Tajawal'}" font-weight="${weight}" font-size="${size}" fill="${fill}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ''}>${rtl(s)}</text>`;

  // فوك: أيقونات البراند الأربعة والاسم
  const m = 66; const cy = L.logo - 14;
  const logo = `${[[0, 0], [1, 0], [0, 1], [1, 1]].map(([c, r], i) => icon(['gem', 'bloom', 'star', 'flower'][i], n1(R - m + c * m * 0.525), n1(cy - m / 2 + r * m * 0.525), m * 0.475, v.ink)).join('')}
    ${place(zhSvg('茶乙己', { size: 26, gap: 0.22, color: v.accent }), R - m - 16 - 89, cy - 34, 89, 26)}
    <text x="${R - m - 16}" y="${cy + 31}" text-anchor="end" font-family="Quicksand" font-weight="700" font-size="40" fill="${v.ink}">CHA i ENJOY</text>`;

  // الصورة بالبوابة القمرية، وتحتها ختم الرتبة
  const [ax, ay, ad] = L.av; const ar = ad * 0.43; const tw = Math.max(172, [...String(t.zh || '')].length * 40 + 76);
  const portrait = `<circle cx="${ax}" cy="${ay + 10}" r="${ad / 2 - 4}" fill="#000" opacity=".3" filter="url(#cSoft)"/>
    <circle cx="${ax}" cy="${ay}" r="${n1(ar + 4)}" fill="url(#cFace)"/>
    <image href="${avatarHref}" x="${n1(ax - ar)}" y="${n1(ay - ar)}" width="${n1(ar * 2)}" height="${n1(ar * 2)}" clip-path="url(#cAv)" preserveAspectRatio="xMidYMid slice"/>
    ${ringAt(ax, ay, ad)}
    <g transform="translate(${ax} ${L.tag})"><rect x="${-tw / 2}" y="-21" width="${tw}" height="52" rx="14" fill="#1E0402" fill-opacity=".45"/>
      <rect x="${-tw / 2}" y="-28" width="${tw}" height="54" rx="14" fill="${v.seal}"/><rect x="${-tw / 2}" y="-28" width="${tw}" height="54" rx="14" fill="url(#cShine)"/>
      <rect x="${-tw / 2 + 2}" y="-26" width="${tw - 4}" height="50" rx="12" fill="none" stroke="url(#cGilt)" stroke-width="3"/>
      <text x="0" y="12" text-anchor="middle" font-family="Ma Shan Zheng" font-size="37" fill="#FFF8EE">${esc(t.zh)}</text></g>`;

  // الأختام: أكواب من اليمين لليسار مثل التطبيق، وبعدها الكوب المجاني
  const pts = settings.points_enabled ? pointsInfo({ points: card.points, gender: card.gender, settings }) : null;
  const ready = (card.rewards || 0) > 0; const dim = light ? '#9A6A45' : '#FFF8EE';
  const [c0, c1, ctop, cmax] = L.cups; const step = (c1 - c0) / (per + 1.35); const cw = Math.min(cmax, step * 0.92); const ch = cw * 46 / 38; const top = ctop + (cmax * 46 / 38 - ch) / 2;
  let cups = '';
  for (let i = 0; i < per; i++) {
    const state = i < stamps ? 'full' : i === stamps ? 'next' : 'empty';
    cups += place(sealCupSvg(state, 40, { ink: dim, icon: ICON_KEYS[(i + shift) % ICON_KEYS.length], fill: state === 'next' && pts ? pts.fill : 0 }), c1 - (i + 0.5) * step - cw / 2, top, cw, ch);
  }
  const gw = cw * 1.12; const gh = ch * 1.12; const gx = c0 + step * 0.52; const dv = c0 + step * 1.17;
  if (light && !ready) cups += `<rect x="${n1(gx - gw * 0.62)}" y="${n1(top + ch - gh - 5)}" width="${n1(gw * 1.24)}" height="${n1(gh + 10)}" rx="14" fill="#7A1C14"/>`; // الكوب الذهبي ما يبين على الكريمي
  cups += place(sealCupSvg(ready ? 'ready' : 'gift', 42), gx - gw / 2, top + ch - gh, gw, gh);

  const left = per - stamps; const n = card.rewards || 0;
  const progress = ready
    ? `${g('عندك', 'عندچ')} ${n === 1 ? g('كوب مجاني ينتظرك', 'كوب مجاني ينتظرچ') : n === 2 ? 'كوبين مجاناً' : `${n} ${n > 10 ? 'كوب' : 'أكواب'} مجاناً`} بالكاشير`
    : `باقي ${stampsWord(left)} ${left === 1 ? 'وبعده' : 'وبعدها'} الكوب المجاني علينا`;
  const [barW, barY] = L.bar; const fillW = pts ? barW * pts.fill : 0;
  const points = pts ? `<g transform="translate(${R - barW} ${barY})"><rect width="${barW}" height="14" rx="7" fill="${v.ink}" fill-opacity=".16"/>${fillW > 0 ? `<rect x="${n1(barW - Math.max(14, fillW))}" width="${n1(Math.max(14, fillW))}" height="14" rx="7" fill="url(#cGold)"/>` : ''}</g>
    ${text(pts.points > 0 ? `${pts.points} من ${pts.per} نقطة، ولما يتعبى ينضاف ختم هدية` : `كل ${pts.per} نقطة تتجمع ينضاف ختم هدية`, L.pts, wide ? 24 : 28, { weight: 500, opacity: 0.86 })}` : '';
  const nextLine = t.next ? `الرتبة الجاية: ${t.next.name} بعد ${stampsWord(t.cupsLeft)}` : g('وصلت أعلى رتبة بعائلة لولو', 'وصلتي أعلى رتبة بعائلة لولو');
  const nameLine = `${name} · ${t.name}`; const addr = `${brand?.address || ''} · ${brand?.phone || ''}`;

  const rect = (dy, fill, extra = '') => `<rect x="${bx}" y="${by + dy}" width="${bw}" height="${bh}" rx="${L.r}" fill="${fill}"${extra}/>`;
  const in1 = wide ? 20 : 14; const in2 = in1 + 12; const fr = wide ? 30 : L.r - 13; const corners = wide ? [[in1 + 14, in1 + 14], [W - in1 - 14, in1 + 14], [in1 + 14, H - in1 - 14], [W - in1 - 14, H - in1 - 14]] : [];
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${L.w}" height="${L.h}" viewBox="0 0 ${L.w} ${L.h}">
  <defs>
    <linearGradient id="cBg" x1="0" y1="1" x2="1" y2="0">${v.grad.map((c, i) => `<stop offset="${[0, 0.3, 0.62, 1][i]}" stop-color="${c}"/>`).join('')}</linearGradient>
    <radialGradient id="cGlow" gradientUnits="userSpaceOnUse" cx="${ax}" cy="${ay}" r="${wide ? 470 : 430}"><stop offset="0" stop-color="${light ? '#FFFDF8' : '#FFC46B'}" stop-opacity="${light ? 0.9 : 0.5}"/><stop offset="1" stop-color="#FFC46B" stop-opacity="0"/></radialGradient>
    <linearGradient id="cShine" x1=".1" y1="0" x2=".45" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".17"/><stop offset=".4" stop-color="#fff" stop-opacity=".03"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="cGilt" x1="0" y1="0" x2="1" y2="1">${GILT}</linearGradient>
    <linearGradient id="cGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE7AE"/><stop offset="1" stop-color="#E0A43A"/></linearGradient>
    <radialGradient id="cFace" cx=".5" cy=".4" r=".62"><stop offset="0" stop-color="#FFF6E2"/><stop offset=".75" stop-color="#F6D193"/><stop offset="1" stop-color="#E5AC58"/></radialGradient>
    <linearGradient id="cLine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${v.accent}" stop-opacity="0"/><stop offset=".5" stop-color="${v.accent}" stop-opacity=".9"/><stop offset="1" stop-color="${v.accent}" stop-opacity="0"/></linearGradient>
    <clipPath id="cAv"><circle cx="${ax}" cy="${ay}" r="${n1(ar)}"/></clipPath><clipPath id="cBox"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="${L.r}"/></clipPath>
    <filter id="cLift" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#1E0402" flood-opacity="${light ? 0.22 : 0.4}"/></filter>
    <filter id="cSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="11"/></filter>
  </defs>
  ${wide ? '' : `${rect(18, '#1E0402', ' opacity=".5" filter="url(#cSoft)"')}${rect(14, '#2C0805')}${rect(9, '#3A0B07')}${rect(4, '#4A0E09')}`}
  ${rect(0, 'url(#cBg)')}
  <g clip-path="url(#cBox)"><g transform="translate(${bx} ${by})">${cloudField(bw, bh, 1, light ? '#A4471B' : '#FFD98A', light ? 0.13 : 0.1)}</g>
    <text x="${bx + bw - 330}" y="${by + bh - 20}" font-family="Ma Shan Zheng" font-size="330" fill="${v.ink}" fill-opacity=".045">${v.glyph}</text></g>
  ${rect(0, 'url(#cGlow)')}${rect(0, 'url(#cShine)')}
  <rect x="${bx + in1}" y="${by + in1}" width="${bw - in1 * 2}" height="${bh - in1 * 2}" rx="${fr}" fill="none" stroke="url(#cGilt)" stroke-width="${wide ? 5 : 4}"/>
  <rect x="${bx + in2}" y="${by + in2}" width="${bw - in2 * 2}" height="${bh - in2 * 2}" rx="${fr - 10}" fill="none" stroke="${v.accent}" stroke-opacity=".38" stroke-width="1.2"/>
  ${corners.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="21" fill="${v.grad[light ? 2 : 3]}" stroke="url(#cGilt)" stroke-width="3"/>${icon(ICON_KEYS[(i + shift) % 4], x - 12, y - 12, 24, v.accent)}`).join('')}
  ${portrait}
  ${logo}
  <g filter="url(#cLift)">${text(title, L.title, fit(title, L.base, L.titleMax))}</g>
  ${text(nameLine, L.name, fit(nameLine, wide ? 36 : 38, L.titleMax), { fill: v.accent })}
  ${text(nextLine, L.next, fit(nextLine, wide ? 26 : 27, L.titleMax), { weight: 500, opacity: 0.86 })}
  <g filter="url(#cLift)">${cups}</g><rect x="${n1(dv)}" y="${n1(top - 4)}" width="2.5" height="${n1(ch + 8)}" fill="url(#cLine)"/>
  ${text(progress, L.line, fit(progress, wide ? 31 : 40, c1 - c0))}
  ${points}
  ${text(addr, L.addr, wide ? 21 : 22, { weight: 500, opacity: 0.72 })}
</svg>`;
}
