// 📇 ملف الزبون (للمالك): رابط كارته إذا ضاع، معلوماته، الهدايا، التصحيح، الرسائل، السجل، والإيقاف المؤقت.
import { $, api, esc, toast, fmtDateTime, relTime, confirmDialog, figureHtml } from './common.js';
import { defaultChar, stampsWord } from '/shared/program.js';

const sw = (id, label, hint, on, off = false) => `<label class="cf-sw"><span><b>${label}</b><small>${hint}</small></span><input type="checkbox" id="${id}" ${on ? 'checked' : ''} ${off ? 'disabled' : ''}></label>`;
const opt = (v, label, cur) => `<option value="${v}" ${v === (cur || '') ? 'selected' : ''}>${label}</option>`;

export async function openCustomerFile(code, ctx) {
  let r;
  try { r = await api(`/admin/card/${encodeURIComponent(code)}`); } catch (err) { return toast(err.message, 'err'); }
  const d = document.createElement('dialog'); d.className = 'cfile'; d.setAttribute('aria-labelledby', 'cfName');
  document.body.append(d); d.addEventListener('close', () => d.remove());
  let open = ''; // القسم المفتوح يبقى مفتوح بعد الحفظ
  const path = (x = '') => `/admin/card/${encodeURIComponent(code)}${x}`;
  const paint = () => { const y = d.scrollTop; d.innerHTML = view(r, ctx, open); d.scrollTop = y; };
  const took = (next, msg) => { r = next; paint(); toast(msg, 'ok'); ctx.refresh(); };
  const again = async (msg) => took(await api(path()), msg);

  async function copyLink() {
    const box = $('#cfLink', d); api(path('/link'), { method: 'POST', body: { how: 'copy' } }).catch(() => {});
    try { await navigator.clipboard.writeText(r.link); } catch { box.focus(); box.select(); if (!document.execCommand('copy')) return toast('انسخوا الرابط من المربع', 'err'); }
    const b = $('[data-cf="copy"]', d); b.textContent = '✓ انتسخ الرابط'; toast('انتسخ الرابط ✅ دزّوه لصاحب الكارت بس', 'ok'); setTimeout(() => { if (b.isConnected) b.textContent = '📋 نسخ الرابط'; }, 2400);
  }
  const ACT = {
    x: () => d.close(),
    copy: copyLink,
    qr: () => {
      api(path('/link'), { method: 'POST', body: { how: 'qr' } }).catch(() => {});
      const q = document.createElement('dialog'); q.className = 'cfqr'; q.innerHTML = `<h3>📱 امسحوه ${r.card.gender === 'f' ? 'بموبايلها' : 'بموبايله'}</h3><img src="/api${path('/link.svg')}" alt="كود QR يفتح كارت ${esc(r.card.name || code)}" width="260" height="260"><p>يفتح ${r.card.gender === 'f' ? 'كارتها بكل أختامها ونقاطها' : 'كارته بكل أختامه ونقاطه'}.</p><button type="button" class="btn">تم</button>`;
      document.body.append(q); q.addEventListener('close', () => q.remove()); q.addEventListener('click', (e) => { if (e.target === q || e.target.closest('button')) q.close(); }); q.showModal();
    },
    save: async () => {
      const v = (id) => $(id, d).value;
      const body = { name: v('#cfNm'), phone: v('#cfPh'), gender: v('#cfG'), occupation: v('#cfOcc'), instagram: v('#cfIg'), isStaff: $('#cfStaff', d).checked };
      if (v('#cfB') !== $('#cfB', d).defaultValue) body.birthday = v('#cfB'); // ميلاد بدون سنة ما ينعرض هنا، فما نمسحه بالغلط
      const next = await api(path(), { method: 'PATCH', body });
      took(next, 'انحفظت المعلومات ✅');
    },
    rules: async () => {
      const body = { permsFree: $('#cfFree', d).checked };
      if (!$('#cfGreet', d).disabled) body.greetings = $('#cfGreet', d).checked;
      if (!$('#cfWa', d).disabled) body.whatsapp = $('#cfWa', d).checked;
      took(await api(path(), { method: 'PATCH', body }), 'انحفظ ✅');
    },
    rmphoto: async () => {
      if (!(await confirmDialog('حذف الصورة', 'نحذف الصورة الشخصية لهذا الزبون؟', { ok: 'إي، احذف', cancel: 'لا' }))) return;
      await api(path('/photo'), { method: 'DELETE' }); await again('انحذفت الصورة');
    },
    cup: async () => {
      if (!(await confirmDialog('🎁 كوب مجاني هدية', `نضيف كوب مجاني لكارت ${r.card.name || code}؟ يوصل إشعار بالهدية، ويبقى صالح حسب «مدة الهدايا» بالإعدادات.`, { ok: 'إي، هدية', cancel: 'لا' }))) return;
      const g = await api(path('/gift'), { method: 'POST', body: {} }); await again(`انضاف الكوب 🎁 صالح لحد ${g.untilLabel || ''}`);
    },
    stamps: async () => {
      const f = await ctx.formDialog('☕ أختام هدية', `<div class="field"><label for="gsN">كم ختم؟</label><input class="input tnum" id="gsN" name="count" type="number" min="1" max="10" value="1" required inputmode="numeric"></div><div class="field"><label for="gsT">السبب (يطلع للزبون)</label><input class="input" id="gsT" name="note" maxlength="80" placeholder="مثلاً: تعويض عن طلب متأخر"></div>`, 'أضف');
      if (!f) return; const g = await api(path('/stamps'), { method: 'POST', body: { count: Number(f.count), note: f.note } }); await again(`انضاف ${stampsWord(Number(f.count))} هدية${g.earned ? ' وتعبّى كوب مجاني 🎉' : ''}`);
    },
    points: async () => {
      const f = await ctx.formDialog('⭐ نقاط هدية', '<div class="field"><label for="ptsN">كم نقطة؟</label><input class="input tnum" id="ptsN" name="points" type="number" min="1" max="1000" value="20" required inputmode="numeric"></div><div class="field"><label for="ptsR">السبب (يطلع للزبون)</label><input class="input" id="ptsR" name="reason" maxlength="60" placeholder="مثلاً: 🏆 الفوز بمسابقة الشهر"></div>', 'اهدي النقاط');
      if (!f) return; const g = await api(path('/points'), { method: 'POST', body: { points: Number(f.points), reason: f.reason } }); await again(g.stamps ? '⭐ انضافت النقاط، وتعبّى كوب: ختم هدية ☕' : '⭐ انضافت النقاط');
    },
    msg: async () => {
      const f = await ctx.formDialog('🔔 إشعار خاص', `<div data-ideas></div><div class="field"><label for="pmT">النص (يوصل إشعار على كارته)</label><textarea class="input" id="pmT" name="text" maxlength="400" required placeholder="{name}، [وحشتنا|وحشتينا] 💛 [مر|مري] علينا"></textarea><small>${ctx.genderHint}</small></div>`, 'أرسل', ctx.withIdeas(r.card.gender));
      if (!f) return; const g = await api(path('/notify'), { method: 'POST', body: { text: f.text } });
      if (!g.delivered) return toast('ما وصل: الإشعارات مو مفعّلة على موبايله. الرسالة تطلعله من يفتح كارته', 'err'); await again('🔔 وصل الإشعار');
    },
    story: async () => {
      if (!(await confirmDialog('📸 ستوري (+5)', 'شفتوا الستوري وهو حلو واحترافي ويذكر CHA i ENJOY؟ إذا عادي، لا تضيفون.', { ok: 'إي +5', cancel: 'لا' }))) return;
      const g = await api(path('/story'), { method: 'POST', body: {} }); await again(`📸 انضافت +${g.points || 5} نقاط ستوري ⭐`);
    },
    fix: async () => {
      const what = $('#cfFixW', d).value; const count = Number($('#cfFixN', d).value); const why = $('#cfFixR', d).value; const word = { stamps: 'أختام', points: 'نقاط', cup: 'أكواب مجانية' }[what];
      if (why.trim().length < 3) return toast('اكتبوا السبب، حتى يبقى بالسجل', 'err');
      if (!(await confirmDialog('🛠️ تأكيد التصحيح', `نسحب ${count} (${word}) من كارت ${r.card.name || code}؟ السبب: ${why.trim()}`, { ok: 'إي، اسحب', cancel: 'لا' }))) return;
      took(await api(path('/fix'), { method: 'POST', body: { what, count, why, tell: $('#cfFixT', d).checked } }), 'تصحّح الكارت ✅');
    },
    pause: async () => {
      if (r.paused) { if (await confirmDialog('▶️ نرجّع الكارت؟', 'يرجع الكارت يشتغل مثل قبل، بكل أختامه ونقاطه.', { ok: 'إي، رجّعوه', cancel: 'لا' })) took(await api(path('/pause'), { method: 'POST', body: { on: false } }), 'رجع الكارت شغّال ✅'); return; }
      took(await api(path('/pause'), { method: 'POST', body: { on: true, why: $('#cfPauseR', d).value } }), 'توقف الكارت مؤقتاً');
    },
    del: async () => {
      if ($('#cfDel', d).value.trim().toUpperCase() !== r.card.code) return toast('اكتبوا الكود بالضبط للتأكيد', 'err');
      await api(path(), { method: 'DELETE', body: { confirm: $('#cfDel', d).value.trim(), reason: $('#cfDelR', d).value } }); toast('انحذف الحساب', 'ok'); d.close(); ctx.refresh();
    },
  };
  d.addEventListener('click', async (e) => {
    const wa = e.target.closest('a[data-cfwa]'); if (wa) api(path('/link'), { method: 'POST', body: { how: 'whatsapp' } }).catch(() => {});
    const b = e.target.closest('button[data-cf]'); if (!b || b.disabled) return;
    const wait = !['x', 'copy', 'qr'].includes(b.dataset.cf); if (wait) b.disabled = true;
    try { await ACT[b.dataset.cf](); } catch (err) { toast(err.message, 'err'); } finally { if (b.isConnected) b.disabled = false; }
  });
  d.addEventListener('toggle', (e) => { if (e.target.dataset?.sec && e.target.open) open = e.target.dataset.sec; else if (e.target.dataset?.sec === open) open = ''; }, true);
  d.addEventListener('focusin', (e) => { if (e.target.id === 'cfLink') e.target.select(); });
  paint(); d.showModal(); d.scrollTop = 0;
}

