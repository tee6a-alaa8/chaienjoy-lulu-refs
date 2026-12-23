// أجواء المواسم: ثلج وكريسمس لحد رأس السنة، دخولية عائلة لولو (كل مرة سيناريو مختلف)،
// قبعة بابا نويل على الشخصيات، وإمالة ثلاثية الأبعاد لكارت الأختام.
import { charImgPath } from '/shared/program.js';

const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const qs = new URLSearchParams(location.search);

// موسم الكريسمس: من 1 كانون الأول لحد نهاية السنة (توقيت بغداد). ?xmas=1 أو ?xmas=0 للتجربة
export function isXmas(now = new Date()) {
  if (qs.get('xmas') === '1') return true;
  if (qs.get('xmas') === '0') return false;
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Baghdad', month: 'numeric' }).format(now);
  return Number(p) === 12;
}

// ---------- رسومات (SVG) ----------
export function treeSvg() {
  const orn = [[78, 98, '#d62d20'], [122, 108, '#f2b33d'], [64, 150, '#f2b33d'], [100, 142, '#d62d20'], [138, 156, '#d62d20'], [52, 200, '#d62d20'], [92, 196, '#f2b33d'], [132, 206, '#f2b33d'], [158, 214, '#d62d20']];
  const lights = [[88, 78], [114, 84], [72, 128], [128, 132], [58, 178], [104, 174], [146, 190], [44, 224], [120, 228], [160, 232]];
  return `<svg class="tree" viewBox="0 0 200 270" aria-hidden="true">
    <defs>
      <linearGradient id="tg1" x1="0" x2="1"><stop offset="0" stop-color="#0d4a2b"/><stop offset=".55" stop-color="#1f8a4c"/><stop offset="1" stop-color="#0a3a22"/></linearGradient>
      <linearGradient id="tg2" x1="0" x2="1"><stop offset="0" stop-color="#0f5a33"/><stop offset=".5" stop-color="#27a35a"/><stop offset="1" stop-color="#0b4527"/></linearGradient>
      <radialGradient id="rg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".25" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient>
      <radialGradient id="stg" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff6c8"/><stop offset=".5" stop-color="#ffd24d"/><stop offset="1" stop-color="#d89b1e"/></radialGradient>
      <filter id="tsh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#000" flood-opacity=".35"/></filter>
    </defs>
    <g filter="url(#tsh)">
      <rect x="90" y="236" width="20" height="22" rx="3" fill="#6b3d1e"/>
      <path d="M100 62 L160 150 Q164 156 156 156 L44 156 Q36 156 40 150 Z" fill="url(#tg1)"/>
      <path d="M100 100 L172 200 Q177 207 168 207 L32 207 Q23 207 28 200 Z" fill="url(#tg2)"/>
      <path d="M100 138 L186 246 Q191 254 181 254 L19 254 Q9 254 14 246 Z" fill="url(#tg1)"/>
      <path d="M100 62 L100 254 L19 254 Q9 254 14 246 L100 138 L28 200 Q23 207 32 207 L100 207Z" fill="#000" opacity=".12"/>
      <path d="M52 150 Q100 170 152 140" stroke="#f2b33d" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M38 203 Q100 228 164 196" stroke="#f2b33d" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <path d="M26 248 Q100 276 176 244" stroke="#f2b33d" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    </g>
    ${orn.map(([x, y, c], i) => `<g class="orn" style="--i:${i}"><circle cx="${x}" cy="${y}" r="7.5" fill="${c}"/><circle cx="${x}" cy="${y}" r="7.5" fill="url(#rg)"/></g>`).join('')}
    ${lights.map(([x, y], i) => `<circle class="lt" style="--i:${i}" cx="${x}" cy="${y}" r="3.2" fill="#fff4b0"/>`).join('')}
    <g class="star"><path d="M100 22 l6.4 13.6 14.8 1.9 -10.9 10.2 2.8 14.7 -13.1 -7.2 -13.1 7.2 2.8 -14.7 -10.9 -10.2 14.8 -1.9z" fill="url(#stg)"/><circle cx="100" cy="42" r="26" fill="#ffe27a" opacity=".22"/></g>
  </svg>`;
}
export const giftSvg = (c1 = '#c1272d', c2 = '#f2b33d', cls = '') => `<svg class="gift3d ${cls}" viewBox="0 0 64 64" aria-hidden="true">
  <rect x="6" y="26" width="52" height="32" rx="5" fill="${c1}"/><rect x="6" y="26" width="52" height="9" rx="4" fill="#fff" opacity=".18"/>
  <rect x="2" y="18" width="60" height="13" rx="5" fill="${c1}"/><rect x="2" y="18" width="60" height="5" rx="3" fill="#fff" opacity=".22"/>
  <rect x="28" y="18" width="8" height="40" fill="${c2}"/><path d="M32 18 C20 4 8 12 24 18 M32 18 C44 4 56 12 40 18" stroke="${c2}" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
// ---------- شخصيات الكريسمس ----------
// كل شخصية إلها صورة كاملة ثلاثية الأبعاد بقبعة بابا نويل بدل قبعتها الأصلية (img/chars/xmas/<key>.webp).
// بموسم الكريسمس نبدّل صورة أي عنصر بيه data-hat="key" أو "key-stage" بالصورة الكاملة. آمن يتكرر
const XMAS_KEYS = new Set(['bao', 'dad', 'jiddo', 'leo', 'lin', 'lulu', 'mimi', 'mom', 'noor', 'omar', 'teta', 'zain']);
export const xmasCharSrc = (key) => charImgPath(key, 0).replace(/[^/]+$/, `xmas/${key}.webp`);
// الشخصية كاملة (ثلاثية الأبعاد) بكل طور: img/chars/full/<key>[-stage].webp
export const fullCharSrc = (key, stage = 0) => charImgPath(key, stage).replace(/\/([^/]+)$/, '/full/$1');
const sceneSrc = (id) => charImgPath('lulu', 0).replace(/[^/]+$/, `scenes/${id}.webp`);
export function placeHats(root = document) {
  if (!isXmas()) return;
  for (const el of root.querySelectorAll('[data-hat]')) {
    const key = String(el.dataset.hat).replace(/-\d$/, '');
    if (!XMAS_KEYS.has(key) || el.classList.contains('xfull')) continue;
    const img = el.querySelector('img'); if (!img) continue;
    img.src = xmasCharSrc(key); img.width = 200; img.height = 260;
    el.classList.add('xfull');
  }
}

// ---------- ثلج ----------
let snowRaf = 0;
export function startSnow(host = document.body, { density = 1 } = {}) {
  if (reduce() || host.querySelector(':scope > canvas.snow')) return;
  const c = document.createElement('canvas'); c.className = 'snow'; c.setAttribute('aria-hidden', 'true'); host.append(c);
  const x = c.getContext('2d'); let w = 0; let h = 0; let flakes = [];
  const size = () => {
    const r = c.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1);
    w = c.width = Math.max(1, Math.round(r.width * dpr)); h = c.height = Math.max(1, Math.round(r.height * dpr));
    const n = Math.round(Math.min(90, (r.width * r.height) / 14000) * density);
    flakes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: (0.8 + Math.random() * 2.4) * dpr, v: 0.35 + Math.random() * 0.9, p: Math.random() * 6.28 }));
  };
  size(); addEventListener('resize', size);
  let t = 0;
  const tick = () => {
    if (!c.isConnected) return;
    if (!document.hidden) {
      t += 0.012; x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.92)';
      for (const f of flakes) {
        f.y += f.v * (h / 700); f.x += Math.sin(t + f.p) * 0.45;
        if (f.y > h + 4) { f.y = -4; f.x = Math.random() * w; }
        x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.283); x.fill();
      }
    }
    snowRaf = requestAnimationFrame(tick);
  };
  snowRaf = requestAnimationFrame(tick);
}

// ---------- الدخولية: عائلة لولو ترحّب بالزبون، وكل مرة سيناريو ----------
// cast: x من اليسار (%)، s الحجم، enter طريقة الدخول. lines: من يحچي ومتى (ms)
const SCENES = [
  // صاحب المحل يستقبل الضيوف بنفسه: أول دخولية بالكريسمس وبعده
  { id: 'hostx', xmas: true, sky: 'night', props: ['tree'], cast: [
    { k: 'omar', x: 50, s: 1.4, enter: 'rise', d: 250 }, { k: 'lulu', x: 20, s: .84, enter: 'left', d: 600 }, { k: 'bao', x: 82, s: .86, enter: 'right', d: 750 }],
    lines: [
      { w: 0, at: 800, m: '🎄 ميري كريسمس {name}! أني عمر، أبو لولو', f: '🎄 ميري كريسمس {name}! أني عمر، أبو لولو' },
      { w: 1, at: 2700, m: 'حتى عمر لبس قبعة بابا نويل! 😄', f: 'حتى عمر لبس قبعة بابا نويل! 😄' },
      { w: 0, at: 4300, m: 'المحل محلك، وننتظرك اليوم ☕', f: 'المحل محلچ، وننتظرچ اليوم ☕' }] },
  { id: 'tree', xmas: true, sky: 'night', props: ['tree'], cast: [
    { k: 'dad', x: 14, s: 1.0, enter: 'right', d: 200 }, { k: 'leo', x: 28, s: .82, enter: 'drop', d: 500 }, { k: 'lulu', x: 74, s: .86, enter: 'rise', d: 650 }, { k: 'mom', x: 87, s: 1.0, enter: 'left', d: 350 }],
    lines: [
      { w: 3, at: 900, m: '🎄 ميري كريسمس {name}! نورت بيتنا', f: '🎄 ميري كريسمس {name}! نورتي بيتنا' },
      { w: 2, at: 2600, m: 'شوف الشجرة شلون تشعّ! ✨', f: 'شوفي الشجرة شلون تشعّ! ✨' },
      { w: 0, at: 4300, m: 'وكوب هدية ينتظرك بالمحل ☕', f: 'وكوب هدية ينتظرچ بالمحل ☕' }] },
  { id: 'cocoa', xmas: true, sky: 'night', props: ['cart'], cast: [
    { k: 'bao', x: 52, s: 1.05, enter: 'rise', d: 250 }, { k: 'teta', x: 22, s: .95, enter: 'left', d: 450 }, { k: 'jiddo', x: 82, s: .95, enter: 'right', d: 600 }, { k: 'lulu', x: 68, s: .7, enter: 'drop', d: 800 }],
    lines: [
      { w: 0, at: 900, m: 'هوت چوكليت سخن خصيصاً إلك يا {name}! ☕', f: 'هوت چوكليت سخن خصيصاً إلچ يا {name}! ☕' },
      { w: 1, at: 2700, m: 'الثلج برّا، والدفى هنا ❄️🔥', f: 'الثلج برّا، والدفى هنا ❄️🔥' },
      { w: 2, at: 4400, m: 'اجمع أختامك واشرب كوبك المجاني 🎁', f: 'اجمعي أختامچ واشربي كوبچ المجاني 🎁' }] },
  { id: 'gifts', xmas: true, sky: 'night', props: ['gifts'], cast: [
    { k: 'lulu', x: 30, s: .95, enter: 'drop', d: 300 }, { k: 'leo', x: 70, s: .95, enter: 'drop', d: 520 }, { k: 'mimi', x: 50, s: .7, enter: 'rise', d: 820 }],
    lines: [
      { w: 0, at: 800, m: '🎁 {name}! فتحنا الهدايا وخلّينا إلك وحدة!', f: '🎁 {name}! فتحنا الهدايا وخلّينا إلچ وحدة!' },
      { w: 1, at: 2600, m: 'كل 10 أختام = كوب مجاني ☕', f: 'كل 10 أختام = كوب مجاني ☕' },
      { w: 2, at: 4300, m: 'وبالكريسمس أحلى بعد! 🎄', f: 'وبالكريسمس أحلى بعد! 🎄' }] },
  { id: 'host', sky: 'warm', props: ['lanterns'], cast: [
    { k: 'omar', x: 50, s: 1.4, enter: 'rise', d: 250 }, { k: 'lulu', x: 20, s: .84, enter: 'left', d: 600 }, { k: 'zain', x: 82, s: .98, enter: 'right', d: 750 }],
    lines: [
      { w: 0, at: 800, m: 'هلا {name}! أني عمر، أبو لولو 🤝', f: 'هلا {name}! أني عمر، أبو لولو 🤝' },
      { w: 1, at: 2700, m: 'وأني لولو! نلعب سوية؟ 🐸', f: 'وأني لولو! نلعب سوية؟ 🐸' },
      { w: 0, at: 4300, m: 'المحل محلك، وننتظرك اليوم ☕', f: 'المحل محلچ، وننتظرچ اليوم ☕' }] },
  { id: 'welcome', sky: 'warm', props: ['lanterns'], cast: [
    { k: 'mom', x: 22, s: 1.0, enter: 'left', d: 250 }, { k: 'dad', x: 78, s: 1.0, enter: 'right', d: 250 }, { k: 'lulu', x: 50, s: .85, enter: 'rise', d: 600 }],
    lines: [
      { w: 2, at: 800, m: 'أهلاً {name}! 🏮 نورت CHA i ENJOY', f: 'أهلاً {name}! 🏮 نورتي CHA i ENJOY' },
      { w: 0, at: 2700, m: 'عائلتك الثانية بالموصل 💛', f: 'عائلتچ الثانية بالموصل 💛' },
      { w: 1, at: 4300, m: 'تعال، شي حار لو بارد؟ ☕', f: 'تعالي، شي حار لو بارد؟ ☕' }] },
  // ما بعد راس السنة: العائلة ويا المشروبات والحلويات والدامبلنغ، وكل شخصية تسوي شي مختلف (img = صورتها بالمشهد)
  { id: 'tea', sky: 'warm', props: ['steam'], cast: [
    { k: 'jiddo', img: 'tea-jiddo', x: 18, s: 1.0, enter: 'right', d: 250 }, { k: 'lulu', img: 'tea-lulu', x: 41, s: .82, enter: 'rise', d: 650 },
    { k: 'teta', img: 'tea-teta', x: 62, s: .98, enter: 'left', d: 400 }, { k: 'bao', img: 'tea-bao', x: 84, s: .95, enter: 'drop', d: 850 }],
    lines: [
      { w: 0, at: 800, m: 'صبّيتلك أول استكان يا {name} 🍵', f: 'صبّيتلچ أول استكان يا {name} 🍵' },
      { w: 2, at: 2400, m: 'مشروباتنا الدافية تدفّي القلب ☕', f: 'مشروباتنا الدافية تدفّي القلب ☕' },
      { w: 1, at: 3900, m: 'وأنا ويا البابل تي 🧋 تعال جرّبه!', f: 'وأنا ويا البابل تي 🧋 تعالي جرّبيه!' },
      { w: 3, at: 5300, m: 'الصينية جاهزة 😋', f: 'الصينية جاهزة 😋' }] },
  { id: 'sweets', sky: 'warm', props: ['lanterns'], cast: [
    { k: 'mom', img: 'sweets-mom', x: 17, s: 1.0, enter: 'left', d: 250 }, { k: 'leo', img: 'sweets-leo', x: 39, s: .9, enter: 'drop', d: 600 },
    { k: 'mimi', img: 'sweets-mimi', x: 61, s: .9, enter: 'rise', d: 450 }, { k: 'lin', img: 'sweets-lin', x: 83, s: .98, enter: 'right', d: 800 }],
    lines: [
      { w: 0, at: 800, m: 'كيكة ماتيلدا بالشوكولا… إلك يا {name} 🍫', f: 'كيكة ماتيلدا بالشوكولا… إلچ يا {name} 🍫' },
      { w: 2, at: 2400, m: 'بيتزا الكوكيز؟ أول گطعة إلي! 🍪', f: 'بيتزا الكوكيز؟ أول گطعة إلي! 🍪' },
      { w: 1, at: 3900, m: 'ثلاث كوكيز… وكلها إلي 😍', f: 'ثلاث كوكيز… وكلها إلي 😍' },
      { w: 3, at: 5300, m: 'لوتس طازة… اختار حلوتك ويا مشروبك 💛', f: 'لوتس طازة… اختاري حلوتچ ويا مشروبچ 💛' }] },
  { id: 'dumplings', sky: 'warm', props: ['steam'], cast: [
    { k: 'bao', img: 'dumplings-bao', x: 20, s: 1.0, enter: 'rise', d: 300 }, { k: 'dad', img: 'dumplings-dad', x: 42, s: 1.0, enter: 'right', d: 550 },
    { k: 'noor', img: 'dumplings-noor', x: 63, s: .96, enter: 'left', d: 400 }, { k: 'zain', img: 'dumplings-zain', x: 84, s: 1.0, enter: 'drop', d: 800 }],
    lines: [
      { w: 0, at: 800, m: 'دامبلنغ طازة من البخّار 🥟', f: 'دامبلنغ طازة من البخّار 🥟' },
      { w: 1, at: 2400, m: 'وحدة بس؟ ما أگدر أوقف 😄', f: 'وحدة بس؟ ما أگدر أوقف 😄' },
      { w: 2, at: 3900, m: 'ويا الصوص أطيب يا {name} 😋', f: 'ويا الصوص أطيب يا {name} 😋' },
      { w: 3, at: 5300, m: 'وكوب قهوة… بصحتك ☕', f: 'وكوب قهوة… بصحتچ ☕' }] },
  { id: 'race', sky: 'warm', props: ['cups'], cast: [
    { k: 'leo', x: 28, s: .95, enter: 'right', d: 250 }, { k: 'zain', x: 72, s: .95, enter: 'left', d: 400 }, { k: 'bao', x: 50, s: .8, enter: 'rise', d: 650 }],
    lines: [
      { w: 0, at: 800, m: 'سباق الأختام بدا! 🏁', f: 'سباق الأختام بدا! 🏁' },
      { w: 1, at: 2500, m: 'منو يوصل للإمبراطور أول؟ 👑', f: 'منو توصل للإمبراطورة أول؟ 👑' },
      { w: 2, at: 4200, m: '{name}، يلا نبدي ☕', f: '{name}، يلا نبدي ☕' }] },
];

let introOpen = false;
// يرجع true إذا طلعت الدخولية. onEnd: من تنسد
export function playIntro({ name = '', gender = 'm', force = null, onEnd = null } = {}) {
  if (introOpen || reduce()) return false;
  const xm = isXmas();
  const pool = SCENES.filter((s) => (xm ? s.xmas : !s.xmas));
  let i = 0;
  try { i = Number(localStorage.getItem('lulu_intro_i') || 0) % pool.length; localStorage.setItem('lulu_intro_i', String(i + 1)); } catch { /* */ }
  const sc = force != null ? SCENES.find((s) => s.id === force) || pool[i] : pool[i];
  const first = String(name || '').trim().split(/\s+/)[0];
  const g = gender === 'f' ? 'f' : 'm';
  const fill = (t) => esc((t[g] || t.m).replace('{name}', first || (g === 'f' ? 'حبيبتي' : 'حبيبي')));
  const props = { tree: `<div class="p-tree">${treeSvg()}</div>`, cart: '<div class="p-cart"><span>☕</span><i></i><i></i><i></i></div>', lanterns: '<div class="p-lant">🏮<b>🏮</b><i>🏮</i></div>', steam: '<div class="p-steam"><i></i><i></i><i></i></div>', cups: '<div class="p-cups">☕ ☕ ☕</div>',
    gifts: `<div class="p-gifts">${giftSvg('#c1272d', '#f2b33d')}${giftSvg('#1f8a4c', '#fff3c4')}${giftSvg('#7a1c14', '#f2b33d')}</div>` };
  const root = document.createElement('div');
  root.className = `intro sky-${sc.sky}${xm ? ' xm' : ''}`; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'ترحيب عائلة لولو');
  root.innerHTML = `<div class="i-stage">
      ${sc.props.map((p) => props[p] || '').join('')}
      ${sc.cast.map((c, n) => `<figure class="ic in-${c.enter}" style="--x:${c.x}%;--s:${c.s};--d:${c.d}ms;--z:${n}"><div class="bub" id="b${n}" aria-live="polite"></div><span class="im xfull" data-hat="${c.k}"><img src="${c.img ? sceneSrc(c.img) : xm ? xmasCharSrc(c.k) : fullCharSrc(c.k, 0)}" data-fb="${charImgPath(c.k, 0)}" alt="" width="200" height="260"></span></figure>`).join('')}
    </div>
    <div class="i-title"><b>${g === 'f' ? 'أهلاً بيچ' : 'أهلاً بيك'}${first ? ` يا ${esc(first)}` : ''}</b><small>CHA i ENJOY · كارت الوفاء</small></div>
    <button class="i-skip" type="button">تخطي ›</button>`;
  // إذا صورة المشهد ما موجودة، نرجع لصورة الشخصية العادية بدل صورة مكسورة
  root.querySelectorAll('img[data-fb]').forEach((im) => {
    const fix = () => { if (im.src.endsWith(im.dataset.fb)) return; im.closest('.im')?.classList.remove('xfull'); im.src = im.dataset.fb; };
    im.addEventListener('error', fix, { once: true });
    if (im.complete && !im.naturalWidth) fix();
  });
  document.body.append(root); introOpen = true;
  if (xm) startSnow(root, { density: 1.2 });
  placeHats(root);
  requestAnimationFrame(() => root.classList.add('on'));
  const timers = [];
  const say = (l) => {
    root.querySelectorAll('.bub.show').forEach((b) => b.classList.remove('show'));
    const b = root.querySelector(`#b${l.w}`); if (!b) return; b.innerHTML = `<span>${fill(l)}</span>`; b.style.setProperty('--bx', '0px'); b.classList.add('show');
    // المكان من التخطيط نفسه، مو من الحركة: إذا الموبايل بطيء والشخصية بعدها داخلة، الفقاعة تبقى بمكانها الصح
    const box = (ic) => { const w = ic.offsetWidth; const im = ic.querySelector('.im'); return { l: ic.offsetLeft - w / 2, r: ic.offsetLeft + w / 2, top: ic.offsetTop + im.offsetTop, bottom: ic.offsetTop + ic.offsetHeight, h: ic.offsetHeight }; };
    const own = b.closest('.ic'); const fr = box(own); const W = root.clientWidth; const half = Math.min(b.offsetWidth, W * 0.64) / 2; const cx = own.offsetLeft;
    const shift = cx - half < 10 ? 10 - (cx - half) : cx + half > W - 10 ? (W - 10) - (cx + half) : 0;
    if (shift) b.style.setProperty('--bx', `${shift}px`);
    // الفقاعة تطلع فوك أطول شخصية يمها، حتى ما تغطي وجه أحد
    const bl = cx - half + shift - 8; const br = cx + half + shift + 8;
    let top = fr.top;
    root.querySelectorAll('.ic').forEach((o) => { const r = box(o); if (r.r > bl && r.l < br) top = Math.min(top, r.top); });
    b.style.bottom = `${fr.bottom - top + 6}px`;
    root.querySelectorAll('.ic.said').forEach((x) => x.classList.remove('said')); b.closest('.ic').classList.add('said', 'talk'); setTimeout(() => b.closest('.ic')?.classList.remove('talk'), 1400);
  };
  for (const l of sc.lines) timers.push(setTimeout(() => say(l), l.at));
  const close = () => {
    if (!introOpen) return; introOpen = false; timers.forEach(clearTimeout); root.classList.remove('on'); root.classList.add('off');
    setTimeout(() => { root.remove(); onEnd?.(); }, 420);
  };
  timers.push(setTimeout(close, Math.max(6400, ...sc.lines.map((l) => l.at)) + 2300));
  root.addEventListener('click', close);
  root.querySelector('.i-skip').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  return true;
}

