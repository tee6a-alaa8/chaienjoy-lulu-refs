// لوحة صاحب المحل: «المناسبات». رمضان، الجمعة، الأعياد، الامتحانات، وكلمة «فخورين بيك».
// القاعدة: تهنئة رمضان والمناسبات والامتحانات ما توصل لأي زبون إلا بعد ما صاحب المحل يحدد التاريخ ويوافق.
import { $, $$, api, esc, toast, confirmDialog } from './common.js';

let d = null; let open = null; let tab = 'near'; let msgs = null; // open = المناسبة المفتوحة للتعديل
const daysAr = (n) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : `${n} ${n >= 3 && n <= 10 ? 'أيام' : 'يوم'}`);
const inAr = (n) => (n === 0 ? 'اليوم' : n === 1 ? 'باچر' : n === 2 ? 'بعد يومين' : n < 0 ? 'دا تنعرض هسه' : `بعد ${daysAr(n)}`);
const hourAr = (h) => `${((h + 11) % 12) + 1} ${h < 12 ? 'الصبح' : h < 16 ? 'الظهر' : h < 19 ? 'العصر' : 'المسا'}`;
const hours = (from, to, v) => Array.from({ length: to - from + 1 }, (_, i) => from + i).map((h) => `<option value="${h}" ${h === Number(v) ? 'selected' : ''}>${hourAr(h)}</option>`).join('');
const area = (id, label, list, hint = '') => `<div class="field"><label for="${id}">${label}</label><textarea class="input" id="${id}" style="min-height:120px">${esc((list || []).join('\n'))}</textarea>${hint ? `<small>${hint}</small>` : ''}</div>`;
const opt = (v, label, cur) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${label}</option>`;
const num = (id, label, v, min, max, hint = '') => `<div class="field"><label for="${id}">${label}</label><input class="input tnum" id="${id}" type="number" min="${min}" max="${max}" inputmode="numeric" value="${esc(v)}">${hint ? `<small>${hint}</small>` : ''}</div>`;
const sw = (id, label, on) => `<label class="switch"><span>${label}</span><input type="checkbox" id="${id}" ${on ? 'checked' : ''}></label>`;
const chip = (cls, t) => `<span class="schip ${cls}">${t}</span>`;
const who = { f: '👧 للبنات بس', students: '🎓 للطلاب بس', all: '' };
const val = (id) => $(`#${id}`).value; const lines = (id) => val(id).split('\n').map((x) => x.trim()).filter(Boolean);
const HINT = 'كل سطر جملة. <b>{name}</b> يصير اسم الزبون.';
const testBtns = (kind, key = '') => `<div class="row"><button type="button" class="btn small ghost" data-test="${kind}" data-key="${esc(key)}" data-g="m">🧪 جربوها بجملة ولد</button><button type="button" class="btn small ghost" data-test="${kind}" data-key="${esc(key)}" data-g="f">🧪 جربوها بجملة بنت</button></div>`;

function waitingCard() {
  if (!d.waiting.length) return '<div class="note green">✅ ماكو مناسبة قريبة تنتظر موافقتكم.</div>';
  return `<div class="card stack swait"><h3>🗓️ تنتظر موافقتكم</h3><p class="muted" style="margin:0">ما يوصل شي للزبائن قبل ما توافقون. نذكركم بإشعار قبل كل مناسبة.</p><ul class="list">${d.waiting.map((w) => `<li>
    <span><b>${esc(w.title)}</b><br><small class="muted">${esc(inAr(w.inDays))}${w.expected ? ' · تاريخ متوقع، والأكيد بعد رؤية الهلال' : ''}</small></span>
    <button type="button" class="btn small" data-jump="${esc(w.key)}">راجعوها</button></li>`).join('')}</ul></div>`;
}

