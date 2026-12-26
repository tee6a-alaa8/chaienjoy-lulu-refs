// لوحة تحكم صاحب المحل: الأرقام، الرتب والتصنيفات، الرسائل (إشعار + واتساب)، الأوفياء والسحوبات، الإعدادات
import { $, $$, api, esc, toast, relTime, fmtDate, fmtDateTime, fmtBirthday, confirmDialog, confetti, customersN, visitsN, charImg, figureHtml, apiImg, moonHtml, cardsWord, mountMaker, chime, primeAudio, enableStaffPush, keepTyping } from './common.js';
import { loadGame } from './admin-game.js';
import { loadSeasons } from './admin-seasons.js';
import { loadClaims } from './review-claims.js';
import { ensureRole, logout, myAccount } from './login.js';
import {
  DEFAULT_TIERS, STATUSES, nearbyPhrase, nearVerdict, nearRadius, POINT_RULES, defaultChar, birthdayMessage, ymdPlus, giftDays, GROUP_GENDER_LABEL, stampsWord, characterByKey,
} from '/shared/program.js';

const KIND = { friday: '🕌 رسالة الجمعة', ramadan: '🌙 رمضان', occasion: '🎉 مناسبة', exam: '📚 امتحانات', pride: '💛 فخورين بيك', direct: '✉️ رسالة خاصة', update: '✨ تحديث جديد', feedback: '💬 رد على رأي', name: '✏️ تصحيح الاسم', gift_lastday: '⏳ آخر يوم للهدية', wa_group: '📲 واتساب مجموعة', broadcast: '💌 عرض', birthday: '🎂 عيد ميلاد', winback: '🥺 اشتقنالك', nudge: '🎯 قربت', gift: '🎁 هدية', monthly: '👑 كوب الشهر', welcome: '🏮 ترحيب', reward: '🎉 كوب مجاني', rankup: '🎊 رتبة جديدة', points: '⭐ نقاط', inbound: '📩 رد الزبون', test: '🧪 تجربة', stop: '🔕 إيقاف', start: '🔔 تشغيل' };
const WA_STATUS = { sent: '✓ انرسلت', delivered: '✓✓ وصلت', read: '👀 انقرت', failed: '✗ فشلت', received: '📩 وصلتنا', skipped: '— ما انرسلت' };
let data = null;

const staffAvatar = (c, size = 40) => moonHtml(c.avatar?.kind === 'char' || !c.avatar
  ? charImg(c.avatar?.key || defaultChar(c.gender), c.avatar?.stage || c.tierIndex || 0)
  : apiImg(`/api/staff/card/${encodeURIComponent(c.code)}/photo.jpg?v=${c.avatar.v}`), { size });
const tierOf = (key) => data?.stats.tiers.find((t) => t.key === key);
const tierLabel = (key, gender) => {
  const t = tierOf(key);
  return t ? `${gender === 'f' ? t.emojiF : t.emoji} ${esc(gender === 'f' ? t.nameF : t.name)}` : '';
};
const statusLabel = (key) => (STATUSES[key] ? `${STATUSES[key].emoji} ${STATUSES[key].label}` : '');

// قائمة التصنيفات (منو يوصله / منو يدخل السحب)
function segOptions(selected = 'all', { skipEmpty = false } = {}) {
  return Object.entries(data.segmentNames).map(([k, label]) => {
    const n = data.segments[k] ?? 0;
    if (skipEmpty && !n && k !== selected) return '';
    return `<option value="${esc(k)}" ${k === selected ? 'selected' : ''}>${esc(label)} (${n})</option>`;
  }).join('');
}

// ---------- التبويبات ----------
function showTab(name) {
  $$('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  $$('section.tab').forEach((s) => { s.hidden = s.id !== `tab-${name}`; });
  if (name === 'people') loadPeople();
  if (name === 'settings') loadSettings();
  if (name === 'send') { loadMessages(); loadWaLog(); preview(); loadWaGroups(); }
  if (name === 'contest') { loadBoard(); loadDraws(); }
  if (name === 'wallet') loadWallet();
  if (name === 'team') loadTeam();
  if (name === 'game') loadGame();
  if (name === 'seasons') loadSeasons();
  history.replaceState(null, '', `#${name}`);
}
$('.tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-goto]'); if (!g) return;
  if (g.dataset.seg) { $('#pSeg').value = g.dataset.seg; }
  showTab(g.dataset.goto);
});

// ---------- الرئيسية ----------
function barChart(daily) {
  // آخر 14 يوم (بتوقيت بغداد)، والأيام بدون زيارات = صفر
  const days = [];
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' });
  for (let i = 13; i >= 0; i--) days.push(fmt.format(new Date(Date.now() - i * 86400000)));
  const map = Object.fromEntries(daily.map((d) => [d.d, d.n]));
  const vals = days.map((d) => map[d] || 0);
  const max = Math.max(4, ...vals);
  const W = 640; const H = 200; const padB = 26; const padT = 12; const plotH = H - padB - padT;
  const axisW = 26; // أرقام المحور على اليمين، برّا منطقة الأعمدة
  const plotW = W - axisW;
  const bw = plotW / days.length;
  const nice = Math.ceil(max / 4) * 4;
  const grid = [0, 0.5, 1].map((f) => {
    const y = padT + plotH - f * plotH;
    return `<line x1="0" x2="${plotW}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="1"/><text x="${W}" y="${y + 4}" font-size="11" fill="var(--soft)" text-anchor="end">${Math.round(f * nice)}</text>`;
  }).join('');
  const dayFmt = new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const bars = days.map((d, i) => {
    // بالعربي الزمن يمشي من اليمين لليسار: أقدم يوم يمين وأحدث يوم يسار
    const x = plotW - (i + 1) * bw;
    const h = vals[i] ? Math.max(3, (vals[i] / nice) * plotH) : 0;
    const y = padT + plotH - h;
    const label = dayFmt.format(new Date(`${d}T12:00:00Z`));
    const r = Math.min(4, h / 2);
    const path = h ? `M${x + 3},${y + h} V${y + r} q0,-${r} ${r},-${r} H${x + bw - 3 - r} q${r},0 ${r},${r} V${y + h} Z` : '';
    return `<g class="bar" data-tip="${esc(label)}: ${esc(visitsN(vals[i]))}">
      <rect x="${x}" y="${padT}" width="${bw}" height="${plotH}" fill="transparent"/>
      ${path ? `<path d="${path}" fill="var(--rust)"/>` : ''}
      ${i % 2 === 1 || i === days.length - 1 ? `<text x="${x + bw / 2}" y="${H - 8}" font-size="11" fill="var(--soft)" text-anchor="middle">${esc(label)}</text>` : ''}
    </g>`;
  }).join('');
  // الجدول للقارئ الصوتي: داخل div مخفي، لأن الجدول نفسه ما ينقص عرضه ويوسّع الصفحة على الموبايل
  const table = `<div class="sr"><table><caption>الزيارات اليومية</caption>${days.map((d, i) => `<tr><td>${d}</td><td>${vals[i]}</td></tr>`).join('')}</table></div>`;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="الزيارات اليومية آخر 14 يوم">${grid}${bars}</svg><div class="tip"></div>${table}</div>`;
}

// أعمدة أفقية بلون واحد: كم زبون بكل رتبة / بكل حالة (الرقم مكتوب يم كل عمود)
function hbars(rows) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return `<div class="bars">${rows.map((r) => `
    <a class="r" href="#people" data-goto="people" data-seg="${esc(r.seg)}" title="${esc(r.label)}: ${esc(customersN(r.n))}" style="color:inherit;text-decoration:none">
      <span>${r.label}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span>
      <span class="track"><span class="fill" style="display:block;width:${(r.n / max) * 100}%"></span></span>
      <b class="n tnum">${r.n}</b></a>`).join('')}</div>`;
}

function renderHome() {
  const s = data.stats; const ch = data.channels;
  const reach = s.withPush + s.withWallet + s.withGoogle;
  $('#tab-home').innerHTML = `
    <div id="nameReqBox"></div>
    <div id="rvcBox"></div>
    <div id="fbBox"></div>
    <div class="kpis">
      <div class="kpi"><div class="k">زبائن الكارت</div><div class="v tnum">${s.customers}</div><div class="d">+${s.newThisWeek} هالأسبوع</div></div>
      <div class="kpi"><div class="k">أكواب هالأسبوع</div><div class="v tnum">${s.cupsThisWeek}</div><div class="d">${esc(visitsN(s.visitsThisWeek))}</div></div>
      <div class="kpi"><div class="k">رجعوا أكثر من مرة</div><div class="v tnum">${s.returningRate}%</div><div class="d">من اللي زارونا</div></div>
      <div class="kpi"><div class="k">أكواب مجانية انصرفت</div><div class="v tnum">${s.redeemedThisWeek}</div><div class="d">هالأسبوع · ${s.redeemedTotal} من البداية</div></div>
      <div class="kpi"><div class="k">أكواب مجانية تنتظر</div><div class="v tnum">${s.rewardsWaiting}</div><div class="d">سبب حلو حتى يرجعون</div></div>
      <div class="kpi"><div class="k">عندنا رقمهم (واتساب)</div><div class="v tnum">${s.withPhone}</div><div class="d">يوصلهم إشعار: ${reach}</div></div>
      <div class="kpi"><div class="k">⭐ نقاط انجمعت</div><div class="v tnum">${s.pointsTotal}</div><div class="d">${s.pointsEnabled ? `كل ${s.pointsPer} نقطة = ختم هدية` : 'النقاط مطفية من الإعدادات'}</div></div>
      <div class="kpi"><div class="k">✍️ قيّموا على Google</div><div class="v tnum">${s.reviewsDone}</div><div class="d">داسوا الرابط: ${s.reviewClicks}<br>📍 فعّلوا الموقع: ${s.withLocation}</div></div>
      <div class="kpi"><div class="k">💬 واتساب هالأسبوع</div><div class="v tnum">${s.waSent}</div><div class="d">${ch.whatsapp ? `من رقم المحل<br>🔕 ${s.waOptOut} وقّفوها` : 'واتساب المحل مو مربوط بعد'}</div></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>الزيارات اليومية (آخر 14 يوم)</h3>${barChart(s.daily)}</div>
      <div class="card"><h3>🏅 الزبائن حسب الرتبة</h3>
        ${hbars(s.tiers.map((t) => ({ label: `${t.emoji} ${esc(t.name)}<small>${t.emojiF} ${esc(t.nameF)}</small>`, sub: t.min ? `${cardsWord(t.min)} أو أكثر` : 'أول كارت', n: t.n, seg: `tier:${t.key}` })))}
        <p class="muted" style="font-size:13px;margin:10px 0 0">كل 10 أختام = كارت مكتمل وكوب مجاني. الرتبة تصعد حسب عدد الكروت المكتملة.</p>
      </div>
    </div>
    <div class="grid2">
      <div class="card"><h3>📊 الزبائن حسب النشاط</h3>
        ${hbars(s.statuses.map((t) => ({ label: `${t.emoji} ${esc(t.label)}`, sub: t.hint, n: t.n, seg: t.key })))}
        <div class="row" style="margin-top:12px;flex-wrap:wrap;gap:8px">
          <button class="btn small" data-goto="send" data-msgseg="cooling">💌 رسالة للي دا يبتعدون</button>
          <button class="btn small ghost" data-goto="send" data-msgseg="away">🥺 رسالة للغايبين</button>
        </div>
      </div>
      <div class="card">
        <h3>حالة القنوات</h3>
        <ul class="list status">
          <li><span>Apple Wallet (آيفون)</span>${ch.apple ? `<span class="ok">✓ مفعّل · ${s.withWallet}</span>` : '<button type="button" class="linkbtn no" data-goto="wallet">✗ فعّلوه من 📲 المحافظ</button>'}</li>
          <li><span>Google Wallet (أندرويد)</span>${ch.google ? `<span class="ok">✓ مفعّل · ${s.withGoogle}</span>` : '<button type="button" class="linkbtn no" data-goto="wallet">✗ فعّلوه من 📲 المحافظ</button>'}</li>
          <li><span>إشعارات الويب</span><span class="ok">✓ مفعّل · ${s.withPush}</span></li>
          <li><span>واتساب المحل (07775997700)</span>${ch.whatsapp ? '<span class="ok">✓ مربوط</span>' : '<span class="no">✗ يحتاج WhatsApp Cloud API (شوف README)</span>'}</li>
          <li><span>تحويل الصورة للطابع الصيني</span>${ch.stylize ? '<span class="ok">✓ مفعّل</span>' : '<span class="no">✗ يحتاج مفتاح fal.ai</span>'}</li>
          <li><span>رابط آمن (https)</span>${ch.https ? '<span class="ok">✓</span>' : '<span class="no">✗ لازم https للإشعارات</span>'}</li>
        </ul>
        <button class="btn gold block" style="margin-top:12px" data-goto="contest">🏆 الأوفياء والسحوبات</button>
      </div>
    </div>`;
  const chart = $('#tab-home .chart'); const tip = $('.tip', chart);
  chart.addEventListener('pointermove', (e) => {
    const g = e.target.closest('.bar');
    if (!g) { tip.style.opacity = 0; return; }
    const r = chart.getBoundingClientRect(); const b = g.getBoundingClientRect();
    tip.textContent = g.dataset.tip; tip.style.opacity = 1;
    tip.style.right = `${r.right - (b.left + b.width / 2)}px`; tip.style.top = `${e.clientY - r.top}px`;
  });
  chart.addEventListener('pointerleave', () => { tip.style.opacity = 0; });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-msgseg]'); if (!b) return;
  $('#seg').value = b.dataset.msgseg; segHint();
});

async function loadStats() {
  data = await api('/admin/stats');
  const waRow = $('#sendWaRow'); if (waRow) waRow.hidden = !data.channels.whatsapp;
  renderHome();
  if (data.stats.nameRequests) loadNameRequests();
  loadFeedback(); loadClaims();
  const keep = (sel, def) => $(sel).value || def;
  const seg = keep('#seg', 'all'); const pSeg = keep('#pSeg', 'all'); const dSeg = keep('#dSeg', 'month_visitors');
  $('#seg').innerHTML = segOptions(seg);
  $('#pSeg').innerHTML = segOptions(pSeg);
  $('#dSeg').innerHTML = segOptions(dSeg);
  segHint();
}

// ---------- طلبات تصحيح الاسم: الاسم يتغير بس بعد موافقة صاحب المحل ----------
function renderNameRequests(list) {
  const box = $('#nameReqBox'); if (!box) return;
  if (!list.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="card namereqs"><h3>✏️ طلبات تصحيح الاسم <span class="pill tnum">${list.length}</span></h3>
    <p class="muted small" style="margin:0 0 8px">الزبون طلب يصحح اسمه على الكارت. إذا وافقتوا يتغير بالكارت والمحفظة ويوصله إشعار، وإذا رفضتوا يبقى الاسم القديم.</p>
    <ul class="list">${list.map((r) => `<li class="namereq">
      <span class="who2">${staffAvatar(r, 36)}<span><s class="muted"><bdi>${esc(r.oldName || '—')}</bdi></s> ← <b><bdi>${esc(r.newName)}</bdi></b>
        <br><span class="muted num" style="font-size:12px">${esc(r.code)} · ${r.gender === 'f' ? '👧' : '👦'}${r.phone ? ` · ${esc(r.phone)}` : ''} · ${esc(relTime(r.at))}</span></span></span>
      <span class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn small" data-namereq="${r.id}" data-ok="1">✓ وافق</button><button class="btn small ghost" data-namereq="${r.id}" data-ok="0">✗ ارفض</button></span>
    </li>`).join('')}</ul></div>`;
}
async function loadNameRequests() {
  try { renderNameRequests((await api('/admin/name-requests')).requests); } catch { /* تبقى الأرقام */ }
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-namereq]'); if (!b) return;
  const approve = b.dataset.ok === '1';
  const row = b.closest('li'); row?.querySelectorAll('button').forEach((x) => { x.disabled = true; });
  try {
    const r = await api(`/admin/name-requests/${b.dataset.namereq}`, { method: 'POST', body: { approve } });
    toast(approve ? `✅ تغيّر الاسم إلى «${r.card.name}»، ووصل${r.card.gender === 'f' ? 'ها' : 'ه'} إشعار` : 'انرفض الطلب، والاسم بقى مثل ما هو', 'ok');
    renderNameRequests(r.requests);
    if (data) data.stats.nameRequests = r.requests.length;
  } catch (err) { toast(err.message, 'err'); row?.querySelectorAll('button').forEach((x) => { x.disabled = false; }); }
});