// ---------- كارت الأختام ثلاثي الأبعاد: يميل ويلمع وياك ----------
export function enableTilt(sel = '.ccard') {
  if (reduce()) return;
  let el = null; let raf = 0;
  const apply = (rx, ry, gx, gy) => { el.style.setProperty('--rx', `${rx}deg`); el.style.setProperty('--ry', `${ry}deg`); el.style.setProperty('--gx', `${gx}%`); el.style.setProperty('--gy', `${gy}%`); };
  const move = (cx, cy, node) => {
    const r = node.getBoundingClientRect(); const px = Math.min(1, Math.max(0, (cx - r.left) / r.width)); const py = Math.min(1, Math.max(0, (cy - r.top) / r.height));
    cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { el = node; node.classList.add('tilting'); apply((0.5 - py) * 16, (px - 0.5) * 20, px * 100, py * 100); });
  };
  const reset = () => { if (!el) return; el.classList.remove('tilting'); apply(0, 0, 50, 30); el = null; };
  document.addEventListener('pointermove', (e) => { const n = e.target.closest?.(sel); if (n) move(e.clientX, e.clientY, n); else if (el) reset(); }, { passive: true });
  document.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') setTimeout(reset, 900); });
  document.addEventListener('pointerleave', reset);
  // الأندرويد: إمالة الموبايل تحرّك الكارت (الآيفون يحتاج إذن، فنتركه للمس)
  if ('DeviceOrientationEvent' in window && typeof DeviceOrientationEvent.requestPermission !== 'function') {
    addEventListener('deviceorientation', (e) => {
      const n = document.querySelector(sel); if (!n || el || e.gamma == null) return;
      n.classList.add('tilting'); el = null;
      n.style.setProperty('--rx', `${Math.max(-10, Math.min(10, ((e.beta || 45) - 45) / -4))}deg`); n.style.setProperty('--ry', `${Math.max(-12, Math.min(12, e.gamma / 3))}deg`);
      n.style.setProperty('--gx', `${50 + e.gamma}%`); n.style.setProperty('--gy', '30%');
    }, { passive: true });
  }
}

// يشغّل كل أجواء الموسم للصفحة
export function initSeason() {
  if (isXmas()) { document.documentElement.classList.add('xmas'); startSnow(document.body, { density: .6 }); }
  enableTilt();
  placeHats();
}