function ramadanCard() {
  const r = d.ramadan; const last = r.table[r.table.length - 1];
  return `<div class="card stack" id="sRam"><div class="row between"><h3>🌙 رمضان المبارك</h3>${r.ok ? chip('ok', '✓ موافقين عليه') : chip('wait', 'ينتظر موافقتكم')}</div>
    <p class="muted" style="margin:0">تهنئة أول يوم، وبعدها رسالة قبل الفطور بيها كم باقي على الأذان، ودعوة بعد الفطور. وعلى كارت الزبون يطلع فانوس ويا عداد الفطور.</p>
    <div class="two"><div class="field"><label for="rFrom">أول يوم رمضان</label><input class="input" type="date" id="rFrom" value="${esc(r.from || '')}" min="${esc(d.today)}">
      <small>${r.expected ? '⚠️ هذا <b>متوقع حسب الحساب</b>. ثبتوه بعد إعلان رؤية الهلال بالعراق.' : 'إذا تغير التاريخ، لازم توافقون من جديد.'}</small></div>
      <div class="field"><label for="rDays">كم يوم؟</label><select class="input" id="rDays">${opt(30, '30 يوم', r.days)}${opt(29, '29 يوم', r.days)}</select><small>إذا طلع العيد بعد 29، بدلوها وتوكف الرسائل.</small></div></div>
    <div class="two"><div class="field"><label for="rMode">أي رسالة توصل؟</label><select class="input" id="rMode">${opt('both', 'مرة قبل الفطور ومرة بعده', r.mode)}${opt('before', 'قبل الفطور بس', r.mode)}${opt('after', 'بعد الفطور بس', r.mode)}</select></div>
      <div class="field"><label for="rEvery">كل كم يوم؟</label><select class="input" id="rEvery">${opt(1, 'كل يوم', r.every)}${opt(2, 'يوم إي ويوم لا (ننصح بيها)', r.every)}${opt(3, 'كل 3 أيام', r.every)}${opt(7, 'مرة بالأسبوع', r.every)}</select><small>إذا صارت هواي، الزبائن يطفون الإشعارات.</small></div></div>
    <div class="two">${num('rBefore', 'قبل الأذان بكم دقيقة؟', r.before, 15, 180)}${num('rAfter', 'بعد الأذان بكم دقيقة؟', r.after, 30, 240)}</div>
    <div class="field"><label for="rHours">دوامكم برمضان (اختياري)</label><input class="input" id="rHours" maxlength="60" value="${esc(r.hours)}" placeholder="مثلاً: من بعد الفطور لحد السحور"><small>يطلع على كارت الزبون. وبرمضان ما نكتب «مفتحين 24 ساعة» بالرسائل التلقائية.</small></div>
    <details><summary>🕌 أوقات الفطور ${r.own ? '(من إمساكيتكم ✓)' : '(حساب فلكي للموصل)'}</summary><div class="stack" style="margin-top:10px">
      <p class="muted" style="margin:0">${r.own ? 'هاي الأوقات من الإمساكية اللي لصقتوها.' : 'هاي أوقات محسوبة من غروب الشمس بالموصل. قارنوها ويا إمساكية المدينة قبل الموافقة.'}</p>
      ${r.own ? '' : num('rAdjust', 'نزيد كم دقيقة على الغروب؟', r.adjust, -10, 30, 'إذا الإمساكية أبعد أو أقرب بنفس الدقائق كل يوم، عدلوها هنا.')}
      <div class="tablewrap" style="max-height:260px;overflow:auto"><table style="min-width:0"><thead><tr><th>اليوم</th><th>التاريخ</th><th>الفطور</th></tr></thead><tbody>${r.table.map((x) => `<tr><td class="tnum">${x.day}</td><td>${esc(x.label)}</td><td class="tnum"><b>${esc(x.iftar)}</b></td></tr>`).join('')}</tbody></table></div>
      <div class="field"><label for="rTimes">الصقوا أوقات المغرب من الإمساكية</label><textarea class="input tnum" id="rTimes" dir="ltr" style="min-height:120px" placeholder="5:44&#10;5:45&#10;5:46">${r.own ? r.table.map((x) => x.iftar).join('\n') : ''}</textarea><small>سطر لكل يوم، من اليوم الأول لحد ${last ? last.day : 30}. إذا وقت بعيد عن الغروب ننبهكم. ولترجعون للحساب، امسحوا الخانة واحفظوا.</small></div>
    </div></details>
    <details><summary>✍️ جمل رمضان (${r.texts.before_texts_m.length + r.texts.after_texts_m.length} جملة للولد ومثلها للبنت)</summary><div class="stack" style="margin-top:10px">
      <small class="muted">${HINT} <b>{iftarleft}</b> = كم باقي على الفطور، <b>{iftar}</b> = وقت الأذان، <b>{day}</b> = اليوم كم.</small>
      ${area('rBm', '👦 قبل الفطور، للولد', r.texts.before_texts_m)}${area('rBf', '👧 قبل الفطور، للبنت', r.texts.before_texts_f)}${area('rAm', '👦 بعد الفطور، للولد', r.texts.after_texts_m)}${area('rAf', '👧 بعد الفطور، للبنت', r.texts.after_texts_f)}</div></details>
    <div class="row"><button type="button" class="btn small ghost" data-test="ramadan" data-key="hello" data-g="m">🧪 التهنئة</button><button type="button" class="btn small ghost" data-test="ramadan" data-key="before" data-g="f">🧪 قبل الفطور</button><button type="button" class="btn small ghost" data-test="ramadan" data-key="after" data-g="m">🧪 بعد الفطور</button></div>
    <div class="row">${r.ok ? '<button type="button" class="btn" data-ram="save">احفظوا التعديل</button><button type="button" class="btn ghost" data-ram="stop">أوقفوا رسائل رمضان</button>' : '<button type="button" class="btn green" data-ram="ok">✓ موافقين، فعّلوا رمضان</button><button type="button" class="btn ghost" data-ram="save">احفظوا بدون تفعيل</button>'}</div></div>`;
}

