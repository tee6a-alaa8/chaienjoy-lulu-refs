// صفحة كارت الزبون (كارت الوفاء بالطابع الصيني)
// كل النصوص بصيغة الزبون: مؤنث للبنات ومذكر للولد (g('…', '…'))
import {
  $, api, esc, toast, fmtDate, fmtBirthday, relTime, MONTHS, isIOS, isStandalone, confirmDialog, confetti,
  gx, charImg, apiImg, avatarSrc, moonHtml, sealsHtml, resizeImage, cardsWord,
} from './common.js';
import { logoLockup } from './art.js';
import { stampsWord } from '/shared/program.js';

const params = new URLSearchParams(location.search);
const token = params.get('t');
const app = $('#app');
let state = null;
let installEvent = null;
let busy = ''; // نص العملية الجارية (مثل تحويل الصورة)

$('#logo').innerHTML = logoLockup({ size: 0.9 });
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; render(); });

const APPLE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 4.9c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3-1.5z"/></svg>';
const GOOGLE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 5.9 12 5.9z"/></svg>';

const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function histText(h, g, tiers) {
  switch (h.type) {
    case 'stamp': return h.amount > 1 ? `${stampsWord(h.amount)} ☕` : 'ختم ☕';
    case 'bonus': return h.staff === 'referral' ? 'ختم هدية من الدعوة 💛' : 'هدية من عائلة لولو 🎁';
    case 'reward': return h.amount > 1 ? `${h.amount} أكواب مجانية صارت جاهزة 🎉` : 'كوب مجاني صار جاهز 🎉';
    case 'redeem': return g('استلمت كوبك المجاني 💛', 'استلمتي كوبچ المجاني 💛');
    case 'rankup': { const t = tiers[h.amount]; return t ? `${g('صرت', 'صرتي')} ${t.emoji} ${t.name} 🎊` : 'رتبة جديدة 🎊'; }
    default: return '';
  }
}

function notifBlock(ch, g) {
  if (!ch.vapidPublicKey) return '';
  if (isIOS() && !isStandalone()) {
    return `<div class="note">
      <b>🔔 ${g('تريد توصلك عروض وهدايا عائلة لولو؟', 'تريدين توصلچ عروض وهدايا عائلة لولو؟')}</b>
      <ol class="steps">
        <li>${g('اضغط', 'اضغطي')} زر المشاركة <span aria-hidden="true">⎙</span> بأسفل Safari</li>
        <li>${g('اختار', 'اختاري')} «إضافة إلى الشاشة الرئيسية»</li>
        <li>${g('افتح الكارت من الشاشة الرئيسية وفعّل الإشعارات', 'افتحي الكارت من الشاشة الرئيسية وفعّلي الإشعارات')}</li>
      </ol></div>`;
  }
  if (!pushSupported()) return '';
  if (Notification.permission === 'granted' && localStorage.getItem(`lulu_push_${token}`)) {
    return `<div class="note">🔔 ${g('الإشعارات مفعّلة. أول ما يصير عرض أو هدية، توصلك.', 'الإشعارات مفعّلة. أول ما يصير عرض أو هدية، توصلچ.')}</div>`;
  }
  if (Notification.permission === 'denied') {
    return `<div class="note muted">🔕 ${g('الإشعارات مسكّرة من إعدادات المتصفح. إذا تريدها، فعّلها من إعدادات الموقع.', 'الإشعارات مسكّرة من إعدادات المتصفح. إذا تريدينها، فعّليها من إعدادات الموقع.')}</div>`;
  }
  return `<button class="btn gold block" id="push">🔔 ${g('فعّل الإشعارات حتى توصلك الهدايا والعروض', 'فعّلي الإشعارات حتى توصلچ الهدايا والعروض')}</button>`;
}

