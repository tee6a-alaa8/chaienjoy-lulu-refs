// صفحة التسجيل: أول مرة يمسح QR الكاونتر
// الخطوة 1: الجنس (حتى نخاطبه صح)، الاسم، رقم الواتساب، يوم الميلاد (اختياري)، والموافقة
// الخطوة 2: شخصية من عائلة لولو أو صورته (وتحويلها لطابع صيني اختياري)، ويا معاينة الكارت
import './move.js'; // أول شي: الـ QR القديم يفتح التسجيل بالدومين الجديد
import { $, $$, api, esc, toast, MONTHS, gx, charImg, moonHtml, sealsHtml, resizeImage, mountMaker, requestPerms, howToHtml, fullCharImg, isIOS, isStandalone, takePhoto, cameraSupported } from './common.js';
import { joinUnlock } from './unlock.js';
import { logoLockup } from './art.js';
import { cleanInvite } from '/shared/shilla.js';
import { waLink, normalizePhone, offerLine, stampsWord, tierInfo, defaultChar, birthYearRange } from '/shared/program.js';

const params = new URLSearchParams(location.search);
const ref = params.get('ref');
const invite = cleanInvite(params.get('shilla')); // دعوة شلّة من صديق
let brand = { perReward: 10, characters: [], stylize: false, programName: 'كارت الوفاء' };
let gender = null;
let pick = 'char';
let avatarKey = null;
let photo = null; // data URL بعد التصغير
let perms = null; // نتيجة طلب الإشعارات والموقع (من لحظة الموافقة)

$('#logo').innerHTML = logoLockup({ size: 1.05 });
mountMaker();
if (ref) $('#refNote').hidden = false;
const saved = localStorage.getItem('lulu_card');
const cardPage = (t) => `/card.html?t=${encodeURIComponent(t)}`;
const askedMine = params.has('mine'); // جاي من الدومين الجديد يدوّر كارته المحفوظ هنا
if (saved && askedMine) location.replace(cardPage(saved));
if (saved) { $('#haveCard').hidden = false; $('#haveCardLink').href = cardPage(saved); }
$('#mineBtn').hidden = Boolean(saved);

// «عندي كارت من قبل»: يفتح كارته من الرابط القديم، أو يطلب رابطه من المحل على الواتساب
function openMine(on = true) {
  const g = gx(gender); const old = !askedMine && brand.oldHome;
  $('#mine').hidden = !on; $('#mineBtn').setAttribute('aria-expanded', String(on));
  $('#mineOld').hidden = !old; if (old) $('#mineOpen').href = `${old}/?mine=1`;
  $('#mineLost').textContent = old ? g('إذا ما انفتح، دز رسالة للمحل من نفس رقمك ونرجعلك رابط كارتك.', 'إذا ما انفتح، دزي رسالة للمحل من نفس رقمچ ونرجعلچ رابط كارتچ.')
    : g('ما لگينا كارتك محفوظ على هذا الموبايل. دز رسالة للمحل من نفس رقمك، ونرجعلك رابط كارتك بكل أختامه.', 'ما لگينا كارتچ محفوظ على هذا الموبايل. دزي رسالة للمحل من نفس رقمچ، ونرجعلچ رابط كارتچ بكل أختامه.');
  $('#mineWa').textContent = g('💬 دز رسالة للمحل', '💬 دزي رسالة للمحل');
  $('#mineWa').href = waLink(brand.whatsapp || '9647775997700', 'هلا، عندي كارت وفاء من قبل وأريد رابطه.');
}
$('#mineBtn').addEventListener('click', () => { const on = $('#mine').hidden; openMine(on); if (on) $('#mine').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });

for (let d = 1; d <= 31; d++) $('#bday-d').insertAdjacentHTML('beforeend', `<option value="${d}">${d}</option>`);
MONTHS.forEach((m, i) => $('#bday-m').insertAdjacentHTML('beforeend', `<option value="${i + 1}">${m}</option>`));
const YR = birthYearRange();
for (let y = YR.max; y >= YR.min; y--) $('#bday-y').insertAdjacentHTML('beforeend', `<option value="${y}">${y}</option>`);

