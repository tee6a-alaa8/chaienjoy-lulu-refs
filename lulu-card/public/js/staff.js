// صفحة الكاشير: مسح الكود (أو الدوران برقم الواتساب)، إضافة ختم، صرف الكوب المجاني
// الكلام عن الزبون بصيغته: "عنده" للولد و"عندها" للبنت
import { loadClaims } from './review-claims.js';
import { $, api, esc, toast, relTime, fmtDateTime, confirmDialog, confetti, gx, charImg, figureHtml, apiImg, moonHtml, sealsHtml, cardsWord, visitsN, mountMaker, chime, primeAudio, enableStaffPush, fmtDate } from './common.js';
import { ensureRole, logout, myAccount, swapByFace } from './login.js';
import { stampsWord, pointsN } from '/shared/program.js';
import { sleepCashier } from '/shared/wake.js';
import { DRINKS, CATEGORIES, drinkByKey } from '/shared/kitchen.js';

let current = null;
let qty = 1;
let me = { role: null, id: 0, name: null, orderRequired: true, team: [] };
let orderNo = ''; // رقم الطلب من الوصل: لازم قبل الختم والصرف
let lastOrder = null; // آخر طلب انختم لهذا الكارت، حتى الجائزة ما تحتاج كتابة الرقم مرة ثانية
let drink = ''; // المشروب (اختياري): يفتح ملصق بألبوم الزبون
const OCC = { student: '🎓 طالب', employee: '💼 موظف', self: '🛠️ عمل حر', other: '' };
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
      ${c.avatar.kind === 'char' ? figureHtml(c.avatar.key, c.avatar.stage || 0, { h: 118 }) : moonHtml(avatarFor(c), { size: 76 })}
      <div class="meta">
        <h2>${c.name ? esc(c.name) : 'زبون بدون اسم'}</h2>
        <div class="chips">
          <span class="chip">${c.gender === 'f' ? '👧 بنت' : '👦 ولد'}</span>
          <span class="chip" style="border-color:${esc(c.tier.color)}">${c.tier.emoji} ${esc(c.tier.name)}</span>
          <span class="chip">${c.status.emoji} ${esc(c.status.label)}</span>
          ${OCC[c.occupation] ? `<span class="chip">${OCC[c.occupation]}</span>` : ''}
          ${c.waOptOut ? `<span class="chip" title="${h('وقّف', 'وقّفت')} رسائل الواتساب">🔕 واتساب موقوف</span>` : ''}
        </div>
        <div class="muted" style="font-size:14px">كود <b class="num">${esc(c.code)}</b> · ${c.visits ? `${esc(visitsN(c.visits))} · آخر زيارة ${esc(relTime(c.lastVisitAt))}` : `أول زيارة ${h('إله', 'إلها')} 🎉`}${c.phone ? ` · <span class="num">${esc(c.phone)}</span>` : ''}</div>
      </div>
      <div class="freebadge"><span class="tnum" style="font-size:24px">${c.rewards}</span><small>مجاني</small></div>
    </div>
    ${rankUp ? `<div class="note gold"><b>🎊 ${h('صار', 'صارت')} ${rankUp.emoji} ${esc(rankUp.name)}!</b> ${h('باركله', 'باركلها')}، و${h('شخصيته', 'شخصيتها')} تطورت ✨${rankUp.gift ? ` · و${h('انضافله', 'انضافلها')} كوب هدية 🎁` : ''}</div>` : ''}
    ${celebrate ? `<div class="note gold"><b>🎉 ${h('كمّل', 'كمّلت')} ${stampsWord(c.perReward)}!</b> ${h('صار عنده', 'صار عندها')} ${esc(c.rewardName)}، ${h('ياخذه', 'تاخذه')} هسه أو بزيارة ثانية.</div>` : ''}
    ${c.birthdayToday ? `<div class="note gold">🎂 اليوم ${h('عيد ميلاده! گلّه كل عام وانت بخير', 'عيد ميلادها! گلّها كل عام وانتِ بخير')} 💛</div>` : ''}
    ${c.paused ? `<div class="note rust permsneed"><b>⏸️ هذا الكارت موقوف مؤقتاً من المالك.</b><br><span style="font-size:14px">ما ينضاف عليه ولا ينصرف منه شي. ${h('خلّيه يتواصل', 'خلّيها تتواصل')} ويا المالك.</span></div>` : ''}
    ${!c.paused && c.permsOff?.length ? `<div class="note rust permsneed"><b>😴 ${h('كارته نايم', 'كارتها نايم')}</b><br><span style="font-size:14px">${esc(sleepCashier(c.gender, c.permsOff))}</span></div>` : ''}
    ${!c.paused && c.permsMissing?.length && !c.permsOff?.length ? `<div class="note rust permsneed"><b>🔒 ${h('حسابه', 'حسابها')} مو مفعّل:</b> ${h('ما فعّل', 'ما فعّلت')} ${c.permsMissing.map((k) => (k === 'notify' ? '🔔 الإشعارات' : '📍 الموقع')).join(' و')}.<br>
      <span style="font-size:14px">${h('خلّيه يفتح كارته ويضغط', 'خلّيها تفتح كارتها وتضغط')} «أوافق وأفتح كودي» ${h('ويختار', 'وتختار')} «سماح». بعدها افتح الكارت مرة ثانية وضيف الختم.</span></div>` : ''}
    ${c.birthdayGift ? `<div class="note gold bdaygift"><div><b>🎁 ${h('عنده', 'عندها')} هدية الميلاد: ${esc(c.birthdayGift.text)}</b><br>
      <span class="muted" style="font-size:14px">صالحة لحد ${esc(c.birthdayGift.untilLabel)} · ${esc(c.birthdayGift.left)}</span></div>
      <button type="button" class="btn small gold" id="bdayGift">✓ ${h('استلمها', 'استلمتها')}</button></div>` : ''}
    ${c.startStamp ? `<div class="note gold">🌱 ${h('عنده', 'عندها')} ختم البداية: أول شراء ياخذ ختم ثاني هدية وحده. صالح لحد ${esc(c.startStamp.untilLabel)}</div>` : ''}
    ${(c.prizes || []).map((x) => (x.kind === 'points' ? `<div class="note gold">🏆 ${h('ربح', 'ربحت')} ${esc(x.text)} بالدوري. تنضاف وحدها ويا هذا الشراء.</div>` : `<div class="note gold bdaygift prizebox"><div><b>${esc(x.label)}: ${esc(x.text)}</b><br>
      <span class="muted" style="font-size:14px">${x.addons ? `${esc(x.addons)} · ` : ''}ويا شراء بس، لحد ${esc(x.untilLabel)}</span></div>
      <button type="button" class="btn small gold" data-prize="${x.id}">✓ ${h('استلمها', 'استلمتها')}</button></div>`)).join('')}
    ${c.giftCups?.length ? `<div class="note gold giftcups"><b>🎁 ${h('عنده', 'عندها')} ${c.giftCups.length > 1 ? `${c.giftCups.length} أكواب هدية` : 'كوب هدية'} إلها وقت:</b>
      <ul>${c.giftCups.map((x) => `<li${x.lastDay ? ' class="lastday"' : ''}>${esc(x.label)} · صالح لحد ${esc(x.untilLabel)} · <b>${esc(x.left)}</b></li>`).join('')}</ul>
      <small class="muted">«اصرف» يصرف كوب الهدية اللي ينتهي أول.</small></div>` : ''}
    ${c.offer ? `<div class="note rust"><b>🏮 ${h('عنده', 'عندها')} عرض:</b> ${esc(c.offer.text)} <span class="muted" style="font-size:13px">(${esc(fmtDateTime(c.offer.at))})</span></div>` : ''}
    <div class="ccard stripbox">${sealsHtml(c.stamps, c.perReward, c.rewards, { pop, fill: c.points ? c.points.points / c.points.per : 0 })}</div>
    <div class="row between"><b class="tnum">${c.stamps} من ${c.perReward}</b><span class="muted">${left === c.perReward ? 'كارت جديد' : `باقي ${esc(stampsWord(left))} وبعدها الكوب المجاني`}</span></div>
    <details class="more"><summary>${h('مميزاته', 'مميزاتها')} (${c.tier.emoji} ${esc(c.tier.name)}) · ${c.cardsDone ? `${h('كمّل', 'كمّلت')} ${esc(cardsWord(c.cardsDone))}` : 'بأول كارت'}</summary>
      <ul class="perks2">${c.tier.perks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>
    ${pointsBox(c, h)}
    ${c.instagram ? `<div class="igrow"><span>📸 <a href="https://instagram.com/${esc(c.instagram)}" target="_blank" rel="noopener" dir="ltr">@${esc(c.instagram)}</a></span>
      <button type="button" class="btn small ghost" id="story">${h('نشر', 'نشرت')} ستوري حلو؟ +5</button></div>` : ''}
    ${c.isStaff ? `<div class="note gold staffcup"><div><b>🧑‍🍳 ${h('موظف', 'موظفة')} بالمحل</b><br><span class="muted" style="font-size:14px">كوب واحد باليوم بخصم ${c.staffCup.discount}%: ${c.staffCup.available ? 'ما سحب كوبه اليوم' : `<b>${h('سحب', 'سحبت')} كوب${h('ه', 'ها')} اليوم</b>`}</span></div>
      <button type="button" class="btn small gold" id="staffCup" ${c.staffCup.available ? '' : 'disabled'}>☕ كوب ${c.staffCup.discount}%</button></div>` : ''}
    <label class="orderbox">
      <span class="label" style="font-weight:800">🧾 رقم الطلب (من الوصل)${c.orderRequired ? ' <b style="color:var(--rust)">*</b>' : ''}</span>
      <input class="input num" id="orderNo" inputmode="numeric" autocomplete="off" maxlength="16" dir="ltr" placeholder="مثال: 1042" value="${esc(orderNo)}" style="text-align:center;font-size:22px;font-weight:800">
      <span class="muted small">🕒 الوقت والتاريخ ينكتبون تلقائي: <b class="tnum" id="clock"></b>${me.name ? ` · الموظف: <b>${esc(me.name)}</b>` : ''}</span>
    </label>
    ${drinkRow(h)}
    <div class="row between">
      <span class="label" style="font-weight:700">عدد المشروبات</span>
      <div class="stepper"><button type="button" data-q="-1" aria-label="أقل">−</button><output id="qty" class="tnum">${qty}</output><button type="button" data-q="1" aria-label="أكثر">+</button></div>
    </div>
    <div class="actions">
      <button class="btn" id="stamp" ${c.paused ? 'disabled title="الكارت موقوف"' : c.permsMissing?.length ? 'disabled title="الحساب مو مفعّل"' : ''}>☕ ضيف ${qty > 1 ? stampsWord(qty) : 'ختم'}</button>
      <button class="btn gold" id="redeem" ${c.rewards ? '' : 'disabled'}>🎁 اصرف ${esc(c.rewardName)}${c.rewards > 1 ? ` (${h('عنده', 'عندها')} ${c.rewards})` : ''}</button>
      ${c.phone && !c.waOptOut ? `<button class="btn wa" id="wa">💬 ${h('ارسله', 'ارسلها')} رابط الكارت على الواتساب</button>` : ''}
      ${!c.waOptOut ? `<a class="btn ghost" id="waImg" href="${esc(apiImg(`/api/staff/card/${encodeURIComponent(c.code)}/wa-image.jpg?kind=${lastKind}&v=${Date.now() % 5}`))}" target="_blank" rel="noopener">🖼️ صورة ${h('كارته', 'كارتها')} للواتساب</a>` : ''}
      <button class="btn ghost" id="next">الزبون التالي ←</button>
    </div>`;

  tickClock();
}

// اختيار المشروب: مو إجباري. إذا انختار، ينفتح ملصقه بألبوم الزبون بمطبخ لولو
function drinkRow(h) {
  const d = drinkByKey(drink);
  return `<div class="drinkrow">${d ? `<img src="img/kitchen/d-${d.id}.webp" alt="" width="34" height="52">` : '<span class="di" aria-hidden="true">🥤</span>'}
    <span class="dt"><b>${d ? esc(d.name) : `شنو ${h('طلب', 'طلبت')}؟ <small class="muted">(اختياري)</small>`}</b><small class="muted">${d ? 'راح ينفتح ملصقه ويا الختم' : `يفتح ملصق ${h('بألبومه', 'بألبومها')} بمطبخ لولو`}</small></span>
    ${d ? '<button type="button" class="btn small ghost" id="drinkOff" aria-label="شيل المشروب">✕</button>' : ''}<button type="button" class="btn small ${d ? 'ghost' : 'gold'}" id="drinkPick">${d ? 'غيّر' : 'اختار'}</button></div>`;
}
function pickDrink() {
  const dlg = document.createElement('dialog'); dlg.className = 'drinkdlg'; dlg.setAttribute('aria-label', 'اختار المشروب');
  const list = (q = '') => {
    const hit = (x) => !q || x.name.includes(q);
    const groups = Object.entries(CATEGORIES).map(([k, label]) => [label, DRINKS.filter((x) => x.cat === k && hit(x))]).filter(([, l]) => l.length);
    return groups.length ? groups.map(([label, l]) => `<h3>${esc(label)}</h3><div class="dgrid">${l.map((x) => `<button type="button" data-dk="${x.key}" aria-pressed="${x.key === drink}"><img src="img/kitchen/d-${x.id}.webp" alt="" width="40" height="61" loading="lazy"><span>${esc(x.name)}</span></button>`).join('')}</div>`).join('')
      : '<p class="muted">ما لكينا مشروب بهذا الاسم.</p>';
  };
  dlg.innerHTML = `<div class="dhead"><h2>شنو المشروب؟</h2><button type="button" class="btn small ghost" data-close>إلغاء</button></div>
    <input class="input" type="search" id="dq" placeholder="ابحث، مثل: ماتشا" aria-label="ابحث عن مشروب" autocomplete="off"><div class="dlist">${list()}</div>`;
  document.body.append(dlg);
  dlg.addEventListener('input', (e) => { if (e.target.id === 'dq') $('.dlist', dlg).innerHTML = list(e.target.value.trim()); });
  dlg.addEventListener('click', (e) => { const b = e.target.closest('[data-dk]'); if (b) { drink = b.dataset.dk; dlg.close(); renderPanel(); } else if (e.target.closest('[data-close]') || e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { dlg.remove(); $('#drinkPick')?.focus({ preventScroll: true }); });
  dlg.showModal(); $('[data-dk][aria-pressed="true"]', dlg)?.scrollIntoView({ block: 'center' });
}

async function lookup(raw) {
  const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) { toast('الكود قصير، تأكد منه', 'err'); return; }
  try {
    const r = await api(`/staff/card/${code}`);
    current = r.card; qty = 1; drink = ''; lastKind = 'broadcast';
    renderPanel();
    $('#code').value = '';
    $('#panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) { toast(err.message, 'err'); }
}

async function stamp(force = false) {
  if (!needOrder()) return;
  const btn = $('#stamp'); btn.disabled = true;
  try {
    const r = await api(`/staff/card/${current.code}/stamp`, { method: 'POST', body: { count: qty, force, orderNo, drink: drink || undefined } });
    const before = current.stamps; const n = qty;
    lastOrder = { code: r.card.code, no: orderNo }; current = r.card; qty = 1; orderNo = ''; drink = '';
    const h = gx(current.gender);
    lastKind = r.rankUp ? 'rankup' : r.earned ? 'reward' : 'broadcast';
    renderPanel({ pop: r.earned ? -1 : Math.min(current.stamps, before + n) - 1, celebrate: r.earned > 0, rankUp: r.rankUp });
    if (r.rankUp) { confetti(); toast(`🎊 ${h('صار', 'صارت')} ${r.rankUp.emoji} ${r.rankUp.name}!`, 'ok'); }
    else if (r.earned) { confetti(); toast(`🎉 ${h('صار عنده', 'صار عندها')} ${current.rewardName}!`, 'ok'); }
    else toast(`انضاف ${n > 1 ? stampsWord(n) : 'الختم'} ✅`, 'ok');
    const play = r.points?.find((p) => p.reason === 'play'); const extra = [r.sticker?.fresh ? `${h('انفتحله', 'انفتحلها')} ملصق جديد: ${r.sticker.name} 🧋` : '', play ? `${h('انضافتله', 'انضافتلها')} ${play.points === 1 ? 'نقطة' : play.points === 2 ? 'نقطتين' : `${play.points} ${play.points <= 10 ? 'نقاط' : 'نقطة'}`} من مطبخ لولو` : ''].filter(Boolean);
    if (extra.length) setTimeout(() => toast(extra.join('، و'), 'ok'), r.referral ? 3400 : 1700);
    if (r.referral) setTimeout(() => toast(`💛 وانضاف ختم هدية للي ${h('دعاه', 'دعاها')}`, 'ok'), 1600);
  } catch (err) {
    if (err.status === 409 && err.body.error === 'recent_stamp') {
      const ok = await confirmDialog('ختم مكرر؟', err.message, { ok: 'إي، ضيف', cancel: 'لا' });
      if (ok) return stamp(true);
    } else { toast(err.message, 'err'); orderError(err); }
    renderPanel();
  }
}

// رقم الطلب ناقص أو مكرر: نرجع المؤشر على خانته
function orderError(err) {
  if (err?.body?.error === 'order_required' || err?.body?.error === 'order_used') setTimeout(() => { const f = $('#orderNo'); f?.focus(); f?.classList.add('shake'); }, 60);
}
// يمنع الضغط بدون رقم الطلب قبل ما نكلم السيرفر
function needOrder() {
  if (current?.orderRequired && !String(orderNo).trim()) {
    toast('اكتب رقم الطلب من الوصل أول 🧾', 'err'); orderError({ body: { error: 'order_required' } }); return false;
  }
  return true;
}
const tickClock = () => { const el = $('#clock'); if (el) el.textContent = fmtDateTime(new Date().toISOString()); };
setInterval(tickClock, 1000);

async function staffCup() {
  if (!needOrder()) return;
  const h = gx(current.gender);
  const ok = await confirmDialog('☕ كوب الموظف', `خصم ${current.staffCup.discount}% على كوب واحد ل${h('هذا الموظف', 'هذي الموظفة')}. رقم الوصل: ${orderNo || '—'}. تأكد إن ${h('الموظف', 'الموظفة')} حاضر${h('', 'ة')} ويطلب بنفسه.`, { ok: 'إي، سجّل الكوب', cancel: 'لا' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/staff-cup`, { method: 'POST', body: { orderNo } });
    current = r.card; orderNo = ''; renderPanel();
    toast(`☕ انسجل كوب الموظف بخصم ${r.discount}% · وصل ${r.receipt || '—'} · ${fmtDateTime(r.at)}`, 'ok');
  } catch (err) { toast(err.message, 'err'); orderError(err); }
}
async function storyPts() {
  const ok = await confirmDialog('📸 نقاط الستوري (+5)', `افتح ستوري ${current.instagram ? `@${current.instagram}` : ''} وتأكد إنه ينشر CHA i ENJOY ويسوي منشن، وإنه حلو واحترافي (صورة واضحة، بيه المشروب أو المحل). إذا عادي أو مو واضح، لا تضيف. النقاط +5 مرة كل 3 أيام.`, { ok: 'إي، حلو واحترافي +5', cancel: 'لا' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/story`, { method: 'POST' });
    current = r.card; renderPanel(); toast('📸 انضافت +5 نقاط ستوري ⭐', 'ok');
  } catch (err) { toast(err.message, 'err'); }
}

async function redeem() {
  if (!needOrder()) return;
  const h = gx(current.gender);
  const ok = await confirmDialog(`صرف ${current.rewardName}`, `تأكد إن ${h('الزبون استلم كوبه', 'الزبونة استلمت كوبها')} المجاني هسه.`, { ok: 'إي، صرفته', cancel: 'رجوع' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/redeem`, { method: 'POST', body: { orderNo } });
    current = r.card; orderNo = ''; renderPanel();
    toast(r.giftCup ? `بالعافية 💛 انصرف ${r.giftCup.label}` : 'بالعافية 💛 انصرف الكوب المجاني', 'ok');
  } catch (err) { toast(err.message, 'err'); }
}

