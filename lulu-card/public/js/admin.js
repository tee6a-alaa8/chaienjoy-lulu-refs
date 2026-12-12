// لوحة تحكم صاحب المحل
import { $, $$, api, esc, toast, relTime, fmtDate, fmtBirthday, confirmDialog, customersN, visitsN } from './common.js';
import { ensureRole, logout } from './login.js';

const KIND = { broadcast: 'عرض', birthday: '🎂 عيد ميلاد', winback: '🥺 اشتقنالك', gift: '🎁 هدية' };
const SEGMENTS = [
  ['all', 'كل زبائن الكارت'],
  ['active', 'زاروا خلال آخر 30 يوم'],
  ['inactive', 'ما زاروا من 30 يوم أو أكثر'],
  ['rewards', 'عندهم مشروب مجاني ما استلموه'],
];
let data = null;

// ---------- التبويبات ----------
function showTab(name) {
  $$('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === name)));
  $$('section.tab').forEach((s) => { s.hidden = s.id !== `tab-${name}`; });
  if (name === 'people') loadPeople();
  if (name === 'settings') loadSettings();
  if (name === 'send') loadMessages();
  history.replaceState(null, '', `#${name}`);
}
$('.tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });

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
  const table = `<table class="sr"><caption>الزيارات اليومية</caption>${days.map((d, i) => `<tr><td>${d}</td><td>${vals[i]}</td></tr>`).join('')}</table>`;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="الزيارات اليومية آخر 14 يوم">${grid}${bars}</svg><div class="tip"></div>${table}</div>`;
}

function renderHome() {
  const s = data.stats; const ch = data.channels;
  const reach = s.withPush + s.withWallet;
  $('#tab-home').innerHTML = `
    <div class="kpis">
      <div class="kpi"><div class="k">زبائن الكارت</div><div class="v tnum">${s.customers}</div><div class="d">+${s.newThisWeek} هالأسبوع</div></div>
      <div class="kpi"><div class="k">زيارات هالأسبوع</div><div class="v tnum">${s.visitsThisWeek}</div><div class="d">كل ختم = زيارة</div></div>
      <div class="kpi"><div class="k">رجعوا أكثر من مرة</div><div class="v tnum">${s.returningRate}%</div><div class="d">من اللي زارونا</div></div>
      <div class="kpi"><div class="k">مشروبات مجانية انصرفت</div><div class="v tnum">${s.redeemedThisWeek}</div><div class="d">هالأسبوع · ${s.redeemedTotal} من البداية</div></div>
      <div class="kpi"><div class="k">مشروبات مجانية تنتظر</div><div class="v tnum">${s.rewardsWaiting}</div><div class="d">زبائن عندهم سبب يرجعون</div></div>
      <div class="kpi"><div class="k">يوصلهم إشعار</div><div class="v tnum">${reach}</div><div class="d">${s.withWallet} بالمحفظة · ${s.withPush} بالمتصفح</div></div>
    </div>
    <div class="grid2">
      <div class="card"><h3>الزيارات اليومية (آخر 14 يوم)</h3>${barChart(s.daily)}</div>
      <div class="card">
        <h3>حالة القنوات</h3>
        <ul class="list status">
          <li><span>Apple Wallet (آيفون)</span>${ch.apple ? '<span class="ok">✓ مفعّل</span>' : '<span class="no">✗ يحتاج شهادة Apple</span>'}</li>
          <li><span>إشعارات الويب (أندرويد + آيفون)</span><span class="ok">✓ مفعّل</span></li>
          <li><span>رابط آمن (https)</span>${ch.https ? '<span class="ok">✓</span>' : '<span class="no">✗ لازم https للإشعارات</span>'}</li>
          <li><span>زبائن ما زاروا من 30 يوم</span><b class="tnum">${s.inactive}</b></li>
        </ul>
        <button class="btn gold block" style="margin-top:12px" data-goto="send">💌 أرسل عرض</button>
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
document.addEventListener('click', (e) => { const g = e.target.closest('[data-goto]'); if (g) showTab(g.dataset.goto); });

async function loadStats() {
  data = await api('/admin/stats');
  renderHome();
  $('#seg').innerHTML = SEGMENTS.map(([k, label], i) => `<label><span><input type="radio" name="seg" value="${k}" ${i === 0 ? 'checked' : ''}> ${label}</span><b class="tnum">${data.segments[k]}</b></label>`).join('');
}

// ---------- إرسال عرض ----------
const msg = $('#msg');
function preview() {
  $('#count').textContent = msg.value.length;
  $('#pvBody').textContent = msg.value.trim() || 'اكتب العرض وشوفه هنا';
}
msg.addEventListener('input', preview);
$('.templates').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { msg.value = b.textContent; preview(); msg.focus(); } });
$('#pvTime').textContent = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Baghdad' }).format(new Date());