// ---------- آراء وطلبات الزبائن: صاحب المحل يشوف الكل، ويكدر يرد (الرد يوصل للزبون إشعار) ----------
const FB_KIND = { opinion: '💭 رأي', request: '🙋 طلب' };
let fbView = 'new';
let fbCountSeen = null;
let fbItems = [];
const fbDrafts = {}; // الردود اللي بعدها ما انرسلت، حتى ما تضيع إذا انرسمت الصفحة
// التحديث كل 25 ثانية ينتظر إذا المالك دا يكتب رد، حتى ما يختفي الكيبورد
const softFeedback = keepTyping(() => $('#fbBox'), (n) => renderFeedback(n));
function renderFeedback(count) {
  const box = $('#fbBox'); if (!box) return;
  const items = fbItems;
  box.innerHTML = `<div class="card stack fbqbox"><div class="row between" style="flex-wrap:wrap;gap:8px">
      <h3 class="fbqtitle" style="font-size:18px">📬 آراء وطلبات الزبائن ${count ? `<span class="pill tnum">${count}</span>` : ''}</h3>
      <div class="fbq-tabs" role="group" aria-label="عرض الرسائل"><button type="button" class="btn small ghost" data-fbview="new" aria-pressed="${fbView === 'new'}">الجديدة</button><button type="button" class="btn small ghost" data-fbview="done" aria-pressed="${fbView === 'done'}">المنتهية</button></div></div>
    <p class="muted small" style="margin:0">الزبون يكتبها من كارته. «👥» يشوفها الكاشير هم، و«🔒» إلكم بس. إذا رديتوا، الرد يوصل للزبون إشعار ويطلع بكارته.</p>
    ${items.length ? `<ul class="fbq">${items.map((f) => `<li class="${f.audience === 'owner' ? 'owner' : ''}${f.status === 'done' ? ' done' : ''}">
      <div class="fbq-who two">${staffAvatar(f, 40)}<div class="meta"><b><bdi>${esc(f.name || 'زبون بدون اسم')}</bdi></b><div class="muted small bits"><span class="num">${esc(f.code)}</span><span>${f.gender === 'f' ? '👧' : '👦'}</span>${f.phone ? `<span class="num">${esc(f.phone)}</span>` : ''}<span>${esc(relTime(f.at))}</span></div></div>
        <span class="chip">${FB_KIND[f.kind] || ''}</span><span class="chip">${f.audience === 'owner' ? '🔒 إلكم بس' : '👥 الكل'}</span></div>
      <p class="fbtext">${esc(f.body)}</p>
      ${f.reply ? `<div class="note gold fbreply"><b>💬 ردكم:</b> <span>${esc(f.reply)}</span></div>` : ''}
      ${f.status === 'done' && !f.reply ? `<div class="small muted">✓ ${f.doneBy === 'owner' ? 'علّمتوا عليها' : 'الكاشير علّم عليها'} ${esc(relTime(f.doneAt))}</div>` : ''}
      ${f.reply ? '' : `<label class="sr" for="fbr-${f.id}">ردكم على ${esc(f.name || 'الزبون')}</label>
      <textarea class="input" id="fbr-${f.id}" data-fbdraft="${f.id}" maxlength="300" rows="2" placeholder="${f.gender === 'f' ? 'اكتبوا ردكم إلها (اختياري)' : 'اكتبوا ردكم إله (اختياري)'}">${esc(fbDrafts[f.id] || '')}</textarea>
      <div class="fbq-act"><button type="button" class="btn small" data-fbreply="${f.id}">💬 أرسل الرد</button>${f.status === 'new' ? `<button type="button" class="btn small ghost" data-fbdone="${f.id}">✓ تم بدون رد</button>` : ''}</div>`}
    </li>`).join('')}</ul>` : `<p class="muted" style="margin:0">${fbView === 'new' ? 'ماكو رسائل جديدة 👌' : 'بعد ماكو رسائل منتهية.'}</p>`}
  </div>`;
}
async function loadFeedback() {
  try {
    const view = fbView; const r = await api(`/staff/feedback?status=${view}`); if (view !== fbView) return;
    if (fbView === 'new' && fbCountSeen !== null && r.count > fbCountSeen) { chime(); toast('📬 وصلت رسالة جديدة من زبون', 'ok'); }
    if (fbView === 'new') { fbCountSeen = r.count; document.title = r.count ? `(${r.count}) لوحة التحكم` : 'لوحة التحكم'; }
    fbItems = r.items;
    if (data) data.stats.feedbackNew = r.count;
    softFeedback(r.count);
  } catch { /* تبقى القائمة */ }
}
document.addEventListener('input', (e) => { const t = e.target.closest('[data-fbdraft]'); if (t) fbDrafts[t.dataset.fbdraft] = t.value; });
document.addEventListener('click', async (e) => {
  const v = e.target.closest('[data-fbview]');
  if (v) { fbView = v.dataset.fbview; loadFeedback(); return; }
  const b = e.target.closest('[data-fbreply],[data-fbdone]'); if (!b) return;
  const id = b.dataset.fbreply || b.dataset.fbdone;
  const reply = b.dataset.fbreply ? (fbDrafts[id] || '').trim() : '';
  if (b.dataset.fbreply && !reply) { toast('اكتبوا الرد أول، لو اضغطوا «تم بدون رد»', 'err'); $(`#fbr-${id}`)?.focus(); return; }
  const row = b.closest('li'); row?.querySelectorAll('button,textarea').forEach((x) => { x.disabled = true; });
  try {
    const r = await api(`/staff/feedback/${id}`, { method: 'POST', body: reply ? { reply } : {} });
    delete fbDrafts[id];
    const item = fbItems.find((x) => String(x.id) === String(id));
    toast(reply ? `💬 انرسل الرد، ووصل${item?.gender === 'f' ? 'ها' : 'ه'} إشعار` : 'تمام ✓', 'ok');
    if (data) data.stats.feedbackNew = r.count;
    await loadFeedback();
  } catch (err) { toast(err.message, 'err'); row?.querySelectorAll('button,textarea').forEach((x) => { x.disabled = false; }); }
});

// ---------- الرسائل ----------
const msg = $('#msg');
let pvTimer;
function segHint() {
  const n = data?.segments[$('#seg').value] ?? 0;
  $('#segHint').textContent = `راح توصل لـ ${customersN(n)}`;
}
$('#seg').addEventListener('change', segHint);
function preview() {
  $('#count').textContent = msg.value.length;
  clearTimeout(pvTimer);
  const text = msg.value.trim();
  if (!text) { $('#pvM').textContent = '…'; $('#pvF').textContent = '…'; $('#pvBody').textContent = 'اكتبوا الرسالة وشوفوها هنا'; return; }
  pvTimer = setTimeout(async () => {
    try {
      const r = await api('/admin/preview', { method: 'POST', body: { text } });
      $('#pvM').textContent = r.m; $('#pvF').textContent = r.f; $('#pvBody').textContent = r.f;
    } catch { /* المعاينة مو ضرورية */ }
  }, 250);
}
msg.addEventListener('input', preview);
$('.templates').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { msg.value = b.dataset.t; preview(); msg.focus(); } });
$('.hintcodes').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ins]'); if (!b) return;
  const t = b.dataset.ins; const at = msg.selectionStart ?? msg.value.length;
  msg.value = msg.value.slice(0, at) + t + msg.value.slice(msg.selectionEnd ?? at);
  msg.focus(); msg.selectionStart = msg.selectionEnd = at + t.length; preview();
});
$('#pvTime').textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Baghdad' }).format(new Date());

async function loadMessages() {
  const r = await api('/admin/messages');
  $('#msgList').innerHTML = r.messages.length ? r.messages.slice(0, 8).map((m) => `<li><span><b>${esc(KIND[m.kind] || m.kind)}</b> · ${esc(m.body)}</span><span class="muted" style="font-size:13px;text-align:end;flex:none;max-width:38%">${esc(fmtDate(m.at))} · ${esc(customersN(m.audience))}</span></li>`).join('')
    : '<li class="muted">بعد ما انرسلت أي رسالة.</li>';
  return r.messages;
}

$('#sendForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = msg.value.trim();
  if (!text) { toast('نص الرسالة فارغ', 'err'); msg.focus(); return; }
  const seg = $('#seg').value;
  const n = data.segments[seg];
  if (!n) { toast('ماكو زبائن بهذا التصنيف', 'err'); return; }
  const recent = (await loadMessages()).find((m) => m.kind === 'broadcast' && Date.now() - Date.parse(m.at) < 86400000);
  const wa = Boolean($('#sendWa')?.checked);
  const ok = await confirmDialog('نرسل الرسالة؟', `راح توصل لـ ${customersN(n)} كإشعار، وتطلع كعرض بكارتهم.${wa ? ' وكمان بالواتساب من رقم المحل، ويا صورة كارت كل زبون.' : ''}${recent ? ' انتباه: انرسل عرض خلال آخر 24 ساعة.' : ''}`, { ok: 'إي، أرسل', cancel: 'رجوع' });
  if (!ok) return;
  const btn = $('#sendBtn'); btn.disabled = true; btn.textContent = 'جاري الإرسال…';
  try {
    const r = await api('/admin/broadcast', { method: 'POST', body: { text, segment: seg, whatsapp: wa } });
    $('#sendResult').innerHTML = `<div class="note gold">✅ انرسلت لـ <b>${esc(customersN(r.audience))}</b>. وصلهم إشعار على الموبايل: <b>${r.delivered}</b>${wa ? ` · وصلهم واتساب: <b>${r.whatsapp || 0}</b>` : ''}. الباقين يشوفونها أول ما يفتحون الكارت.</div>`;
    loadMessages(); loadWaLog();
  } catch (err) { toast(err.message, 'err'); }
  btn.disabled = false; btn.textContent = '💌 إرسال إشعار للكارت';
});

// واتساب: رابط جاهز لكل زبون بالتصنيف، بالرسالة نفسها وبصيغته (ولد/بنت)
$('#waBtn').addEventListener('click', async () => {
  try {
    const r = await api('/admin/whatsapp', { method: 'POST', body: { segment: $('#seg').value, text: msg.value.trim() } });
    $('#waResult').innerHTML = r.list.length ? `<div class="card" style="padding:12px">
      <div class="row between"><b>💬 ${esc(customersN(r.list.length))} عندهم واتساب</b><button type="button" class="btn small ghost" id="copyNums">نسخ الأرقام</button></div>
      <ul class="list walist">${r.list.map((c) => `<li><span>${esc(c.name || c.code)} <span class="muted num" style="font-size:13px">${esc(c.phone)}</span> <span class="chip">${statusLabel(c.status)}</span></span><a class="btn small wa" href="${esc(c.link)}" target="_blank" rel="noopener">فتح</a></li>`).join('')}</ul>
      <small class="muted">كل زر يفتح المحادثة والرسالة مكتوبة جاهزة. الإرسال يدوي حتى ما ينحظر رقم المحل.</small></div>`
      : '<div class="note">ماكو أرقام واتساب بهذا التصنيف.</div>';
    const copy = $('#copyNums');
    if (copy) copy.onclick = () => navigator.clipboard.writeText(r.list.map((c) => c.phone).join('\n')).then(() => toast('انتسخت الأرقام ✅', 'ok'));
  } catch (err) { toast(err.message, 'err'); }
});

// ---------- واتساب المجموعات ----------
// كل صنف بمجموعتين (بنات/شباب)، وجملة متجددة. الإرسال من واتساب المحل لقائمة البث: كل زبون توصله لحاله
const GROUP_HINT = {
  cooling: STATUSES.cooling.hint, away: STATUSES.away.hint, new: STATUSES.new.hint,
  near_reward: 'باقيلهم ختم أو ختمين على الكوب المجاني', rewards: 'عندهم كوب مجاني ما استلموه',
};
let waGroups = []; const waPick = {}; // waPick['cooling:f'] = رقم الجملة المختارة
const groupKey = (seg, g) => `${seg}:${g}`;
const groupText = (grp, g) => { const side = grp[g]; return side.texts[(waPick[groupKey(grp.segment, g)] || 0) % side.texts.length]; };

function renderWaGroups() {
  const box = $('#waGroups'); if (!box) return;
  box.innerHTML = waGroups.map((grp) => `<div class="wg" data-seg="${grp.segment}">
    <div class="wg-hd"><b>${esc(grp.label)} <span class="muted tnum" style="font-weight:400">(${esc(customersN(grp.total))})</span></b><small class="muted">${esc(GROUP_HINT[grp.segment] || '')}</small></div>
    ${['f', 'm'].map((g) => {
      const side = grp[g]; const n = side.count;
      return `<div class="wg-side" data-g="${g}" ${n ? '' : 'data-empty'}>
        <div class="row between"><b>${GROUP_GENDER_LABEL[g]} · <span class="tnum">${n}</span> <small class="muted" style="font-weight:400">عندهم واتساب</small></b>
          <small class="muted">${side.lastSent ? `آخر إرسال ${esc(relTime(side.lastSent))}` : 'ما انرسل بعد'}</small></div>
        <p class="wg-text">${esc(groupText(grp, g))}</p>
        <div class="wg-actions">
          <button type="button" class="btn wa small" data-wa-send ${n ? '' : 'disabled'}>📲 افتح واتساب المحل وأرسل</button>
          <button type="button" class="btn ghost small" data-wa-next aria-label="جملة ثانية">🔄 جملة ثانية</button>
          <button type="button" class="btn ghost small" data-wa-vcf ${n ? '' : 'disabled'}>📇 الأرقام</button>
          <button type="button" class="btn ghost small" data-wa-copy ${n ? '' : 'disabled'}>📋 نسخ الأرقام</button>
          <button type="button" class="btn ghost small" data-wa-one ${n ? '' : 'disabled'}>💬 واحد واحد</button>
          <button type="button" class="btn ghost small" data-wa-push>🔔 إشعار</button>
        </div>
        <div class="wg-one"></div>
      </div>`;
    }).join('')}
  </div>`).join('') || '<p class="muted">ماكو زبائن بعد.</p>';
}
async function loadWaGroups() {
  try { waGroups = (await api('/admin/wa-groups')).groups; renderWaGroups(); }
  catch (err) { const box = $('#waGroups'); if (box) box.innerHTML = `<p class="muted">${esc(err.message)}</p>`; }
}
function saveFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
$('#waGroups')?.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const seg = b.closest('[data-seg]').dataset.seg; const g = b.closest('[data-g]').dataset.g;
  const grp = waGroups.find((x) => x.segment === seg); if (!grp) return;
  const side = grp[g]; const text = groupText(grp, g); const who = g === 'f' ? 'بنت' : 'شاب';
  const path = `/admin/wa-groups/${seg}/${g}`;
  if ('waNext' in b.dataset) { waPick[groupKey(seg, g)] = ((waPick[groupKey(seg, g)] || 0) + 1) % side.texts.length; renderWaGroups(); return; }
  if ('waSend' in b.dataset) {
    // الواتساب ينفتح بنفس الضغطة (حتى المتصفح ما يمنعه)، والرسالة جاهزة: اختاروا قائمة البث وأرسلوا
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    try { await api(`${path}/sent`, { method: 'POST', body: { text } }); side.lastSent = new Date().toISOString(); renderWaGroups(); } catch { /* السجل مو ضروري */ }
    toast(`بالواتساب اختاروا قائمة البث مالت «${grp.label} · ${g === 'f' ? 'بنات' : 'شباب'}» وأرسلوا`, 'ok');
    return;
  }
  if ('waVcf' in b.dataset || 'waCopy' in b.dataset) {
    try {
      const r = await api(`${path}/contacts`);
      if ('waCopy' in b.dataset) { await navigator.clipboard.writeText(r.phones.join('\n')); toast(`انتسخت ${r.phones.length} أرقام ✅`, 'ok'); }
      else { saveFile(`cha-i-enjoy-${seg}-${g}.vcf`, r.vcf, 'text/vcard'); toast('افتحوا الملف بموبايل المحل حتى تنضاف الأرقام ✅', 'ok'); }
    } catch (err) { toast(err.message || 'ما گدرت أنسخ', 'err'); }
    return;
  }
  if ('waOne' in b.dataset) {
    try {
      const r = await api('/admin/whatsapp', { method: 'POST', body: { segment: seg, gender: g, text: `{name}، ${text}` } });
      b.closest('[data-g]').querySelector('.wg-one').innerHTML = r.list.length ? `<ul class="list walist">${r.list.map((c) => `<li><span>${esc(c.name || c.code)} <span class="muted num" style="font-size:13px">${esc(c.phone)}</span></span><a class="btn small wa" href="${esc(c.link)}" target="_blank" rel="noopener">فتح</a></li>`).join('')}</ul>
        <small class="muted">كل زر يفتح محادثة الزبون والرسالة باسمه. الإرسال يدوي حتى ما ينحظر رقم المحل.</small>` : '<p class="muted">ماكو أرقام.</p>';
    } catch (err) { toast(err.message, 'err'); }
    return;
  }
  if ('waPush' in b.dataset) {
    const ok = await confirmDialog('إشعار للكارت؟', `نفس الجملة توصل كإشعار لكارت كل ${who} بهالمجموعة، وباسمه، حتى لو مو قريب من المحل. وتطلع كعرض بكارته.`, { ok: 'إي، أرسل', cancel: 'رجوع' });
    if (!ok) return;
    try {
      const r = await api('/admin/broadcast', { method: 'POST', body: { text: `{name}، ${text}`, segment: seg, gender: g } });
      toast(`🔔 انرسل لـ ${customersN(r.audience)}، ووصل إشعار لـ ${r.delivered}`, 'ok');
      loadMessages();
    } catch (err) { toast(err.message, 'err'); }
  }
});