// هدية الميلاد: الكاشير ينطيها ويأشّرها (مرة وحدة، وقبل ما تنتهي)
async function useBirthdayGift() {
  if (!needOrder()) return;
  const h = gx(current.gender); const gift = current.birthdayGift;
  const ok = await confirmDialog('هدية الميلاد 🎂', `${gift.text}. تأكد إن ${h('الزبون استلمها', 'الزبونة استلمتها')} هسه، لأنها تنحسب مرة وحدة.`, { ok: 'إي، انطيتها', cancel: 'رجوع' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/birthday-gift`, { method: 'POST', body: { orderNo } });
    current = r.card; orderNo = ''; renderPanel();
    toast('بالعافية 🎂 انحسبت هدية الميلاد', 'ok');
  } catch (err) { toast(err.message, 'err'); orderError(err); }
}

// جائزة الدوري: ويا شراء، ومرة وحدة. نفس رقم طلب الختم
async function usePrize(id) {
  const x = (current.prizes || []).find((p) => p.id === Number(id)); if (!x) return; const no = String(orderNo).trim() || (lastOrder?.code === current.code ? lastOrder.no : ''); if (!no && !needOrder()) return;
  const h = gx(current.gender);
  if (!await confirmDialog(x.label, `${x.text}${x.addons ? ` (${x.addons})` : ''}. ${h('اختار الزبون واستلم؟', 'اختارت الزبونة واستلمت؟')} تنحسب مرة وحدة.`, { ok: 'إي، انطيتها', cancel: 'رجوع' })) return;
  try {
    const r = await api(`/staff/card/${current.code}/prize/${x.id}`, { method: 'POST', body: { orderNo: no } });
    current = r.card; renderPanel(); toast('بالعافية 🏆 انحسبت الجائزة', 'ok');
  } catch (err) { toast(err.message, 'err'); orderError(err); }
}

// هدية نقاط جاهزة (مثل الفوز بمسابقة)
async function giftPreset(p) {
  if (!p) return;
  const h = gx(current.gender);
  const ok = await confirmDialog(`${p.label}`, `${h('نهديه', 'نهديها')} ${pointsN(p.points)} ⭐ وتوصل${h('ه', 'ها')} رسالة بالهدية.`, { ok: 'إي، اهدي', cancel: 'لا' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/points`, { method: 'POST', body: { points: p.points, reason: p.label } });
    current = r.card; lastKind = 'gift';
    renderPanel({ celebrate: r.earned > 0 });
    toast(r.stamps ? `⭐ انضافت ${pointsN(p.points)}، وتعبّى كوب: ختم هدية ☕` : `⭐ انضافت ${pointsN(p.points)}`, 'ok');
  } catch (err) { toast(err.message, 'err'); }
}

