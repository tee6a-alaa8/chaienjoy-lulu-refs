// صفحة الكاشير: مسح الكود (أو الدوران برقم الواتساب)، إضافة ختم، صرف الكوب المجاني
// الكلام عن الزبون بصيغته: "عنده" للولد و"عندها" للبنت
import { $, api, esc, toast, relTime, fmtDateTime, confirmDialog, confetti, gx, charImg, apiImg, moonHtml, sealsHtml, cardsWord, visitsN, mountMaker } from './common.js';
import { ensureRole, logout } from './login.js';
import { stampsWord } from '/shared/program.js';

let current = null;
let qty = 1;
let stream = null;
let scanning = false;

const avatarFor = (c) => (c.avatar.kind === 'char' ? charImg(c.avatar.key, c.avatar.stage || 0) : apiImg(`/api/staff/card/${encodeURIComponent(c.code)}/photo.jpg?v=${c.avatar.v}`));

let lastKind = 'broadcast'; // نوع صورة الواتساب اليدوية (حسب آخر شي صار)

function pointsBox(c, h) {
  if (!c.points) return '';
  const pct = Math.round((c.points.points / c.points.per) * 100);
  return `<div class="ptsbox">
    <div class="row between"><b>⭐ ${h('نقاطه', 'نقاطها')}: <span class="tnum">${c.points.points}</span> من ${c.points.per}</b><span class="muted small">كل ${c.points.per} = ختم هدية</span></div>
    <div class="pbar"><i style="width:${Math.max(3, pct)}%"></i></div>
    ${c.review && !c.review.done ? `<div class="review-ask"><span>✍️ ${h('إذا ورّى تقييمه', 'إذا ورّت تقييمها')} المنشور على Google</span>
      <button type="button" class="btn gold small" id="reviewPts">${h('ورّاني', 'ورّتني')} التقييم <b class="tnum">+${c.review.points}</b></button></div>`
    : c.review?.done ? `<div class="muted small">✍️ ${h('أخذ', 'أخذت')} نقاط تقييم Google ✓</div>` : ''}
    ${c.pointPresets.length ? `<div class="presets">${c.pointPresets.map((p, i) => `<button type="button" class="btn ghost small" data-preset="${i}">${esc(p.label)} <b class="tnum">+${p.points}</b></button>`).join('')}</div>` : ''}
  </div>`;
}