function fridayCard() {
  const f = d.friday; const t = f.texts;
  return `<div class="card stack" id="sFri"><h3>🕌 الجمعة: تهنئة ودعاء</h3>${sw('fOn', 'تهنئة الجمعة لكل الزبائن', f.enabled)}${sw('fDua', 'ويا التهنئة دعاء جديد كل جمعة', f.dua)}
    <div class="field"><label for="fHour">بأي ساعة؟</label><select class="input" id="fHour">${hours(8, 21, f.hour)}</select></div>
    <div class="note"><b>الجمعات الجاية:</b><ul class="list snext">${f.next.map((x) => `<li><span><small class="muted">${esc(x.label)}</small><br>${esc(x.m.replace(/\{name\}/g, 'علي'))}</span></li>`).join('')}</ul></div>
    <details><summary>✍️ عدلوا التهاني والأدعية</summary><div class="stack" style="margin-top:10px"><small class="muted">${HINT} التهنئة والدعاء يتبدلون كل أسبوع سوية، فما تتكرر نفس الرسالة.</small>
      ${area('fTm', '👦 تهاني الجمعة للولد', t.friday_texts_m)}${area('fTf', '👧 تهاني الجمعة للبنت', t.friday_texts_f)}${area('fDm', '👦 الأدعية للولد', t.friday_duas_m)}${area('fDf', '👧 الأدعية للبنت', t.friday_duas_f)}</div></details>
    ${testBtns('friday')}<button type="button" class="btn" data-fri>حفظ الجمعة</button></div>`;
}

