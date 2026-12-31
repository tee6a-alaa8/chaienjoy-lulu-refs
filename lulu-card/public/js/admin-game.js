// لوحة صاحب المحل: قسم «مطبخ لولو». شنو دا يصير باللعبة، والسؤال الأهم: اللي يلعبون يزورون أكثر؟
import { $, $$, api, esc, toast, confirmDialog } from './common.js';
import { DRINKS, drinkById } from '/shared/kitchen.js';

const dayAr = (ymd) => new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${ymd}T12:00:00Z`));
const daysAr = (n) => (n === 1 ? 'يوم' : n === 2 ? 'يومين' : `${n} ${n <= 10 ? 'أيام' : 'يوم'}`);
const roundsAr = (n) => (n === 1 ? 'جولة وحدة' : n === 2 ? 'جولتين' : `${n} ${n >= 3 && n <= 10 ? 'جولات' : 'جولة'}`);
const sw = (k, label, v) => `<label class="switch"><span>${label}</span><input type="checkbox" name="${k}" ${v ? 'checked' : ''}></label>`;
const num = (k, label, v, min, max, hint = '') => `<div class="field"><label for="g-${k}">${label}</label><input class="input tnum" id="g-${k}" name="${k}" type="number" min="${min}" max="${max}" inputmode="numeric" value="${esc(v)}">${hint ? `<small>${hint}</small>` : ''}</div>`;
const kpi = (k, v, d) => `<div class="kpi"><div class="k">${k}</div><div class="v tnum">${v}</div><div class="d">${d}</div></div>`;
const pic = (id) => `<img src="img/kitchen/d-${id}.webp" alt="">`;

function verdict(c) {
  if (c.players < 5 || c.others < 5) return 'بعد ما يصير عندكم 5 لاعبين أو أكثر، تطلع المقارنة هنا بشكل يعتمد عليه.';
  if (c.playersVisits <= c.othersVisits) return 'لحد هسه اللي يلعبون ما يزورون أكثر. جربوا تثبتون «صنف اليوم» على مشروب جديد.';
  const more = Math.round((c.playersVisits / Math.max(c.othersVisits, 0.1) - 1) * 100);
  return `اللي يلعبون زاروكم أكثر بـ ${more}٪. بس انتبهوا: ممكن هم أصلاً زبائنكم الأوفى.`;
}

function compareCard(c) {
  const top = Math.max(c.playersVisits, c.othersVisits, 0.1);
  const row = (me, label, n, v) => `<div class="r${me}"><span>${label} (${n})</span><b class="tnum">${v}</b><span class="bar"><i style="width:${Math.round((v / top) * 100)}%"></i></span></div>`;
  return `<div class="card stack"><h3>هل اللعبة تجيب زبائن؟</h3>
    <p class="muted" style="margin:0">معدل الزيارات للزبون الواحد بآخر 30 يوم.</p>
    <div class="vs">${row(' me', 'اللي يلعبون', c.players, c.playersVisits)}${row('', 'اللي ما يلعبون', c.others, c.othersVisits)}</div>
    <p style="margin:0">${verdict(c)}</p></div>`;
}

const drinksCard = (list) => `<div class="card stack"><h3>أكثر المشروبات تنلعب</h3>${list.length
  ? `<ul class="gdrinks">${list.map((d) => `<li>${pic(d.drink)}<span>${esc(drinkById(d.drink)?.name || '')}<br><small class="muted">${roundsAr(d.n)}</small></span></li>`).join('')}</ul>`
  : '<p class="muted">ماكو جولات بعد.</p>'}</div>`;

const boardCard = (top) => `<div class="card stack"><h3>ترتيب هالأسبوع</h3>${top.length
  ? `<div class="tablewrap"><table style="min-width:0"><thead><tr><th>#</th><th>الاسم</th><th>المجموع</th><th>لعب</th></tr></thead><tbody>${top.map((x) => `<tr><td class="tnum">${x.position}</td><td><b>${esc(x.name || '—')}</b></td><td class="tnum">${x.total}</td><td>${daysAr(x.days)}</td></tr>`).join('')}</tbody></table></div>`
  : '<p class="muted">بعد محد لعب هالأسبوع.</p>'}
  <small class="muted">الأول ياخذ كوب مجاني واحد يوم السبت تلقائياً، ويوصله إشعار. إعداداته بتبويب الدوري. الموظفين ما يدخلون بالمسابقة.</small></div>`;

const championsCard = (list) => `<div class="card stack"><h3>أبطال الأسابيع السابقة</h3>${list.length
  ? `<ul class="list">${list.map((x) => `<li><span>🏆 <b>${esc(x.name || '—')}</b><br><small class="muted">أسبوع ${esc(dayAr(x.week))}</small></span><span class="tnum">${x.score}</span></li>`).join('')}</ul>`
  : '<p class="muted">أول بطل يطلع يوم السبت.</p>'}</div>`;

function formCard(set, s, day) {
  const stars = [0, 1, 2].map((i) => `<div class="field"><label for="gp${i}">${'⭐'.repeat(i + 1)}</label><input class="input tnum" id="gp${i}" data-gp type="number" min="0" max="20" inputmode="numeric" value="${set.points[i]}"></div>`).join('');
  return `<form class="card stack" id="gameForm"><h3>إعدادات اللعبة</h3>
    ${sw('game_enabled', 'اللعبة شغّالة للزبائن', set.enabled)}
    ${sw('game_champion', 'مسابقة بطل الأسبوع (كوب مجاني واحد)', set.champion)}
    <div class="field"><label for="g-drink">صنف اليوم</label>
      <select class="input" id="g-drink" name="game_drink"><option value="">يتبدل لوحده كل يوم</option>${DRINKS.map((x) => `<option value="${x.key}" ${set.drink === x.key ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <small>إذا تريدون تروّجون لمشروب معين، ثبتوه هنا ويبقى لحد ما تبدلونه.</small></div>
    <div class="daynow">${pic(day.id)}<span>صنف اليوم هسه:<br><b>${esc(day.name)}</b></span></div>
    <div class="field"><span class="lbl">كم نقطة لكل نتيجة؟</span><div class="three">${stars}</div></div>
    <div class="two">${num('game_tries', 'كم محاولة باليوم؟', set.tries, 1, 10, 'أحسن محاولة بس تنحسب.')}${num('game_month_cap', 'أكثر نقاط بالشهر للزبون', set.monthCap, 0, 500, `كل ${s.points_per_stamp} نقطة = ختم هدية.`)}</div>
    <div class="two">${num('game_pending_days', 'النقاط تنتظر الزيارة كم يوم؟', set.pendingDays, 1, 30, 'بعدها تروح.')}${num('gift_days_champion', 'كوب البطل صالح كم يوم؟', s.gift_days_champion, 1, 90)}</div>
    <p class="muted" style="margin:0" id="gameCost"></p>
    <button class="btn">حفظ إعدادات اللعبة</button></form>`;
}

// ---------- شلّة لولو ----------
const whenAr = (iso) => new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long', timeZone: 'Asia/Baghdad' }).format(new Date(iso));
function shillaCards(x) {
  const g = x.settings;
  const report = (r) => `<li><span><b>${esc(r.reason)}</b><br><small class="muted">شلّة «${esc(r.shillaName)}» · من ${esc(r.by)}${r.about ? ` · عن ${esc(r.about)}` : ''} · ${esc(whenAr(r.at))}</small></span><span class="row">${r.open ? `<button type="button" class="btn small ghost" data-shdel="${r.shilla}">حذف الشلّة</button>` : ''}<button type="button" class="btn small" data-shdone="${r.id}">تمت المراجعة</button></span></li>`;
  const row = (s) => `<tr><td><b>${esc(s.name)}</b><br><small class="muted">من ${esc(whenAr(s.at))}</small></td><td>${s.members.map((m) => esc(m.name)).join('، ')}</td><td class="tnum"><bdi dir="ltr">${s.have} / ${s.goal}</bdi></td><td class="tnum">${s.cups}</td><td><button type="button" class="btn small ghost" data-shdel="${s.id}" aria-label="حذف شلّة ${esc(s.name)}">حذف</button></td></tr>`;
  return `<div class="card stack" id="shBox"><h3>شلّة لولو</h3>
    <div class="kpis">${kpi('الشلل', x.shillas.length, `${x.people} زبون`)}${kpi('تلاقوا بالمحل', x.meets, 'آخر 30 يوم')}${kpi('نقاط انضافت للشلل', x.points.given, `تنتظر شراء: ${x.points.pending}`)}</div>
    ${x.reports.length ? `<div class="note gold"><b>🚩 تبليغات تنتظركم (${x.reports.length})</b><ul class="list">${x.reports.map(report).join('')}</ul></div>` : ''}
    ${x.shillas.length ? `<div class="tablewrap"><table><thead><tr><th>الشلّة</th><th>الأعضاء</th><th>كوب هالأسبوع</th><th>أكواب امتلت</th><th></th></tr></thead><tbody>${x.shillas.slice(0, 40).map(row).join('')}</tbody></table></div>` : '<p class="muted">بعد ماكو شلل. أول ما زبون يسوّي شلّة تطلع هنا.</p>'}
    <form class="stack" id="shillaForm"><h3>إعدادات الشلّة</h3>${sw('shilla_enabled', 'الشلّة شغّالة للزبائن', g.enabled)}
      <div class="two">${num('shilla_cup_points', 'نقاط امتلاء الكوب الكبير', g.cupPoints, 0, 50, 'لكل واحد شارك، وتنضاف بأول شراء.')}${num('shilla_meet_points', 'نقاط «نتلاقى بالمحل»', g.meetPoints, 0, 50, 'تنضاف مباشرة، لأنهم اشتروا.')}</div>
      ${num('shilla_meet_need', 'كم صديق لازم يشترون بنفس اليوم؟', g.meetNeed, 2, 6)}
      <p class="muted" style="margin:0">كل نقاط الشلّة تدخل بنفس حد اللعب الشهري للزبون. السوالف جمل وملصقات جاهزة بس، والأصدقاء يشوفون الاسم الأول والشخصية والنتيجة.</p>
      <button class="btn">حفظ إعدادات الشلّة</button></form></div>`;
}

export async function loadGame() {
  const el = $('#tab-game');
  try {
    const [g, { settings: s }, sh] = await Promise.all([api('/admin/kitchen'), api('/admin/settings'), api('/admin/shillas')]);
    el.innerHTML = `${g.settings.enabled ? '' : '<div class="note gold">اللعبة مطفية هسه، والزبائن ما يشوفونها. شغّلوها من الإعدادات تحت.</div>'}
      <div class="kpis">
        ${kpi('لعبوا اليوم', g.today.players, roundsAr(g.today.rounds))}
        ${kpi('لاعبين هالأسبوع', g.week.players, `${roundsAr(g.week.rounds)} · يخلص ${esc(dayAr(g.week.to))}`)}
        ${kpi('نقاط تنتظر زيارة', g.points.pending, 'تنضاف بس إذا اشتروا')}
        ${kpi('نقاط انضافت ويا الشراء', g.points.taken, `آخر 30 يوم · راحت بدون زيارة: ${g.points.lost}`)}
      </div>
      <div class="grid2">${compareCard(g.compare)}${drinksCard(g.drinks)}</div>
      <div class="grid2">${boardCard(g.week.top)}${championsCard(g.champions)}</div>
      ${shillaCards(sh)}
      ${formCard(g.settings, s, drinkById(g.daily))}`;
    const cap = $('#g-game_month_cap');
    const cost = () => {
      const st = Math.floor(((Number(cap.value) || 0) / s.points_per_stamp) * 10) / 10;
      $('#gameCost').textContent = `أكثر شي تكلفكم اللعبة: ${st === 1 ? 'ختم واحد' : st === 2 ? 'ختمين' : `${st} ختم`} بالشهر لكل زبون يلعب ويشتري، ويا كوب البطل كل أسبوع.`;
    };
    cost(); cap.addEventListener('input', cost);
  } catch (err) {
    el.innerHTML = `<div class="card stack"><p>${esc(err.message)}</p><button class="btn small" data-goto="game">جربوا مرة ثانية</button></div>`;
  }
}

$('#tab-game').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target; const btn = $('button.btn', f); btn.disabled = true;
  const body = f.id === 'gameForm' ? { game_points: $$('[data-gp]', f).map((x) => Number(x.value) || 0) } : {};
  for (const x of f.elements) {
    if (!x.name) continue;
    x.removeAttribute('aria-invalid');
    body[x.name] = x.type === 'checkbox' ? x.checked : x.type === 'number' ? Number(x.value) : x.value;
  }
  try {
    await api('/admin/settings', { method: 'PUT', body });
    toast('انحفظت الإعدادات ✅', 'ok');
    loadGame();
  } catch (err) {
    btn.disabled = false; toast(err.message, 'err');
    for (const k of err.body?.fields || []) f.elements[k]?.setAttribute('aria-invalid', 'true');
  }
});

$('#tab-game').addEventListener('click', async (e) => {
  const del = e.target.closest('[data-shdel]'); const done = e.target.closest('[data-shdone]'); if (!del && !done) return;
  if (del && !await confirmDialog('حذف هاي الشلّة؟', 'ينمسح كوبها وسوالفها، والزبائن تبقى كروتهم ونقاطهم. ما ترجع بعد الحذف.', { ok: 'إي، احذفوها' })) return;
  try {
    if (del) await api(`/admin/shillas/${del.dataset.shdel}`, { method: 'DELETE' });
    else await api(`/admin/shillas/reports/${done.dataset.shdone}/done`, { method: 'POST', body: {} });
    toast('تم ✅', 'ok'); loadGame();
  } catch (err) { toast(err.message, 'err'); }
});