function rankSection(card, g) {
  const t = card.tier;
  const cur = t.index;
  const ladder = card.tiers.map((x, i) => `<div class="st${i < cur ? ' done' : ''}${i === cur ? ' cur' : ''}"><span class="dot">${x.emoji}</span>${esc(x.name)}</div>`).join('');
  return `<section class="card">
    <div class="rankhead"><div><div class="muted" style="font-size:14px">${g('رتبتك', 'رتبتچ')}</div><div class="big">${t.emoji} ${esc(t.name)} <span class="muted" style="font-size:15px">${t.zh}</span></div></div>
      <span class="chip">🏅 ${card.cardsDone ? `${g('كمّلت', 'كمّلتي')} ${cardsWord(card.cardsDone)}` : g('أول كارت إلك', 'أول كارت إلچ')}</span></div>
    <div class="ladder" aria-label="الرتب">${ladder}</div>
    ${t.next ? `<div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(t.progress * 100)}" aria-label="التقدم للرتبة الجاية"><i style="width:${Math.max(4, Math.round(t.progress * 100))}%"></i></div>` : ''}
    <p style="margin:10px 0 0;font-weight:700">${esc(t.line)}</p>
    <h3 style="margin:14px 0 0">${g('مميزاتك هسه', 'مميزاتچ هسه')}</h3>
    <ul class="perks2">${t.perks.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    ${t.next ? `<h3 style="margin:12px 0 0">${g('تنفتحلك', 'تنفتحلچ')} بـ ${t.next.emoji} ${esc(t.next.name)}</h3>
      <ul class="perks2 locked">${t.next.perks.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    <p class="muted" style="font-size:13px;margin:12px 0 0">${g('كل ما تكمل', 'كل ما تكملين')} ${stampsWord(card.perReward)} ${g('ترتفع رتبتك أكثر، والمميزات تكبر ويا كل رتبة.', 'ترتفع رتبتچ أكثر، والمميزات تكبر ويا كل رتبة.')}</p>
  </section>`;
}

function boardSection(card, g) {
  if (!card.leaderboard.length) return '';
  const rows = card.leaderboard.map((r) => {
    const av = r.avatar.kind === 'char' ? `<img src="${charImg(r.avatar.key)}" alt="" width="40" height="40" loading="lazy">` : esc((r.firstName || '؟').slice(0, 1));
    return `<li class="${r.me ? 'me' : ''}"><span class="pos">${r.position <= 3 ? ['🥇', '🥈', '🥉'][r.position - 1] : r.position}</span><span class="av">${av}</span>
      <span><b>${esc(r.firstName)}</b>${r.me ? ` <span class="chip">${g('انت', 'انتِ')}</span>` : ''}<br><span class="muted" style="font-size:13px">${r.tier.emoji} ${esc(r.tier.name)}</span></span>
      <span class="tnum muted" style="font-size:13px">${cardsWord(r.cardsDone)}</span></li>`;
  }).join('');
  const inTop = card.leaderboard.some((r) => r.me);
  return `<section class="card">
    <h3>🏆 لوحة أوفياء CHA i ENJOY</h3>
    <ol class="board">${rows}</ol>
    ${!inTop && card.totalStamps > 0 ? `<p class="muted" style="font-size:14px;margin:10px 0 0">${g('ترتيبك', 'ترتيبچ')}: <b class="tnum">${card.rank.position}</b> من ${card.rank.of}. ${g('كمّل كروتك وتطلع للوحة!', 'كمّلي كروتچ وتطلعين للوحة!')}</p>` : ''}
  </section>`;
}

function avatarSection(card, brand, g) {
  const chars = [...brand.characters].sort((a, b) => (a.gender === card.gender ? 0 : 1) - (b.gender === card.gender ? 0 : 1));
  const curKey = card.avatar.kind === 'char' ? card.avatar.key : null;
  return `<details class="more card" id="avatarBox">
    <summary>🎨 ${g('غيّر صورة كارتك', 'غيّري صورة كارتچ')}</summary>
    <div class="stack" style="margin-top:12px">
      <div class="chars" role="radiogroup" aria-label="شخصيات عائلة لولو">${chars.map((c) => `<label>
        <input type="radio" name="char" value="${esc(c.key)}" ${c.key === curKey ? 'checked' : ''}>
        <span class="pic"><img src="${charImg(c.key)}" alt="" width="74" height="74" loading="lazy"></span><b>${esc(c.name)}</b></label>`).join('')}</div>
      <div class="row">
        <label class="btn ghost small" for="photoFile">📷 ${card.hasPhoto ? g('بدّل صورتك', 'بدّلي صورتچ') : g('حط صورتك', 'حطي صورتچ')}</label>
        <input type="file" id="photoFile" accept="image/jpeg,image/png" class="sr">
        ${card.hasPhoto && card.avatar.kind === 'char' ? `<button class="btn ghost small" data-av="photo">${g('رجّع صورتي', 'رجّعي صورتي')}</button>` : ''}
        ${card.hasStyled && card.avatar.kind !== 'styled' ? `<button class="btn ghost small" data-av="styled">🏮 الصورة الصينية</button>` : ''}
        ${card.hasPhoto && brand.stylize ? `<button class="btn gold small" id="stylize">🏮 ${g('حوّل صورتك لطابع صيني', 'حوّلي صورتچ لطابع صيني')}</button>` : ''}
        ${card.hasPhoto ? `<button class="linkbtn" id="rmPhoto">${g('امسح صورتي', 'امسحي صورتي')}</button>` : ''}
      </div>
      ${card.hasPhoto && brand.stylize ? '<small class="muted">التحويل يصير بخدمة ذكاء اصطناعي، ونحافظ على الحجاب والملابس المحتشمة. 3 محاولات باليوم.</small>' : ''}
    </div>
  </details>`;
}

function render({ pop = -1 } = {}) {
  if (!state) return;
  const { card, brand, channels } = state;
  const g = gx(card.gender);
  const per = card.perReward;
  const first = (card.name || '').trim().split(/\s+/)[0];
  $('#prog').textContent = card.programName;
  $('#hello').textContent = first ? `${g('هلا بيك', 'هلا بيچ')} يا ${first} 👋` : g('هلا بيك 👋', 'هلا بيچ 👋');
  $('#sub').textContent = `${card.tier.emoji} ${card.tier.name} · ${card.status.emoji} ${card.status.label}`;
  document.title = `${card.programName} – CHA i ENJOY`;
  const isNew = params.get('new') === '1' && card.visits === 0;
  const showApple = channels.apple && (isIOS() || /Macintosh/.test(navigator.userAgent));
  const showGoogle = channels.google && !isIOS();
  const shareUrl = `${state.joinUrl}?ref=${encodeURIComponent(card.code)}`;

  app.innerHTML = `
    <section class="ccard" aria-label="كارت الوفاء">
      <div class="ctop">${logoLockup({ size: 0.82 })}<span class="tierbadge">${card.tier.emoji} ${esc(card.tier.name)} <span class="zh">${card.tier.zh}</span></span></div>
      <div class="cbody">
        <div>${moonHtml(avatarSrc(card.avatar, token), { size: 86, alt: g('صورة كارتك', 'صورة كارتچ') })}<div class="cname">${esc(first || '')}</div></div>
        ${sealsHtml(card.stamps, per, card.rewards, { pop, gender: card.gender })}
      </div>
      <div class="cfoot">${esc(card.rewards > 0 ? `🎉 ${g('كوبك المجاني جاهز', 'كوبچ المجاني جاهز')} · ${card.stamps ? `باقي ${stampsWord(per - card.stamps)} على اللي بعده` : g('وكارتك الجديد بدى', 'وكارتچ الجديد بدى')}` : card.progress)}
        <div class="cmeta"><span>الأختام: <b class="tnum">${card.stamps} من ${per}</b></span><span>🎁 مجاني: <b class="tnum">${card.rewards}</b></span></div></div>
    </section>

    ${busy ? `<div class="note gold working"><span class="spinner" aria-hidden="true"></span><span>${esc(busy)}</span></div>` : ''}
    ${isNew ? `<div class="note gold">🎉 ${g('كارتك جاهز! ورّي الكود للكاشير وخذ أول ختم.', 'كارتچ جاهز! ورّي الكود للكاشير وخذي أول ختم.')}</div>` : ''}

    ${card.rewards > 0 ? `<div class="note gold reward"><span class="big" aria-hidden="true">🎁</span>
      <div><b>${g('عندك', 'عندچ')} ${card.rewards > 1 ? `${card.rewards} أكواب مجانية` : esc(card.rewardName)}</b><br>
      <span class="muted">${g('ورّي الكود للكاشير واختار مشروبك من المنيو، بالعافية!', 'ورّي الكود للكاشير واختاري مشروبچ من المنيو، بالعافية!')}</span></div></div>` : ''}

    <section class="card qr">
      <img src="${esc(apiImg(`/api/card/${encodeURIComponent(token)}/qr.svg`))}" alt="كود الكارت ${esc(card.code)}" width="132" height="132">
      <div>
        <div class="muted" style="font-size:14px">${g('ورّي هذا للكاشير قبل ما تدفع', 'ورّي هذا للكاشير قبل ما تدفعين')}</div>
        <div class="code num">${esc(card.code)}</div>
        <div class="muted" style="font-size:14px">كل مشروب = ختم واحد</div>
      </div>
    </section>

    ${card.offer ? `<section class="note rust"><div class="row between"><b>🏮 عرض عائلة لولو</b><span class="muted" style="font-size:13px">${esc(fmtDate(card.offer.at))}</span></div>
      <p style="margin:6px 0 0">${esc(card.offer.text)}</p></section>` : ''}

    <section class="stack">
      ${showApple ? `<a class="btn apple block wbtn" href="/wallet/pass/${encodeURIComponent(token)}">${APPLE_ICON} إضافة إلى Apple Wallet</a>` : ''}
      ${showGoogle ? `<a class="btn google block wbtn" href="/wallet/google/${encodeURIComponent(token)}">${GOOGLE_ICON} إضافة إلى Google Wallet</a>` : ''}
      ${showApple || showGoogle ? `<p class="muted" style="font-size:13px;margin:0;text-align:center">${g('بالمحفظة يتحدث الكارت وحده، ويذكّرك لما تكون قريب من CHA i ENJOY 🏮', 'بالمحفظة يتحدث الكارت وحده، ويذكّرچ لما تكونين قريبة من CHA i ENJOY 🏮')}</p>` : ''}
      ${notifBlock(channels, g)}
      ${installEvent ? `<button class="btn ghost block" id="install">📲 ${g('حط الكارت على الشاشة الرئيسية', 'حطي الكارت على الشاشة الرئيسية')}</button>` : ''}
    </section>

    ${rankSection(card, g)}
    ${boardSection(card, g)}
    ${avatarSection(card, brand, g)}

    ${!card.birthday ? `<section class="card stack">
      <h3>🎂 ${g('ضيف يوم ميلادك وخذ كوب هدية', 'ضيفي يوم ميلادچ وخذي كوب هدية')}</h3>
      <div class="two"><select class="input" id="bd-d" aria-label="اليوم"><option value="">اليوم</option>${Array.from({ length: 31 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select>
      <select class="input" id="bd-m" aria-label="الشهر"><option value="">الشهر</option>${MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select></div>
      <button class="btn ghost" id="saveBd">احفظ</button>
    </section>` : ''}

    ${card.referralEnabled ? `<section class="card">
      <h3>💛 ${g('ادعُ صديقك', 'ادعي صديقتچ')}</h3>
      <p class="muted">${g('أول ما يزورنا صديقك وياخذ أول ختم، عائلة لولو تضيفلك ختم هدية.', 'أول ما تزورنا صديقتچ وتاخذ أول ختم، عائلة لولو تضيفلچ ختم هدية.')}</p>
      <button class="btn ghost block" id="share" data-url="${esc(shareUrl)}">${g('شارك الرابط', 'شاركي الرابط')}</button>
    </section>` : ''}

    <nav class="links" aria-label="روابط">
      <a href="${esc(brand.menuUrl)}" rel="noopener"><span class="ic">📲</span>المنيو والطلب أونلاين</a>
      <a href="${esc(brand.mapsUrl)}" rel="noopener"><span class="ic">📍</span>موقعنا</a>
      <a href="tel:${esc(brand.phone)}"><span class="ic">📞</span>اتصل بينا</a>
      <a href="${esc(brand.instagramUrl)}" rel="noopener"><span class="ic">📷</span>إنستغرام</a>
    </nav>

    <section class="card">
      <h3>${g('زياراتك', 'زياراتچ')}</h3>
      ${card.history.length ? `<ul class="list hist">${card.history.map((h) => `<li><span>${esc(histText(h, g, card.tiers))}</span><span>${esc(relTime(h.at))}</span></li>`).join('')}</ul>`
        : `<p class="muted" style="margin:0">${g('بعدك ما خذيت أي ختم. نشوفك قريب ☕', 'بعدچ ما خذيتي أي ختم. نشوفچ قريب ☕')}</p>`}
      <p class="muted" style="font-size:13px;margin:10px 0 0">${card.birthday ? `${g('يوم ميلادك', 'يوم ميلادچ')}: ${esc(fmtBirthday(card.birthday))} • ` : ''}${g('عضو', 'عضوة')} من ${esc(fmtDate(card.createdAt))}</p>
    </section>`;
}

async function load({ quiet = false } = {}) {
  try {
    const prev = state?.card;
    state = await api(`/card/${encodeURIComponent(token)}`);
    localStorage.setItem('lulu_card', token);
    const c = state.card;
    const g = gx(c.gender);
    let pop = -1;
    if (prev) {
      if (c.tier.index > prev.tier.index) { confetti(); toast(`🎊 ${g('مبروك! صرت', 'مبروك! صرتي')} ${c.tier.emoji} ${c.tier.name}`, 'ok'); }
      else if (c.rewards > prev.rewards) { confetti(); toast(`مبروك 🎉 ${c.rewardName} جاهز!`, 'ok'); }
      else if (c.stamps > prev.stamps) { pop = c.stamps - 1; toast('ختم جديد ☕', 'ok'); }
    }
    const changed = !prev || ['stamps', 'rewards', 'cardsDone', 'hasPhoto', 'hasStyled'].some((k) => prev[k] !== c[k])
      || prev.offer?.at !== c.offer?.at || JSON.stringify(prev.avatar) !== JSON.stringify(c.avatar);
    if (!quiet || changed) render({ pop });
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
  const g = gx(state.card.gender);
  btn.disabled = true;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('ما انفعلت الإشعارات', 'err'); render(); return; }
    const sub = await reg.pushManager.getSubscription()
      || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(state.channels.vapidPublicKey) });
    await api(`/card/${encodeURIComponent(token)}/push`, { method: 'POST', body: { subscription: sub.toJSON() } });
    localStorage.setItem(`lulu_push_${token}`, '1');
    toast(g('تمام! الإشعارات مفعّلة 🔔', 'تمام! الإشعارات مفعّلة 🔔'), 'ok');
  } catch (err) {
    toast(err.message || 'ما گدرنا نفعّل الإشعارات', 'err');
  }
  render();
}

async function stylize() {
  const g = gx(state.card.gender);
  busy = g('عائلة لولو دا تحوّل صورتك لطابع صيني 🏮 تاخذ دقيقة تقريباً…', 'عائلة لولو دا تحوّل صورتچ لطابع صيني 🏮 تاخذ دقيقة تقريباً…');
  render();
  try {
    const r = await api(`/card/${encodeURIComponent(token)}/photo/stylize`, { method: 'POST' });
    state.card = r.card;
    toast(g('صارت صورتك بالطابع الصيني ✨', 'صارت صورتچ بالطابع الصيني ✨'), 'ok');
  } catch (err) { toast(err.message, 'err'); }
  busy = '';
  render();
}

async function patchAvatar(avatar) {
  try {
    const r = await api(`/card/${encodeURIComponent(token)}`, { method: 'PATCH', body: { avatar } });
    state.card = r.card; render(); toast('تغيّرت صورة الكارت ✨', 'ok');
    $('#avatarBox')?.setAttribute('open', '');
  } catch (err) { toast(err.message, 'err'); }
}

app.addEventListener('change', async (e) => {
  if (e.target.name === 'char') patchAvatar(`char:${e.target.value}`);
  if (e.target.id === 'photoFile') {
    const file = e.target.files?.[0]; if (!file) return;
    const g = gx(state.card.gender);
    busy = g('دا نرفع صورتك…', 'دا نرفع صورتچ…'); render();
    try {
      const photo = await resizeImage(file, 640);
      const r = await api(`/card/${encodeURIComponent(token)}/photo`, { method: 'POST', body: { photo } });
      state.card = r.card; toast(g('انحطت صورتك على الكارت 📷', 'انحطت صورتچ على الكارت 📷'), 'ok');
    } catch (err) { toast(err.message, 'err'); }
    busy = ''; render();
  }
});

app.addEventListener('click', async (e) => {
  const t = e.target.closest('button'); if (!t) return;
  const g = gx(state.card.gender);
  if (t.id === 'push') enablePush(t);
  if (t.id === 'install' && installEvent) { installEvent.prompt(); installEvent = null; }
  if (t.id === 'stylize') stylize();
  if (t.dataset.av) patchAvatar(t.dataset.av);
  if (t.id === 'rmPhoto') {
    const ok = await confirmDialog(g('تمسح صورتك؟', 'تمسحين صورتچ؟'), g('ترجع شخصية من عائلة لولو على كارتك.', 'ترجع شخصية من عائلة لولو على كارتچ.'), { ok: 'إي، امسحها', cancel: 'لا' });
    if (!ok) return;
    try { const r = await api(`/card/${encodeURIComponent(token)}/photo`, { method: 'DELETE' }); state.card = r.card; render(); toast('انمسحت الصورة', 'ok'); } catch (err) { toast(err.message, 'err'); }
  }
  if (t.id === 'share') {
    const url = t.dataset.url;
    const text = 'خذ كارت الوفاء من CHA i ENJOY ☕ كل مشروب ختم، وبعد 10 أختام الكوب المجاني علينا:';
    if (navigator.share) navigator.share({ title: 'كارت الوفاء – CHA i ENJOY', text, url }).catch(() => {});
    else { await navigator.clipboard?.writeText(`${text} ${url}`); toast('انسخ الرابط ✅', 'ok'); }
  }
  if (t.id === 'saveBd') {
    const d = $('#bd-d').value; const m = $('#bd-m').value;
    if (!d || !m) { toast(g('اختار اليوم والشهر', 'اختاري اليوم والشهر'), 'err'); return; }
    try {
      await api(`/card/${encodeURIComponent(token)}`, { method: 'PATCH', body: { birthday: `${m}-${d}` } });
      toast(g('انحفظ 🎂 عائلة لولو راح تتذكرك', 'انحفظ 🎂 عائلة لولو راح تتذكرچ'), 'ok');
      load();
    } catch (err) { toast(err.message, 'err'); }
  }
});

$('#del').addEventListener('click', async () => {
  const g = gx(state?.card?.gender);
  const ok = await confirmDialog(g('تريد تحذف الكارت؟', 'تريدين تحذفين الكارت؟'), g('راح تنمسح أختامك وأكوابك المجانية ورتبتك وكل بياناتك، وما نگدر نرجعها.', 'راح تنمسح أختامچ وأكوابچ المجانية ورتبتچ وكل بياناتچ، وما نگدر نرجعها.'), { ok: 'إي، احذفه', cancel: 'لا، خلّيه' });
  if (!ok) return;
  try {
    await api(`/card/${encodeURIComponent(token)}`, { method: 'DELETE' });
    localStorage.removeItem('lulu_card');
    location.href = '/';
  } catch (err) { toast(err.message, 'err'); }
});

if (!token) location.replace('/');
else {
  await load();
  const wantStylize = params.get('stylize') === '1';
  if (params.get('new') || wantStylize) history.replaceState(null, '', `/card.html?t=${encodeURIComponent(token)}`);
  if (wantStylize && state?.card?.hasPhoto && state.brand.stylize) stylize();
  // تحديث تلقائي: أول ما الكاشير يضيف ختم، الكارت يتحدث قدام الزبون
  setInterval(() => { if (document.visibilityState === 'visible' && !busy) load({ quiet: true }); }, 8000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !busy) load({ quiet: true }); });
  if (pushSupported() && Notification.permission === 'granted') navigator.serviceWorker.register('/sw.js').catch(() => {});
}