function renderPanel({ pop = -1, celebrate = false, rankUp = null } = {}) {
  const p = $('#panel');
  if (!current) { p.hidden = true; return; }
  const c = current;
  const h = gx(c.gender); // عن الزبون: h('عنده', 'عندها')
  const left = c.perReward - c.stamps;
  p.hidden = false;
  p.innerHTML = `
    <div class="who" style="align-items:center">
      ${moonHtml(avatarFor(c), { size: 76 })}
      <div class="meta">
        <h2>${c.name ? esc(c.name) : 'زبون بدون اسم'}</h2>
        <div class="chips">
          <span class="chip">${c.gender === 'f' ? '👧 بنت' : '👦 ولد'}</span>
          <span class="chip" style="border-color:${esc(c.tier.color)}">${c.tier.emoji} ${esc(c.tier.name)}</span>
          <span class="chip">${c.status.emoji} ${esc(c.status.label)}</span>
          ${c.waOptOut ? `<span class="chip" title="${h('وقّف', 'وقّفت')} رسائل الواتساب">🔕 واتساب موقوف</span>` : ''}
        </div>
        <div class="muted" style="font-size:14px">كود <b class="num">${esc(c.code)}</b> · ${c.visits ? `${esc(visitsN(c.visits))} · آخر زيارة ${esc(relTime(c.lastVisitAt))}` : `أول زيارة ${h('إله', 'إلها')} 🎉`}${c.phone ? ` · <span class="num">${esc(c.phone)}</span>` : ''}</div>
      </div>
      <div class="freebadge"><span class="tnum" style="font-size:24px">${c.rewards}</span><small>مجاني</small></div>
    </div>
    ${rankUp ? `<div class="note gold"><b>🎊 ${h('صار', 'صارت')} ${rankUp.emoji} ${esc(rankUp.name)}!</b> ${h('باركله', 'باركلها')}، و${h('شخصيته', 'شخصيتها')} تطورت ✨${rankUp.gift ? ` · و${h('انضافله', 'انضافلها')} كوب هدية 🎁` : ''}</div>` : ''}
    ${celebrate ? `<div class="note gold"><b>🎉 ${h('كمّل', 'كمّلت')} ${stampsWord(c.perReward)}!</b> ${h('صار عنده', 'صار عندها')} ${esc(c.rewardName)}، ${h('ياخذه', 'تاخذه')} هسه أو بزيارة ثانية.</div>` : ''}
    ${c.birthdayToday ? `<div class="note gold">🎂 اليوم ${h('عيد ميلاده! گلّه كل عام وانت بخير', 'عيد ميلادها! گلّها كل عام وانتِ بخير')} 💛</div>` : ''}
    ${c.birthdayGift ? `<div class="note gold bdaygift"><div><b>🎁 ${h('عنده', 'عندها')} هدية الميلاد: ${esc(c.birthdayGift.text)}</b><br>
      <span class="muted" style="font-size:14px">صالحة لحد ${esc(c.birthdayGift.untilLabel)} · ${esc(c.birthdayGift.left)}</span></div>
      <button type="button" class="btn small gold" id="bdayGift">✓ ${h('استلمها', 'استلمتها')}</button></div>` : ''}
    ${c.giftCups?.length ? `<div class="note gold giftcups"><b>🎁 ${h('عنده', 'عندها')} ${c.giftCups.length > 1 ? `${c.giftCups.length} أكواب هدية` : 'كوب هدية'} إلها وقت:</b>
      <ul>${c.giftCups.map((x) => `<li${x.lastDay ? ' class="lastday"' : ''}>${esc(x.label)} · صالح لحد ${esc(x.untilLabel)} · <b>${esc(x.left)}</b></li>`).join('')}</ul>
      <small class="muted">«اصرف» يصرف كوب الهدية اللي ينتهي أول.</small></div>` : ''}
    ${c.offer ? `<div class="note rust"><b>🏮 ${h('عنده', 'عندها')} عرض:</b> ${esc(c.offer.text)} <span class="muted" style="font-size:13px">(${esc(fmtDateTime(c.offer.at))})</span></div>` : ''}
    <div class="ccard stripbox">${sealsHtml(c.stamps, c.perReward, c.rewards, { pop, fill: c.points ? c.points.points / c.points.per : 0 })}</div>
    <div class="row between"><b class="tnum">${c.stamps} من ${c.perReward}</b><span class="muted">${left === c.perReward ? 'كارت جديد' : `باقي ${esc(stampsWord(left))} وبعدها الكوب المجاني`}</span></div>
    <details class="more"><summary>${h('مميزاته', 'مميزاتها')} (${c.tier.emoji} ${esc(c.tier.name)}) · ${c.cardsDone ? `${h('كمّل', 'كمّلت')} ${esc(cardsWord(c.cardsDone))}` : 'بأول كارت'}</summary>
      <ul class="perks2">${c.tier.perks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>
    ${pointsBox(c, h)}
    <div class="row between">
      <span class="label" style="font-weight:700">عدد المشروبات</span>
      <div class="stepper"><button type="button" data-q="-1" aria-label="أقل">−</button><output id="qty" class="tnum">${qty}</output><button type="button" data-q="1" aria-label="أكثر">+</button></div>
    </div>
    <div class="actions">
      <button class="btn" id="stamp">☕ ضيف ${qty > 1 ? stampsWord(qty) : 'ختم'}</button>
      <button class="btn gold" id="redeem" ${c.rewards ? '' : 'disabled'}>🎁 اصرف ${esc(c.rewardName)}${c.rewards > 1 ? ` (${h('عنده', 'عندها')} ${c.rewards})` : ''}</button>
      ${c.phone && !c.waOptOut ? `<button class="btn wa" id="wa">💬 ${h('ارسله', 'ارسلها')} رابط الكارت على الواتساب</button>` : ''}
      ${!c.waOptOut ? `<a class="btn ghost" id="waImg" href="${esc(apiImg(`/api/staff/card/${encodeURIComponent(c.code)}/wa-image.jpg?kind=${lastKind}&v=${Date.now() % 5}`))}" target="_blank" rel="noopener">🖼️ صورة ${h('كارته', 'كارتها')} للواتساب</a>` : ''}
      <button class="btn ghost" id="next">الزبون التالي ←</button>
    </div>`;
}

