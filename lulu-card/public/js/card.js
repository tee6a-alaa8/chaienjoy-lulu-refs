// صفحة كارت الزبون
import {
  $, api, esc, toast, fmtDate, fmtBirthday, relTime, cupsHtml, cupCols, leftText, MONTHS,
  isIOS, isStandalone, confirmDialog, confetti,
} from './common.js';

const params = new URLSearchParams(location.search);
const token = params.get('t');
const app = $('#app');
let state = null;
let installEvent = null;

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; render(); });

const HIST = {
  stamp: (n) => (n > 1 ? `${n} أختام ☕` : 'ختم ☕'),
  bonus: () => 'ختم هدية 🎁',
  reward: (n) => (n > 1 ? `${n} مشروبات مجانية 🎉` : 'مشروب مجاني صار جاهز 🎉'),
  redeem: () => 'استلمت مشروب مجاني 💛',
};

const APPLE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 4.9c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3-1.5z"/></svg>';

function pushSupported() {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

function notifBlock(ch) {
  if (!ch.vapidPublicKey) return '';
  if (isIOS() && !isStandalone()) {
    return `<div class="note">
      <b>🔔 تريد توصلك عروض لولو؟</b>
      <ol class="steps">
        <li>اضغط زر المشاركة <span aria-hidden="true">⎙</span> بأسفل Safari</li>
        <li>اختار «إضافة إلى الشاشة الرئيسية»</li>
        <li>افتح الكارت من الشاشة الرئيسية وفعّل الإشعارات</li>
      </ol></div>`;
  }
  if (!pushSupported()) return '';
  if (Notification.permission === 'granted' && localStorage.getItem(`lulu_push_${token}`)) {
    return '<div class="note">🔔 الإشعارات مفعّلة. أول ما يصير عرض، لولو تخبرك.</div>';
  }
  if (Notification.permission === 'denied') {
    return '<div class="note muted">🔕 الإشعارات مسكّرة من إعدادات المتصفح. إذا تريدها، فعّلها من إعدادات الموقع.</div>';
  }
  return '<button class="btn gold block" id="push">🔔 فعّل الإشعارات حتى توصلك العروض</button>';
}

function render({ pop = -1 } = {}) {
  if (!state) return;
  const { card, brand, channels } = state;
  const per = card.perReward;
  $('#prog').textContent = card.programName;
  $('#hello').textContent = card.name ? `أهلاً ${card.name} 👋` : 'أهلاً بيك 👋';
  document.title = `${card.programName} – CHA i ENJOY`;
  const isNew = params.get('new') === '1' && card.visits === 0;
  if (params.get('new')) history.replaceState(null, '', `/card.html?t=${encodeURIComponent(token)}`);
  const showApple = channels.apple && (isIOS() || /Macintosh/.test(navigator.userAgent));
  const shareUrl = `${state.joinUrl}?ref=${encodeURIComponent(card.code)}`;

  app.innerHTML = `
    <section class="lcard" aria-label="كارت الأختام">
      <div class="top">
        <div><div class="latin" style="font-size:20px">CHA i ENJOY</div><div style="font-size:12px;color:var(--gold)">茶之己 · ${esc(card.programName)}</div></div>
        <div class="free${card.rewards > 0 ? ' has' : ''}" aria-label="المشروبات المجانية"><b class="num">${card.rewards}</b><span>مجاني</span></div>
      </div>
      <div class="mid">
        <img class="lulu" src="/img/lulu.webp" alt="" width="120" height="167">
        <div class="cups" style="--cols:${cupCols(per)}">${cupsHtml(card.stamps, per, { pop })}</div>
      </div>
      <div class="foot"><span>الأختام: <b class="tnum">${card.stamps} من ${per}</b></span><span>${esc(leftText(card.left, card.rewardName))}</span></div>
    </section>

    ${isNew ? `<div class="note gold">🎉 كارتك جاهز! ورّي الكود للكاشير وخذ أول ختم.</div>` : ''}

    ${card.rewards > 0 ? `<div class="note gold reward"><span class="big" aria-hidden="true">🎁</span>
      <div><b>عندك ${card.rewards > 1 ? `${card.rewards} مشروبات مجانية` : esc(card.rewardName)}</b><br><span class="muted">ورّي الكود للكاشير وخذه، بالعافية!</span></div></div>` : ''}

    <section class="card qr">
      <img src="/api/card/${encodeURIComponent(token)}/qr.svg" alt="كود الكارت ${esc(card.code)}" width="132" height="132">
      <div>
        <div class="muted" style="font-size:14px">ورّي هذا للكاشير قبل ما تدفع</div>
        <div class="code num">${esc(card.code)}</div>
        <div class="muted" style="font-size:14px">كل مشروب = ختم واحد</div>
      </div>
    </section>

    ${card.offer ? `<section class="note rust"><div class="row between"><b>💌 عرض لولو</b><span class="muted" style="font-size:13px">${esc(fmtDate(card.offer.at))}</span></div>
      <p style="margin:6px 0 0">${esc(card.offer.text)}</p></section>` : ''}

    <section class="stack">
      ${showApple ? `<a class="btn apple block apple-btn" href="/wallet/pass/${encodeURIComponent(token)}">${APPLE_ICON} إضافة إلى Apple Wallet</a>` : ''}
      ${notifBlock(channels)}
      ${installEvent ? '<button class="btn ghost block" id="install">📲 حط الكارت على الشاشة الرئيسية</button>' : ''}
    </section>

    ${!card.birthday ? `<section class="card stack">
      <h3>🎂 ضيف يوم ميلادك وخذ هدية</h3>
      <div class="two"><select class="input" id="bd-d" aria-label="اليوم"><option value="">اليوم</option>${Array.from({ length: 31 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select>
      <select class="input" id="bd-m" aria-label="الشهر"><option value="">الشهر</option>${MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select></div>
      <button class="btn ghost" id="saveBd">احفظ</button>
    </section>` : ''}

    ${card.referralEnabled ? `<section class="card">
      <h3>💛 ادعُ صديقك</h3>
      <p class="muted">أول ما يزورنا صديقك وياخذ أول ختم، لولو تضيفلك ختم هدية.</p>
      <button class="btn ghost block" id="share" data-url="${esc(shareUrl)}">شارك الرابط</button>
    </section>` : ''}

    <nav class="links" aria-label="روابط">
      <a href="${esc(brand.menuUrl)}" rel="noopener"><span class="ic">📲</span>المنيو والطلب أونلاين</a>
      <a href="${esc(brand.mapsUrl)}" rel="noopener"><span class="ic">📍</span>موقعنا</a>
      <a href="tel:${esc(brand.phone)}"><span class="ic">📞</span>اتصل بينا</a>
      <a href="${esc(brand.instagramUrl)}" rel="noopener"><span class="ic">📷</span>إنستغرام</a>
    </nav>

    <section class="card">
      <h3>زياراتك</h3>
      ${card.history.length ? `<ul class="list hist">${card.history.map((h) => `<li><span>${HIST[h.type]?.(h.amount) || ''}</span><span>${esc(relTime(h.at))}</span></li>`).join('')}</ul>`
        : '<p class="muted" style="margin:0">بعدك ما خذيت أي ختم. نشوفك قريب ☕</p>'}
      <p class="muted" style="font-size:13px;margin:10px 0 0">${card.birthday ? `يوم ميلادك: ${esc(fmtBirthday(card.birthday))} • ` : ''}عضو من ${esc(fmtDate(card.createdAt))}</p>
    </section>`;
}

async function load({ quiet = false } = {}) {
  try {
    const prev = state?.card;
    state = await api(`/card/${encodeURIComponent(token)}`);
    localStorage.setItem('lulu_card', token);
    const c = state.card;
    let pop = -1;
    if (prev && (c.stamps !== prev.stamps || c.rewards !== prev.rewards)) {
      if (c.rewards > prev.rewards) { confetti(); toast(`مبروك 🎉 ${c.rewardName} جاهز!`, 'ok'); } else if (c.stamps > prev.stamps) { pop = c.stamps - 1; toast('ختم جديد ☕', 'ok'); }
    }
    if (!quiet || prev?.stamps !== c.stamps || prev?.rewards !== c.rewards || prev?.offer?.at !== c.offer?.at) render({ pop });
  } catch (err) {
    if (err.status === 404) {
      if (localStorage.getItem('lulu_card') === token) localStorage.removeItem('lulu_card');
      app.innerHTML = `<section class="card err-page"><h2>ما لكينا هذا الكارت</h2><p class="muted">يمكن انمسح، أو الرابط ناقص.</p><a class="btn" href="/">سوّي كارت جديد</a></section>`;
    } else if (!quiet) toast(err.message, 'err');
  }
}

function b64ToBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
}

async function enablePush(btn) {
  btn.disabled = true;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('ما انفعلت الإشعارات', 'err'); render(); return; }
    const sub = await reg.pushManager.getSubscription()
      || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(state.channels.vapidPublicKey) });
    await api(`/card/${encodeURIComponent(token)}/push`, { method: 'POST', body: { subscription: sub.toJSON() } });
    localStorage.setItem(`lulu_push_${token}`, '1');
    toast('تمام! الإشعارات مفعّلة 🔔', 'ok');
  } catch (err) {
    toast(err.message || 'ما گدرنا نفعّل الإشعارات', 'err');
  }
  render();
}