// تقييم Google: الكاشير يشوف التقييم منشور على موبايل الزبون، وبعدها يضيف النقاط (مرة وحدة)
// النقاط على كتابة التقييم نفسه، مو على إنه يكون 5 نجوم
async function reviewPts() {
  const h = gx(current.gender);
  const ok = await confirmDialog(`✍️ نقاط تقييم Google`,
    `قبل الإضافة: لازم يكون التقييم منشور على حساب ${h('الزبون', 'الزبونة')} بخرائط Google. النقاط على التقييم نفسه، شنو ما كان رأي${h('ه', 'ها')}.`,
    { ok: `إي، ضيف ${pointsN(current.review.points)}`, cancel: 'لا' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/review`, { method: 'POST' });
    current = r.card; lastKind = 'gift';
    renderPanel({ celebrate: r.earned > 0 });
    toast(r.stamps ? `⭐ انضافت ${pointsN(r.points)}، وتعبّى كوب: ختم هدية ☕` : `⭐ انضافت ${pointsN(r.points)} على التقييم`, 'ok');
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
$('#whoami').addEventListener('click', myAccount);
$('#panel').addEventListener('input', (e) => { if (e.target.id === 'orderNo') { orderNo = e.target.value; e.target.classList.remove('shake'); } });
$('#panel').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.q) { qty = Math.min(10, Math.max(1, qty + Number(b.dataset.q))); renderPanel(); }
  if (b.dataset.preset) giftPreset(current.pointPresets[Number(b.dataset.preset)]);
  if (b.id === 'reviewPts') reviewPts();
  if (b.id === 'drinkPick') pickDrink();
  if (b.id === 'drinkOff') { drink = ''; renderPanel(); $('#drinkPick')?.focus(); }
  if (b.id === 'stamp') stamp();
  if (b.id === 'staffCup') staffCup();
  if (b.id === 'story') storyPts();
  if (b.id === 'redeem') redeem();
  if (b.id === 'bdayGift') useBirthdayGift();
  if (b.dataset.prize) usePrize(b.dataset.prize);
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
    <div class="fbq-who">${moonHtml(avatarFor(f), { size: 40 })}<div class="meta"><b><bdi>${esc(f.name || 'زبون بدون اسم')}</bdi></b><div class="muted small bits"><span class="num">${esc(f.code)}</span><span>${f.gender === 'f' ? '👧' : '👦'}</span><span>${esc(relTime(f.at))}</span></div></div><span class="chip">${FB_KIND[f.kind] || ''}</span></div>
    ${f.audience === 'owner' ? '<div class="small muted">🔒 لصاحب المحل بس</div>' : ''}
    <p class="fbtext">${esc(f.body)}</p>
    <div class="fbq-act"><button type="button" class="btn small" data-fbdone="${f.id}">✓ تم</button><button type="button" class="btn small ghost" data-fbopen="${esc(f.code)}">${f.gender === 'f' ? 'افتح كارتها' : 'افتح كارته'}</button></div>
  </li>`).join('')}</ul>` : '<p class="muted" style="margin:0">ماكو رسائل جديدة 👌</p>';
}
async function loadFeedback() {
  try {
    const r = await api('/staff/feedback');
    if (fbSeen !== null && r.items.length > fbSeen) { chime(); toast('📬 وصلت رسالة جديدة من زبون', 'ok'); }
    document.title = r.items.length ? `(${r.items.length}) الكاشير – كارت الوفاء` : 'الكاشير – كارت الوفاء';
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

// ---------- مين على الجهاز: اسم الموظف، وتبديله برمزه الخاص ----------
function renderWho() {
  const chip = $('#whoami');
  chip.hidden = !me.name;
  chip.textContent = `👤 ${me.name || ''}${me.role === 'manager' ? ' · مسؤول المحل' : me.role === 'owner' ? ' · صاحب المحل' : ''}`;
  $('#switchBtn').hidden = !me.team?.length || me.role === 'owner';
  $('#reviewBox').hidden = !(me.role === 'manager' || me.role === 'owner');
  $('#adminLink').hidden = me.role !== 'owner';
}
async function refreshMe() {
  me = { ...me, ...(await api('/staff/me')) };
  renderWho(); if (current) renderPanel();
}
function switchStaff() {
  const d = document.createElement('dialog');
  let pick = null;
  d.innerHTML = `<h2>تبديل الموظف</h2><p class="muted">اختار اسمك واكتب رمزك الخاص. كل ختم ينسجل باسم اللي سواه.</p>
    <div class="team">${me.team.map((m) => `<button type="button" class="btn ghost small" data-id="${m.id}">${esc(m.name)}</button>`).join('')}</div>
    <input class="input num" id="swPin" type="password" inputmode="numeric" maxlength="8" placeholder="رمزك" aria-label="رمز الموظف" style="text-align:center;font-size:22px">
    <div class="row" style="margin-top:14px"><button class="btn" id="swOk" type="button">تأكيد</button>${me.face?.any ? '<button class="btn ghost" type="button" id="swFace">🙂 ببصمة الوجه</button>' : ''}<button class="btn ghost" value="no" type="button" id="swNo">إلغاء</button></div>`;
  document.body.append(d);
  const done = () => { d.close(); d.remove(); };
  d.addEventListener('click', async (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.id) { pick = Number(t.dataset.id); d.querySelectorAll('.team .btn').forEach((b) => b.classList.toggle('on', b === t)); $('#swPin', d).focus(); }
    if (t.id === 'swNo') done();
    if (t.id === 'swFace') { done(); const r = await swapByFace(); if (r?.name) { orderNo = ''; await refreshMe(); toast(`أهلاً ${r.name} 👋`, 'ok'); loadFeedback(); loadReview(); } return; }
    if (t.id === 'swOk') {
      if (!pick) { toast('اختار اسمك أول', 'err'); return; }
      try {
        const r = await api('/staff/switch', { method: 'POST', body: { id: pick, pin: $('#swPin', d).value } });
        orderNo = ''; await refreshMe(); done(); toast(`أهلاً ${r.name} 👋`, 'ok');
        loadFeedback(); loadReview();
      } catch (err) { toast(err.message, 'err'); $('#swPin', d).value = ''; $('#swPin', d).focus(); }
    }
  });
  d.showModal();
}
$('#switchBtn').addEventListener('click', switchStaff);

// ---------- مراجعة الفريق (مسؤول المحل وصاحب المحل) ----------
const TYPE_ICON = { stamp: '☕', redeem: '🎁', staff_cup: '🧑‍🍳', bday_used: '🎂' };
async function loadReview() {
  if ($('#reviewBox').hidden) return;
  try {
    const r = await api('/staff/team-review');
    const rows = r.team.map((t) => `<tr><td>${esc(t.name)}</td><td class="tnum">${t.today.stamp}</td><td class="tnum">${t.today.redeem + t.today.staff_cup}</td><td class="tnum">${t.week.stamp}</td><td class="tnum">${t.week.redeem + t.week.staff_cup}</td><td class="tnum" style="${t.noOrder ? 'color:var(--rust);font-weight:800' : ''}">${t.noOrder}</td></tr>`).join('');
    $('#rvBody').innerHTML = `<div style="overflow:auto"><table class="rvtable"><thead><tr><th>الموظف</th><th>أختام اليوم</th><th>أكواب اليوم</th><th>أختام الأسبوع</th><th>أكواب الأسبوع</th><th>بدون رقم طلب</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="muted">ماكو حركات بعد</td></tr>'}</tbody></table></div>
      <ul class="rvlist">${r.list.slice(0, 15).map((x) => `<li><span>${TYPE_ICON[x.type] || '•'} ${esc(x.typeName)}${x.type === 'stamp' ? ` ×${x.amount}` : ''}</span><b>${esc(x.name || '—')}</b><span class="muted">${x.orderNo ? `🧾 ${esc(x.orderNo)}` : 'بدون رقم طلب'} · ${esc(x.by)}</span><span class="muted tnum">${esc(fmtDateTime(x.at))}</span></li>`).join('')}</ul>`;
  } catch (err) { $('#rvBody').innerHTML = `<p class="muted" style="margin:0">${esc(err.message)}</p>`; }
}
$('#rvRefresh').addEventListener('click', loadReview);

// ---------- إشعارات الرسائل (صوت واهتزاز حتى والصفحة مقفولة) ----------
async function setupPush() {
  const btn = $('#pushBtn');
  if (!('Notification' in window)) return;
  if (Notification.permission === 'granted') { enableStaffPush(me.vapidPublicKey).catch(() => {}); return; }
  btn.hidden = false;
  btn.addEventListener('click', async () => {
    const r = await enableStaffPush(me.vapidPublicKey).catch(() => ({ ok: false, reason: 'unsupported' }));
    if (r.ok) { btn.hidden = true; toast('🔔 تمام: توصلكم الرسائل الجديدة بصوت', 'ok'); }
    else toast(r.reason === 'ios-install' ? 'بالآيفون: ضيفوا الصفحة للشاشة الرئيسية أول (مشاركة ← إضافة إلى الشاشة الرئيسية)' : r.reason === 'denied' ? 'الإشعارات مرفوضة. فعّلوها من إعدادات المتصفح' : 'هذا المتصفح ما يدعم الإشعارات', 'err');
  });
}

primeAudio();
mountMaker('#main');
await ensureRole('cashier', { title: 'صفحة الأختام' });
$('#main').hidden = false;
await refreshMe();
api('/brand').then((b) => { $('#prog').textContent = b.programName; }).catch(() => {});
loadFeedback(); loadClaims(); loadReview(); setupPush();
setInterval(() => { if (document.visibilityState === 'visible') { loadFeedback(); loadClaims(); } }, 25000);

// ---------- الطلبات بصفحة وحدها. إذا وصل طلب وهذي الصفحة مفتوحة، يرن هنا هم لحد ما أحد يوافق عليه ----------
let bell = null;
let waitingOrders = [];
async function watchOrders() {
  const r = await api('/staff/orders/count').catch(() => null);
  if (!r) return Boolean(bell);
  if (!r.ready) return false;
  if (!bell) {
    const [{ Bell }, { talkative }] = await Promise.all([import('/menu/js/bell.js'), import('/menu/js/say.js')]); bell = talkative(new Bell(), () => waitingOrders);
    document.addEventListener('pointerdown', () => { if (!bell.ok) bell.unlock(); }, { once: true });
  }
  waitingOrders = r.list || []; $('#pages').hidden = false;
  $('#ordersN').hidden = !r.count; $('#ordersN').textContent = r.count;
  $('#ordersBar').hidden = !r.count; $('#ordersBar span').textContent = r.count === 1 ? 'طلب جديد ينتظر الموافقة' : r.count === 2 ? 'طلبين جداد ينتظرون الموافقة' : `${r.count} طلبات جديدة تنتظر الموافقة`;
  if (r.count) bell.start(); else bell.stop();
  return true;
}
watchOrders().then((on) => { if (on) setInterval(watchOrders, 5000); });
// من صفحة الطلبات: يفتح كارت الزبون ورقم طلبه وعدد أكوابه مكتوبين
async function fromOrder() {
  const h = new URLSearchParams(location.hash.slice(1)); if (!h.get('card')) return;
  history.replaceState(null, '', location.pathname);
  await lookup(h.get('card')); if (!current) return;
  orderNo = h.get('order') || ''; qty = Math.min(10, Math.max(1, Number(h.get('cups')) || 1)); renderPanel();
}
window.addEventListener('hashchange', fromOrder); fromOrder();