function prideCard() {
  const p = d.pride;
  return `<div class="card stack" id="sPride"><h3>💛 «فخورين بيك»</h3><p class="muted" style="margin:0">كلمة شكر بلا عرض ولا طلب، توصل للي زاركم مرتين أو أكثر وما وصلته رسالة من يومين.</p>${sw('pOn', 'شغّالة', p.enabled)}${num('pDays', 'كل كم يوم لنفس الزبون؟', p.days, 7, 90)}
    <details><summary>✍️ الجمل</summary><div class="stack" style="margin-top:10px">${area('pM', '👦 للولد', p.texts.pride_texts_m, HINT)}${area('pF', '👧 للبنت', p.texts.pride_texts_f)}</div></details>${testBtns('pride')}<button type="button" class="btn" data-pride>حفظ</button></div>`;
}
const EXAM_AREAS = [['start', '🌙 ليلة أول امتحان'], ['mid', '💪 تشجيع بأيام الامتحانات'], ['duas', '🤲 أدعية الامتحانات'], ['end', '🎉 من يخلصون'], ['end_duas', '🤲 دعاء بعد الامتحانات']];
function examCard() {
  const e = d.exam;
  return `<div class="card stack" id="sExam"><div class="row between"><h3>📚 امتحانات الطلاب</h3>${e.ok ? chip('ok', '✓ مفعّلة') : chip('off', 'مطفية')}</div><p class="muted" style="margin:0">توصل بس للي شغلهم «طالب»: دعاء ليلة أول امتحان، وتشجيع كل كم يوم، وتهنئة من يخلصون. والشخصية هم تدعيلهم على الكارت.</p>
    <div class="two"><div class="field"><label for="eFrom">أول يوم امتحان</label><input class="input" type="date" id="eFrom" value="${esc(e.from)}"></div><div class="field"><label for="eTo">آخر يوم امتحان</label><input class="input" type="date" id="eTo" value="${esc(e.to)}"></div></div>${num('eEvery', 'التشجيع كل كم يوم؟', e.every, 1, 14)}
    <div class="row"><button type="button" class="btn small ghost" data-test="exam" data-key="start" data-g="m">🧪 ليلة الامتحان</button><button type="button" class="btn small ghost" data-test="exam" data-key="mid" data-g="f">🧪 تشجيع</button><button type="button" class="btn small ghost" data-test="exam" data-key="end" data-g="m">🧪 خلصت</button></div>
    <details><summary>✍️ جمل الامتحانات (${EXAM_AREAS.reduce((n, [k]) => n + e.texts[k].m.length, 0)} جملة لكل صيغة)</summary><div class="stack" style="margin-top:10px"><p class="muted" style="margin:0">كل رسالة = جملة + دعاء من القائمتين، فكل طالب توصله رسالة جديدة كل مرة. ${HINT}</p>${EXAM_AREAS.map(([k, t]) => `<b>${t}</b>${area(`ex-${k}-m`, '👦 للولد', e.texts[k].m)}${area(`ex-${k}-f`, '👧 للبنت', e.texts[k].f)}`).join('')}<button type="button" class="btn ghost" data-exam="texts">احفظوا الجمل</button></div></details>
    <div class="row">${e.ok ? '<button type="button" class="btn" data-exam="ok">احفظوا التعديل</button><button type="button" class="btn ghost" data-exam="stop">أوقفوها</button>' : '<button type="button" class="btn green" data-exam="ok">✓ موافقين، فعّلوها</button>'}</div></div>`;
}