// كل نص بيه data-m / data-f يتبدل حسب الجنس
function applyGender() {
  $$('[data-m]').forEach((el) => { el.textContent = gender === 'f' ? el.dataset.f : el.dataset.m; });
  $('#tag').textContent = offerLine(brand.perReward, gender);
  $('#perkFree').textContent = `كوب مجاني بعد كل ${stampsWord(brand.perReward)}`;
  const g = gx(gender);
  $('#name').placeholder = g('اسمك اللي يطلع على الكارت', 'اسمچ اللي يطلع على الكارت');
  if (!$('#mine').hidden) openMine();
  renderChars();
  renderPreview();
}

function renderChars() {
  // شخصيات جنسه أول، وبعدين الباقي
  const list = [...brand.characters].sort((a, b) => (a.gender === gender ? 0 : 1) - (b.gender === gender ? 0 : 1));
  // الاختيار الأول: زين للولد ولولو للبنت
  const first = list.find((c) => c.key === defaultChar(gender || 'f')) || list.find((c) => c.gender === (gender || 'f')) || list[0];
  if (!avatarKey || !list.some((c) => c.key === avatarKey)) avatarKey = first?.key;
  const item = (c) => `<label${c.star ? ' class="own"' : ''}>
      <input type="radio" name="char" value="${esc(c.key)}" ${c.key === avatarKey ? 'checked' : ''}>
      <span class="pic"><img src="${charImg(c.key)}" alt="" width="74" height="74" loading="lazy"></span>
      <b>${esc(c.name)}</b><small>${esc(c.line)}</small>${c.real ? `<small class="real">${esc(c.real.line)}</small>` : ''}</label>`;
  // مجموعتين: شخصيات البنات وشخصيات الولد (جنس الزبون أول)
  const groups = (gender === 'm' ? ['m', 'f'] : ['f', 'm']).map((k) => {
    const cs = list.filter((c) => c.gender === k); if (!cs.length) return '';
    return `<p class="chars-h">${k === 'f' ? '👧 بنات عائلة لولو' : '👦 ولد عائلة لولو'}</p>${cs.map(item).join('')}`;
  }).join('');
  $('#chars').innerHTML = groups;
}

function renderPreview() {
  const g = gx(gender);
  const per = brand.perReward;
  const t = tierInfo(0, 0, per, {}, gender);
  const src = pick === 'photo' && photo ? photo : charImg(avatarKey || 'lulu');
  const name = $('#name').value.trim().split(/\s+/)[0] || g('اسمك', 'اسمچ');
  $('#preview').innerHTML = `
    <div class="ccard">
      <div class="ctop">${logoLockup({ size: 0.82 })}<span class="tierbadge">${t.emoji} ${esc(t.name)} <span class="zh">${t.zh}</span></span></div>
      <div class="cbody">
        <div>${moonHtml(src, { size: 86 })}<div class="cname">${esc(name)}</div></div>
        ${sealsHtml(0, per, 0, { gender })}
      </div>
      <div class="cfoot">${esc(offerLine(per, gender))}</div>
    </div>`;
}

function err(id, msg) { $(id).textContent = msg || ''; }

function validateStep1() {
  const g = gx(gender);
  if (!gender) return 'گلّنا شلون نخاطبك: بنت لو ولد؟';
  if ($('#name').value.trim().length < 2) return g('اكتب اسمك حتى نعرف نخاطبك', 'اكتبي اسمچ حتى نعرف نخاطبچ');
  if (!normalizePhone($('#phone').value)) return g('رقم الواتساب مو صحيح. اكتبه هيج: 0770 123 4567', 'رقم الواتساب مو صحيح. اكتبيه هيج: 0770 123 4567');
  const d = $('#bday-d').value; const m = $('#bday-m').value; const y = $('#bday-y').value;
  if ((d || m) && !(d && m)) return g('اختار اليوم والشهر سوا، أو خلّيهم فارغين', 'اختاري اليوم والشهر سوا، أو خلّيهم فارغين');
  if (y && !(d && m)) return g('اختار اليوم والشهر ويا السنة', 'اختاري اليوم والشهر ويا السنة');
  if (d && Number(d) > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]) return `${MONTHS[m - 1]} ما بيه ${d} يوم 🙂`;
  if (y && d === '29' && m === '2' && !((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0)) return `سنة ${y} ما بيها 29 شباط 🙂`;
  if (!$('#consent').checked) return g('لازم توافق على حفظ رقمك حتى نراسلك بالهدايا', 'لازم توافقين على حفظ رقمچ حتى نراسلچ بالهدايا');
  return null;
}

