// جمل جاهزة تحت كل موضوع، وزر يبدّل بينها: برسالة الكل، وإشعار زبون واحد، وواتساب زبون واحد.
// الجمل من السيرفر (القوائم المحفوظة بالإعدادات). إذا كتبتوا شي بإيدكم وبدّلتوا، ما يضيع: «رجّع كلامي».
import { api, esc, relTime } from './common.js';
import { genderize } from '/shared/program.js';

let cache = null;
const load = async (fresh) => { if (fresh || !cache) cache = (await api('/admin/ideas')).topics; return cache; };

// box: وين ننحط، area: خانة النص، one: صيغة الزبون الواحد ('m' أو 'f') فينكتب النص بصيغته بدون أقواس (بدونها: الرسالة للكل)
export async function mountIdeas(box, area, { one = null, onTopic, skip = [] } = {}) {
  let topics = []; let cur = null; let i = 0; let put = ''; let draft = ''; const at = {};
  const texts = () => cur?.texts || [];
  // نبدي بجملة ما انرسلت قبل، وإذا كلها انرسلت فبالأقدم
  const first = (t) => { const n = t.texts.findIndex((x) => !x.sentAt); return n >= 0 ? n : t.texts.reduce((b, x, k) => (x.sentAt < t.texts[b].sentAt ? k : b), 0); };
  const look = (x) => (one === 'm' ? x.m : x.f); // مثل ما توصل للزبون
  const raw = (x) => (one ? genderize(x.t, one) : x.t);
  const sent = (x) => (x.sentAt ? `انرسلت ${relTime(x.sentAt)}` : '');
  box.classList.add('ideas');
  box.innerHTML = `<span class="lbl">جمل جاهزة: اختاروا الموضوع</span><div class="templates" role="group" aria-label="مواضيع الجمل الجاهزة"></div>
    <div class="ideabar" hidden><div class="ideago"><button type="button" class="btn small" data-i="next">🔄 جملة ثانية</button><button type="button" class="btn small ghost" data-i="prev" aria-label="الجملة اللي قبلها" title="الجملة اللي قبلها">↪</button><button type="button" class="btn small ghost" data-i="all" aria-expanded="false">📋 كلها</button></div>
      <p class="idealook" aria-live="polite"></p><small class="muted"></small><ul class="idealist" hidden></ul></div>
    <button type="button" class="btn small ghost" data-i="undo" hidden>↩️ رجّع الكلام اللي كتبتوه</button>`;
  const $b = (s) => box.querySelector(s); const chips = $b('.templates'); const bar = $b('.ideabar'); const list = $b('.idealist'); const undo = $b('[data-i="undo"]');

  function paint() {
    chips.innerHTML = topics.map((t) => `<button type="button" data-topic="${esc(t.key)}" aria-pressed="${t === cur}">${esc(t.label)} <i class="tnum">${t.texts.length}</i></button>`).join('');
    bar.hidden = !cur; if (!cur) return;
    const x = texts()[i]; $b('.idealook').textContent = look(x); $b('.ideabar>small').textContent = `الجملة ${i + 1} من ${texts().length}${x.sentAt ? ` · ${sent(x)}` : ''}`;
    if (!list.hidden) paintList();
  }
  function paintList() {
    list.innerHTML = texts().map((x, k) => `<li><button type="button" data-n="${k}" aria-current="${k === i}">${esc(look(x))}${x.sentAt ? `<small>✓ ${esc(sent(x))}</small>` : ''}</button></li>`).join('');
  }
  function write(text) {
    const old = area.value; if (old.trim() && old !== put && old !== text) { draft = old; undo.hidden = false; } // كلام مكتوب باليد
    put = text; area.value = text; area.dispatchEvent(new Event('input', { bubbles: true }));
    if (area.scrollHeight > area.clientHeight) area.style.height = `${area.scrollHeight + 4}px`; // الجملة تبين كاملة
  }
  function go(n) {
    const L = texts(); i = ((n % L.length) + L.length) % L.length; at[cur.key] = i; write(raw(L[i])); paint();
    if (document.activeElement === area) area.blur(); // الكيبورد ينزل حتى تبين الجملة والأزرار
  }
  function showList(on) { list.hidden = !on; $b('[data-i="all"]').setAttribute('aria-expanded', String(on)); if (on) { paintList(); const c = list.querySelector('[aria-current="true"]'); if (c) list.scrollTop = c.offsetTop - list.offsetTop - 8; } }

  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.topic) {
      const t = topics.find((x) => x.key === b.dataset.topic); const same = t === cur; cur = t;
      go(same ? i + 1 : at[t.key] ?? first(t)); if (!same) { if (!list.hidden) list.scrollTop = 0; onTopic?.(t); }
      box.querySelector(`[data-topic="${t.key}"]`)?.focus({ preventScroll: true });
    } else if (b.dataset.n) { go(Number(b.dataset.n)); showList(false); $b('[data-i="all"]').focus({ preventScroll: true }); }
    else if (b.dataset.i === 'next') go(i + 1);
    else if (b.dataset.i === 'prev') go(i - 1);
    else if (b.dataset.i === 'all') showList(list.hidden);
    else if (b.dataset.i === 'undo') { put = draft; area.value = draft; draft = ''; undo.hidden = true; area.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  async function refresh(fresh = true) {
    try { const key = cur?.key; topics = (await load(fresh)).filter((t) => !skip.includes(t.key)); cur = topics.find((t) => t.key === key) || null; if (cur) i = Math.min(i, texts().length - 1); paint(); } catch { box.hidden = !topics.length; }
  }
  await refresh(false);
  return { refresh };
}