const stateChip = (o) => (o.sent ? chip('ok', '✓ انرسلت') : o.approved ? chip('ok', '✓ موافقين') : !o.date ? chip('off', 'بلا تاريخ') : chip('wait', 'تنتظر موافقتكم'));
function occRow(o) {
  const on = open === o.key;
  return `<li class="occ${on ? ' on' : ''}" id="occ-${esc(o.key)}"><button type="button" class="ohead" data-occ="${esc(o.key)}" aria-expanded="${on}"><span class="oe" aria-hidden="true">${esc(o.emoji)}</span><span class="ot"><b>${esc(o.title)}</b><small>${o.date ? `${esc(o.label)} · ${esc(inAr(o.inDays))}${o.expected && !o.approved ? ' · متوقع' : ''}` : 'حددوا التاريخ'}${who[o.to] ? ` · ${who[o.to]}` : ''}</small></span>${stateChip(o)}</button>
    ${on ? `<div class="obody stack">${o.expected && !o.approved ? '<div class="note gold">⚠️ التاريخ <b>متوقع حسب الحساب</b>. ثبتوه بعد الإعلان الرسمي بالعراق.</div>' : ''}
      <div class="two"><div class="field"><label for="oDate">التاريخ</label><input class="input" type="date" id="oDate" value="${esc(o.date || '')}" min="${esc(d.today)}"></div><div class="field"><label for="oHour">ساعة الإرسال</label><select class="input" id="oHour">${hours(8, 22, o.hour)}</select></div></div>
      ${num('oDays', 'كم يوم يبقى البانر على كارت الزبون؟', o.days, 1, 7, 'الإشعار ينرسل مرة وحدة، بأول يوم.')}
      ${o.to === 'f' ? '' : area('oM', '👦 الجمل للولد', o.texts.m, HINT)}${area('oF', '👧 الجمل للبنت', o.texts.f, o.to === 'f' ? HINT : '')}
      ${o.texts.f.length ? testBtns('occasion', o.key) : ''}
      <div class="row">${o.approved ? '<button type="button" class="btn" data-osave="ok">احفظوا التعديل</button><button type="button" class="btn ghost" data-osave="stop">ألغوا الموافقة</button>' : `<button type="button" class="btn green" data-osave="ok">✓ موافقين، ترسل ${o.date ? 'بهذا اليوم' : 'باليوم المحدد'}</button><button type="button" class="btn ghost" data-osave="save">احفظوا بس</button>${o.date && !o.own ? '<button type="button" class="btn ghost" data-osave="skip">مو هالسنة</button>' : ''}`}${o.own ? `<button type="button" class="btn ghost danger" data-odel="${esc(o.key)}">احذفوها</button>` : ''}</div></div>` : ''}</li>`;
}
function occCard() {
  const list = d.occasions.filter((o) => (tab === 'all' ? true : tab === 'ok' ? o.approved : (o.date && o.inDays <= 75) || o.key === open));
  const n = d.occasions.filter((o) => o.approved).length;
  return `<div class="card stack" id="sOcc"><h3>🎉 الأعياد والمناسبات</h3><p class="muted" style="margin:0">افتحوا المناسبة، تأكدوا من التاريخ، ووافقوا. الموافقة لهالسنة بس، والسنة الجاية نسألكم من جديد.</p>
    <div class="segs" role="group" aria-label="أي مناسبات؟">${[['near', 'القريبة'], ['ok', `الموافقين عليها (${n})`], ['all', `الكل (${d.occasions.length})`]].map(([k, l]) => `<button type="button" data-otab="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>
    ${list.length ? `<ul class="occs">${list.map(occRow).join('')}</ul>` : '<p class="muted">ماكو مناسبات هنا هسه.</p>'}
    <details id="ownBox"><summary>➕ ضيفوا مناسبة خاصة بيكم</summary><div class="stack" style="margin-top:10px"><div class="two"><div class="field"><label for="nT">اسم المناسبة</label><input class="input" id="nT" maxlength="40" placeholder="مثلاً: افتتاح الفرع الثاني"></div><div class="field"><label for="nE">رمز</label><input class="input" id="nE" maxlength="4" value="🎉"></div></div>
      <div class="field"><label for="nTo">لمن توصل؟</label><select class="input" id="nTo">${opt('all', 'كل الزبائن', 'all')}${opt('f', 'البنات بس', '')}${opt('students', 'الطلاب بس', '')}</select></div><button type="button" class="btn" data-own>ضيفوها، وبعدها اكتبوا التاريخ والجمل</button></div></details></div>`;
}

function paint() {
  const y = scrollY; const opened = $$('#tab-seasons details').map((x) => x.open);
  $('#tab-seasons').innerHTML = `${waitingCard()}<div class="grid2">${ramadanCard()}${occCard()}</div><div class="grid2">${fridayCard()}<div class="stack" style="gap:16px">${examCard()}${prideCard()}</div></div>`;
  const now = $$('#tab-seasons details'); if (now.length === opened.length) now.forEach((x, i) => { x.open = opened[i]; });
  scrollTo(0, y);
}
export async function loadSeasons() {
  try { d = await api('/admin/seasons'); paint(); } catch (err) { $('#tab-seasons').innerHTML = `<div class="card stack"><p>${esc(err.message)}</p><button class="btn small" data-goto="seasons">جربوا مرة ثانية</button></div>`; }
}
async function save(btn, path, body, ok) {
  btn.disabled = true;
  try { d = await api(path, { method: 'PUT', body }); toast(ok, 'ok'); paint(); return true; } catch (err) { btn.disabled = false; toast(err.message, 'err'); return false; }
}
const settings = async (btn, body) => { btn.disabled = true; try { await api('/admin/settings', { method: 'PUT', body }); toast('انحفظت ✅', 'ok'); await loadSeasons(); } catch (err) { btn.disabled = false; toast(err.message, 'err'); } };

$('#tab-seasons').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || !d) return; const x = b.dataset;
  if (x.otab) { tab = x.otab; open = null; return paint(); }
  if (x.occ) { open = open === x.occ ? null : x.occ; paint(); $(`[data-occ="${CSS.escape(x.occ)}"]`)?.focus({ preventScroll: true }); return; }
  if (x.jump) { if (x.jump === 'ramadan') return $('#sRam').scrollIntoView({ behavior: 'smooth', block: 'start' }); open = x.jump; paint(); return $(`#occ-${CSS.escape(x.jump)}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  if (x.test) {
    b.disabled = true;
    try { const r = await api('/admin/seasons/test', { method: 'POST', body: { kind: x.test, key: x.key || undefined, gender: x.g } }); showTest(r); } catch (err) { toast(err.message, 'err'); } finally { b.disabled = false; } return;
  }
  if (x.ram) {
    if (x.ram === 'stop') { if (await confirmDialog('نوقف رسائل رمضان؟', 'يختفي الفانوس والعداد من كروت الزبائن، وتكدرون ترجعونها بأي وقت.', { ok: 'إي، أوقفوها' })) save(b, '/admin/seasons/ramadan', { ok: false }, 'توقفت رسائل رمضان'); return; }
    const body = { from: val('rFrom'), days: Number(val('rDays')), mode: val('rMode'), every: Number(val('rEvery')), before: Number(val('rBefore')), after: Number(val('rAfter')), hours: val('rHours'), times: val('rTimes'),
      before_texts_m: lines('rBm'), before_texts_f: lines('rBf'), after_texts_m: lines('rAm'), after_texts_f: lines('rAf') };
    if ($('#rAdjust')) body.adjust = Number(val('rAdjust'));
    if (x.ram === 'ok' || d.ramadan.ok) {
      if ((x.ram === 'ok' || body.from !== d.ramadan.from) && !await confirmDialog('نفعّل رمضان؟', `أول يوم: ${new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${body.from || d.today}T12:00:00Z`))}. تهنئة رمضان توصل لكل الزبائن بهذا اليوم.`, { ok: 'إي، موافقين' })) return;
      body.ok = true;
    }
    save(b, '/admin/seasons/ramadan', body, body.ok ? 'تم ✅ رمضان مفعّل' : 'انحفظ، وبعده ما مفعّل'); return;
  }
  if (x.exam === 'texts') { const body = {}; for (const [k] of EXAM_AREAS) { body[`${k}_m`] = lines(`ex-${k}-m`); body[`${k}_f`] = lines(`ex-${k}-f`); } save(b, '/admin/seasons/exam', body, 'انحفظت الجمل ✅'); return; }
  if (x.exam) { save(b, '/admin/seasons/exam', x.exam === 'stop' ? { ok: false } : { from: val('eFrom'), to: val('eTo'), every: Number(val('eEvery')), ok: true }, x.exam === 'stop' ? 'توقفت رسائل الامتحانات' : 'تم ✅ بالتوفيق للطلاب'); return; }
  if ('fri' in x) return settings(b, { friday_enabled: $('#fOn').checked, friday_dua: $('#fDua').checked, friday_hour: Number(val('fHour')), friday_texts_m: lines('fTm'), friday_texts_f: lines('fTf'), friday_duas_m: lines('fDm'), friday_duas_f: lines('fDf') });
  if ('pride' in x) return settings(b, { pride_enabled: $('#pOn').checked, pride_days: Number(val('pDays')), pride_texts_m: lines('pM'), pride_texts_f: lines('pF') });
  if (x.osave) {
    const o = d.occasions.find((y) => y.key === open); const path = `/admin/seasons/occasion/${encodeURIComponent(open)}`;
    if (x.osave === 'stop') return save(b, path, { ok: false }, 'انلغت الموافقة، وما راح تنرسل');
    if (x.osave === 'skip') { if (await save(b, path, { skip: true }, 'تمام، ما نذكركم بيها هالسنة')) { open = null; paint(); } return; }
    const body = { date: val('oDate') || undefined, hour: Number(val('oHour')), days: Number(val('oDays')), texts_f: lines('oF') }; if (o.to !== 'f') body.texts_m = lines('oM'); if (x.osave === 'ok') body.ok = true;
    return save(b, path, body, body.ok ? 'تم ✅ تنرسل بوقتها' : 'انحفظت، وبعدها تنتظر موافقتكم');
  }
  if (x.odel) { if (!await confirmDialog('نحذف هاي المناسبة؟', 'تنمسح هي وجملها.', { ok: 'إي، احذفوها' })) return; try { d = await api(`/admin/seasons/own/${encodeURIComponent(x.odel)}`, { method: 'DELETE' }); open = null; toast('انحذفت', 'ok'); paint(); } catch (err) { toast(err.message, 'err'); } return; }
  if ('own' in x) { b.disabled = true; try { d = await api('/admin/seasons/own', { method: 'POST', body: { title: val('nT'), emoji: val('nE'), to: val('nTo') } }); open = d.added; paint(); $('#ownBox').open = false; $(`#occ-${CSS.escape(open)}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast('انضافت. حددوا التاريخ واكتبوا الجمل', 'ok'); } catch (err) { b.disabled = false; toast(err.message, 'err'); } }
});
function showTest(r) {
  msgs?.remove(); const el = document.createElement('dialog'); msgs = el; el.className = 'stest'; el.setAttribute('aria-labelledby', 'stT');
  el.innerHTML = `<h3 id="stT">🧪 هيچ توصل للزبون</h3><div class="phonemsg"><img src="/icons/icon-192.png" alt="" width="40" height="40"><div><b>CHA i ENJOY</b><p>${esc(r.text)}</p></div></div><p class="muted" style="margin:0">${r.devices ? `انرسلت لـ ${r.devices === 1 ? 'جهازكم' : `${r.devices} من أجهزتكم`} كإشعار. ما وصلت لأي زبون.` : 'ما وصلت لأي زبون. حتى توصلكم كإشعار، اضغطوا «🔔 فعّل التنبيه» فوق.'}</p><button class="btn" value="ok">تمام</button>`;
  document.body.append(el); el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('button')) el.close(); }); el.addEventListener('close', () => el.remove()); el.showModal();
}