app.addEventListener('click', async (e) => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'push') enablePush(t);
  if (t.id === 'install' && installEvent) { installEvent.prompt(); installEvent = null; }
  if (t.id === 'share') {
    const url = t.dataset.url;
    const text = 'خذ كارت لولو من CHA i ENJOY ☕ كل مشروب ختم، والأختام تصير مشروب مجاني:';
    if (navigator.share) navigator.share({ title: 'كارت لولو', text, url }).catch(() => {});
    else { await navigator.clipboard?.writeText(`${text} ${url}`); toast('انسخ الرابط ✅', 'ok'); }
  }
  if (t.id === 'saveBd') {
    const d = $('#bd-d').value; const m = $('#bd-m').value;
    if (!d || !m) { toast('اختار اليوم والشهر', 'err'); return; }
    try {
      await api(`/card/${encodeURIComponent(token)}`, { method: 'PATCH', body: { birthday: `${m}-${d}` } });
      toast('انحفظ 🎂 لولو راح تتذكرك', 'ok');
      load();
    } catch (err) { toast(err.message, 'err'); }
  }
});

$('#del').addEventListener('click', async () => {
  const ok = await confirmDialog('تريد تحذف الكارت؟', 'راح تنمسح أختامك ومشروباتك المجانية وكل بياناتك، وما نگدر نرجعها.', { ok: 'إي، احذفه', cancel: 'لا، خلّيه' });
  if (!ok) return;
  try {
    await api(`/card/${encodeURIComponent(token)}`, { method: 'DELETE' });
    localStorage.removeItem('lulu_card');
    location.href = '/';
  } catch (err) { toast(err.message, 'err'); }
});

if (!token) location.replace('/');
else {
  load();
  // تحديث تلقائي: أول ما الكاشير يضيف ختم، الكارت يتحدث قدام الزبون
  setInterval(() => { if (document.visibilityState === 'visible') load({ quiet: true }); }, 8000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load({ quiet: true }); });
  if (pushSupported() && Notification.permission === 'granted') navigator.serviceWorker.register('/sw.js').catch(() => {});
}