function view(r, ctx, open) {
  const c = r.card; const f = c.gender === 'f'; const h = (m, w) => (f ? w : m);
  const key = c.avatar?.key || defaultChar(c.gender); const p = r.reach;
  const face = r.hasPhoto ? `<img class="cf-ph" src="/api/admin/card/${esc(c.code)}/photo.jpg" alt="صورة ${esc(c.name || 'الزبون')}" width="96" height="96">` : `<div class="cf-fig">${figureHtml(key, c.avatar?.stage || c.tier.index || 0, { h: 128 })}</div>`;
  const chip = (on, yes, no) => `<span class="cf-chip ${on ? 'on' : ''}">${on ? yes : no}</span>`;
  const bday = r.birthday ? (r.birthYear ? `${r.birthYear}-${r.birthday}` : '') : '';
  const sec = (id, title, body, cls = '') => `<details class="cf-sec ${cls}" data-sec="${id}" ${open === id ? 'open' : ''}><summary>${title}</summary><div class="cf-body">${body}</div></details>`;
  const mute = (v, word) => (v === 1 ? `${h('هو وقّفها', 'هي وقّفتها')} من ${h('كارته', 'كارتها')}، وبس ${h('هو يكدر يرجعها', 'هي تكدر ترجعها')}` : word);
  return `<div class="cf-top"><h2 id="cfName">${esc(c.name || 'بدون اسم')}</h2><button type="button" class="btn small ghost" data-cf="x" aria-label="إغلاق">✕</button></div>
  ${r.paused ? `<div class="note rust"><b>⏸️ الكارت موقوف مؤقتاً</b> من ${esc(relTime(r.paused.at))}. السبب: ${esc(r.paused.why)}</div>` : ''}
  <div class="cf-hero">${face}<div class="cf-id">
      <div>${ctx.tierLabel(c.tier.key, c.gender)}</div>
      <div class="cf-line"><span class="num">${esc(c.code)}</span>${r.phoneLocal ? ` · <span class="num">${esc(r.phoneLocal)}</span>` : ''}</div>
      <div class="cf-line">${c.visits ? `آخر زيارة ${esc(relTime(c.lastVisitAt))}` : `بعد ما ${h('زارنا', 'زارتنا')}`} · ${h('مسجّل', 'مسجّلة')} من ${esc(relTime(r.createdAt))}</div>
      <div class="cf-chips">${chip(p.devices > 0, '🔔 الإشعارات شغّالة', '🔕 بدون إشعارات')}${chip(p.location, '📍 الموقع', '📍 بدون موقع')}${p.google || p.apple ? `<span class="cf-chip on">👛 ${p.google ? 'محفظة Google' : 'محفظة Apple'}</span>` : ''}${c.isStaff ? '<span class="cf-chip on">🧑‍🍳 موظف</span>' : ''}</div>
      ${r.hasPhoto ? '<button type="button" class="linkbtn" data-cf="rmphoto">حذف الصورة</button>' : ''}</div></div>
  <dl class="cf-nums"><div><dt>الأختام</dt><dd class="tnum">${c.stamps}/${c.perReward}</dd></div><div><dt>أكواب مجانية</dt><dd class="tnum">${c.rewards}</dd></div>${c.points ? `<div><dt>النقاط</dt><dd class="tnum">${c.points.points}</dd></div>` : ''}<div><dt>الزيارات</dt><dd class="tnum">${c.visits}</dd></div></dl>

  <section class="cf-link" aria-labelledby="cfLT"><h3 id="cfLT">🔗 رابط ${h('كارته', 'كارتها')}</h3>
    <p>${h('ضيّع كارته أو بدّل موبايله؟ دزّوله رابطه، ويرجعله', 'ضيّعت كارتها أو بدّلت موبايلها؟ دزّولها رابطها، ويرجعلها')} كل شي مثل ما هو.</p>
    <input class="input num" id="cfLink" readonly dir="ltr" value="${esc(r.link)}" aria-label="رابط الكارت">
    <div class="cf-lb"><button type="button" class="btn" data-cf="copy">📋 نسخ الرابط</button>${r.whatsappLink ? `<a class="btn wa" data-cfwa href="${esc(r.whatsappLink)}" target="_blank" rel="noopener">💬 ${h('دزّوله', 'دزّولها')} بالواتساب</a>` : ''}<button type="button" class="btn ghost" data-cf="qr">📱 كود QR</button></div>
    <small>الرابط يفتح الكارت كامل، فلا يوصل لغير ${h('صاحبه', 'صاحبته')}. تأكدوا إن الطلب من الرقم المسجل.</small></section>

  <div class="cf-acts" role="group" aria-label="هدايا ورسائل"><button type="button" data-cf="cup"><i>🎁</i>كوب هدية</button><button type="button" data-cf="stamps"><i>☕</i>أختام هدية</button>${ctx.pointsOn() ? '<button type="button" data-cf="points"><i>⭐</i>نقاط هدية</button>' : ''}<button type="button" data-cf="msg"><i>🔔</i>إشعار خاص</button>${c.instagram ? '<button type="button" data-cf="story"><i>📸</i>ستوري +5</button>' : ''}</div>

  ${sec('info', '✏️ المعلومات', `<div class="field"><label for="cfNm">الاسم</label><input class="input" id="cfNm" maxlength="40" value="${esc(c.name || '')}"></div>
    <div class="cf-two"><div class="field"><label for="cfPh">رقم الواتساب</label><input class="input num" id="cfPh" dir="ltr" inputmode="tel" maxlength="20" value="${esc(r.phoneLocal || '')}"></div>
      <div class="field"><label for="cfG">شلون نحچي ${h('وياه', 'وياها')}؟</label><select class="input" id="cfG">${opt('m', '👦 بصيغة ولد', c.gender)}${opt('f', '👧 بصيغة بنت', c.gender)}</select></div>
      <div class="field"><label for="cfB">تاريخ الميلاد</label><input class="input num" id="cfB" type="date" max="${new Date().toISOString().slice(0, 10)}" value="${esc(bday)}">${r.birthday && !r.birthYear ? `<small>المحفوظ ${esc(r.birthday.split('-').reverse().join('/'))} بدون سنة</small>` : ''}</div>
      <div class="field"><label for="cfOcc">الشغل</label><select class="input" id="cfOcc">${opt('', '—', c.occupation)}${opt('student', 'طالب/ة 🎓', c.occupation)}${opt('employee', 'موظف/ة', c.occupation)}${opt('self', 'عمل حر', c.occupation)}${opt('other', 'غير ذلك', c.occupation)}</select></div>
      <div class="field"><label for="cfIg">انستغرام</label><input class="input" id="cfIg" maxlength="30" dir="ltr" value="${esc(c.instagram || '')}" placeholder="بدون @"></div></div>
    <label class="check"><input type="checkbox" id="cfStaff" ${c.isStaff ? 'checked' : ''}> 🧑‍🍳 موظف بالمحل (كوب الموظف بالسعر المخفّض)</label>
    <button type="button" class="btn" data-cf="save">💾 حفظ المعلومات</button>`)}
  ${sec('hist', `🧾 السجل <small>(${r.history.length})</small>`, r.history.length ? `<ol class="cf-hist">${r.history.map((x) => `<li><i aria-hidden="true">${x.icon}</i><div><b>${esc(x.text)}</b>${x.orderNo ? ` <span class="num cf-no">طلب ${esc(x.orderNo)}</span>` : ''}${x.note ? `<p>${esc(x.note)}</p>` : ''}<small>${esc(fmtDateTime(x.at))}${x.by ? ` · ${esc(x.by)}` : ''}</small></div></li>`).join('')}</ol>` : '<p class="muted">بعد ماكو شي بالسجل.</p>')}
  ${sec('fix', '🛠️ تصحيح غلط', `<p>انضاف شي بالغلط؟ اسحبوه من هنا. الموجود هسه: الأختام ${c.stamps}${c.points ? `، النقاط ${c.points.points}` : ''}، الأكواب المجانية ${c.rewards}.</p>
    <div class="cf-two"><div class="field"><label for="cfFixW">شنو نسحب؟</label><select class="input" id="cfFixW">${opt('stamps', '☕ أختام', '')}${c.points ? opt('points', '⭐ نقاط', '') : ''}${opt('cup', '🎁 كوب مجاني', '')}</select></div>
      <div class="field"><label for="cfFixN">العدد</label><input class="input tnum" id="cfFixN" type="number" min="1" max="1000" value="1" inputmode="numeric"></div></div>
    <div class="field"><label for="cfFixR">السبب</label><input class="input" id="cfFixR" maxlength="80" placeholder="مثلاً: الختم انحط على كارت غلط"></div>
    <label class="check"><input type="checkbox" id="cfFixT"> 🔔 ${h('خبّروه بالتصحيح والسبب', 'خبّروها بالتصحيح والسبب')}</label>
    <button type="button" class="btn" data-cf="fix">اسحب وصحّح</button>`)}
  ${sec('rules', '🔕 الرسائل وشرط التفعيل', `${sw('cfGreet', 'التهاني', mute(r.mute.greetings, 'الجمعة، رمضان، والمناسبات'), !r.mute.greetings, r.mute.greetings === 1)}${sw('cfWa', 'رسائل الواتساب', mute(r.mute.whatsapp, 'من واتساب المحل'), !r.mute.whatsapp, r.mute.whatsapp === 1)}
    ${sw('cfFree', 'افتحوا الكود بدون شرط', `إذا ${h('موبايله', 'موبايلها')} ما يقبل الإشعارات أو الموقع`, r.permsFree)}<button type="button" class="btn" data-cf="rules">💾 حفظ</button>`)}
  ${sec('pause', r.paused ? '▶️ رجّعوا الكارت' : '⏸️ إيقاف مؤقت', r.paused ? '<p>يرجع الكارت يشتغل بكل أختامه ونقاطه.</p><button type="button" class="btn" data-cf="pause">▶️ رجّعوه</button>' : '<p>الكارت يوكف وما ينمسح منه شي: ما ينضاف ختم، وما ينصرف كوب، والكود ما يطلع للزبون. ترجعونه بأي وقت.</p><div class="field"><label for="cfPauseR">السبب (للسجل، ما يطلع للزبون)</label><input class="input" id="cfPauseR" maxlength="80"></div><button type="button" class="btn" data-cf="pause">⏸️ أوقفوا الكارت</button>')}
  ${sec('del', '🚫 حذف نهائي', `<p>يتحذف الكارت وكل نقاطه وأختامه وصورته، وما يرجع. إذا السبب مؤقت، الإيقاف أحسن. اكتبوا الكود <b class="num">${esc(c.code)}</b> للتأكيد.</p>
    <div class="cf-two"><div class="field"><label for="cfDel">الكود</label><input class="input num" id="cfDel" dir="ltr" autocomplete="off"></div><div class="field"><label for="cfDelR">السبب (يبقى بالسجل)</label><input class="input" id="cfDelR" maxlength="80"></div></div><button type="button" class="btn cf-danger" data-cf="del">حذف نهائي</button>`, 'danger')}`;
}