// سجل واتساب المحل (آخر الرسائل وحالتها)
async function loadWaLog() {
  const box = $('#waLog'); if (!box) return;
  try {
    const r = await api('/admin/whatsapp/log?limit=25');
    const l30 = r.stats.last30 || {};
    $('#waStats').textContent = r.stats.configured
      ? `آخر 30 يوم: ${(l30.sent || 0) + (l30.delivered || 0) + (l30.read || 0)} انرسلت · ${l30.read || 0} انقرت · ${l30.failed || 0} فشلت · 🔕 ${r.stats.optOut} وقّفوها`
      : 'واتساب المحل مو مربوط بعد: الرسائل تنتظر الربط (شوف README). لهسه استخدموا القائمة الجاهزة.';
    box.innerHTML = r.log.length ? r.log.map((m) => `<li><span><b>${esc(KIND[m.kind] || m.kind)}</b> · ${esc(m.name || m.code)} ${m.gender === 'f' ? '👧' : '👦'}<br><span class="muted" style="font-size:13px">${esc((m.body || '').slice(0, 90))}</span></span>
      <span class="muted" style="font-size:13px;text-align:end;flex:none;max-width:38%">${esc(WA_STATUS[m.status] || m.status)}<br>${esc(fmtDateTime(m.at))}</span></li>`).join('')
      : '<li class="muted">بعد ما انرسلت أي رسالة واتساب.</li>';
  } catch { box.innerHTML = '<li class="muted">ما گدرنا نجيب السجل.</li>'; }
}

// ---------- فحص ربط واتساب المحل ----------
const QUALITY = { GREEN: ['ok', 'عالية 🟢'], YELLOW: ['warn', 'متوسطة 🟡: خففوا الرسائل التسويقية فترة'], RED: ['bad', 'واطئة 🔴: وقفوا الإرسال الجماعي فترة، وخلّوا الرسائل مفيدة'] };
const TPL = {
  APPROVED: ['ok', 'موافق عليه، وجاهز للإرسال'],
  PENDING: ['warn', 'قيد المراجعة عند Meta (تاخذ لحد 24 ساعة)'],
  IN_APPEAL: ['warn', 'بالاستئناف عند Meta'],
  REJECTED: ['bad', 'مرفوض: عدّلوه من WhatsApp Manager وارسلوه للمراجعة من جديد'],
  PAUSED: ['bad', 'موقوف مؤقتاً بسبب شكاوى الزبائن'],
  DISABLED: ['bad', 'معطّل بسبب شكاوى متكررة'],
  MISSING: ['bad', 'مو موجود بحسابكم: سوّوه من WhatsApp Manager بنفس الاسم واللغة'],
};
const NAME = {
  APPROVED: ['ok', 'موافق عليه'], AVAILABLE_WITHOUT_REVIEW: ['ok', 'جاهز بدون مراجعة'],
  PENDING_REVIEW: ['warn', 'قيد المراجعة عند Meta'], DECLINED: ['bad', 'مرفوض: غيّروه من WhatsApp Manager'],
  EXPIRED: ['bad', 'شهادة الرقم منتهية'], NONE: ['bad', 'الرقم ما عنده شهادة اسم'],
};
const fmtN = (n) => Number(n).toLocaleString('en-US');
function waCheckRows(r) {
  const rows = [];
  const row = (st, title, detail = '') => rows.push({ st, title, detail });
  if (!r.configured) {
    row('bad', 'مفاتيح Meta مو محطوطة بالسيرفر', 'لازم WHATSAPP_TOKEN و WHATSAPP_PHONE_NUMBER_ID. الخطوات بالـ README، قسم «واتساب المحل».');
  } else if (r.numberError) {
    row('bad', 'Meta ما قبلت الطلب', `${r.numberError}. غالباً التوكن منتهي أو رقم المعرّف (Phone number ID) غلط.`);
  } else {
    const n = r.number || {};
    row(n.codeVerification && n.codeVerification !== 'VERIFIED' ? 'warn' : 'ok', `الرقم: ${n.display ? `\u2066${n.display}\u2069` : '؟'}`, n.verifiedName ? `الاسم الظاهر للزبائن: ${n.verifiedName}` : '');
    const nm = NAME[n.nameStatus];
    row(nm ? nm[0] : 'off', 'موافقة Meta على الاسم الظاهر', nm ? nm[1] : 'Meta ما رجعت حالة الاسم (هالخاصية تجريبية عندهم). شوفوها بـ WhatsApp Manager > Phone numbers.');
    if (n.platform === 'CLOUD_API') {
      row('ok', 'مربوط بـ Cloud API', n.onBizApp === true ? 'ويشتغل ويا تطبيق واتساب بزنس هم (coexistence): تكدرون تردون من التطبيق عادي.'
        : n.onBizApp === false ? 'الرقم بالـ API بس، مو بتطبيق واتساب بزنس.' : '');
    } else if (n.platform) row('bad', 'الرقم مو مسجّل بـ Cloud API', `نوع التسجيل: ${n.platform}`);
    const q = QUALITY[n.quality];
    row(q ? q[0] : 'off', 'جودة الرقم', q ? q[1] : 'ما تقيّمت بعد (تتقيّم بعد ما ترسلون رسائل).');
    if (n.limitCount !== undefined) {
      row('ok', 'حد الرسائل باليوم', n.limitCount === null ? 'بدون حد' : `تكدرون تبدون محادثة ويا ${fmtN(n.limitCount)} زبون باليوم.${n.limitCount < 2000 ? ' يرتفع لـ 2,000 إذا وثّقتوا النشاط التجاري عند Meta (Business verification).' : ''}`);
    }
  }
  if (!r.keys?.wabaId) row('off', `القالب ${r.template.name}`, 'حطوا WHATSAPP_WABA_ID بالسيرفر حتى نشوف حالته هنا.');
  else if (r.template.error) row('bad', `القالب ${r.template.name}`, r.template.error);
  else if (r.configured) { const t = TPL[r.template.status] || ['warn', r.template.status || '؟']; row(t[0], `القالب ${r.template.name} (${r.template.language})`, t[1]); }
  if (!r.keys?.appSecret) row('bad', 'إشعارات Meta (Webhook)', 'WHATSAPP_APP_SECRET ناقص، فالسيرفر يرفض إشعارات Meta: حالة الرسائل وكلمة «إيقاف» ما توصل.');
  else if (r.webhook.lastAt) row('ok', 'إشعارات Meta توصل', `آخر إشعار ${relTime(r.webhook.lastAt)}.`);
  else if (r.webhook.verifiedAt) row('warn', 'إشعارات Meta', 'الرابط متأكد، بس بعد ما وصل أي إشعار. ارسلوا رسالة تجربة وافحصوا مرة ثانية.');
  else row('warn', 'إشعارات Meta', `بعد ما توصل. اربطوا ${location.origin}/wa/webhook بإعدادات تطبيق Meta، واشتركوا بـ messages.`);
  const m = r.lastMessage;
  if (m) {
    const st = { read: 'ok', delivered: 'ok', sent: 'warn', failed: 'bad', skipped: 'off', received: 'ok' }[m.status] || 'off';
    row(st, 'آخر رسالة', `${WA_STATUS[m.status] || m.status} · ${fmtDateTime(m.at)}${m.error ? ` · ${m.error}` : ''}`);
  }
  return rows;
}
async function waCheck() {
  const btn = $('#waCheckBtn'); btn.disabled = true; btn.textContent = 'دا نفحص…';
  try {
    const r = await api('/admin/whatsapp/check');
    const rows = waCheckRows(r);
    const icon = { ok: '✓', warn: '!', bad: '✗', off: '–' };
    $('#waChecks').innerHTML = rows.map((x) => `<li class="${x.st}"><span class="st" aria-hidden="true">${icon[x.st]}</span><span><b>${esc(x.title)}</b>${x.detail ? `<small>${esc(x.detail)}</small>` : ''}</span></li>`).join('');
    const bad = rows.some((x) => x.st === 'bad'); const warn = rows.some((x) => x.st === 'warn');
    const sum = $('#waSum'); sum.hidden = false;
    sum.className = `wa-sum ${bad || warn ? 'warn' : 'ok'}`;
    sum.textContent = (!r.configured ? 'واتساب المحل مو مربوط بعد' : bad ? 'باقي خطوات حتى يشتغل الواتساب' : warn ? 'مربوط، بس انتبهوا للملاحظات' : '✅ واتساب المحل مربوط وجاهز')
      + (r.demo ? ' (نتيجة مثال بالتجربة)' : '');
    $('#waTestForm').hidden = !r.configured;
  } catch (err) { toast(err.message, 'err'); } finally { btn.disabled = false; btn.textContent = 'افحص مرة ثانية'; }
}
$('#waCheckBtn')?.addEventListener('click', waCheck);
$('#waTestForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const out = $('#waTestResult'); out.textContent = 'دا نرسل…';
  try {
    const g = document.querySelector('input[name="waTestG"]:checked')?.value || 'm';
    const r = await api('/admin/whatsapp/test', { method: 'POST', body: { phone: $('#waTestPhone').value, gender: g } });
    out.textContent = r.status === 'sent'
      ? `انرسلت ✅ ${r.mode === 'template' ? 'بالقالب المعتمد' : 'كرسالة عادية'}. إذا وصلت للموبايل، الربط شغّال. حالة «وصلت» تبين بالسجل لما توصل إشعارات Meta.`
      : r.status === 'failed' ? `ما انرسلت ✗ ${r.reason || ''}` : r.reason === 'opt_out' ? 'هذا الرقم موقف رسائل الواتساب (كتب «إيقاف»). يكتب «تشغيل» حتى ترجع.' : `ما انرسلت: ${r.reason || ''}`;
    loadWaLog();
  } catch (err) { out.textContent = err.message; }
});

// ---------- النسخة الاحتياطية ----------
$('#bkBtn').addEventListener('click', () => { const f = $('#bkForm'); f.hidden = !f.hidden; $('#bkBtn').setAttribute('aria-expanded', String(!f.hidden)); if (!f.hidden) $('#bkPin').focus(); });
$('#bkForm').addEventListener('submit', async (e) => {
  e.preventDefault(); const btn = $('#bkGo'); $('#bkErr').textContent = '';
  if (!$('#bkPin').value.trim()) { $('#bkErr').textContent = 'اكتب رمز المالك أول'; return; }
  btn.disabled = true;
  try {
    const r = await api('/admin/backup', { method: 'POST', body: { pin: $('#bkPin').value.trim() } });
    $('#bkPin').value = '';
    if (r.demo) toast('بالموقع الحقيقي ينزل ملف واحد بيه كل البيانات والصور 🗄️');
    else { location.href = r.url; toast('بدى التنزيل ✅ احفظ الملف بمكان خاص'); }
  } catch (err) { $('#bkErr').textContent = err.message; } finally { btn.disabled = false; }
});

// ---------- الزبائن ----------
let qTimer;
async function loadPeople() {
  const seg = $('#pSeg').value || 'all'; const sort = $('#pSort').value;
  $('#csv').href = `/api/admin/export.csv?segment=${encodeURIComponent(seg)}`;
  const r = await api(`/admin/customers?q=${encodeURIComponent($('#q').value.trim())}&segment=${encodeURIComponent(seg)}&sort=${sort}&limit=300`);
  $('#people').innerHTML = r.customers.length ? r.customers.map((c) => `<tr>
    <td><div class="who2">${staffAvatar(c, 36)}<div><b>${c.name ? esc(c.name) : '<span class="muted">بدون اسم</span>'}</b><div class="muted num" style="font-size:12px">${esc(c.code)} · ${c.gender === 'f' ? '👧' : '👦'}${c.isStaff ? ' · 🧑‍🍳 موظف' : ''}${c.occupation === 'student' ? ' · 🎓' : ''}${c.instagram ? ` · @${esc(c.instagram)}` : ''}</div></div></div></td>
    <td>${tierLabel(c.tier, c.gender)}</td>
    <td>${statusLabel(c.status)}</td>
    <td class="tnum">${c.cardsDone}</td>
    <td class="tnum">${c.stamps}/${data.stats.per}</td>
    <td class="tnum">${c.rewards}</td>
    <td class="tnum">${c.points ?? 0}</td>
    <td class="tnum">${c.visits30}</td>
    <td>${esc(relTime(c.lastVisitAt))}</td>
    <td>${c.phoneIntl ? `<a class="num" href="https://wa.me/${esc(c.phoneIntl.replace(/\D/g, ''))}" target="_blank" rel="noopener">${esc(c.phone)}</a>${c.waOptOut ? ' <span title="وقّف رسائل الواتساب">🔕</span>' : ''}` : '<span class="muted">—</span>'}</td>
    <td>${c.birthday ? `${esc(fmtBirthday(c.birthday, c.birthYear))}${c.age != null ? `<br><small class="muted">${c.age} سنة</small>` : ''}` : '<span class="muted">—</span>'}</td>
    <td>${c.location ? '<span title="فعّل الموقع">📍</span>' : ''}${c.review ? '<span title="فتح تقييم Google">✍️</span>' : ''}</td>
    <td><div class="row" style="gap:6px;flex-wrap:nowrap">
      <button class="btn small ghost" data-gift="${esc(c.code)}" data-name="${esc(c.name || '')}" data-g="${c.gender}">🎁 كوب</button>
      ${data.stats.pointsEnabled ? `<button class="btn small ghost" data-pts="${esc(c.code)}" data-name="${esc(c.name || '')}" data-g="${c.gender}">⭐ نقاط</button>` : ''}
      <button class="btn small ghost" data-manage="${esc(c.code)}">⚙️ إدارة</button>
      ${data.channels.whatsapp && c.phone && !c.waOptOut ? `<button class="btn small ghost" data-wa1="${esc(c.code)}" data-name="${esc(c.name || '')}" data-g="${c.gender}">💬</button>` : ''}
    </div></td>
  </tr>`).join('') : '<tr><td colspan="13" class="muted" style="text-align:center;padding:24px">ماكو زبائن هنا. بوستر الكاونتر هو أسرع طريقة حتى يسجلون 💛</td></tr>';
}
$('#q').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(loadPeople, 250); });
$('#pSeg').addEventListener('change', loadPeople);
$('#pSort').addEventListener('change', loadPeople);
// حوار صغير بحقول (نقاط أو رسالة واتساب لزبون واحد)
function formDialog(title, fields, okText) {
  return new Promise((resolve) => {
    const d = document.createElement('dialog');
    d.innerHTML = `<form method="dialog" class="stack"><h2>${esc(title)}</h2>${fields}
      <div class="row"><button class="btn" value="ok">${esc(okText)}</button><button class="btn ghost" value="no" formnovalidate>رجوع</button></div></form>`;
    document.body.append(d);
    d.addEventListener('close', () => {
      const out = d.returnValue === 'ok' ? Object.fromEntries(new FormData(d.querySelector('form'))) : null;
      d.remove(); resolve(out);
    });
    d.showModal();
  });
}