function goStep(n) {
  $('#step1').hidden = n !== 1; $('#step2').hidden = n !== 2;
  $('#s1').classList.toggle('on', n === 1); $('#s2').classList.toggle('on', n === 2);
  if (n === 2) renderPreview();
  $('#join').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// الإشعارات والموقع شرط لفتح الكود: الزبون يضغط «أوافق»، وبعدها الموبايل يسأله «سماح»
let agreed = false;
function renderPerms() {
  $('#unlBox').innerHTML = joinUnlock(gender, perms, brand?.unlockPoints || 0, { iosWeb: isIOS() && !isStandalone() });
}
$('#unlBox').addEventListener('click', async (e) => {
  if (!e.target.closest('#permsOk')) return;
  // الطلب أول شي، حتى يبقى محسوب من ضغطة الزبون
  agreed = true; const ask = requestPerms(); perms = { notify: 'pending', location: 'pending' }; renderPerms();
  perms = await ask; renderPerms(); err('#err1');
});

// ما ضغط «أوافق» بعده: ناخذه للزر بلطف، بدون رسالة خطأ
function nudgeUnlock() {
  const box = $('#unlBox'); box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  box.classList.remove('ping'); void box.offsetWidth; box.classList.add('ping'); $('#permsOk')?.focus({ preventScroll: true });
  toast(gx(gender)('باقي تفتح كودك، بضغطة وحدة 🔓', 'باقي تفتحين كودچ، بضغطة وحدة 🔓'));
}

$$('input[name=gender]').forEach((r) => r.addEventListener('change', () => { gender = r.value; avatarKey = null; applyGender(); renderPerms(); err('#err1'); }));
$('#name').addEventListener('input', renderPreview);
$('#next').addEventListener('click', () => {
  const e = validateStep1();
  err('#err1', e);
  if (e) { toast(e, 'err'); return; }
  if (!agreed) { nudgeUnlock(); return; }
  goStep(2);
});
$('#back').addEventListener('click', () => goStep(1));

$('.tabs2').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  pick = b.dataset.pick;
  $$('.tabs2 button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  $('#pickChar').hidden = pick !== 'char'; $('#pickPhoto').hidden = pick !== 'photo';
  renderPreview();
});
$('#chars').addEventListener('change', (e) => { if (e.target.name === 'char') { avatarKey = e.target.value; renderPreview(); } });
// التصوير المباشر (اختياري): الموبايل يسأل عن الكاميرا بس لما الزبون يضغط «صوّر»
$('#camBtn').hidden = !cameraSupported();
$('#camBtn').addEventListener('click', async () => {
  const shot = await takePhoto(gender);
  if (!shot) return;
  photo = shot;
  $('#photoPv').innerHTML = `<img src="${photo}" alt="">`;
  renderPreview();
});
$('#photoFile').addEventListener('change', async (e) => {
  const file = e.target.files?.[0]; if (!file) return;
  try {
    photo = await resizeImage(file, 640);
    $('#photoPv').innerHTML = `<img src="${photo}" alt="">`;
    renderPreview();
  } catch (ex) { toast(ex.message, 'err'); }
});