async function loadMessages() {
  const r = await api('/admin/messages');
  $('#msgList').innerHTML = r.messages.length ? r.messages.slice(0, 8).map((m) => `<li><span><b>${esc(KIND[m.kind] || m.kind)}</b> · ${esc(m.body)}</span><span class="muted" style="font-size:13px;white-space:nowrap">${esc(fmtDate(m.at))} · ${esc(customersN(m.audience))}</span></li>`).join('')
    : '<li class="muted">بعد ما انرسلت أي رسالة.</li>';
  return r.messages;
}

$('#sendForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = msg.value.trim();
  if (!text) { toast('اكتب نص العرض أول', 'err'); msg.focus(); return; }
  const seg = $('input[name=seg]:checked').value;
  const n = data.segments[seg];
  if (!n) { toast('ماكو زبائن بهذي المجموعة', 'err'); return; }
  const recent = (await loadMessages()).find((m) => m.kind === 'broadcast' && Date.now() - Date.parse(m.at) < 86400000);
  const ok = await confirmDialog('نرسل العرض؟', `راح يوصل لـ ${customersN(n)} ويصير "عرض لولو" بكارتهم.${recent ? ' انتبه: أرسلت عرض خلال آخر 24 ساعة.' : ''}`, { ok: 'إي، أرسل', cancel: 'رجوع' });
  if (!ok) return;
  const btn = $('#sendBtn'); btn.disabled = true; btn.textContent = 'جاري الإرسال…';
  try {
    const r = await api('/admin/broadcast', { method: 'POST', body: { text, segment: seg } });
    $('#sendResult').innerHTML = `<div class="note gold">✅ انرسل لـ <b>${esc(customersN(r.audience))}</b>. وصلهم إشعار على الموبايل: <b>${r.delivered}</b>. الباقين يشوفونه أول ما يفتحون الكارت.</div>`;
    msg.value = ''; preview(); loadMessages();
  } catch (err) { toast(err.message, 'err'); }
  btn.disabled = false; btn.textContent = '💌 أرسل العرض';
});

// ---------- الزبائن ----------
let qTimer;
async function loadPeople() {
  const r = await api(`/admin/customers?q=${encodeURIComponent($('#q').value.trim())}&limit=200`);
  $('#people').innerHTML = r.customers.length ? r.customers.map((c) => `<tr>
    <td>${c.name ? esc(c.name) : '<span class="muted">بدون اسم</span>'}</td>
    <td class="num">${esc(c.code)}</td>
    <td class="tnum">${c.stamps}</td>
    <td class="tnum">${c.rewards}</td>
    <td class="tnum">${c.visits}</td>
    <td>${esc(relTime(c.lastVisitAt))}</td>
    <td>${esc(fmtBirthday(c.birthday)) || '<span class="muted">—</span>'}</td>
    <td>${[c.wallet ? 'Apple Wallet' : '', c.push ? '🔔 ويب' : ''].filter(Boolean).join(' · ') || '<span class="muted">يفتح الكارت بنفسه</span>'}</td>
    <td><button class="btn small ghost" data-gift="${esc(c.code)}" data-name="${esc(c.name || '')}">🎁 هدية</button></td>
  </tr>`).join('') : '<tr><td colspan="9" class="muted" style="text-align:center;padding:24px">ماكو زبائن بعد. اطبع بوستر الكاونتر وخلّي الزبائن يمسحونه 💛</td></tr>';
}
$('#q').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(loadPeople, 250); });
$('#people').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-gift]'); if (!b) return;
  const ok = await confirmDialog('هدية مشروب مجاني', `نضيف مشروب مجاني لكارت ${b.dataset.name || b.dataset.gift}؟ يوصله إشعار بالهدية.`, { ok: 'إي، اهديه', cancel: 'لا' });
  if (!ok) return;
  try { await api(`/admin/card/${b.dataset.gift}/gift`, { method: 'POST', body: {} }); toast('انضافت الهدية 🎁', 'ok'); loadPeople(); } catch (err) { toast(err.message, 'err'); }
});

// ---------- الإعدادات ----------
const sw = (k, label, v) => `<label class="switch"><span>${label}</span><input type="checkbox" name="${k}" ${v ? 'checked' : ''}></label>`;
const txt = (k, label, v, hint = '', attrs = '') => `<div class="field"><label for="f-${k}">${label}</label><input class="input" id="f-${k}" name="${k}" value="${esc(v)}" ${attrs}>${hint ? `<small>${hint}</small>` : ''}</div>`;
const area = (k, label, v) => `<div class="field"><label for="f-${k}">${label}</label><textarea class="input" id="f-${k}" name="${k}" maxlength="160" style="min-height:72px">${esc(v)}</textarea></div>`;

