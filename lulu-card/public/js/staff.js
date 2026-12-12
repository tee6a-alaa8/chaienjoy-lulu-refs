// صفحة الكاشير: مسح الكود، إضافة ختم، صرف المشروب المجاني
import { $, api, esc, toast, relTime, fmtDateTime, cupsHtml, cupCols, leftText, confirmDialog, confetti } from './common.js';
import { ensureRole, logout } from './login.js';

let current = null;
let qty = 1;
let stream = null;
let scanning = false;

function renderPanel({ pop = -1, celebrate = false } = {}) {
  const p = $('#panel');
  if (!current) { p.hidden = true; return; }
  const c = current;
  p.hidden = false;
  p.innerHTML = `
    <div class="who">
      <div>
        <h2>${c.name ? esc(c.name) : 'زبون بدون اسم'}</h2>
        <div class="muted">كود <b class="num">${esc(c.code)}</b> · ${c.visits ? `زيارة رقم ${c.visits + 1}` : 'أول زيارة'} · آخر زيارة ${esc(relTime(c.lastVisitAt))}</div>
      </div>
      <div class="freebadge"><span class="tnum" style="font-size:24px">${c.rewards}</span><small>مجاني</small></div>
    </div>
    ${celebrate ? `<div class="note gold"><b>🎉 كمّل ${c.perReward} أختام!</b> صار عنده ${esc(c.rewardName)}، ياخذه هسه أو بزيارة ثانية.</div>` : ''}
    ${c.birthdayToday ? '<div class="note gold">🎂 اليوم عيد ميلاده! قلّه كل عام وانت بخير 💛</div>' : ''}
    ${c.offer ? `<div class="note rust"><b>💌 عنده عرض:</b> ${esc(c.offer.text)} <span class="muted" style="font-size:13px">(${esc(fmtDateTime(c.offer.at))})</span></div>` : ''}
    <div class="bigcups" style="--cols:${cupCols(c.perReward)}">${cupsHtml(c.stamps, c.perReward, { tone: 'light', pop })}</div>
    <div class="row between"><b class="tnum">${c.stamps} من ${c.perReward}</b><span class="muted">${esc(leftText(c.perReward - c.stamps, c.rewardName))}</span></div>
    <div class="row between">
      <span class="label" style="font-weight:700">عدد المشروبات</span>
      <div class="stepper"><button type="button" data-q="-1" aria-label="أقل">−</button><output id="qty" class="tnum">${qty}</output><button type="button" data-q="1" aria-label="أكثر">+</button></div>
    </div>
    <div class="actions">
      <button class="btn" id="stamp">☕ ضيف ${qty > 1 ? `${qty} أختام` : 'ختم'}</button>
      <button class="btn gold" id="redeem" ${c.rewards ? '' : 'disabled'}>🎁 اصرف ${esc(c.rewardName)}${c.rewards > 1 ? ` (عنده ${c.rewards})` : ''}</button>
      <button class="btn ghost" id="next">الزبون التالي ←</button>
    </div>`;
}

async function lookup(raw) {
  const code = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4) { toast('الكود قصير، تأكد منه', 'err'); return; }
  try {
    const r = await api(`/staff/card/${code}`);
    current = r.card; qty = 1;
    renderPanel();
    $('#code').value = '';
    $('#panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) { toast(err.message, 'err'); }
}

async function stamp(force = false) {
  const btn = $('#stamp'); btn.disabled = true;
  try {
    const r = await api(`/staff/card/${current.code}/stamp`, { method: 'POST', body: { count: qty, force } });
    const before = current.stamps;
    current = r.card;
    renderPanel({ pop: r.earned ? -1 : Math.min(current.stamps, before + qty) - 1, celebrate: r.earned > 0 });
    if (r.earned) { confetti(); toast(`🎉 صار عنده ${current.rewardName}!`, 'ok'); } else toast(`انضاف ${qty > 1 ? `${qty} أختام` : 'الختم'} ✅`, 'ok');
    if (r.referral) setTimeout(() => toast('💛 وانضاف ختم هدية للصديق اللي دعاه', 'ok'), 1600);
    qty = 1;
  } catch (err) {
    if (err.status === 409 && err.body.error === 'recent_stamp') {
      const ok = await confirmDialog('ختم مكرر؟', err.message, { ok: 'إي، ضيف', cancel: 'لا' });
      if (ok) return stamp(true);
    } else toast(err.message, 'err');
    renderPanel();
  }
}

async function redeem() {
  const ok = await confirmDialog(`صرف ${current.rewardName}`, 'تأكد إن الزبون استلم المشروب المجاني هسه.', { ok: 'إي، صرفته', cancel: 'رجوع' });
  if (!ok) return;
  try {
    const r = await api(`/staff/card/${current.code}/redeem`, { method: 'POST' });
    current = r.card; renderPanel();
    toast('بالعافية 💛 انصرف المشروب المجاني', 'ok');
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
$('#logout').addEventListener('click', logout);
$('#panel').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.q) { qty = Math.min(10, Math.max(1, qty + Number(b.dataset.q))); renderPanel(); }
  if (b.id === 'stamp') stamp();
  if (b.id === 'redeem') redeem();
  if (b.id === 'next') { current = null; renderPanel(); window.scrollTo({ top: 0, behavior: 'smooth' }); $('#code').focus(); }
});

const role = await ensureRole('cashier');
$('#main').hidden = false;
if (role === 'owner') $('#adminLink').hidden = false;
api('/brand').then((b) => { $('#prog').textContent = b.programName; }).catch(() => {});