async function lookup(raw) {
  const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) { toast('الكود قصير، تأكد منه', 'err'); return; }
  try {
    const r = await api(`/staff/card/${code}`);
    current = r.card; qty = 1; lastKind = 'broadcast';
    renderPanel();
    $('#code').value = '';
    $('#panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) { toast(err.message, 'err'); }
}

async function stamp(force = false) {
  const btn = $('#stamp'); btn.disabled = true;
  try {
    const r = await api(`/staff/card/${current.code}/stamp`, { method: 'POST', body: { count: qty, force } });
    const before = current.stamps; const n = qty;
    current = r.card; qty = 1;
    const h = gx(current.gender);
    lastKind = r.rankUp ? 'rankup' : r.earned ? 'reward' : 'broadcast';
    renderPanel({ pop: r.earned ? -1 : Math.min(current.stamps, before + n) - 1, celebrate: r.earned > 0, rankUp: r.rankUp });
    if (r.rankUp) { confetti(); toast(`🎊 ${h('صار', 'صارت')} ${r.rankUp.emoji} ${r.rankUp.name}!`, 'ok'); }
    else if (r.earned) { confetti(); toast(`🎉 ${h('صار عنده', 'صار عندها')} ${current.rewardName}!`, 'ok'); }
    else toast(`انضاف ${n > 1 ? stampsWord(n) : 'الختم'} ✅`, 'ok');
    if (r.referral) setTimeout(() => toast(`💛 وانضاف ختم هدية للي ${h('دعاه', 'دعاها')}`, 'ok'), 1600);
  } catch (err) {
    if (err.status === 409 && err.body.error === 'recent_stamp') {
      const ok = await confirmDialog('ختم مكرر؟', err.message, { ok: 'إي، ضيف', cancel: 'لا' });
      if (ok) return stamp(true);
    } else toast(err.message, 'err');
    renderPanel();
  }
}

async function redeem() {
  const h = gx(current.gender);
  const ok = await confirmDialog(`صرف ${current.rewardName}`, `تأكد إن ${h('الزبون استلم كوبه', 'الزبونة استلمت كوبها')} المجاني هسه.`, { ok: 'إي، صرفته', cancel: 'رجوع' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/redeem`, { method: 'POST' });
    current = r.card; renderPanel();
    toast(r.giftCup ? `بالعافية 💛 انصرف ${r.giftCup.label}` : 'بالعافية 💛 انصرف الكوب المجاني', 'ok');
  } catch (err) { toast(err.message, 'err'); }
}

// هدية الميلاد: الكاشير ينطيها ويأشّرها (مرة وحدة، وقبل ما تنتهي)
async function useBirthdayGift() {
  const h = gx(current.gender); const gift = current.birthdayGift;
  const ok = await confirmDialog('هدية الميلاد 🎂', `${gift.text}. تأكد إن ${h('الزبون استلمها', 'الزبونة استلمتها')} هسه، لأنها تنحسب مرة وحدة.`, { ok: 'إي، انطيتها', cancel: 'رجوع' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/birthday-gift`, { method: 'POST' });
    current = r.card; renderPanel();
    toast('بالعافية 🎂 انحسبت هدية الميلاد', 'ok');
  } catch (err) { toast(err.message, 'err'); }
}

// هدية نقاط جاهزة (مثل ستوري وتاك لحسابنا)
async function giftPreset(p) {
  if (!p) return;
  const h = gx(current.gender);
  const ok = await confirmDialog(`${p.label}`, `${h('نهديه', 'نهديها')} ${p.points} نقطة ⭐ وتوصل${h('ه', 'ها')} رسالة بالهدية.`, { ok: 'إي، اهدي', cancel: 'لا' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/points`, { method: 'POST', body: { points: p.points, reason: p.label } });
    current = r.card; lastKind = 'gift';
    renderPanel({ celebrate: r.earned > 0 });
    toast(r.stamps ? `⭐ انضافت ${p.points} نقطة، وتعبّى كوب: ختم هدية ☕` : `⭐ انضافت ${p.points} نقطة`, 'ok');
  } catch (err) { toast(err.message, 'err'); }
}

// تقييم Google: الكاشير يشوف التقييم منشور على موبايل الزبون، وبعدها يضيف النقاط (مرة وحدة)
// النقاط على كتابة التقييم نفسه، مو على إنه يكون 5 نجوم
async function reviewPts() {
  const h = gx(current.gender);
  const ok = await confirmDialog(`✍️ نقاط تقييم Google`,
    `قبل الإضافة: لازم يكون التقييم منشور على حساب ${h('الزبون', 'الزبونة')} بخرائط Google. النقاط على التقييم نفسه، شنو ما كان رأي${h('ه', 'ها')}.`,
    { ok: `إي، ضيف ${current.review.points} نقطة`, cancel: 'لا' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/review`, { method: 'POST' });
    current = r.card; lastKind = 'gift';
    renderPanel({ celebrate: r.earned > 0 });
    toast(r.stamps ? `⭐ انضافت ${r.points} نقطة، وتعبّى كوب: ختم هدية ☕` : `⭐ انضافت ${r.points} نقطة على التقييم`, 'ok');
  } catch (err) { toast(err.message, 'err'); }
}

// ---------- الكاميرا ----------
async function startScan() {
  if (!navigator.mediaDevices?.getUserMedia) { toast('المتصفح ما يدعم الكاميرا، اكتب الكود يدوي', 'err'); return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch { toast('ما گدرنا نفتح الكاميرا. اسمح بالكاميرا أو اكتب الكود', 'err'); return; }
  const video = $('#video');
  video.srcObject = stream; await video.play();
  $('#cam').hidden = false; $('#scan').hidden = true;
  scanning = true;
  let detector = null;
  if ('BarcodeDetector' in window) {
    try { if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch { detector = null; }
  }
  if (!detector && !window.jsQR) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/vendor/jsQR.js'; s.onload = res; s.onerror = rej; document.head.append(s); });
  const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const tick = async () => {
    if (!scanning) return;
    let text = null;
    if (video.readyState >= 2) {
      if (detector) {
        const codes = await detector.detect(video).catch(() => []);
        text = codes[0]?.rawValue || null;
      } else {
        const w = 480; const h = Math.round((video.videoHeight / video.videoWidth) * w) || 480;
        canvas.width = w; canvas.height = h; ctx.drawImage(video, 0, 0, w, h);
        text = window.jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data || null;
      }
    }
    if (text) { navigator.vibrate?.(60); stopScan(); lookup(text); return; }
    setTimeout(tick, 160);
  };
  tick();
}

function stopScan() {
  scanning = false;
  stream?.getTracks().forEach((t) => t.stop()); stream = null;
  $('#cam').hidden = true; $('#scan').hidden = false;
}

$('#scan').addEventListener('click', startScan);
$('#camClose').addEventListener('click', stopScan);
$('#codeForm').addEventListener('submit', (e) => { e.preventDefault(); lookup($('#code').value); });
$('#phoneForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const r = await api(`/staff/lookup?phone=${encodeURIComponent($('#lookupPhone').value)}`);
    current = r.card; qty = 1; renderPanel();
    $('#lookupPhone').value = '';
    $('#panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) { toast(err.message, 'err'); }
});
$('#logout').addEventListener('click', logout);
$('#panel').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.q) { qty = Math.min(10, Math.max(1, qty + Number(b.dataset.q))); renderPanel(); }
  if (b.dataset.preset) giftPreset(current.pointPresets[Number(b.dataset.preset)]);
  if (b.id === 'reviewPts') reviewPts();
  if (b.id === 'stamp') stamp();
  if (b.id === 'redeem') redeem();
  if (b.id === 'bdayGift') useBirthdayGift();
  if (b.id === 'wa') {
    api(`/staff/card/${current.code}/whatsapp`).then((r) => window.open(r.link, '_blank', 'noopener')).catch((err) => toast(err.message, 'err'));
  }
  if (b.id === 'next') { current = null; renderPanel(); window.scrollTo({ top: 0, behavior: 'smooth' }); $('#code').focus(); }
});