async function loadSettings() {
  const { settings: s } = await api('/admin/settings');
  const hours = Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${Number(s.send_hour) === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('');
  const per = Array.from({ length: 10 }, (_, i) => i + 3).map((n) => `<option ${Number(s.stamps_per_reward) === n ? 'selected' : ''}>${n}</option>`).join('');
  $('#settingsForm').innerHTML = `
    <div class="grid2">
      <div class="stack">
        <div class="card stack"><h3>البرنامج</h3>
          ${txt('program_name', 'اسم الكارت', s.program_name)}
          ${txt('reward_name', 'شنو الهدية؟', s.reward_name, 'يطلع بكل مكان، مثل: مشروب مجاني')}
          <div class="field"><label for="f-per">كم ختم للهدية؟</label><select class="input" id="f-per" name="stamps_per_reward">${per}</select>
            <small>إذا غيرته، الأختام الموجودة تبقى مثل ما هي.</small></div>
        </div>
        <div class="card stack"><h3>🎂 يوم الميلاد</h3>
          ${sw('birthday_enabled', 'أرسل رسالة بيوم ميلاد الزبون', s.birthday_enabled)}
          ${sw('birthday_gift', 'وضيف مشروب مجاني لكارته', s.birthday_gift)}
          ${area('birthday_text', 'نص الرسالة', s.birthday_text)}
        </div>
        <div class="card stack"><h3>🥺 اشتقنالك</h3>
          ${sw('winback_enabled', 'أرسل للي غاب عنا', s.winback_enabled)}
          ${txt('winback_days', 'بعد كم يوم غياب؟', s.winback_days, 'تنرسل مرة وحدة لكل غيبة', 'type="number" min="3" max="90" inputmode="numeric"')}
          ${area('winback_text', 'نص الرسالة', s.winback_text)}
        </div>
      </div>
      <div class="stack">
        <div class="card stack"><h3>📍 لما يمر قرب المحل (آيفون)</h3>
          ${sw('nearby_enabled', 'طلّع الكارت لما يكون قريب', s.nearby_enabled)}
          ${area('nearby_text', 'النص اللي يطلع على شاشة القفل', s.nearby_text)}
          <div class="two">${txt('latitude', 'خط العرض', s.latitude, '', 'inputmode="decimal" placeholder="36.3…" dir="ltr"')}${txt('longitude', 'خط الطول', s.longitude, '', 'inputmode="decimal" placeholder="43.1…" dir="ltr"')}</div>
          <small class="muted">من Google Maps: اضغط مطوّل على مكان المحل بالضبط، وانسخ الرقمين اللي يطلعون. هاي الميزة تشتغل ويا Apple Wallet، والآيفون هو اللي يقرر متى يطلّع الكارت.</small>
        </div>
        <div class="card stack"><h3>💛 الدعوات</h3>
          ${sw('referral_enabled', 'الزبون ياخذ ختم هدية لما صديقه يزورنا أول مرة', s.referral_enabled)}
        </div>
        <div class="card stack"><h3>عام</h3>
          <div class="field"><label for="f-hour">ساعة إرسال الرسائل التلقائية (توقيت بغداد)</label><select class="input" id="f-hour" name="send_hour">${hours}</select><small>الأفضل بين 7 و9 بالليل.</small></div>
          ${txt('maps_url', 'رابط الموقع على Google Maps', s.maps_url, 'اختياري. إذا فارغ نبحث عن CHA i ENJOY الموصل.', 'dir="ltr" placeholder="https://maps.app.goo.gl/…"')}
          <button type="button" class="btn ghost small" id="runAuto">شغّل الرسائل التلقائية هسه</button>
        </div>
      </div>
    </div>
    <div class="savebar"><button class="btn block">احفظ الإعدادات</button></div>`;
}

$('#settingsForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; const body = {};
  for (const el of f.elements) {
    if (!el.name) continue;
    body[el.name] = el.type === 'checkbox' ? el.checked : el.value;
  }
  try {
    await api('/admin/settings', { method: 'PUT', body });
    toast('انحفظت الإعدادات ✅', 'ok');
    loadStats();
  } catch (err) {
    toast(err.message, 'err');
    for (const k of err.body.fields || []) f.elements[k]?.setAttribute('aria-invalid', 'true');
  }
});
$('#settingsForm').addEventListener('click', async (e) => {
  if (e.target.id !== 'runAuto') return;
  try {
    const r = await api('/admin/automations/run', { method: 'POST' });
    toast(`انرسلت: ${r.birthday.audience} عيد ميلاد · ${r.winback.audience} اشتقنالك`, 'ok');
  } catch (err) { toast(err.message, 'err'); }
});

$('#logout').addEventListener('click', logout);

await ensureRole('owner', { title: 'لوحة التحكم', hint: 'اكتب رمز صاحب المحل' });
$('#main').hidden = false;
api('/brand').then((b) => { $('#prog').textContent = b.programName; $('#pvTitle').textContent = b.programName; }).catch(() => {});
await loadStats();
const start = location.hash.slice(1);
if (['send', 'people', 'settings', 'poster'].includes(start)) showTab(start);