$('#people').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-gift],[data-pts],[data-wa1],[data-manage]'); if (!b) return;
  if (b.dataset.manage) return manageCard(b.dataset.manage);
  const who = b.dataset.name || b.dataset.gift || b.dataset.pts || b.dataset.wa1;
  const him = b.dataset.g === 'f' ? 'يوصلها' : 'يوصله';
  if (b.dataset.gift) {
    const ok = await confirmDialog('هدية كوب مجاني', `نضيف كوب مجاني لكارت ${who}؟ ${him} إشعار بالهدية، ويبقى صالح حسب «مدة الهدايا» بالإعدادات.`, { ok: 'إي، هدية', cancel: 'لا' });
    if (!ok) return;
    try { const r = await api(`/admin/card/${b.dataset.gift}/gift`, { method: 'POST', body: {} }); toast(`انضافت الهدية 🎁 صالحة لحد ${r.untilLabel || ''}`, 'ok'); loadPeople(); } catch (err) { toast(err.message, 'err'); }
  }
  if (b.dataset.pts) {
    const f = await formDialog(`⭐ نقاط هدية لـ ${who}`, `<div class="field"><label for="ptsN">كم نقطة؟</label><input class="input tnum" id="ptsN" name="points" type="number" min="1" max="1000" value="20" required inputmode="numeric"></div>
      <div class="field"><label for="ptsR">السبب (يطلع للزبون)</label><input class="input" id="ptsR" name="reason" maxlength="60" placeholder="مثلاً: 🏆 الفوز بمسابقة الشهر"></div>`, 'اهدي النقاط');
    if (!f) return;
    try {
      const r = await api(`/admin/card/${b.dataset.pts}/points`, { method: 'POST', body: { points: Number(f.points), reason: f.reason } });
      toast(r.stamps ? `⭐ انضافت النقاط، وتعبّى كوب: ختم هدية ☕` : '⭐ انضافت النقاط', 'ok'); loadPeople();
    } catch (err) { toast(err.message, 'err'); }
  }
  if (b.dataset.wa1) {
    const f = await formDialog(`💬 واتساب لـ ${who}`, `<div class="field"><label for="wa1T">الرسالة (تطلع ويا صورة كارته)</label><textarea class="input" id="wa1T" name="text" maxlength="600" required placeholder="{name}، [وحشتنا|وحشتينا] 💛 [مر|مري] علينا اليوم"></textarea><small>${genderHint}</small></div>`, 'أرسل من رقم المحل');
    if (!f) return;
    try {
      const r = await api(`/admin/card/${b.dataset.wa1}/whatsapp`, { method: 'POST', body: { text: f.text } });
      const why = { not_configured: 'واتساب المحل مو مربوط', off: 'الواتساب مطفي من الإعدادات', no_phone: 'ماكو رقم', opt_out: 'الزبون موقّف الرسائل', too_soon: 'انرسلت رسالة قبل فترة قصيرة' };
      toast(r.status === 'sent' ? '💬 انرسلت من واتساب المحل' : `ما انرسلت: ${why[r.reason] || r.error || r.status}`, r.status === 'sent' ? 'ok' : 'err');
    } catch (err) { toast(err.message, 'err'); }
  }
});

// ---------- الأوفياء والسحوبات ----------
async function loadBoard() {
  const period = $('input[name=lbp]:checked').value;
  const r = await api(`/admin/leaderboard?period=${period}&limit=20`);
  $('#lb').innerHTML = r.leaderboard.length ? r.leaderboard.map((c) => `<li>
    <span class="who2"><span class="pos ${c.position <= 3 ? 'top' : ''}">${c.position <= 3 ? ['🥇', '🥈', '🥉'][c.position - 1] : c.position}</span>${staffAvatar(c, 36)}
      <span><b>${esc(c.name || c.code)}</b><br><span class="muted" style="font-size:13px">${c.tier.emoji} ${esc(c.tier.name)} · ${c.cardsDone ? esc(cardsWord(c.cardsDone)) : 'بأول كارت'}</span></span></span>
    <b class="tnum">${period === 'month' ? `${c.monthCups} ختم` : `${c.totalStamps} ختم`}</b></li>`).join('')
    : '<li class="muted">بعد ماكو أختام بهذي الفترة.</li>';
}
$('#lbPeriod').addEventListener('change', loadBoard);

const winnersHtml = (list) => `<div class="winners">${list.map((w) => `<div class="row between who2" style="border:1px solid var(--line);border-radius:12px;padding:8px 10px">
  <span class="who2">${staffAvatar(w, 36)}<span><b>${esc(w.name || w.code)}</b><br><span class="muted num" style="font-size:13px">${esc(w.phone || 'بدون رقم')}</span></span></span>
  ${w.link ? `<a class="btn small wa" href="${esc(w.link)}" target="_blank" rel="noopener">💬 واتساب</a>` : ''}</div>`).join('')}</div>`;

async function loadDraws() {
  const r = await api('/admin/draws');
  $('#draws').innerHTML = r.draws.length ? r.draws.map((d) => `<li style="display:block">
    <div class="row between"><b>${esc(d.title || 'سحب')}</b><span class="muted" style="font-size:13px">${esc(fmtDate(d.at))} · من ${esc(customersN(d.pool))}${d.gift ? ' · 🎁' : ''}</span></div>
    <div class="muted" style="font-size:14px">${d.winners.map((w) => esc(w.name || w.code)).join('، ')}</div></li>`).join('')
    : '<li class="muted">بعد ما صار أي سحب.</li>';
}

$('#drawForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const segment = $('#dSeg').value; const winners = Number($('#dN').value); const gift = $('#dGift').checked;
  const n = data.segments[segment] ?? 0;
  if (!n) { toast('ماكو زبائن بهذا التصنيف', 'err'); return; }
  const ok = await confirmDialog('نسوي السحب؟', `السحب بين ${customersN(n)}، و${winners === 1 ? 'فائز واحد' : `${winners} فائزين`}${gift ? '، وينضاف كوب مجاني لكارت الفائز' : ''}.`, { ok: 'إي، اسحب', cancel: 'رجوع' });
  if (!ok) return;
  const btn = $('#drawBtn'); btn.disabled = true;
  try {
    const r = await api('/admin/draw', { method: 'POST', body: { segment, winners, gift, title: $('#dTitle').value.trim() } });
    $('#drawResult').innerHTML = `<div class="note gold"><b>🎉 الفائزين</b> (من ${esc(customersN(r.pool))})</div>${winnersHtml(r.winners)}`;
    confetti();
    loadDraws(); loadStats();
  } catch (err) { toast(err.message, 'err'); }
  btn.disabled = false;
});

// ---------- الإعدادات ----------
const sw = (k, label, v) => `<label class="switch"><span>${label}</span><input type="checkbox" name="${k}" ${v ? 'checked' : ''}></label>`;
const txt = (k, label, v, hint = '', attrs = '') => `<div class="field"><label for="f-${k}">${label}</label><input class="input" id="f-${k}" name="${k}" value="${esc(v)}" ${attrs}>${hint ? `<small>${hint}</small>` : ''}</div>`;
const area = (k, label, v, hint = '', rows = 72) => `<div class="field"><label for="f-${k}">${label}</label><textarea class="input" id="f-${k}" name="${k}" style="min-height:${rows}px">${esc(v)}</textarea>${hint ? `<small>${hint}</small>` : ''}</div>`;
const genderHint = 'الكلام بين [ ] يتبدل: [للولد|للبنت]. وتكدرون تستخدمون {name} و{left} و{reward} و{points}.';
// اسم طريقة النقاط لصاحب المحل (بصيغة الولد، وبدون الرموز)
const ruleLabel = (r, s) => r.label.replace(/\[([^|\]]*)\|[^\]]*\]/g, '$1').replace('{streak}', s.streak_visits).replace('{quiet}', `${s.quiet_from}:00 لـ ${s.quiet_to}:00`);
const presetRow = (p = { label: '', points: 20 }) => `<div class="presetrow"><input class="input" data-k="label" maxlength="40" value="${esc(p.label)}" aria-label="اسم الهدية" placeholder="مثل: 📸 ستوري وتاك لحسابنا"><input class="input tnum" data-k="points" type="number" min="1" max="1000" value="${p.points}" aria-label="كم نقطة"><button type="button" class="btn ghost small" data-rmpreset aria-label="احذف الهدية">✕</button></div>`;

function tiersEditor(tiers) {
  return tiers.map((t, i) => {
    const d = DEFAULT_TIERS[i];
    return `<div class="tierrow" data-tier="${i}">
      <div class="hd"><span style="font-size:22px">${d.emojiM}${d.emojiF !== d.emojiM ? ` ${d.emojiF}` : ''}</span>${esc(d.zhM)}${d.zhF !== d.zhM ? ` · ${esc(d.zhF)}` : ''} <span class="muted" style="font-weight:400;font-size:13px">${i === 0 ? 'أول كارت' : ''}</span></div>
      <div class="three">
        <input class="input" data-k="m" value="${esc(t.m)}" aria-label="الاسم للولد" placeholder="للولد">
        <input class="input" data-k="f" value="${esc(t.f)}" aria-label="الاسم للبنت" placeholder="للبنت">
        <input class="input tnum" data-k="min" type="number" min="0" max="500" value="${t.min}" ${i === 0 ? 'disabled' : ''} aria-label="من كم كارت مكتمل" title="من كم كارت مكتمل">
      </div>
      <textarea class="input" data-k="perks" style="min-height:62px" aria-label="المميزات، كل سطر ميزة">${esc((t.perks || []).join('\n'))}</textarea>
    </div>`;
  }).join('');
}