// ---------- آراء وطلبات الزبائن: الكاشير يشوف اللي للكاشير وصاحب المحل، ويعلّم عليها «تم» ----------
const FB_KIND = { opinion: '💭 رأي', request: '🙋 طلب' };
let fbSeen = null; // عدد الرسائل الجديدة بآخر مرة، حتى نبلّغ إذا وصلت رسالة جديدة
function renderFeedback(items) {
  $('#fbCount').hidden = !items.length; $('#fbCount').textContent = items.length;
  $('#fbList').innerHTML = items.length ? `<ul class="fbq">${items.map((f) => `<li${f.audience === 'owner' ? ' class="owner"' : ''}>
    <div class="fbq-who">${moonHtml(avatarFor(f), { size: 40 })}<div class="meta"><b><bdi>${esc(f.name || 'زبون بدون اسم')}</bdi></b><div class="muted small"><span class="num">${esc(f.code)}</span> · ${f.gender === 'f' ? '👧' : '👦'} · ${esc(relTime(f.at))}</div></div><span class="chip">${FB_KIND[f.kind] || ''}</span></div>
    ${f.audience === 'owner' ? '<div class="small muted">🔒 لصاحب المحل بس</div>' : ''}
    <p class="fbtext">${esc(f.body)}</p>
    <div class="fbq-act"><button type="button" class="btn small" data-fbdone="${f.id}">✓ تم</button><button type="button" class="btn small ghost" data-fbopen="${esc(f.code)}">${f.gender === 'f' ? 'افتح كارتها' : 'افتح كارته'}</button></div>
  </li>`).join('')}</ul>` : '<p class="muted" style="margin:0">ماكو رسائل جديدة 👌</p>';
}
async function loadFeedback() {
  try {
    const r = await api('/staff/feedback');
    if (fbSeen !== null && r.items.length > fbSeen) toast('📬 وصلت رسالة جديدة من زبون', 'ok');
    fbSeen = r.items.length;
    renderFeedback(r.items);
  } catch { /* نحاول بالمرة الجاية */ }
}
$('#fbBox').addEventListener('click', async (e) => {
  if (e.target.closest('#fbRefresh')) { loadFeedback(); return; }
  const open = e.target.closest('[data-fbopen]'); if (open) { lookup(open.dataset.fbopen); return; }
  const b = e.target.closest('[data-fbdone]'); if (!b) return;
  b.disabled = true;
  try {
    await api(`/staff/feedback/${b.dataset.fbdone}`, { method: 'POST', body: {} });
    toast('تمام ✓ انشالت من القائمة', 'ok');
    fbSeen = null; await loadFeedback();
  } catch (err) { b.disabled = false; toast(err.message, 'err'); }
});

mountMaker('#main');
const role = await ensureRole('cashier');
$('#main').hidden = false;
if (role === 'owner') $('#adminLink').hidden = false;
api('/brand').then((b) => { $('#prog').textContent = b.programName; }).catch(() => {});
loadFeedback();
setInterval(() => { if (document.visibilityState === 'visible') loadFeedback(); }, 60000);