$('#join').addEventListener('submit', async (e) => {
  e.preventDefault();
  const g = gx(gender);
  const e1 = validateStep1();
  if (e1) { goStep(1); err('#err1', e1); return; }
  if (!agreed) { goStep(1); nudgeUnlock(); return; }
  if (pick === 'photo' && !photo) { err('#err2', g('اختار صورة، أو اختار شخصية من عائلة لولو', 'اختاري صورة، أو اختاري شخصية من عائلة لولو')); return; }
  err('#err2');
  const btn = $('#go'); btn.disabled = true; btn.innerHTML = '<span class="spinner" aria-hidden="true"></span> لحظة…';
  const d = $('#bday-d').value; const m = $('#bday-m').value; const y = $('#bday-y').value;
  if (!perms || perms.notify === 'pending') perms = await requestPerms();
  try {
    const r = await api('/join', {
      method: 'POST',
      body: {
        name: $('#name').value, phone: $('#phone').value, gender, consent: true, ref, ...(invite && { shilla: invite }),
        birthday: d && m ? (y ? `${y}-${m}-${d}` : `${m}-${d}`) : null,
        avatar: `char:${avatarKey}`,
        photo: pick === 'photo' ? photo : undefined,
        location: perms?.location === 'granted',
        occupation: $('#occupation').value || null,
        instagram: $('#instagram').value.trim() || null,
      },
    });
    localStorage.setItem('lulu_card', r.token);
    const stylize = pick === 'photo' && brand.stylize && $('#stylize').checked ? '&stylize=1' : '';
    location.href = `/card.html?t=${encodeURIComponent(r.token)}&new=1${stylize}${r.shilla ? '&shilla=1' : ''}`;
  } catch (ex) {
    if (ex.body?.error === 'phone_taken') { goStep(1); openMine(); }
    err(ex.body?.error === 'phone_taken' ? '#err1' : '#err2', ex.message);
    toast(ex.message, 'err');
    btn.disabled = false; btn.textContent = 'سوّيلي الكارت ✨';
  }
});

api('/brand').then((b) => {
  brand = b; if (b.menuUrl) $('#menuLink').href = b.menuUrl;
  $('#title').textContent = b.programName;
  document.title = `${b.programName} – CHA i ENJOY`;
  $('#stylizeRow').hidden = !b.stylize;
  if (askedMine && !saved) openMine();
  applyGender(); renderPerms();
}).catch(() => applyGender());

// دعوة شلّة: يشوف منو دعاه قبل ما يسجل. إذا عنده كارت، يدخل الشلّة بضغطة وحدة
if (invite) {
  api(`/shilla/${invite}`).then((s) => {
    const box = $('#shInvite'); box.hidden = false; $('main').prepend(box); $('.shop').hidden = true; $('#refNote').hidden = true; if (saved) $('#haveCard').hidden = true;
    const names = s.members.map((m) => m.name); const who = names.length > 3 ? `${names.slice(0, 2).join(' و')} و${names.length - 2} غيرهم` : names.join(' و');
    box.innerHTML = `<div class="crew">${s.members.slice(0, 3).map((m) => `<img src="${esc(m.char ? fullCharImg(m.char, m.stage || 0) : '/img/live/luna-0.webp')}" alt="">`).join('')}</div><h2>دعوة من ${esc(s.by)} لشلّة «${esc(s.name)}»</h2>
      <p>${s.full ? 'الشلّة كملت، بس تكدرون تسوون شلّة ثانية بعد التسجيل.' : `بيها ${esc(who)}. نسولف ونلعب سوية، ونربح نقاط لمشروب مجاني.`}</p>${s.full ? '' : saved ? `<a class="btn block" href="/shilla.html?t=${encodeURIComponent(saved)}&join=${invite}">ادخل الشلّة</a>` : '<small>سجّلوا الكارت تحت، وتدخلون الشلّة مباشرة. الأصدقاء يشوفون الاسم الأول والشخصية والنتيجة بس.</small>'}`;
  }).catch(() => toast('رمز دعوة الشلّة انتهى. اطلبوا دعوة جديدة من صديقكم.', 'err'));
}

// فيلم شاشة الواجهة: يشتغل بس لمن المحل ظاهر، ويبقى مكانه الرسمة إذا الموبايل ما يريد حركة أو يوفّر بيانات
const holo = $('#holo');
if (holo && !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData && 'IntersectionObserver' in window) {
  holo.addEventListener('playing', () => holo.classList.add('on'), { once: true });
  new IntersectionObserver(([e]) => { if (e.isIntersecting) holo.play().catch(() => {}); else holo.pause(); }, { threshold: .15 }).observe(holo.parentElement);
}