async function loadSettings() {
  const { settings: s } = await api('/admin/settings');
  const hours = Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${Number(s.send_hour) === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
  const per = Array.from({ length: 10 }, (_, i) => i + 3).map((n) => `<option ${Number(s.stamps_per_reward) === n ? 'selected' : ''}>${n}</option>`).join('');
  const lines = (k) => (Array.isArray(s[k]) ? s[k] : []).join('\n');
  const pv = s.points_values || {};
  const hourOpts = (v) => Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${Number(v) === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
  const pointsRows = POINT_RULES.filter((r) => r.key !== 'gift').map((r) => `<div class="pvrow"><label for="pv-${r.key}"><span aria-hidden="true">${r.emoji}</span> ${esc(ruleLabel(r, s))}${r.once ? ' <small class="muted">(مرة وحدة)</small>' : ''}</label>
    <input class="input tnum" id="pv-${r.key}" data-pv="${r.key}" type="number" min="0" max="1000" inputmode="numeric" value="${Number(pv[r.key]) || 0}"></div>`).join('');
  $('#settingsForm').innerHTML = `
    <div class="grid2">
      <div class="stack">
        <div class="card stack"><h3>☕ البرنامج</h3>
          ${txt('program_name', 'اسم الكارت', s.program_name)}
          ${txt('reward_name', 'شنو الهدية؟', s.reward_name, 'مثل: كوب مجاني من [اختيارك|اختيارچ]')}
          <div class="field"><label for="f-per">كم ختم وبعدها الكوب المجاني؟</label><select class="input" id="f-per" name="stamps_per_reward">${per}</select>
            <small>حالياً ${s.stamps_per_reward} أختام، والكوب اللي بعدها مجاني. إذا تغيّر، الأختام الموجودة تبقى مثل ما هي.</small></div>
        </div>
        <div class="card stack"><h3>🏅 الرتب ومميزاتها</h3>
          <small class="muted">لكل رتبة: الاسم للولد، الاسم للبنت، ومن كم كارت مكتمل تبدي. وتحتها المميزات (كل سطر ميزة). ${genderHint}</small>
          <div class="stack" id="tiersBox">${tiersEditor(s.tiers)}</div>
          ${sw('rankup_gift', 'كوب هدية لما يوصل الزبون لرتبة 💚 يشم وفوك', s.rankup_gift)}
          ${sw('emperor_monthly', 'كوب مجاني كل شهر لرتبة 👑 الإمبراطور', s.emperor_monthly)}
          ${sw('leaderboard_public', 'الزبائن يشوفون لوحة الأوفياء (الاسم الأول بس)', s.leaderboard_public)}
          <button type="button" class="btn ghost small" id="resetTiers">رجوع للرتب الأصلية</button>
        </div>
        <div class="card stack"><h3>⏳ مدة الهدايا</h3>
          <small class="muted">كل كوب هدية يبقى صالح هالعدد من الأيام (من يوم ما ينضاف)، وبعدها ينشال من الكارت لوحده. الزبون والكاشير يشوفون آخر يوم. كوب الأختام اللي يجمعه الزبون ما إله مدة. ومدة هدية الميلاد بقسم يوم الميلاد.</small>
          <div class="two">${txt('gift_days_rankup', '🎊 كوب الترقية (يوم)', s.gift_days_rankup, '', 'type="number" min="1" max="90" inputmode="numeric"')}${txt('gift_days_monthly', '👑 هدية الإمبراطور الشهرية (يوم)', s.gift_days_monthly, '', 'type="number" min="1" max="90" inputmode="numeric"')}</div>
          <div class="two">${txt('gift_days_owner', '🎁 هدية منكم لزبون (يوم)', s.gift_days_owner, '', 'type="number" min="1" max="90" inputmode="numeric"')}${txt('gift_days_draw', '🎉 جائزة السحب (يوم)', s.gift_days_draw, '', 'type="number" min="1" max="90" inputmode="numeric"')}</div>
          ${sw('gift_lastday_enabled', 'تذكير للزبون باليوم الأخير: «اليوم آخر يوم لهديتك»', s.gift_lastday_enabled)}
        </div>
        <div class="card stack"><h3>🧑‍🍳 الكاشير والموظفين</h3>
          ${sw('require_order_no', 'رقم الطلب إجباري على الكاشير قبل الختم والصرف 🧾', s.require_order_no)}
          ${sw('require_perms', 'الحساب يشتغل بس بعد تفعيل الإشعارات والموقع (الكاشير ما يكدر يختم قبلها) 🔔📍', s.require_perms !== false)}
          ${sw('legacy_cashier_enabled', 'رمز الكاشير المشترك القديم يبقى شغال (اطفوه بعد ما تعطون كل موظف رمزه)', s.legacy_cashier_enabled)}
          <div class="two">${txt('staff_cup_discount', 'خصم كوب الموظف %', s.staff_cup_discount, '', 'type="number" min="5" max="100" inputmode="numeric"')}${txt('staff_cup_per_day', 'كم كوب باليوم؟', s.staff_cup_per_day, '', 'type="number" min="1" max="5" inputmode="numeric"')}</div>
          <small class="muted">كوب الموظف للي تحددونهم من «الزبائن ← إدارة ← موظف». رمز كل موظف تسوونه من تبويب «👥 الفريق والمراجعة».</small>
        </div>
        <div class="card stack"><h3>📬 رضا الزبائن والتحديثات</h3>
          ${sw('survey_enabled', 'نسأل الزبون كل فترة عن رضاه وشنو نضيف (الجواب يوصلكم بس)', s.survey_enabled)}
          ${txt('survey_every_days', 'كل كم يوم نسأله؟', s.survey_every_days, '', 'type="number" min="7" max="180" inputmode="numeric"')}
          <p class="muted" style="margin:0">🌙 الجمعة ورمضان والأعياد والامتحانات صارت بتبويب <button type="button" class="linkbtn" data-goto="seasons">«المناسبات»</button>.</p>
          ${sw('announce_updates', '✨ إشعار «نزل تحديث جديد» للزبائن بعد كل تحديث', s.announce_updates)}
        </div>
        <div class="card stack"><h3>🎂 يوم الميلاد</h3>
          ${sw('birthday_enabled', 'إشعار تهنئة بيوم ميلاد الزبون', s.birthday_enabled)}
          ${area('birthday_texts_m', '👦 جمل التهنئة للولد (كل سطر جملة)', lines('birthday_texts_m'), 'كل زبون توصله جملة، وتتبدل كل سنة. لحد 40 جملة، وتكدرون تستخدمون {name}.', 130)}
          ${area('birthday_texts_f', '👧 جمل التهنئة للبنات (كل سطر جملة)', lines('birthday_texts_f'), '', 130)}
          <div class="field"><label for="f-bgt">🎁 هدية الميلاد (انتم تقررونها)</label>
            <select class="input" id="f-bgt" name="birthday_gift_type">${[['none', 'بدون هدية (تهنئة بس)'], ['cup', '☕ مشروب مجاني'], ['discount', '🏷️ خصم على الطلب (بنسبة تحددونها)'], ['custom', '🎁 هدية تكتبونها']]
              .map(([v, t]) => `<option value="${v}" ${s.birthday_gift_type === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
            <small>الهدية تطلع للزبون بكارته ويا آخر يوم إلها، والكاشير يأشّرها لما ينطيها.</small></div>
          <div data-gift="discount">${txt('birthday_discount', 'نسبة الخصم %', s.birthday_discount, '', 'type="number" min="5" max="100" inputmode="numeric"')}</div>
          <div data-gift="custom">${txt('birthday_gift_text', 'شنو الهدية؟', s.birthday_gift_text, 'مثل: قطعة حلو مجانية ويا المشروب', 'maxlength="80"')}</div>
          <div data-gift="cup discount custom">${txt('birthday_gift_days', 'الهدية صالحة كم يوم؟', s.birthday_gift_days, 'من يوم الميلاد. بعدها تنتهي لوحدها.', 'type="number" min="1" max="30" inputmode="numeric"')}</div>
          <div class="phrasenow"><b>مثال للإشعار:</b><div id="bdayPv" class="pv2" style="margin-top:6px"></div></div>
        </div>
      </div>
      <div class="stack">
        <div class="card stack"><h3>📍 لما يكون قريب من المحل</h3>
          ${sw('nearby_enabled', 'تذكير لما يقرب من CHA i ENJOY', s.nearby_enabled)}
          <div class="phrasenow"><b>الجملة اللي تطلع هسه:</b><div id="phraseNow" class="pv2" style="margin-top:6px"></div></div>
          ${area('nearby_phrases_m', '👦 جمل الولد (كل سطر جملة، تتبدل لوحدها)', lines('nearby_phrases_m'), 'لحد 40 جملة. وتكدرون تستخدمون {name}.', 130)}
          ${area('nearby_phrases_f', '👧 جمل البنات (كل سطر جملة)', lines('nearby_phrases_f'), 'كلام وإطراء خاص بالبنات. لحد 40 جملة.', 130)}
          ${txt('nearby_rotate_days', 'كل كم يوم تتبدل الجملة؟', s.nearby_rotate_days, '', 'type="number" min="1" max="30" inputmode="numeric"')}
          ${txt('nearby_radius_m', 'المسافة من باب المحل (متر)', nearRadius(s), 'التذكير يطلع لما يدخل الزبون ضمن هالمسافة. الافتراضي 50 متر (من 20 لحد 500).', 'type="number" min="20" max="500" inputmode="numeric"')}
          <div class="two">${txt('latitude', 'خط العرض', s.latitude, '', 'inputmode="decimal" dir="ltr"')}${txt('longitude', 'خط الطول', s.longitude, '', 'inputmode="decimal" dir="ltr"')}</div>
          <div class="nearbox stack">
            <button type="button" class="btn small ghost" id="nearTest">📍 افحص المسافة من هذا الموبايل</button>
            <div id="nearTestOut" role="status" aria-live="polite"></div>
          </div>
          <small class="muted">وين يطلع التذكير؟<br>
            • <b>كارت الويب</b>: لما يكون الكارت مفتوح، أو الزبون يفتحه وهو قريب، يطلع إشعار على موبايله (إذا فعّل الإشعارات) وجملة القرب على الكارت. المتصفح ما يسمح يتابع الموقع والكارت مسكّر.<br>
            • <b>Apple Wallet و Google Wallet</b>: يطلع على شاشة القفل والموبايل بالجيب، بس لازم تفعيلهم من تبويب <button type="button" class="linkbtn" data-goto="wallet">📲 المحافظ</button>، والموبايل هو اللي يقرر متى يطلّعه.</small>
        </div>
        <div class="card stack"><h3>🎯 قرّب على الكوب المجاني</h3>
          ${sw('nudge_enabled', 'تذكير للي باقيله ختم أو ختمين وغاب كم يوم', s.nudge_enabled)}
          ${txt('nudge_days', 'بعد كم يوم؟', s.nudge_days, '', 'type="number" min="2" max="30" inputmode="numeric"')}
          ${area('nudge_texts_m', '👦 جمل الولد (كل سطر جملة)', lines('nudge_texts_m'), `كل زبون توصله جملة مختلفة. ${genderHint}`, 110)}
          ${area('nudge_texts_f', '👧 جمل البنات (كل سطر جملة)', lines('nudge_texts_f'), '', 110)}
        </div>
        <div class="card stack"><h3>🥺 اشتقنالك</h3>
          ${sw('winback_enabled', 'رسالة للي غاب عنا', s.winback_enabled)}
          ${txt('winback_days', 'بعد كم يوم غياب؟', s.winback_days, 'تنرسل مرة وحدة لكل غيبة', 'type="number" min="3" max="90" inputmode="numeric"')}
          ${area('winback_texts_m', '👦 جمل الولد (كل سطر جملة)', lines('winback_texts_m'), `إشعار يوصل لموبايله وين ما يكون، وكل مرة جملة مختلفة. ${genderHint}`, 130)}
          ${area('winback_texts_f', '👧 جمل البنات (كل سطر جملة)', lines('winback_texts_f'), '', 130)}
        </div>
        <div class="card stack"><h3>⭐ النقاط</h3>
          ${sw('points_enabled', 'النقاط شغّالة (تعبّي الكوب الجاي، ولما يتعبى ينضاف ختم هدية)', s.points_enabled)}
          ${txt('points_per_stamp', 'كم نقطة = ختم هدية؟', s.points_per_stamp, '', 'type="number" min="20" max="1000" inputmode="numeric"')}
          <div class="field"><span class="lbl">كم نقطة لكل طريقة؟ <small class="muted">(0 = مطفية)</small></span><div class="pvlist">${pointsRows}</div></div>
          <div class="two"><div class="field"><label for="f-qf">ساعات الهدوء: من</label><select class="input" id="f-qf" name="quiet_from">${hourOpts(s.quiet_from)}</select></div>
            <div class="field"><label for="f-qt">لـ</label><select class="input" id="f-qt" name="quiet_to">${hourOpts(s.quiet_to)}</select></div></div>
          <div class="two">${txt('streak_visits', 'نقاط الحماس: كم زيارة؟', s.streak_visits, '', 'type="number" min="2" max="10" inputmode="numeric"')}${txt('streak_days', 'خلال كم يوم؟', s.streak_days, '', 'type="number" min="2" max="30" inputmode="numeric"')}</div>
          <div class="field"><span class="lbl">هدايا نقاط جاهزة للكاشير</span><div class="stack" id="presetsBox">${(s.points_presets || []).map(presetRow).join('')}</div>
            <button type="button" class="btn ghost small" id="addPreset" style="justify-self:start">+ هدية جديدة</button><small>الكاشير يضغطها بزر واحد (مثل ستوري وتاك لحسابنا). لحد 6.</small></div>
        </div>
        <div class="card stack"><h3>✍️ تقييم Google</h3>
          ${txt('review_url', 'رابط التقييم', s.review_url, '', 'dir="ltr" placeholder="https://g.page/r/…/review"')}
          <small class="muted">الزبون يكتب التقييم ويورّيه للكاشير، والكاشير يضيف نقاط التقييم (مرة وحدة). النقاط على التقييم نفسه مو على النجوم: Google تمنع الهدايا مقابل التقييمات، وممكن تمسح التقييمات أو تعاقب الصفحة. إذا تريدون تطفونها، خلّوا نقاط التقييم 0 والزر يبقى للتقييم بس.</small>
        </div>
        <div class="card stack"><h3>📲 واتساب المحل</h3>
          ${sw('wa_enabled', 'الرسائل تروح من واتساب المحل 0777 599 7700', s.wa_enabled)}
          ${sw('wa_welcome', 'رسالة ترحيب أول ما يسجل الزبون (ويا صورة بطاقته)', s.wa_welcome)}
          ${area('welcome_text', 'نص الترحيب', s.welcome_text, `${genderHint} و{gift} = سطر هدية الانضمام.`, 110)}
          <div id="welcomePv" class="pv2" aria-live="polite"></div>
          ${sw('wa_auto', 'الرسائل التلقائية (الميلاد، اشتقنالك، قرّب) توصل واتساب هم', s.wa_auto)}
          ${sw('wa_milestones', 'الكوب المجاني والرتبة الجديدة توصل واتساب ويا صورة البطاقة', s.wa_milestones)}
          ${txt('wa_min_days', 'أقل فترة بين رسالتين تسويقيتين لنفس الزبون (يوم)', s.wa_min_days, 'رسائل الترحيب والكوب المجاني ما تنحسب.', 'type="number" min="0" max="30" inputmode="numeric"')}
        </div>
        <div class="card stack"><h3>عام</h3>
          ${sw('referral_enabled', 'الزبون ياخذ ختم هدية لما صديقه يزورنا أول مرة', s.referral_enabled)}
          ${txt('ai_daily_limit', 'كم صورة تتحول للطابع الصيني باليوم؟', s.ai_daily_limit, 'لكل المحل. 0 يعني الميزة مطفية.', 'type="number" min="0" max="1000" inputmode="numeric"')}
          <div class="field"><label for="f-hour">ساعة إرسال الرسائل التلقائية (توقيت بغداد)</label><select class="input" id="f-hour" name="send_hour">${hours}</select><small>الأفضل بين 8 و10 بالليل.</small></div>
          ${txt('maps_url', 'رابط الموقع على Google Maps', s.maps_url, 'يطلع بالكارت تحت «موقعنا».', 'dir="ltr" placeholder="https://maps.app.goo.gl/…"')}
          <button type="button" class="btn ghost small" id="runAuto">تشغيل الرسائل التلقائية هسه</button>
        </div>
      </div>
    </div>
    <div class="savebar"><button class="btn block">💾 حفظ الإعدادات</button></div>`;
  showPhrase(s);
  showWelcomePv(s.welcome_text);
  syncGift(); showBdayPv();
}

// هدية الميلاد: تطلع بس الخانات اللي تخص نوع الهدية المختار
function syncGift() {
  const type = $('#f-bgt')?.value || 'none';
  for (const box of $$('[data-gift]')) box.hidden = !box.dataset.gift.split(' ').includes(type);
}
const todayYmd = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Baghdad', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
// مثال إشعار الميلاد بالصيغتين (أول جملة من كل قائمة ويا سطر الهدية)
let bdayTimer;
function showBdayPv() {
  clearTimeout(bdayTimer);
  bdayTimer = setTimeout(async () => {
    const box = $('#bdayPv'); const f = $('#settingsForm'); if (!box || !f) return;
    const val = (n) => f.elements[n]?.value ?? '';
    const first = (n) => val(n).split('\n').map((x) => x.trim()).find(Boolean) || '';
    const s = { birthday_gift_type: val('birthday_gift_type'), birthday_discount: val('birthday_discount'), birthday_gift_text: val('birthday_gift_text'), birthday_gift_days: val('birthday_gift_days') };
    const until = ymdPlus(todayYmd(), giftDays(s) - 1);
    const msgFor = (g) => birthdayMessage({ ...s, [`birthday_texts_${g}`]: [first(`birthday_texts_${g}`)].filter(Boolean) }, { id: 'pv', gender: g }, { year: 0, until });
    try {
      const [m, fm] = await Promise.all([msgFor('m'), msgFor('f')].map((text) => api('/admin/preview', { method: 'POST', body: { text } })));
      box.innerHTML = `<div class="b"><b>👦 للولد</b>${esc(m.m)}</div><div class="b"><b>👧 للبنت</b>${esc(fm.f)}</div>`;
    } catch { box.textContent = ''; }
  }, 250);
}
$('#settingsForm').addEventListener('input', (e) => {
  if (/^birthday_/.test(e.target.name || '')) { syncGift(); showBdayPv(); }
});

// معاينة رسالة الترحيب بالصيغتين
async function showWelcomePv(text) {
  const box = $('#welcomePv'); if (!box || !text) return;
  try {
    const r = await api('/admin/preview', { method: 'POST', body: { text: text.replace('{gift}', '') } });
    box.innerHTML = `<div class="b"><b>👦 للولد</b>${esc(r.m)}</div><div class="b"><b>👧 للبنت</b>${esc(r.f)}</div>`;
  } catch { box.textContent = ''; }
}

// الجملة الحالية: وحدة للولد ووحدة للبنات (كل وحدة من قائمتها)
async function showPhrase(s) {
  const box = $('#phraseNow'); if (!box) return;
  const now = Date.now();
  const tm = nearbyPhrase(s, now, 'm'); const tf = nearbyPhrase(s, now, 'f');
  if (!tm && !tf) { box.textContent = '—'; return; }
  try {
    const [m, f] = await Promise.all([tm, tf].map((text) => (text ? api('/admin/preview', { method: 'POST', body: { text } }) : null)));
    box.innerHTML = `<div class="b"><b>👦 للولد</b>${esc(m?.m || '—')}</div><div class="b"><b>👧 للبنت</b>${esc(f?.f || '—')}</div>`;
  } catch { box.textContent = `${tm} · ${tf}`; }
}

// فحص المسافة من موبايل صاحب المحل: يقيس بعده عن الإحداثيات المكتوبة، ويطلّع إشعار تجربة إذا هو ضمن المسافة
function nearTest(btn) {
  const out = $('#nearTestOut');
  const f = $('#settingsForm');
  const shop = { lat: Number(f.elements.latitude.value), lng: Number(f.elements.longitude.value) };
  const radius = nearRadius({ nearby_radius_m: f.elements.nearby_radius_m.value });
  if (!Number.isFinite(shop.lat) || !Number.isFinite(shop.lng) || (!shop.lat && !shop.lng)) { out.innerHTML = '<span class="no">اكتبوا إحداثيات المحل أول</span>'; return; }
  if (!('geolocation' in navigator)) { out.innerHTML = '<span class="no">هذا المتصفح ما يدعم الموقع</span>'; return; }
  btn.disabled = true; out.textContent = 'دا نقيس الموقع… (أول مرة يسألكم المتصفح)';
  navigator.geolocation.getCurrentPosition(async (pos) => {
    btn.disabled = false;
    const v = nearVerdict(pos.coords, shop, radius);
    const lines = [`المسافة عن المحل: <b class="tnum">${v.distance} م</b> · دقة الموقع: ±${v.accuracy} م`];
    if (v.accuracy > 60) lines.push('<span class="muted">الدقة ضعيفة. شغّلوا الموقع الدقيق (GPS) وجربوا برا المحل.</span>');
    if (!v.near) { lines.push(`<span class="no">✗ برا المسافة (${radius} م). ما يطلع تذكير هنا.</span>`); out.innerHTML = lines.join('<br>'); return; }
    lines.push(`<span class="ok">✓ ضمن ${radius} م: الزبون هنا يطلعله التذكير.</span>`);
    let note = '';
    try {
      const perm = 'Notification' in window ? (Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission) : 'unsupported';
      if (perm === 'granted' && 'serviceWorker' in navigator) {
        await navigator.serviceWorker.register('/sw.js');
        const reg = await navigator.serviceWorker.ready;
        const phrase = nearbyPhrase(Object.fromEntries(['nearby_phrases_m', 'nearby_phrases_f', 'nearby_rotate_days'].map((k) => [k, k === 'nearby_rotate_days' ? f.elements[k].value : f.elements[k].value.split('\n').map((x) => x.trim()).filter(Boolean)])), Date.now(), 'm');
        await reg.showNotification('📍 انت قريب من CHA i ENJOY (تجربة)', { body: phrase.replace(/\{name\}/g, '').trim() || 'مر علينا ☕', icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', lang: 'ar', dir: 'rtl', tag: 'nearby-test' });
        note = 'وصلكم إشعار تجربة على هذا الموبايل 🔔';
      } else note = 'الإشعارات مطفية بهذا المتصفح، فما طلع إشعار التجربة.';
    } catch { note = 'المتصفح ما سمح بإشعار التجربة.'; }
    lines.push(`<span class="muted">${note}</span>`);
    out.innerHTML = lines.join('<br>');
  }, (err) => {
    btn.disabled = false;
    out.innerHTML = `<span class="no">${err.code === 1 ? 'الموقع مرفوض بهذا المتصفح. اسمحوله من إعدادات الموقع وجربوا مرة ثانية.' : 'ما گدرنا نقيس الموقع. جربوا مرة ثانية برا المحل.'}</span>`;
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
}

function readTiers() {
  return $$('#tiersBox .tierrow').map((row, i) => ({
    m: $('[data-k=m]', row).value, f: $('[data-k=f]', row).value,
    min: i === 0 ? 0 : Number($('[data-k=min]', row).value),
    perks: $('[data-k=perks]', row).value.split('\n').map((x) => x.trim()).filter(Boolean),
  }));
}

$('#settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; const body = {};
  for (const el of f.elements) {
    if (!el.name) continue;
    el.removeAttribute('aria-invalid');
    body[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  }
  body.tiers = readTiers();
  if ($('[data-pv]', f)) body.points_values = Object.fromEntries($$('[data-pv]', f).map((el) => [el.dataset.pv, Number(el.value) || 0]));
  if ($('#presetsBox')) body.points_presets = $$('#presetsBox .presetrow').map((row) => ({ label: $('[data-k=label]', row).value, points: Number($('[data-k=points]', row).value) }));
  try {
    const r = await api('/admin/settings', { method: 'PUT', body });
    toast(r.walletRefresh ? 'انحفظت الإعدادات ✅ وكروت المحفظة دا تتحدث بالموقع والجمل الجديدة' : 'انحفظت الإعدادات ✅', 'ok');
    showPhrase(r.settings);
    showWelcomePv(r.settings.welcome_text);
    loadStats();
  } catch (err) {
    toast(err.body?.fields?.includes('tiers') ? 'الرتب لازم تصعد: كل رتبة تحتاج كروت أكثر من اللي قبلها' : err.message, 'err');
    for (const k of err.body?.fields || []) f.elements[k]?.setAttribute('aria-invalid', 'true');
  }
});
$('#settingsForm').addEventListener('click', async (e) => {
  if (e.target.id === 'resetTiers') {
    $('#tiersBox').innerHTML = tiersEditor(DEFAULT_TIERS);
    toast('رجعت الرتب الأصلية. اضغطوا حفظ حتى تثبت', '');
    return;
  }
  if (e.target.id === 'addPreset') {
    if ($$('#presetsBox .presetrow').length >= 6) { toast('لحد 6 هدايا', 'err'); return; }
    $('#presetsBox').insertAdjacentHTML('beforeend', presetRow()); $('#presetsBox .presetrow:last-child input')?.focus();
    return;
  }
  const rm = e.target.closest('[data-rmpreset]');
  if (rm) { rm.closest('.presetrow').replaceWith(); return; }
  if (e.target.id === 'nearTest') { nearTest(e.target); return; }
  if (e.target.id !== 'runAuto') return;
  try {
    const r = await api('/admin/automations/run', { method: 'POST' });
    const extra = [r.lastday?.audience ? `${r.lastday.audience} آخر يوم للهدية` : '', r.expired ? `هدايا خلص وقتها: ${r.expired} كارت` : ''].filter(Boolean);
    toast(`انرسلت: ${r.birthday.audience} عيد ميلاد · ${r.nudge.audience} قرّب · ${r.winback.audience} اشتقنالك${extra.length ? ` · ${extra.join(' · ')}` : ''}`, 'ok');
  } catch (err) { toast(err.message, 'err'); }
});

// ---------- 📲 المحافظ: تفعيل Apple Wallet و Google Wallet ----------
// كل شي من هنا: السيرفر يولّد طلب شهادة Apple ويحتفظ بالمفتاح، وانتم ترفعون الملفات اللي تنطيكم Apple و Google.
const PASS_ID = 'pass.com.chaienjoy.card';
let wallet = null;
let appleRenew = false;
const ext = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
const copyChip = (v) => `<span class="wcode"><code dir="ltr">${esc(v)}</code><button type="button" class="linkbtn" data-copy="${esc(v)}">نسخ</button></span>`;
const dayFmt = (iso) => (iso ? new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Baghdad' }).format(new Date(iso)) : '');
const GOOGLE_WHY = {
  permission: 'Google رفضت الطلب: الـ Service Account مو مضاف بحساب الـ Issuer، أو الـ Issuer ID مو مال نفس الحساب. سوّوا الخطوة 4 وتأكدوا من الرقم، وبعدين اضغطوا «افحص مرة ثانية».',
  issuer: 'Google ما لكت حساب Issuer بهذا الرقم. انسخوا الـ Issuer ID مرة ثانية من Google Pay & Wallet Console.',
  auth: 'Google ما قبلت المفتاح. نزّلوا مفتاح JSON جديد من Google Cloud وارفعوه.',
  token: 'ما گدرنا ناخذ إذن من Google: يا المفتاح انمسح، يا Google Wallet API مو مفعّل بمشروع Google Cloud (الخطوة 2).',
  http: 'Google ردّت بخطأ. جربوا بعد شوية، وإذا بقى، تأكدوا من الخطوات.',
};

async function loadWallet() {
  try { wallet = await api('/admin/wallet'); renderWallet(); } catch (err) { toast(err.message, 'err'); }
}

function renderWallet() {
  const w = wallet; if (!w) return;
  $('#tab-wallet').innerHTML = `
    ${w.https ? '' : '<div class="note wwarn">⚠️ رابط السيرفر مو https. المحافظ والإشعارات تحتاج رابط آمن (Railway ينطيه لوحده).</div>'}
    <div class="grid2">
      <section class="card stack" aria-labelledby="wAppleT">${appleBox(w.apple)}</section>
      <section class="card stack" aria-labelledby="wGoogleT">${googleBox(w.google)}</section>
    </div>
    <section class="card stack" aria-labelledby="wNearT">${nearBox(w)}</section>`;
}

function stateLine(on, text) {
  return `<span class="wstate ${on ? 'on' : ''}">${on ? '✓' : '✗'} ${text}</span>`;
}

function appleBox(a) {
  const head = `<h3 id="wAppleT">Apple Wallet <small class="muted">(آيفون)</small></h3>`;
  if (a.source === 'env') {
    return `${head}${stateLine(true, 'مفعّل من متغيرات Railway')}
      ${appleFacts(a)}<small class="muted">حتى تغيّرونه من هنا، شيلوا متغيرات APPLE_ من Railway أول.</small>`;
  }
  if (a.enabled && !appleRenew) {
    const soon = a.daysLeft != null && a.daysLeft < 45;
    return `${head}${stateLine(true, 'مفعّل')}
      ${appleFacts(a)}
      ${soon ? `<div class="note wwarn">⏳ الشهادة تخلص بعد ${a.daysLeft} يوم. جدّدوها قبل حتى ما توقف التحديثات.</div>` : ''}
      <p class="muted wsmall">جرّبوه: من آيفون افتحوا أي كارت واضغطوا «Add to Apple Wallet». الكارت يتحدث لوحده ويا كل ختم، ويطلع على شاشة القفل لما الزبون يقرب من المحل.</p>
      <div class="row wrapgap">
        <button type="button" class="btn small ghost" data-wact="renew">🔄 تجديد الشهادة</button>
        <button type="button" class="btn small ghost danger" data-wact="apple-off">إيقاف Apple Wallet</button>
      </div>`;
  }
  return `${head}${stateLine(false, appleRenew ? 'تجديد الشهادة' : 'مو مفعّل بعد')}
    <p class="muted wsmall">الكارت ينضاف لتطبيق Wallet بالآيفون، يتحدث لوحده ويا كل ختم، ويطلع على شاشة القفل لما الزبون يقرب من CHA i ENJOY. ما تحتاجون Mac: السيرفر يسوي طلب الشهادة ويحتفظ بالمفتاح.</p>
    <ol class="wsteps">
      ${appleRenew ? '' : `<li><b>حساب مطوّر Apple</b> (99$ بالسنة): سجّلوا من ${ext('https://developer.apple.com/programs/enroll/', 'developer.apple.com/programs/enroll')} بالـ Apple ID مالتكم. الموافقة تاخذ من يوم لكم يوم.
        <small>إذا رفض البطاقة، جرّبوا بطاقة Visa أو Mastercard دولية ثانية.</small></li>
      <li><b>Pass Type ID</b>: افتحوا ${ext('https://developer.apple.com/account/resources/identifiers/add/passTypeId', 'Identifiers ← Pass Type IDs')}، بالوصف اكتبوا «CHA i ENJOY Card»، وبالمعرّف: ${copyChip(PASS_ID)} وبعدين Continue ← Register.</li>`}
      <li><b>طلب الشهادة</b>: <button type="button" class="btn small" data-wact="csr">⬇️ نزّلوا طلب الشهادة (CSR)</button>
        <small>${a.csrPending ? `انسوى ${esc(relTime(a.csrAt))}. نفس الملف إذا نزلتوه مرة ثانية.` : 'ينزل ملف CHAiENJOY.certSigningRequest. المفتاح الخاص يبقى بالسيرفر وما يطلع.'}</small></li>
      <li><b>الشهادة من Apple</b>: افتحوا ${ext('https://developer.apple.com/account/resources/certificates/add', 'Certificates ← +')} واختاروا <b>Pass Type ID Certificate</b> ← Continue، اختاروا المعرّف ← Continue، ارفعوا ملف CHAiENJOY.certSigningRequest ← Continue ← <b>Download</b>. ينزل ملف <code dir="ltr">pass.cer</code>.</li>
      <li><b>ارفعوا pass.cer هنا</b>:
        <div class="field"><input class="input" type="file" id="wCertFile" accept=".cer,.crt,.pem,.p12,.der" aria-label="ملف الشهادة"></div>
        <details class="howto"><summary>عندكم ملف .p12 من Mac؟</summary>
          <div class="field" style="margin-top:6px"><label for="wP12Pass">كلمة سر ملف .p12</label><input class="input" type="password" id="wP12Pass" autocomplete="off" dir="ltr"></div></details>
        <div class="field" id="wWwdrBox" hidden><label for="wWwdrFile">شهادة Apple الوسيطة (WWDR)</label><input class="input" type="file" id="wWwdrFile" accept=".cer,.crt,.pem">
          <small>نزّلوها من ${ext('https://www.apple.com/certificateauthority/', 'apple.com/certificateauthority')}: «Worldwide Developer Relations - G4».</small></div>
        <button type="button" class="btn block" data-wact="cert" style="margin-top:8px">✓ تفعيل Apple Wallet</button></li>
    </ol>
    ${appleRenew ? '<button type="button" class="btn small ghost" data-wact="renew-cancel">رجوع</button>' : ''}
    <div id="wAppleOut" role="status" aria-live="polite"></div>`;
}

function appleFacts(a) {
  return `<dl class="wfacts">
    <div><dt>Pass Type ID</dt><dd dir="ltr">${esc(a.passTypeId || '—')}</dd></div>
    <div><dt>Team ID</dt><dd dir="ltr">${esc(a.teamId || '—')}</dd></div>
    ${a.validTo ? `<div><dt>الشهادة صالحة لحد</dt><dd>${esc(dayFmt(a.validTo))} <small class="muted">(باقي ${a.daysLeft} يوم)</small></dd></div>` : ''}
  </dl>`;
}

function googleTest(t) {
  if (!t) return '';
  if (t.ok) return `<p class="wsmall wgood">✓ آخر فحص نجح ${esc(relTime(t.at))}${t.created ? ' (انسوى كلاس الكارت)' : ''}</p>`;
  return `<div class="note wbad"><b>✗ الفحص ما نجح</b> ${esc(relTime(t.at))}<br>${esc(GOOGLE_WHY[t.code] || GOOGLE_WHY.http)}
    ${t.detail ? `<br><small dir="ltr" class="wdetail">${esc(t.status ? `${t.status} · ` : '')}${esc(t.detail)}</small>` : ''}</div>`;
}

// كم واحد ضغط الزر وكم واحد انحفظ الكارت بمحفظته فعلاً. إذا محد انحفظله: شنو يسوون بالترتيب
function googleSavesBox(g) {
  const s = g.saves; if (!s || !g.enabled) return '';
  const bad = s.last && !s.last.ok; const none = s.tried > 0 && !s.saved;
  return `<dl class="wfacts"><div><dt>ضغطوا الزر</dt><dd class="tnum">${s.tried}</dd></div><div><dt>انحفظ بالمحفظة</dt><dd class="tnum">${s.saved}</dd></div></dl>
    ${bad ? `<div class="note wbad"><b>✗ آخر محاولة حفظ ما نجحت</b> ${esc(relTime(s.last.at))}<br><small dir="ltr" class="wdetail">${esc(`${s.last.status || ''} ${s.last.detail || ''}`.trim())}</small></div>` : ''}
    ${none ? `<div class="note wwarn wsmall"><b>ولا كارت انحفظ لحد هسه.</b> بدون الحفظ ماكو تنبيه «قريب من المحل» بالأندرويد.
      <ol class="steps"><li>افتحوا ${ext('https://pay.google.com/business/console', 'Google Pay & Wallet Console')} ← <b>Google Wallet API</b> ← <b>Manage</b>.</li>
      <li>إذا مكتوب <b>demo mode</b>: الكارت ينضاف بس لحسابات Google اللي تكتبونها بـ <b>Set up test accounts</b>. اكتبوا إيميل موبايل التجربة هناك.</li>
      <li>حتى يشتغل لكل الزبائن اضغطوا <b>Request publishing access</b> وانتظروا الموافقة.</li></ol></div>` : ''}`;
}

function googleBox(g) {
  const head = '<h3 id="wGoogleT">Google Wallet <small class="muted">(أندرويد)</small></h3>';
  const facts = `<dl class="wfacts"><div><dt>Issuer ID</dt><dd dir="ltr">${esc(g.issuerId || '—')}</dd></div><div><dt>Service Account</dt><dd dir="ltr" class="wbreak">${esc(g.email || '—')}</dd></div></dl>`;
  if (g.source === 'env') {
    return `${head}${stateLine(true, 'مفعّل من متغيرات Railway')}${facts}${googleTest(g.lastTest)}${googleSavesBox(g)}
      <button type="button" class="btn small ghost" data-wact="gtest">🔎 افحص الاتصال</button>`;
  }
  const pending = g.pending ? `<div class="stack"><b class="wsmall">آخر ملف رفعتوه (${esc(g.pending.issuerId)}):</b>${googleTest(g.pending.lastTest)}
      <button type="button" class="btn small" data-wact="gtest">🔎 افحص مرة ثانية</button></div>` : '';
  if (g.enabled) {
    return `${head}${stateLine(true, 'مفعّل')}${facts}${googleTest(g.lastTest)}${googleSavesBox(g)}${pending}
      <p class="muted wsmall">جرّبوه: من أندرويد افتحوا أي كارت واضغطوا «Add to Google Wallet». قبل موافقة Google على النشر، الكارت يطلع بكلمة TEST ONLY.</p>
      <div class="row wrapgap">
        ${g.pending ? '' : '<button type="button" class="btn small ghost" data-wact="gtest">🔎 افحص الاتصال</button>'}
        <button type="button" class="btn small ghost danger" data-wact="google-off">إيقاف Google Wallet</button>
      </div>
      <details class="howto"><summary>تغيير المفتاح أو الحساب</summary>${googleForm()}</details>`;
  }
  return `${head}${stateLine(false, 'مو مفعّل بعد')}
    <p class="muted wsmall">نفس الكارت لموبايلات الأندرويد: ينحفظ بتطبيق Google Wallet، يتحدث ويا كل ختم، و Google يطلّع تذكير لما الزبون يكون يم المحل.</p>
    <div class="note wwarn wsmall">توفر Google Wallet بالعراق مو مؤكد. قبل كلشي، جرّبوا تنزلون تطبيق <b>Google Wallet</b> من Play Store بموبايل أندرويد بالعراق. إذا ما نزل أو گال «مو متوفر ببلدك»، الزبائن يبقون على كارت الويب.</div>
    ${pending}
    <ol class="wsteps">
      <li><b>حساب Issuer</b>: افتحوا ${ext('https://pay.google.com/business/console', 'Google Pay & Wallet Console')} بحساب Google مال المحل، ادخلوا <b>Google Wallet API</b> وكمّلوا معلومات المحل. انسخوا الـ <b>Issuer ID</b> (رقم طويل).</li>
      <li><b>مشروع Google Cloud</b>: سوّوا ${ext('https://console.cloud.google.com/projectcreate', 'مشروع جديد')} (مثلاً chaienjoy-wallet)، وبعدين ${ext('https://console.cloud.google.com/apis/library/walletobjects.googleapis.com', 'فعّلوا Google Wallet API')} بزر Enable.</li>
      <li><b>Service Account</b>: من ${ext('https://console.cloud.google.com/iam-admin/serviceaccounts/create', 'Service Accounts ← Create')} سوّوا واحد باسم chaienjoy-wallet ← Done. افتحوه ← <b>Keys</b> ← Add key ← Create new key ← <b>JSON</b>. ينزل ملف ‎.json.</li>
      <li><b>اربطوه بالـ Issuer</b>: ارجعوا لـ Google Pay & Wallet Console ← <b>Users</b> ← Invite a user، الصقوا إيميل الـ Service Account (ينتهي بـ iam.gserviceaccount.com) واختاروا <b>Developer</b>.</li>
      <li><b>ارفعوهم هنا</b>:${googleForm()}</li>
      <li><b>النشر لكل الزبائن</b>: بعد ما تجربون الكارت بموبايلكم، اطلبوا <b>Request publishing access</b> من نفس الـ Console. قبل الموافقة، الكارت يطلع بكلمة TEST ONLY.</li>
    </ol>`;
}

function googleForm() {
  return `<div class="stack" style="margin-top:8px">
    <div class="field"><label for="wIssuer">Issuer ID</label><input class="input tnum" id="wIssuer" inputmode="numeric" dir="ltr" autocomplete="off" placeholder="3388000000022…"></div>
    <div class="field"><label for="wKeyFile">ملف مفتاح الـ Service Account (‎.json)</label><input class="input" type="file" id="wKeyFile" accept=".json,application/json"></div>
    <button type="button" class="btn block" data-wact="google">✓ تفعيل وفحص Google Wallet</button>
    <div id="wGoogleOut" role="status" aria-live="polite"></div></div>`;
}

function nearBox(w) {
  const s = data?.stats || {};
  const row = (icon, title, on, okText, offText, how) => `<li><span class="wn-i" aria-hidden="true">${icon}</span>
    <div><b>${title}</b> ${stateLine(on, on ? okText : offText)}<small>${how}</small></div></li>`;
  return `<h3 id="wNearT">📍 تذكير القرب من المحل: منو يوصله ومتى</h3>
    <ul class="wnear">
      ${row('📱', 'آيفون ويا Apple Wallet', w.apple.enabled, `شغّال · ${s.withWallet ?? 0} كارت`, 'يحتاج تفعيل Apple Wallet',
        'يطلع على شاشة القفل والموبايل بالجيب لما يقرب من باب المحل. iOS هو اللي يقرر المسافة (تقريباً لحد 100 متر) والوقت، فمرات يتأخر شوية. الزبون لازم يكون مفعّل الموقع لتطبيق Wallet.')}
      ${row('🤖', 'أندرويد ويا Google Wallet', w.google.enabled, `شغّال · ${s.withGoogle ?? 0} كارت`, 'يحتاج تفعيل Google Wallet',
        'Google يطلّع إشعار لما الزبون يكون يم المحل ويبقى شوية. Google يقرر المسافة والنص، والزبون لازم يكون مفعّل الإشعارات والموقع لـ Google Wallet.')}
      ${row('🌐', 'كارت الويب (كل الموبايلات)', true, `شغّال · ${s.withPush ?? 0} مفعّلين الإشعارات`, '',
        'يطلع إشعار وجملة القرب بس لما يكون الكارت مفتوح، أو يفتحه وهو قريب. المتصفح ما يسمح يتابع الموقع والكارت مسكّر.')}
    </ul>
    <small class="muted">الجملة اللي تطلع، والمسافة، وموقع المحل تتغير من ${'<button type="button" class="linkbtn" data-goto="settings">الإعدادات ← 📍 لما يكون قريب من المحل</button>'}. وأي تغيير يوصل لكل الكروت بالمحافظ لوحده.</small>`;
}

const fileB64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''));
  r.onerror = () => reject(new Error('ما گدرنا نقرأ الملف'));
  r.readAsDataURL(file);
});

$('#tab-wallet').addEventListener('click', async (e) => {
  const cp = e.target.closest('[data-copy]');
  if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy); toast('انسخ ✓', 'ok'); } catch { toast(cp.dataset.copy); } return; }
  const b = e.target.closest('[data-wact]'); if (!b) return;
  const act = b.dataset.wact;
  if (act === 'renew' || act === 'renew-cancel') { appleRenew = act === 'renew'; renderWallet(); return; }
  b.disabled = true;
  try {
    if (act === 'csr') {
      const r = await api('/admin/wallet/apple/csr', { method: 'POST', body: { fresh: appleRenew && !wallet.apple.csrPending } });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([r.csr], { type: 'application/pkcs10' }));
      a.download = r.filename; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      wallet = { ...wallet, apple: r.status.apple }; renderWallet();
      toast('نزل طلب الشهادة ✓ ارفعوه بموقع Apple', 'ok');
    } else if (act === 'cert') {
      const f = $('#wCertFile').files[0];
      if (!f) { toast('اختاروا ملف pass.cer أول', 'err'); return; }
      const wf = $('#wWwdrFile')?.files[0];
      const out = $('#wAppleOut'); out.textContent = '⏳ دا نتأكد من الشهادة ونجرب نوقّع كارت…';
      try {
        wallet = await api('/admin/wallet/apple/cert', { method: 'POST', body: { file: await fileB64(f), password: $('#wP12Pass')?.value || '', wwdr: wf ? await fileB64(wf) : undefined } });
        appleRenew = false; renderWallet(); confetti();
        toast('🎉 Apple Wallet صار مفعّل', 'ok');
      } catch (err) {
        out.innerHTML = `<div class="note wbad">${esc(err.message)}</div>`;
        if (err.body?.error === 'wwdr_needed' || err.body?.error === 'wwdr_mismatch') $('#wWwdrBox').hidden = false;
        if (err.body?.error === 'p12_password') $('#wP12Pass')?.closest('details')?.setAttribute('open', '');
      }
    } else if (act === 'google') {
      const issuerId = $('#wIssuer').value.trim(); const f = $('#wKeyFile').files[0];
      if (!issuerId) { toast('اكتبوا الـ Issuer ID', 'err'); $('#wIssuer').focus(); return; }
      if (!f) { toast('اختاروا ملف المفتاح (.json)', 'err'); return; }
      const out = $('#wGoogleOut'); out.textContent = '⏳ دا نفحص الاتصال ويا Google…';
      try {
        const before = wallet.google.enabled;
        wallet = await api('/admin/wallet/google', { method: 'POST', body: { issuerId, keyJson: await f.text() } });
        renderWallet();
        if (wallet.google.pending) toast('انحفظ، بس فحص Google ما نجح. شوفوا السبب تحت', 'err');
        else { if (!before) confetti(); toast('🎉 Google Wallet صار مفعّل', 'ok'); }
      } catch (err) { out.innerHTML = `<div class="note wbad">${esc(err.message)}</div>`; }
    } else if (act === 'gtest') {
      wallet = await api('/admin/wallet/google/test', { method: 'POST' });
      renderWallet();
      toast(wallet.google.enabled && !wallet.google.pending ? '✓ الاتصال ويا Google شغّال' : 'الفحص ما نجح. شوفوا السبب', wallet.google.enabled && !wallet.google.pending ? 'ok' : 'err');
    } else if (act === 'apple-off' || act === 'google-off') {
      const apple = act === 'apple-off';
      if (!await confirmDialog(apple ? 'إيقاف Apple Wallet؟' : 'إيقاف Google Wallet؟', 'الكروت اللي انضافت تبقى عند الزبائن بس ما تتحدث، والزر يختفي من الكروت. تكدرون تفعّلونه مرة ثانية.', { ok: 'إيقاف' })) return;
      wallet = await api(apple ? '/admin/wallet/apple' : '/admin/wallet/google', { method: 'DELETE' });
      renderWallet(); toast('انوقف', 'ok');
    }
  } catch (err) { toast(err.message, 'err'); } finally { if (b.isConnected) b.disabled = false; }
});

$('#logout').addEventListener('click', logout);
$('#mine').addEventListener('click', myAccount);

mountMaker('#main');
await ensureRole('owner', { title: 'لوحة المالك', hint: 'رمز صاحب المحل' });
$('#main').hidden = false;
api('/brand').then((b) => { $('#prog').textContent = b.programName; $('#pvTitle').textContent = b.programName; }).catch(() => {});
api('/staff/orders/count').then((r) => { $('#ordersLink').hidden = !r.ready; }).catch(() => {});
await loadStats();

// ---------- 👥 الفريق والمراجعة ----------
const ROLE_NAME = { manager: 'مسؤول المحل', cashier: 'موظف' };
const AUDIT_NAME = { face_on: '🙂 سجّل بصمة وجهه', face_off: '🙂 انحذفت بصمة وجه', phone_on: '📱 سمح لموبايل محل', phone_off: '📱 شال موبايل محل', rename: '✏️ تغيير اسم', photo_removed: '🗑 حذف صورة', delete: '🚫 حذف حساب', staff_on: '🧑‍🍳 صار موظف', staff_off: '🧑‍🍳 انشال من الموظفين', gift_stamps: '🎁 أختام هدية', story_points: '📸 نقاط ستوري', direct_message: '🔔 رسالة خاصة', delivery_gift: '🛵 توصيل هدية', transfer_account: '💳 حساب التحويل', item_off: '⏸ صنف غير متوفر', item_on: '▶️ صنف رجع متوفر', order_edit: '✏️ تعديل طلب' };
let teamBusy = false;
async function loadTeam() {
  const el = $('#tab-team');
  if (teamBusy) return; teamBusy = true;
  try {
    const f = window.__teamFilter || { type: 'all', staff: '', from: '', to: '', q: '' };
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    const [st, rv] = await Promise.all([api('/admin/staff'), api(`/admin/review?${qs}`)]);
    const staffOpts = `<option value="">كل الموظفين</option>${st.staff.map((m) => `<option value="${m.id}" ${String(f.staff) === String(m.id) ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}`;
    const typeOpts = Object.entries({ all: 'كل العمليات', stamp: 'ختم', redeem: 'كوب مجاني', staff_cup: 'كوب موظف', bday_used: 'هدية ميلاد', bonus: 'ختم/كوب هدية', points: 'نقاط' })
      .map(([k, v]) => `<option value="${k}" ${f.type === k ? 'selected' : ''}>${v}</option>`).join('');
    el.innerHTML = `
      <div class="card stack">
        <div class="between"><h3>👥 فريق الكاشير</h3><span class="muted">${st.staff.length} من ${st.max}</span></div>
        <p class="muted" style="margin:0">لكل شخص رمز سري خاص. الموظف يفتح الكاشير برمزه، وكل ختم ينسجل باسمه ورقم الطلب ووقته. وبعد ما يدخل برمزه يقدر يسجّل بصمة وجهه على موبايل المحل. الرمز ينعرض مرة وحدة بس، فانسخوه وسلّموه للشخص.</p>
        <div class="tablewrap"><table><thead><tr><th>الاسم</th><th>الدور</th><th>الرمز</th><th>آخر دخول</th><th></th></tr></thead><tbody>
          ${st.staff.map((m) => `<tr${m.active ? '' : ' style="opacity:.5"'}>
            <td><b>${esc(m.name)}</b>${m.active ? '' : ' <small class="muted">(موقوف)</small>'}</td>
            <td>${ROLE_NAME[m.role] || m.role}</td>
            <td>${m.hasPin ? '✅ محدد' : '<span class="muted">ماكو رمز</span>'}${m.face ? '<br><small class="muted">🙂 وجهه مسجّل</small>' : ''}</td>
            <td>${m.lastLoginAt ? esc(relTime(m.lastLoginAt)) : '<span class="muted">—</span>'}</td>
            <td><div class="row" style="gap:6px;flex-wrap:wrap">
              <button class="btn small ghost" data-spin="${m.id}" data-n="${esc(m.name)}">🔑 رمز</button>
              <button class="btn small ghost" data-sren="${m.id}" data-n="${esc(m.name)}">✏️ الاسم</button>
              ${m.face ? `<button class="btn small ghost" data-sface="${m.id}" data-n="${esc(m.name)}">🙂 احذف بصمة الوجه</button>` : ''}
              <button class="btn small ghost" data-sact="${m.id}" data-on="${m.active ? 1 : 0}">${m.active ? '⏸ إيقاف' : '▶️ تشغيل'}</button>
            </div></td></tr>`).join('')}
        </tbody></table></div>
        <div class="row">
          <button class="btn ghost" id="sGen">🎲 توليد رموز لكل الفريق</button>
          ${st.staff.length < st.max ? '<button class="btn ghost" id="sAdd">➕ إضافة موظف</button>' : ''}
        </div>
        <div id="sPins" class="stack"></div>
        <h3 style="margin-top:6px">📱 موبايلات المحل</h3>
        <p class="muted" style="margin:0">بصمة الوجه تشتغل على هذي الموبايلات بس. حتى تسمحون لموبايل: ادخلوا منه برمزكم، واضغطوا «شغّل بصمة الوجه هنا».</p>
        ${st.phones.length ? `<div class="tablewrap"><table><tbody>${st.phones.map((p) => `<tr><td><b>${esc(p.name)}</b>${p.here ? ' <small class="muted">(هذا الموبايل)</small>' : ''}</td><td><small class="muted">سمح له ${esc(p.by)}، ${esc(relTime(p.at))}</small></td><td><button class="btn small ghost" data-sphone="${esc(p.id)}" data-n="${esc(p.name)}">شيله</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">ماكو موبايل بعد.</p>'}
        ${st.legacyCashier ? '<p class="muted" style="margin:0">⚠️ رمز الكاشير المشترك القديم بعده شغال. بعد ما تسلّمون كل واحد رمزه، اطفوه من «الإعدادات ← الكاشير والموظفين».</p>' : ''}
      </div>

      <div class="card stack">
        <h3>📋 مراجعة الأختام والأكواب المجانية</h3>
        <div class="two">
          <div class="field"><label>النوع</label><select class="input" id="rvType">${typeOpts}</select></div>
          <div class="field"><label>الموظف</label><select class="input" id="rvStaff">${staffOpts}</select></div>
        </div>
        <div class="two">
          <div class="field"><label>من تاريخ</label><input class="input" type="date" id="rvFrom" value="${esc(f.from)}"></div>
          <div class="field"><label>لحد تاريخ</label><input class="input" type="date" id="rvTo" value="${esc(f.to)}"></div>
        </div>
        <div class="field"><label>رقم الطلب</label><input class="input tnum" id="rvQ" value="${esc(f.q)}" placeholder="دوروا برقم الطلب" inputmode="numeric"></div>
        <div class="tablewrap"><table><thead><tr><th>العملية</th><th>الزبون</th><th>الطلب</th><th>الموظف</th><th>الوقت</th></tr></thead><tbody>
          ${rv.list.length ? rv.list.map((r) => `<tr>
            <td>${esc(r.typeName)}${r.type === 'stamp' && r.amount > 1 ? ` ×${r.amount}` : ''}${r.note ? `<br><small class="muted">${esc(r.note)}</small>` : ''}</td>
            <td>${esc(r.name || '—')}<br><small class="muted num">${esc(r.code)}</small></td>
            <td class="tnum">${r.orderNo ? esc(r.orderNo) : '<span class="muted">—</span>'}</td>
            <td>${esc(r.by)}</td>
            <td class="tnum" style="white-space:nowrap">${esc(fmtDateTime(r.at))}</td></tr>`).join('') : '<tr><td colspan="5" class="muted" style="text-align:center;padding:18px">ماكو عمليات بهذا الفلتر</td></tr>'}
        </tbody></table></div>
      </div>

      <div class="card stack">
        <h3>📊 شغل كل موظف (اليوم / 7 أيام)</h3>
        <div class="tablewrap"><table><thead><tr><th>الموظف</th><th>أختام اليوم</th><th>أكواب اليوم</th><th>أختام الأسبوع</th><th>أكواب الأسبوع</th><th>بدون رقم طلب</th></tr></thead><tbody>
          ${rv.team.length ? rv.team.map((t) => `<tr><td><b>${esc(t.name)}</b></td><td class="tnum">${t.today.stamp}</td><td class="tnum">${t.today.redeem + t.today.staff_cup}</td><td class="tnum">${t.week.stamp}</td><td class="tnum">${t.week.redeem + t.week.staff_cup}</td><td class="tnum">${t.noOrder ? `<b style="color:var(--danger,#b3261e)">${t.noOrder}</b>` : '0'}</td></tr>`).join('') : '<tr><td colspan="6" class="muted" style="text-align:center;padding:18px">ماكو نشاط هذا الأسبوع</td></tr>'}
        </tbody></table></div>
      </div>

      <div class="card stack">
        <h3>💬 رأي الزبائن${rv.surveys.count ? ` · ${rv.surveys.count} جواب${rv.surveys.average ? ` · المعدل ${rv.surveys.average} ⭐` : ''}` : ''}</h3>
        ${rv.surveys.last.length ? rv.surveys.last.map((s) => `<div class="msg"><b>${'⭐'.repeat(s.rating)}</b> <small class="muted">${esc(s.name || '')} · ${esc(relTime(s.at))}</small>${s.liked ? `<div>👍 ${esc(s.liked)}</div>` : ''}${s.suggestion ? `<div>💡 ${esc(s.suggestion)}</div>` : ''}</div>`).join('') : '<p class="muted" style="margin:0">لحد هسه ماكو أجوبة. الزبون ينسأل كل فترة تحددونها من الإعدادات.</p>'}
      </div>

      <div class="card stack">
        <h3>🧾 سجل تغييرات صاحب المحل</h3>
        ${rv.audit.length ? `<div class="tablewrap"><table><tbody>${rv.audit.map((a) => `<tr><td class="tnum">${esc(fmtDateTime(a.at))}</td><td>${esc(AUDIT_NAME[a.action] || a.action)}</td><td class="num">${esc(a.code || '')}</td><td>${esc(a.detail || '')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">ماكو تغييرات بعد.</p>'}
      </div>`;
  } catch (err) { el.innerHTML = `<div class="card"><p>${esc(err.message)}</p></div>`; }
  finally { teamBusy = false; }
}
function teamFilterRead() {
  window.__teamFilter = { type: $('#rvType').value, staff: $('#rvStaff').value, from: $('#rvFrom').value, to: $('#rvTo').value, q: $('#rvQ').value.trim() };
  loadTeam();
}
let teamQ;
$('#tab-team').addEventListener('change', (e) => { if (e.target.closest('#rvType,#rvStaff,#rvFrom,#rvTo')) teamFilterRead(); });
$('#tab-team').addEventListener('input', (e) => { if (e.target.id === 'rvQ') { clearTimeout(teamQ); teamQ = setTimeout(teamFilterRead, 400); } });
const showPins = (box, pins) => {
  box.innerHTML = `<div class="card" style="background:var(--cream-2,#fff3de)"><b>🔑 الرموز الجديدة (تنعرض مرة وحدة بس، انسخوها هسه):</b>
    <ul style="margin:8px 0 0;padding-inline-start:18px">${pins.map((p) => `<li><b>${esc(p.name)}</b> ← <span class="tnum" style="font-size:20px;letter-spacing:2px"><b>${esc(p.pin)}</b></span></li>`).join('')}</ul></div>`;
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};
$('#tab-team').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  try {
    if (b.id === 'sGen') {
      const ok = await confirmDialog('توليد رموز للكل', 'نسوي رمز جديد لكل واحد من الفريق، والرموز القديمة تتغير. تكملون؟', { ok: 'إي، ولّد', cancel: 'لا' });
      if (!ok) return;
      const r = await api('/admin/staff/pins/generate', { method: 'POST', body: {} });
      await loadTeam(); showPins($('#sPins'), r.pins);
    } else if (b.id === 'sAdd') {
      const f = await formDialog('➕ إضافة موظف', `<div class="field"><label for="nsN">الاسم</label><input class="input" id="nsN" name="name" maxlength="30" required></div>`, 'أضف');
      if (!f) return;
      await api('/admin/staff', { method: 'POST', body: { name: f.name, role: 'cashier' } }); toast('انضاف ✅ سوّوله رمز من زر 🔑', 'ok'); loadTeam();
    } else if (b.dataset.spin) {
      const f = await formDialog(`🔑 رمز ${b.dataset.n}`, `<div class="field"><label for="spP">رمز من 4 إلى 8 أرقام (اتركوه فاضي نسوّي رمز عشوائي)</label><input class="input tnum" id="spP" name="pin" inputmode="numeric" pattern="[0-9]{4,8}" maxlength="8" autocomplete="off"></div>`, 'احفظ الرمز');
      if (!f) return;
      const r = await api(`/admin/staff/${b.dataset.spin}/pin`, { method: 'POST', body: { pin: f.pin } });
      await loadTeam(); showPins($('#sPins'), [{ name: r.member.name, pin: r.pin }]);
    } else if (b.dataset.sren) {
      const f = await formDialog(`✏️ اسم ${b.dataset.n}`, `<div class="field"><label for="srN">الاسم</label><input class="input" id="srN" name="name" maxlength="30" value="${esc(b.dataset.n)}" required></div>`, 'احفظ');
      if (!f) return;
      await api(`/admin/staff/${b.dataset.sren}`, { method: 'PATCH', body: { name: f.name } }); toast('تغيّر الاسم', 'ok'); loadTeam();
    } else if (b.dataset.sface) {
      const ok = await confirmDialog(`بصمة وجه ${b.dataset.n}`, 'نحذف قياسات وجهه من السيرفر، ويرجع يدخل برمزه. يقدر يسجّل وجهه من جديد بأي وقت.', { ok: 'احذفها', cancel: 'لا' });
      if (!ok) return;
      await api(`/admin/staff/${b.dataset.sface}/face`, { method: 'DELETE' }); toast('انحذفت', 'ok'); loadTeam();
    } else if (b.dataset.sphone) {
      const ok = await confirmDialog(`شيل ${b.dataset.n}`, 'بصمة الوجه ما تشتغل بعد على هذا الموبايل، والدخول منه يصير بالرمز. تقدرون تسمحون له مرة ثانية.', { ok: 'شيله', cancel: 'لا' });
      if (!ok) return;
      await api(`/staff/face/phones/${b.dataset.sphone}`, { method: 'DELETE' }); toast('انشال', 'ok'); loadTeam();
    } else if (b.dataset.sact) {
      const on = b.dataset.on === '1';
      await api(`/admin/staff/${b.dataset.sact}`, { method: 'PATCH', body: { active: !on } }); toast(on ? 'انوقف حسابه' : 'رجع شغّال', 'ok'); loadTeam();
    }
  } catch (err) { toast(err.message, 'err'); }
});

// ---------- ⚙️ إدارة حساب زبون (اسم، صورة، موظف، رسالة خاصة، حذف) ----------
async function manageCard(code) {
  let r;
  try { r = await api(`/admin/card/${code}`); } catch (err) { return toast(err.message, 'err'); }
  const c = r.card;
  const d = document.createElement('dialog');
  d.className = 'wide';
  const occ = (v) => `<option value="${v[0]}" ${c.occupation === v[0] ? 'selected' : ''}>${v[1]}</option>`;
  d.innerHTML = `<div class="stack">
    <div class="between"><h2 style="margin:0">⚙️ ${esc(c.name || 'بدون اسم')} <small class="muted num">${esc(c.code)}</small></h2><button class="btn small ghost" data-x>✕</button></div>
    <div class="row" style="align-items:flex-start;gap:12px">
      ${r.hasPhoto ? `<div class="stack" style="align-items:center"><img src="/api/admin/card/${esc(c.code)}/photo.jpg" alt="صورة الزبون" width="96" height="96" style="border-radius:16px;object-fit:cover;background:#eee"><button class="btn small ghost" data-rmphoto>🗑 حذف الصورة</button></div>` : `<div class="stack" style="align-items:center;width:110px">${figureHtml(c.avatar?.key || defaultChar(c.gender), c.avatar?.stage || c.tierIndex || 0, { h: 150 })}<span class="muted small" style="text-align:center">${esc(characterByKey(c.avatar?.key || defaultChar(c.gender))?.name || '')} · ماكو صورة شخصية</span></div>`}
      <div class="stack" style="flex:1;min-width:200px">
        <div class="field"><label>الاسم</label><input class="input" id="mgName" maxlength="40" value="${esc(c.name || '')}"></div>
        <div class="two">
          <div class="field"><label>الشغل</label><select class="input" id="mgOcc"><option value="">—</option>${[['student', 'طالب/ة 🎓'], ['employee', 'موظف/ة'], ['self', 'عمل حر'], ['other', 'غير ذلك']].map(occ).join('')}</select></div>
          <div class="field"><label>انستغرام</label><input class="input" id="mgIg" maxlength="30" dir="ltr" value="${esc(c.instagram || '')}" placeholder="بدون @"></div>
        </div>
        <label class="check"><input type="checkbox" id="mgStaff" ${c.isStaff ? 'checked' : ''}> 🧑‍🍳 هذا الشخص موظف (يستحق كوب الموظف بالسعر المخفّض)</label>
        <button class="btn" data-save>💾 احفظ التعديل</button>
      </div>
    </div>
    <hr>
    <div class="row" style="flex-wrap:wrap">
      <button class="btn ghost" data-gstamps>🎁 أختام هدية</button>
      <button class="btn ghost" data-msg>🔔 رسالة خاصة له</button>
      ${c.instagram ? '<button class="btn ghost" data-story>📸 ستوري حلو واحترافي (+5)</button>' : ''}
    </div>
    <hr>
    <details><summary style="color:var(--danger,#b3261e);cursor:pointer">🚫 حذف الحساب (مخالفة)</summary>
      <div class="stack" style="margin-top:8px">
        <small class="muted">يتحذف الكارت وكل نقاطه وأختامه وصورته ويصير ما يرجع. اكتبوا الكود <b class="num">${esc(c.code)}</b> للتأكيد.</small>
        <div class="two"><input class="input num" id="mgConfirm" placeholder="الكود" dir="ltr" autocomplete="off"><input class="input" id="mgWhy" maxlength="80" placeholder="السبب (يبقى بالسجل)"></div>
        <button class="btn" style="background:var(--danger,#b3261e)" data-del>حذف نهائي</button>
      </div></details>
  </div>`;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    try {
      if (b.hasAttribute('data-x')) return d.close();
      if (b.hasAttribute('data-save')) {
        await api(`/admin/card/${code}`, { method: 'PATCH', body: { name: $('#mgName', d).value, occupation: $('#mgOcc', d).value, instagram: $('#mgIg', d).value, isStaff: $('#mgStaff', d).checked } });
        toast('انحفظ ✅', 'ok'); d.close(); loadPeople();
      } else if (b.hasAttribute('data-rmphoto')) {
        if (!(await confirmDialog('حذف الصورة', 'نحذف الصورة الشخصية لهذا الزبون؟', { ok: 'إي، احذف', cancel: 'لا' }))) return;
        await api(`/admin/card/${code}/photo`, { method: 'DELETE' }); toast('انحذفت الصورة', 'ok'); d.close(); manageCard(code);
      } else if (b.hasAttribute('data-gstamps')) {
        const f = await formDialog('🎁 أختام هدية', `<div class="field"><label for="gsN">كم ختم؟</label><input class="input tnum" id="gsN" name="count" type="number" min="1" max="10" value="1" required inputmode="numeric"></div><div class="field"><label for="gsT">ملاحظة (تبقى بالسجل)</label><input class="input" id="gsT" name="note" maxlength="80" placeholder="مثلاً: تعويض عن طلب متأخر"></div>`, 'أضف');
        if (!f) return;
        const r2 = await api(`/admin/card/${code}/stamps`, { method: 'POST', body: { count: Number(f.count), note: f.note } });
        toast(`انضافت الأختام 🎁${r2.earned ? ' وتعبّى كوب مجاني' : ''}`, 'ok'); loadPeople();
      } else if (b.hasAttribute('data-msg')) {
        const f = await formDialog('🔔 رسالة خاصة', `<div class="field"><label for="pmT">النص (يوصله إشعار على كارته)</label><textarea class="input" id="pmT" name="text" maxlength="300" required placeholder="{name}، [وحشتنا|وحشتينا] 💛 [مر|مري] علينا"></textarea><small>${genderHint}</small></div>`, 'أرسل');
        if (!f) return;
        const r2 = await api(`/admin/card/${code}/notify`, { method: 'POST', body: { text: f.text } });
        toast(r2.delivered ? '🔔 وصله الإشعار' : 'ما كدرنا نوصله: ما فعّل الإشعارات', r2.delivered ? 'ok' : 'err');
      } else if (b.hasAttribute('data-story')) {
        if (!(await confirmDialog('📸 ستوري (+5)', 'شفتوا الستوري وهو حلو واحترافي ويذكر CHA i ENJOY؟ إذا عادي، لا تضيفون.', { ok: 'إي +5', cancel: 'لا' }))) return;
        const r2 = await api(`/admin/card/${code}/story`, { method: 'POST', body: {} });
        toast(`📸 انضافت +${r2.points || 5} نقاط ستوري ⭐`, 'ok'); loadPeople();
      } else if (b.hasAttribute('data-del')) {
        if ($('#mgConfirm', d).value.trim().toUpperCase() !== c.code) return toast('اكتبوا الكود بالضبط للتأكيد', 'err');
        await api(`/admin/card/${code}`, { method: 'DELETE', body: { confirm: $('#mgConfirm', d).value.trim(), reason: $('#mgWhy', d).value } });
        toast('انحذف الحساب', 'ok'); d.close(); loadPeople();
      }
    } catch (err) { toast(err.message, 'err'); }
  });
  d.showModal();
}

// ---------- 🔔 تنبيه الرسائل لصاحب المحل (إشعار + صوت) ----------
document.addEventListener('pointerdown', () => primeAudio(), { once: true });
setInterval(() => { if (!document.hidden && data) { loadFeedback(); loadClaims(); } }, 25000);
(async function ownerPush() {
  const btn = $('#pushBtn'); if (!btn) return;
  const key = () => data?.channels?.vapidPublicKey;
  const ready = setInterval(async () => {
    if (!key()) return; clearInterval(ready);
    let on = false;
    try { const reg = await navigator.serviceWorker?.getRegistration('/sw.js'); on = Boolean(reg && await reg.pushManager.getSubscription()) && Notification.permission === 'granted'; } catch { /* */ }
    btn.hidden = false; btn.textContent = on ? '🔔 التنبيه شغّال' : '🔔 فعّل التنبيه';
    if (on) { try { await enableStaffPush(key()); } catch { /* */ } }
  }, 400);
  btn.addEventListener('click', async () => {
    primeAudio();
    const r = await enableStaffPush(key());
    if (r.ok) { btn.textContent = '🔔 التنبيه شغّال'; chime(); toast('تمام ✅ أي رسالة من زبون توصلكم كإشعار ويا صوت', 'ok'); }
    else toast(r.reason === 'ios-install' ? 'بالآيفون: أضيفوا اللوحة للشاشة الرئيسية أول (مشاركة ← إضافة إلى الشاشة الرئيسية)' : r.reason === 'denied' ? 'الإشعارات مرفوضة: فعّلوها من إعدادات المتصفح للموقع' : 'ما تفعّل التنبيه', 'err');
  });
})();

// رابط مباشر لقسم (‎#team). بآخر الملف، حتى كل الأقسام تكون جاهزة
const start = location.hash.slice(1);
if (['send', 'people', 'contest', 'wallet', 'settings', 'poster', 'team', 'game', 'seasons'].includes(start)) showTab(start);
