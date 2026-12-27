// دخول الكاشير وصاحب المحل: شاشة وحدة ويا الطلبات (menu/js/enter.js)، بالرمز أو بصمة الوجه.
// إذا المنيو مو على هذا السيرفر، تشتغل لوحة الرمز البسيطة اللي هنا
import { $, api, toast } from './common.js';

const shared = '/menu/js/enter.js';
const access = () => import(shared).catch(() => null);

export async function ensureRole(min, { title = 'دخول الكاشير', hint = 'اكتب رمز الدخول' } = {}) {
  const a = await access(); if (a) return (await a.enter({ min, title })).role;
  const rank = { cashier: 1, manager: 2, owner: 3 };
  const me = await api('/staff/me').catch(() => ({ role: null }));
  if (me.role && rank[me.role] >= rank[min]) return me.role;

  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'login';
    root.innerHTML = `
      <div class="login-card">
        <img src="/img/lulu.webp" alt="" width="110" height="153">
        <div class="brandline" style="justify-content:center"><span class="latin">CHA i ENJOY</span><span class="zh zhn">茶乙己</span></div>
        <h1 style="font-size:28px;margin:6px 0 2px">${title}</h1>
        <p class="muted">${hint}</p>
        <form id="pinForm" autocomplete="off">
          <input id="pin" class="input pin num" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" aria-label="رمز الدخول" autofocus>
          <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✓'].map((k) => `<button type="button" class="key" data-k="${k}">${k}</button>`).join('')}</div>
        </form>
      </div>`;
    document.body.append(root);
    const input = $('#pin', root);
    async function submit() {
      if (!input.value) return;
      try {
        const r = await api('/staff/login', { method: 'POST', body: { pin: input.value } });
        if (rank[r.role] < rank[min]) { toast('هذا الرمز مو لهذي الصفحة', 'err'); await api('/staff/logout', { method: 'POST' }).catch(() => {}); input.value = ''; return; }
        root.remove();
        resolve(r.role);
      } catch (err) { toast(err.message, 'err'); input.value = ''; input.focus(); }
    }
    root.addEventListener('click', (e) => {
      const k = e.target.closest('.key')?.dataset.k; if (k == null) return;
      if (k === '⌫') input.value = input.value.slice(0, -1);
      else if (k === '✓') submit();
      else if (input.value.length < 8) input.value += k;
    });
    $('#pinForm', root).addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  });
}

/** تبديل الموظف ببصمة الوجه: الكاميرا تفتح مباشرة. يرجّع الشخص الجديد، أو null إذا رجع */
export async function swapByFace() { const a = await access(); return a ? a.enter({ min: 'cashier', title: 'تبديل الموظف', swap: true }) : null; }

/** حسابي: بصمة وجهي، وموبايلات المحل */
export async function myAccount() { const a = await access(); if (a) await a.account(); else toast('ما متوفرة هنا', 'err'); }

export async function logout() {
  const a = await access(); if (a) { await a.leave(); return; }
  await api('/staff/logout', { method: 'POST' }).catch(() => {});
  location.reload();
}
