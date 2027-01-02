// احتفال الإصدار الجديد: مرة وحدة لكل زبون عنده كارت من قبل، ورا الدخولية وقبل أي شي ثاني.
// ينفتح لوحده ويا الإشعار، ويبين شنو صار يكدر يسوي، وكل بطاقة تودّيه لمكانها
import { esc, confetti, newsFor, seenNews } from './common.js';
import { play, preload, unlock } from './sound.js';
import { logoLockup } from './art.js';

const FAMILY = ['bao-4', 'omar-4', 'lulu-4', 'mom-4', 'lin-4'];
const TILES = (g) => [
  ['league', 'img/league/gold.webp', 'دوري لولو', g('سباق كل أسبوع، ومجموعتك تنتظرك', 'سباق كل أسبوع، ومجموعتچ تنتظرچ')],
  ['prize', 'img/league/trophy.webp', 'جوائز كل سبت', 'إضافات مجانية ونقاط للفايزين'],
  ['play', 'img/kitchen/d-10.webp', 'مطبخ لولو', 'أحسن 4 أيام بس تنحسب، ففرصة الكل قوية'],
  ['shilla', 'img/chars/scenes/sweets-leo.webp', 'شلّة لولو', g('خلّي شلّتك الأولى بالموصل', 'خلّي شلّتچ الأولى بالموصل')],
];

// ستارة المسرح (نفس ستوري الإعلان): عمر واگف گدّامها، وتنفتح وحدها عالجديد. ضغطة وحدة تفتحها أسرع
const CURTAIN = ['curtain-l', 'curtain-r', 'valance'].map((n) => `img/party/${n}.webp`); const OMAR = 'img/chars/full/omar.webp';
const readyPics = (list) => Promise.race([Promise.all(list.map((src) => { const i = new Image(); i.src = src; return i.decode(); })).then(() => true), new Promise((r) => setTimeout(r, 2500, false))]).catch(() => false);
function raise(d, { g, name }) {
  const c = document.createElement('div'); c.className = 'pt-cur'; c.innerHTML = `<i class="l"></i><i class="r"></i><div class="glow"></div><div class="sg">${logoLockup({ size: .95 })}</div><p><b>${esc(name)}</b>، عمر چان ضامّ ${g('عليك', 'عليچ')} شي!</p><img class="om" src="${OMAR}" alt=""><i class="v"></i>`;
  d.append(c); d.classList.add('shut'); let open = false; const go = () => { if (open || !d.isConnected) return; open = true; c.classList.add('open'); d.classList.remove('shut'); confetti(d); setTimeout(() => c.remove(), 1500); };
  c.addEventListener('click', (e) => { e.stopPropagation(); go(); }); setTimeout(go, 2100);
}

export async function maybeParty({ card, g, go }) {
  const w = await newsFor(card).catch(() => null); if (!w || document.querySelector('dialog[open]')) return;
  seenNews(w); preload(['lulu-win']); const stage = !matchMedia('(prefers-reduced-motion: reduce)').matches && await readyPics([...CURTAIN, OMAR]); if (document.querySelector('dialog[open]')) return;
  await new Promise((done) => {
    const d = document.createElement('dialog'); d.className = 'party'; d.setAttribute('aria-labelledby', 'partyT');
    d.innerHTML = `<div class="pt-top"><i class="rays" aria-hidden="true"></i><div class="pt-fam" aria-hidden="true">${FAMILY.map((k) => `<img src="img/chars/full/${k}.webp" alt="">`).join('')}</div></div>
      <div class="pt-in"><h2 id="partyT" tabindex="-1" autofocus>انفتح دوري لولو!</h2><p>يا ${esc(card.name.split(' ')[0])}، العائلة كلها متجمعة تحتفل ${g('وياك', 'وياچ')}، وهاي تنتظر${g('ك', 'چ')}:</p>
      <div class="pt-tiles">${TILES(g).map(([k, src, t, s]) => `<button type="button" class="pt-t" data-go="${k}"><span class="${k}"><img src="${src}" alt=""></span><b>${t}</b><small>${s}</small></button>`).join('')}</div>
      <p class="pt-safe">${g('أختامك ونقاطك وهداياك محفوظة مثل ما هي', 'أختامچ ونقاطچ وهداياچ محفوظة مثل ما هي')} ✓</p>
      <button type="button" class="btn block" data-go="league">${g('شوف مجموعتك', 'شوفي مجموعتچ')}</button><button type="button" class="linkbtn" data-go="">${g('شوف كارتي', 'شوفي كارتي')}</button></div>`;
    let to = '';
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (!b || d.dataset.bye) return; d.dataset.bye = '1'; to = b.dataset.go; unlock(); play('lulu-win', { vol: .9 }); confetti(d); setTimeout(() => d.close(), to ? 650 : 900); });
    d.addEventListener('close', () => { d.remove(); if (to) go(to); done(to); });
    document.body.append(d); if (stage) raise(d, { g, name: card.name.split(' ')[0] }); d.showModal(); if (!stage) { confetti(d); setTimeout(() => d.isConnected && confetti(d), 1500); }
  });
}
