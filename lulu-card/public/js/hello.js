// الشخصية اللي وصّلت الإشعار تسلّم على الزبون جوّه التطبيق، متحركة، وبنفس الرسالة:
//  - ضغط على الإشعار: تطلع بنص الشاشة ويا الرسالة وزر (openHello)
//  - كارته مفتوح والرسالة وصلت هسة: تنزل من أعلى الشاشة، وتروح لوحدها (dropHello)
import { esc, gx } from './common.js';
import { cameo } from './cameo.js';
import { blip } from './sound.js';
import { HOSTS, helloAction, helloThanks } from '/shared/push-look.js';
import { CHARACTERS } from '/shared/program.js';

const PET = { luna: ['لونا', 'f'], bunduq: ['بندق', 'm'] };
export const hostOk = (k) => HOSTS.includes(k);
// «تيتا تسلّم عليك»: الفعل حسب الشخصية، والضمير حسب الزبون
function from(host, g) {
  const c = CHARACTERS.find((x) => x.key === host); const [name, sex] = PET[host] || [c?.name || 'لولو', c?.gender || 'f'];
  return `${name} ${sex === 'f' ? 'تسلّم' : 'يسلّم'} ${g('عليك', 'عليچ')}`;
}
const words = (t) => Math.min(9000, 1400 + String(t || '').length * 55);

// يرجع الزر اللي انضغط: 'go' أو ''
export function openHello({ card, kind, host, body }) {
  const g = gx(card.gender); const first = (card.name || '').trim().split(/\s+/)[0]; const thanks = helloThanks(kind);
  return new Promise((done) => {
    const d = document.createElement('dialog'); d.className = 'hi'; d.setAttribute('aria-labelledby', 'hiT'); let out = '';
    d.innerHTML = `<div class="hi-h"><i class="su-g" aria-hidden="true"></i><div class="hi-c" aria-hidden="true"></div></div>
      <div class="hi-b"><small>${esc(from(host, g))}</small><h2 id="hiT" tabindex="-1" autofocus>${g('هلا بيك', 'هلا بيچ')}${first ? ` يا ${esc(first)}` : ''}!</h2>${body ? `<p>${esc(body)}</p>` : ''}
      <button type="button" class="btn gold block" value="go">${thanks ? 'تسلمون 💛' : esc(helloAction(kind, card.gender) || g('افتح كارتي', 'افتحي كارتي'))}</button></div>`;
    document.body.append(d); const c = cameo(d.querySelector('.hi-c'), host, { first: 'wave' });
    setTimeout(() => c.talk(words(body)), 2400);
    d.addEventListener('click', (e) => { const b = e.target.closest('button')?.value; if (!b && e.target !== d) return; out = b || '';
      if (thanks && b) { c.act('nod'); blip('ok'); setTimeout(() => d.close(), 1100); } else d.close(); });
    d.addEventListener('close', () => { c.destroy(); d.remove(); done(out); });
    d.showModal();
  });
}

let on = null;
export function dropHello({ card, kind, host, body, onTap }) {
  on?.(); const g = gx(card.gender); const b = document.createElement('div'); b.className = 'hib'; b.setAttribute('role', 'status');
  b.innerHTML = `<div class="hib-c" aria-hidden="true"></div><button type="button" class="hib-t"><b>${esc(from(host, g))}</b><span>${esc(body)}</span></button><button type="button" class="hib-x" aria-label="إخفاء">✕</button>`;
  (document.querySelector('dialog[open]') || document.body).append(b); const c = cameo(b.querySelector('.hib-c'), host, { first: 'wave' }); blip('star');
  let gone = false; const end = () => { if (gone) return; gone = true; on = null; b.classList.add('out'); setTimeout(() => { c.destroy(); b.remove(); }, 320); }; on = end;
  let t = setTimeout(end, words(body) + 2500); b.addEventListener('pointerenter', () => clearTimeout(t)); b.addEventListener('pointerleave', () => { t = setTimeout(end, 3000); });
  b.addEventListener('click', (e) => { const go = !e.target.closest('.hib-x'); end(); if (go) onTap?.(); });
}
