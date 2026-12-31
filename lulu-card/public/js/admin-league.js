// لوحة صاحب المحل: «دوري لولو». السؤال الأول: الجوائز شگد كلفت وشگد جابت؟
import { $, api, esc, toast, confirmDialog, customersN } from './common.js';

const iqd = (n) => `${Math.round(n).toLocaleString('en-US')} د`;
const cupsAr = (n) => (n === 0 ? 'ولا كوب' : n === 1 ? 'كوب واحد' : n === 2 ? 'كوبين' : `${n} ${n <= 10 ? 'أكواب' : 'كوب'}`);
const dayAr = (ymd) => new Intl.DateTimeFormat('ar-IQ-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${ymd}T12:00:00Z`));
const sw = (k, label, v, hint = '') => `<label class="switch"><span>${label}${hint ? `<br><small class="muted">${hint}</small>` : ''}</span><input type="checkbox" name="${k}" ${v ? 'checked' : ''}></label>`;
const num = (k, label, v, min, max, hint = '') => `<div class="field"><label for="lg-${k}">${label}</label><input class="input tnum" id="lg-${k}" name="${k}" type="number" min="${min}" max="${max}" inputmode="numeric" value="${esc(v)}">${hint ? `<small>${hint}</small>` : ''}</div>`;
const kpi = (k, v, d) => `<div class="kpi"><div class="k">${k}</div><div class="v tnum">${v}</div><div class="d">${d}</div></div>`;

function ledgerCard(x) {
  const t = x.ledger.reduce((a, r) => ({ cost: a.cost + r.cost, sales: a.sales + r.sales, cups: a.cups + r.cups }), { cost: 0, sales: 0, cups: 0 });
  const verdict = !t.cost ? 'أول ما تنصرف جائزة، يطلع هنا شگد كلفت وشگد جابت وياها.' : t.sales >= t.cost * 3 ? `الجوائز ماشية زين: كل ${iqd(1000)} كلفة وياها ${iqd((t.sales / t.cost) * 1000)} مبيعات.` : 'المبيعات وياها أقل من 3 أضعاف الكلفة. جربوا تصغّرون الجائزة أو تطفوها.';
  return `<div class="card stack"><h3>حساب كل جائزة (آخر 30 يوم)</h3>
    ${x.ledger.length ? `<div class="tablewrap"><table><thead><tr><th>الجائزة</th><th>انعطت</th><th>انصرفت</th><th>تنتظر</th><th>راحت</th><th>أكواب مدفوعة وياها</th><th>كلفت</th><th>مبيعات وياها</th></tr></thead><tbody>${x.ledger.map((r) => `<tr><td><b>${esc(r.label)}</b><br><small class="muted">${esc(r.text)}</small></td><td class="tnum">${r.given}</td><td class="tnum">${r.used}</td><td class="tnum">${r.waiting}</td><td class="tnum">${r.expired}</td><td class="tnum">${r.cups}</td><td class="tnum">${iqd(r.cost)}</td><td class="tnum">${iqd(r.sales)}</td></tr>`).join('')}</tbody></table></div>` : ''}
    <p style="margin:0">${verdict}</p><small class="muted">الكلفة والمبيعات محسوبة من أرقامكم تحت (كلفة الكوب وسعره). اللي راحت بدون صرف ما كلفت شي. ومو كل المبيعات بسبب الجائزة، بعضها كان يصير بدونها.</small></div>`;
}
function weekCard(x) {
  const g = (y) => `<li><span><b>المجموعة ${y.grp} · ${esc(y.level)}</b> <small class="muted">${customersN(y.n)}${y.prizes ? '' : ' · بدون جوائز (وصل السقف)'}</small><br>${y.top.map((p, i) => `${['🥇', '🥈', '🥉'][i]} ${esc(p.name || '—')} <span class="tnum muted">${p.stars}</span>`).join(' &nbsp; ')}</span></li>`;
  return `<div class="card stack"><h3>هذا الأسبوع</h3>${x.week.groups.length ? `<ul class="list">${x.week.groups.map(g).join('')}</ul>` : '<p class="muted">بعد محد دخل السباق. يدخلون وحدهم ويا أول ختم أو جولة.</p>'}<small class="muted">النتائج والجوائز تنزل يوم السبت الساعة 10 الصبح وحدها، والموظفين ما يدخلون.</small></div>`;
}
const monthCard = (x) => `<div class="card stack"><h3>سباق زبون الشهر</h3>${x.month.top.length ? `<ul class="list">${x.month.top.map((p) => `<li><span><span class="tnum">${p.pos}.</span> <b>${esc(p.name || '—')}</b></span><span class="tnum">${p.stars} ⭐</span></li>`).join('')}</ul>` : '<p class="muted">يبدي ويا أول نجوم الشهر.</p>'}<small class="muted">أول يوم بالشهر الجديد يوصله كوب مجاني ينصرف ويا مشروب مدفوع.</small></div>`;
function startCard(s) {
  return `<div class="card stack"><h3>🌱 ختم البداية</h3><p style="margin:0">للي سجّلوا وما اشتروا ولا مرة: أول مشروب ياخذون وياه ختم ثاني هدية. صالح ${s.days} أيام، ومرة وحدة لكل زبون.</p>
    <p style="margin:0"><b class="tnum">${customersN(s.n)}</b> ينطبق عليهم هسه، و<b class="tnum">${s.notify}</b> منهم يوصلهم إشعار. الباقين يشوفونه أول ما يفتحون كارتهم.</p>
    <p class="muted" style="margin:0">إذا اشتروا كلهم، أكثر كلفة: ${iqd(s.maxCost)}، وبس من يشترون.</p>
    <button type="button" class="btn" id="lgStart" ${s.n ? '' : 'disabled'}>${s.n ? `أرسلوه لـ ${customersN(s.n)}` : 'ماكو أحد ينطبق عليه هسه'}</button></div>`;
}
function formCard(g) {
  return `<form class="card stack" id="leagueForm"><h3>إعدادات الدوري والجوائز</h3>
    ${sw('league_enabled', 'الدوري شغّال للزبائن', g.enabled)}${sw('league_push', 'إشعارات المنافسة', g.push, 'وحدة باليوم وثلاثة بالأسبوع لكل زبون، وماكو بالليل')}
    ${sw('league_quiet_double', 'نجوم دبل بساعات الهدوء', g.quietDouble, g.quiet ? `من ${g.quiet.from}:00 لـ ${g.quiet.to}:00. تتغير من الإعدادات، وما تكلف شي` : 'حددوا ساعات الهدوء من الإعدادات')}
    <h3 style="margin-top:6px">الجوائز</h3>${sw('league_prizes', 'جوائز كل سبت', g.prizes, 'الأول إضافة مجانية ويا مشروبه، والثاني والثالث نقاط')}${sw('league_month', 'كوب زبون الشهر', g.month)}${sw('prize_with_purchase', 'الجوائز ويا شراء بس', g.withPurchase, 'هذا اللي يخلي كل جائزة تجيب زيارة مدفوعة')}
    <div class="two">${num('league_points_2', 'نقاط الثاني', g.points[1], 0, 100)}${num('league_points_3', 'نقاط الثالث', g.points[2], 0, 100)}</div>
    <div class="two">${num('league_prize_days', 'جائزة السبت صالحة كم يوم؟', g.days, 1, 30)}${num('prize_cap', 'سقف كلفة الجوائز بالشهر (دينار)', g.cap, 0, 10000000, 'إذا وصل، المجموعات الجديدة تتنافس على التاج بس. الجائزة الموعودة ما تنسحب.')}</div>
    <h3 style="margin-top:6px">أرقامكم (حتى الحساب يكون حقيقي)</h3>
    <div style="display:grid;gap:10px;align-items:end;grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${num('cost_cup', 'كلفة مواد الكوب', g.costCup, 0, 100000)}${num('cost_addon', 'كلفة الإضافة', g.costAddon, 0, 100000)}${num('price_cup', 'معدل سعر الكوب', g.priceCup, 0, 1000000)}</div>
    <small class="muted">كلفة المواد هنا تقدير. اكتبوا الرقم الحقيقي مالتكم.</small><button class="btn">حفظ</button></form>`;
}
export async function loadLeague() {
  const el = $('#tab-league');
  try {
    const x = await api('/admin/league'); const b = x.budget; const pct = b.cap ? Math.min(100, Math.round((b.spent / b.cap) * 100)) : 100; const pl = x.week.players;
    el.innerHTML = `${!x.settings.enabled ? '<div class="note gold">الدوري مطفي هسه. شغّلوه من الإعدادات تحت.</div>' : x.on ? '' : `<div class="note gold">الدوري يبدي ${esc(x.fromLabel)}، حتى الأسبوع الماشي يكمل بالقواعد القديمة.</div>`}
      <div class="kpis">${kpi('بالسباق هذا الأسبوع', pl, customersN(pl).replace(/^\d+ /, ''))}${kpi('المجموعات', x.week.groups.length, `ينتهي ${esc(dayAr(x.week.to))}`)}${kpi('كلفة جوائز الشهر', iqd(b.spent), `من سقف ${iqd(b.cap)}`)}${kpi('أكواب انباعت ويا الجوائز', x.ledger.reduce((a, r) => a + r.cups, 0), 'آخر 30 يوم')}</div>
      <div class="meter" role="img" aria-label="${pct}% من سقف الجوائز"><i style="width:${pct}%"></i></div>
      ${ledgerCard(x)}<div class="grid2">${weekCard(x)}${monthCard(x)}</div>${startCard(x.start)}${formCard(x.settings)}`;
  } catch (err) { el.innerHTML = `<div class="card stack"><p>${esc(err.message)}</p><button class="btn small" data-goto="league">جربوا مرة ثانية</button></div>`; }
}
$('#tab-league').addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target; const btn = $('button.btn', f); btn.disabled = true; const body = {};
  for (const x of f.elements) if (x.name) { x.removeAttribute('aria-invalid'); body[x.name] = x.type === 'checkbox' ? x.checked : Number(x.value); }
  try { await api('/admin/settings', { method: 'PUT', body }); toast('انحفظت الإعدادات ✅', 'ok'); await loadLeague(); } catch (err) { btn.disabled = false; toast(err.message, 'err'); for (const k of err.body?.fields || []) f.elements[k]?.setAttribute('aria-invalid', 'true'); }
});
$('#tab-league').addEventListener('click', async (e) => {
  const b = e.target.closest('#lgStart'); if (!b) return;
  if (!await confirmDialog('ترسلون ختم البداية؟', `${b.textContent.replace('أرسلوه لـ ', '')} يوصلهم الإشعار أو يشوفونه بكارتهم. ينرسل مرة وحدة لكل زبون وما يرجع.`, { ok: 'إي، أرسلوه' })) return;
  b.disabled = true; try { const r = await api('/admin/start-stamp', { method: 'POST', body: {} }); toast(`انرسل لـ ${customersN(r.sent)} ✅`, 'ok'); await loadLeague(); } catch (err) { b.disabled = false; toast(err.message, 'err'); }
});
