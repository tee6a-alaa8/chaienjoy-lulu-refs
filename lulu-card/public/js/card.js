// صفحة كارت الزبون (كارت الوفاء بالطابع الصيني)
// كل النصوص بصيغة الزبون: مؤنث للبنات ومذكر للولد (g('…', '…'))
import './move.js'; // أول شي: زبون الرابط القديم ينتقل للدومين الجديد قبل ما يبدي أي شي
import { seasonBanner, greetSection, toggleGreet, noteSeason } from './season.js';
import {
  $, api, esc, toast, fmtDate, fmtBirthday, relTime, MONTHS, isIOS, isStandalone, confirmDialog, confetti,
  gx, charImg, fullCharImg, apiImg, avatarSrc, moonHtml, sealsHtml, resizeImage, cardsWord, mountMaker,
  pushSupported, geoState, howToHtml, howToSteps, askNotify, notifyState, takePhoto, cameraSupported, EDITABLE, typingIn, keepTyping,
} from './common.js';
import { logoLockup, sealCupSvg, brandIcon, BRAND_ICONS } from './art.js';
import { stampsWord, pointsN, birthYearRange, shopVcard, nearVerdict, waLink } from '/shared/program.js';
import { unlockBox, sleeper, wakePill } from './unlock.js';
import { openSetup } from './setup.js';
import { inApp } from './device.js';
import { reportOff, pushOn, geoOn } from './perm-watch.js';
import { openHello, dropHello, hostOk } from './hello.js';
import { isAsk } from '/shared/setup.js';
import { sleepCopy } from '/shared/wake.js';
import { hostFor } from '/shared/push-look.js';
import { iconOffer, canInstall, addIcon, watchIcon } from './home-icon.js';
import { initSeason } from './xmas.js';
import { launching, runLaunch, cancelLaunch } from './launch.js';
import { maybeParty } from './party.js';
import { mountHome, updateHome, enter, kitchenCard, shillaCard, leagueCard, wardrobeCard, dressCard, wearToday, lookShot, openWardrobe, closeWardrobe, ICON } from './home.js';
import { petsCard, updatePets, petsClicks } from './pets.js';
import { showGains, holdPoints, pointsBusy } from './points-moment.js';
import { doorsCard, todayCard, cheerDay, openPicker, openTour, tourSeen } from './explore.js';
import { walletKind, googleBadge, googleView, appleBadge, APPLE_ICON, walletStrip, openWallet, countVisit, due as walletDue } from './wallet-nudge.js';

const years = () => { const r = birthYearRange(); return Array.from({ length: r.max - r.min + 1 }, (_, i) => r.max - i); };

const params = new URLSearchParams(location.search);
const token = params.get('t');
const app = $('#app');
let state = null;
let setup = null; // شاشة التفعيل السريع المفتوحة، حتى تتحدث إذا تغيّر شي
let geoDenied = false; // الزبون رفض الموقع بآخر طلب
let busy = ''; // نص العملية الجارية (مثل تحويل الصورة)
let nearHere = false; // الزبون قريب من المحل هسه (من موقع المتصفح)
let geoPerm = 'unknown'; // حالة إذن الموقع بالمتصفح (granted | denied | prompt | unknown)
let notifPerm = 'Notification' in window ? Notification.permission : 'unsupported'; // حالة إذن الإشعارات
let nearWatch = null; // متابعة الموقع وهو فاتح الكارت
// مسودة «رأيك يهمنا»: تبقى محفوظة إذا انرسم الكارت من جديد (الكارت يتحدث كل 8 ثواني)
const fb = { kind: 'opinion', to: 'all', body: '' };
const NEAR_GAP_MS = 4 * 3600 * 1000; // إشعار القرب: مرة وحدة كل 4 ساعات بالكثير
const SHOP_WA = '9647775997700'; // واتساب المحل

$('#logo').innerHTML = logoLockup({ size: 0.9 });
mountMaker();
watchIcon(() => { softRender(); setup?.refresh(); }, () => state?.card?.gender);

const GOOGLE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#EA4335" d="M12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 5.9 12 5.9z"/></svg>';

function histText(h, g, tiers) {
  switch (h.type) {
    case 'stamp': return h.amount > 1 ? `${stampsWord(h.amount)} ☕` : 'ختم ☕';
    case 'bonus': return h.staff === 'referral' ? 'ختم هدية من الدعوة 💛' : h.staff === 'points' ? 'ختم هدية من النقاط ⭐' : 'هدية من عائلة لولو 🎁';
    case 'gift_expired': return 'خلص وقت كوب هدية ⌛';
    case 'points': return `${h.amount < 0 ? '↩️' : '⭐'} ${pointsN(h.amount)}: ${pointWhy(h.staff)}`;
    case 'reward': return h.amount > 1 ? `${h.amount} أكواب مجانية صارت جاهزة 🎉` : 'كوب مجاني صار جاهز 🎉';
    case 'redeem': return g('استلمت كوبك المجاني 💛', 'استلمتي كوبچ المجاني 💛');
    case 'rankup': { const t = tiers[h.amount]; return t ? `${g('صرت', 'صرتي')} ${t.emoji} ${t.name} 🎊` : 'رتبة جديدة 🎊'; }
    case 'name': return '✏️ تصحّح الاسم على الكارت';
    default: return '';
  }
}

// سبب النقاط بسجل الزيارات
const POINT_WHY = { play: 'مطبخ لولو', league: 'جائزة دوري لولو 🏆', review_old: 'تقييم Google', review_void: 'ما لگينا التقييم على Google', welcome: 'هدية الانضمام', notify: 'تفعيل الإشعارات', location: 'تفعيل الموقع', wallet: 'الكارت بمحفظة الموبايل 💳', birthday: 'يوم الميلاد', streak: 'زيارات الأسبوع 🔥', shilla_cup: 'امتلى كوب الشلّة 🧋', shilla_meet: 'لمّة الشلّة بالمحل 👯', story: 'ستوري على الانستا 📸', quiet: 'زيارة بساعات الهدوء 🌙', review: 'تقييم Google ✍️', gift: 'هدية من CHA i ENJOY' };

// السبب المكتوب يطلع مثل ما هو، ومفتاح داخلي مثل shilla_cup ما يطلع للزبون أبداً
const pointWhy = (k) => POINT_WHY[k] || (k && !/^[a-z0-9_]+$/i.test(k) ? k : 'هدية من CHA i ENJOY');

function notifBlock(ch, g) {
  if (!ch.vapidPublicKey || !pushSupported()) return '';
  if (notifPerm === 'granted' && localStorage.getItem(`lulu_push_${token}`)) {
    return `<div class="note">🔔 ${g('الإشعارات مفعّلة. أول ما يصير عرض أو هدية، توصلك.', 'الإشعارات مفعّلة. أول ما يصير عرض أو هدية، توصلچ.')}</div>`;
  }
  return ''; // التفعيل وشلون أفعّلها صاروا بقائمة «خلّينا نبقى قريبين»
}

function rankSection(card, g) {
  const t = card.tier;
  const cur = t.index;
  const ladder = card.tiers.map((x, i) => `<div class="st${i < cur ? ' done' : ''}${i === cur ? ' cur' : ''}"><span class="dot">${x.emoji}</span>${esc(x.name)}</div>`).join('');
  return `<section class="card">
    <div class="rankhead"><div><div class="muted" style="font-size:14px">${g('رتبتك', 'رتبتچ')}</div><div class="big">${t.emoji} ${esc(t.name)} <span class="muted" style="font-size:15px;white-space:nowrap">${t.zh}</span></div></div>
      <span class="chip">🏅 ${card.cardsDone ? `${g('كمّلت', 'كمّلتي')} ${cardsWord(card.cardsDone)}` : g('أول كارت إلك', 'أول كارت إلچ')}</span></div>
    <div class="ladder" aria-label="الرتب">${ladder}</div>
    ${t.next ? `<div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(t.progress * 100)}" aria-label="التقدم للرتبة الجاية"><i style="width:${Math.max(4, Math.round(t.progress * 100))}%"></i></div>` : ''}
    <p style="margin:10px 0 0;font-weight:700">${esc(t.line)}</p>
    <h3 style="margin:14px 0 0">${g('مميزاتك هسه', 'مميزاتچ هسه')}</h3>
    <ul class="perks2">${t.perks.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    ${t.next ? `<h3 style="margin:12px 0 0">${g('تنفتحلك', 'تنفتحلچ')} بـ ${t.next.emoji} ${esc(t.next.name)}</h3>
      <ul class="perks2 locked">${t.next.perks.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    <p class="muted" style="font-size:13px;margin:12px 0 0">${g('كل ما تكمل', 'كل ما تكملين')} ${stampsWord(card.perReward)} ${g('ترتفع رتبتك أكثر، والمميزات تكبر ويا كل رتبة.', 'ترتفع رتبتچ أكثر، والمميزات تكبر ويا كل رتبة.')}</p>
  </section>`;
}

// جوائز الدوري (تنصرف ويا شراء) وختم البداية
function prizeNotes(card, g) {
  const st = card.startStamp; const l = card.league?.prizes || [];
  const note = (icon, title, text, last) => `<div class="note gold reward prizenote${last ? ' lastday' : ''}" role="status"><span class="big" aria-hidden="true">${icon}</span><div><b>${title}</b><br><span class="muted">${text}</span></div></div>`;
  return `${st ? note('🌱', g('ختمك الأول هدية', 'ختمچ الأول هدية'), `${g('اشتر أول مشروب', 'اشتري أول مشروب')} لحد <b>${esc(st.untilLabel)}</b> ${g('وخذ', 'وخذي')} ختمين بدل واحد.`) : ''}${l.map((p) => (p.kind === 'points'
    ? note('⭐', `${esc(p.text)} ${g('ربحتها', 'ربحتيها')} بدوري لولو`, `تنضاف وحدها ويا ${g('شراءك', 'شراءچ')} الجاي، لحد <b>${esc(p.untilLabel)}</b>.`, p.lastDay)
    : note(p.kind === 'cup' ? '🏆' : '🧋', `${g('ربحت', 'ربحتي')} ${p.kind === 'cup' ? 'كوب مجاني' : 'إضافة مجانية'} ${({ league: 'بدوري لولو', champion: g('لأنك بطل المطبخ', 'لأنچ بطلة المطبخ'), month: g('لأنك زبون الشهر', 'لأنچ زبونة الشهر') })[p.source] || ''}`, `${p.kind === 'addon' ? `${esc(p.addons)}. ` : ''}${g('خذها ويا', 'خذيها ويا')} ${p.kind === 'cup' ? 'مشروب مدفوع' : g('مشروبك', 'مشروبچ')} لحد <b>${esc(p.untilLabel)}</b>. ${g('ورّي', 'ورّي')} الكود للكاشير.`.replace('خذها', p.kind === 'cup' ? 'خذه' : 'خذها').replace('خذيها', p.kind === 'cup' ? 'خذيه' : 'خذيها'), p.lastDay))).join('')}`;
}

function boardSection(card, g) {
  if (!card.leaderboard.length) return '';
  const rows = card.leaderboard.map((r) => {
    const av = r.avatar.kind === 'char' ? `<img src="${charImg(r.avatar.key, r.avatar.stage || 0)}" alt="" width="40" height="40" loading="lazy">` : esc((r.firstName || '؟').slice(0, 1));
    return `<li class="${r.me ? 'me' : ''}"><span class="pos">${r.position <= 3 ? ['🥇', '🥈', '🥉'][r.position - 1] : r.position}</span><span class="av">${av}</span>
      <span><b>${esc(r.firstName)}</b>${r.me ? ` <span class="chip">${g('انت', 'انتِ')}</span>` : ''}<br><span class="muted" style="font-size:13px">${r.tier.emoji} ${esc(r.tier.name)}</span></span>
      <span class="tnum muted" style="font-size:13px">${cardsWord(r.cardsDone)}</span></li>`;
  }).join('');
  const inTop = card.leaderboard.some((r) => r.me);
  return `<section class="card">
    <h3>🏆 لوحة أوفياء CHA i ENJOY</h3>
    <ol class="board">${rows}</ol>
    ${!inTop && card.totalStamps > 0 ? `<p class="muted" style="font-size:14px;margin:10px 0 0">${g('ترتيبك', 'ترتيبچ')}: <b class="tnum">${card.rank.position}</b> من ${card.rank.of}. ${g('كمّل كروتك وتطلع للوحة!', 'كمّلي كروتچ وتطلعين للوحة!')}</p>` : ''}
  </section>`;
}

function avatarSection(card, brand, g) {
  const chars = [...brand.characters].sort((a, b) => (a.gender === card.gender ? 0 : 1) - (b.gender === card.gender ? 0 : 1));
  const curKey = card.avatar.kind === 'char' ? card.avatar.key : null;
  return `<details class="more card" id="avatarBox">
    <summary>🎨 ${g('غيّر صورة كارتك', 'غيّري صورة كارتچ')}</summary>
    <div class="stack" style="margin-top:12px">
      <div class="chars" role="radiogroup" aria-label="شخصيات عائلة لولو">${chars.map((c) => `<label${c.star ? ' class="own"' : ''}>
        <input type="radio" name="char" value="${esc(c.key)}" ${c.key === curKey ? 'checked' : ''}>
        <span class="pic"><img src="${charImg(c.key, card.character.stage)}" alt="" width="74" height="74" loading="lazy"></span><b>${esc(c.name)}</b>${c.real ? `<small class="real">${esc(c.real.line)}</small>` : ''}</label>`).join('')}</div>
      <div class="row">
        ${cameraSupported() ? `<button class="btn small" type="button" id="camShot">📷 ${g('صوّر', 'صوّري')}</button>` : ''}
        <label class="btn ghost small" for="photoFile">🖼️ ${card.hasPhoto ? g('بدّل صورتك من المعرض', 'بدّلي صورتچ من المعرض') : g('حط صورة من المعرض', 'حطي صورة من المعرض')}</label>
        <input type="file" id="photoFile" accept="image/jpeg,image/png" class="sr">
        ${card.hasPhoto && card.avatar.kind === 'char' ? `<button class="btn ghost small" data-av="photo">${g('رجّع صورتي', 'رجّعي صورتي')}</button>` : ''}
        ${card.hasStyled && card.avatar.kind !== 'styled' ? `<button class="btn ghost small" data-av="styled">🏮 الصورة الصينية</button>` : ''}
        ${card.hasPhoto && brand.stylize ? `<button class="btn gold small" id="stylize">🏮 ${g('حوّل صورتك لطابع صيني', 'حوّلي صورتچ لطابع صيني')}</button>` : ''}
        ${card.hasPhoto ? `<button class="linkbtn" id="rmPhoto">${g('امسح صورتي', 'امسحي صورتي')}</button>` : ''}
      </div>
      ${card.hasPhoto && brand.stylize ? '<small class="muted">التحويل يصير بخدمة ذكاء اصطناعي، ونحافظ على الحجاب والملابس المحتشمة. 3 محاولات باليوم.</small>' : ''}
    </div>
  </details>`;
}

// ===================== النسخة الثالثة =====================
const charGender = (key) => state?.brand?.characters?.find((c) => c.key === key)?.gender || 'f';

// أطوار الشخصية: وين وصلت، وشنو الطور الجاي (بصفحة النقاط)
function evoSection(card, g) {
  const ch = card.character; const t = card.tier; const st = ch.stage; const max = ch.maxStage; const me = gx(charGender(ch.key));
  const dots = card.tiers.map((x, i) => `<li class="${i < st ? 'done' : i === st ? 'cur' : ''}" title="${esc(x.name)}"><span>${x.emoji}</span></li>`).join('');
  return `<section class="chero" aria-labelledby="heroT">
    <div class="evo-row"><img src="${esc(fullCharImg(ch.key, st))}" data-fb="${esc(charImg(ch.key, st))}" alt="" width="96" height="150">
      <div class="hero-info">
        <div class="kicker">${g('شخصيتك', 'شخصيتچ')} · الطور <b class="tnum">${st + 1}</b> من ${max + 1}</div>
        <h2 id="heroT">${esc(ch.name)}</h2>
        <div class="tierline">${t.emoji} ${esc(t.name)} <span class="zh">${esc(t.zh)}</span></div>
        <ol class="stages" aria-label="أطوار الشخصية">${dots}</ol>
      </div></div>
    ${t.next ? `<div class="nextform">
        <span class="sil" aria-hidden="true"><img src="${esc(charImg(ch.key, st + 1))}" alt="" width="58" height="58" loading="lazy"><b>?</b></span>
        <div><b>الطور الجاي: ${t.next.emoji} ${esc(t.next.name)}</b><br><span class="muted">باقي ${stampsWord(t.cupsLeft)} ${me('ويتطور', 'وتتطور')} ${esc(ch.name)} ويا${g('ك', 'چ')} ✨</span></div>
      </div>` : `<div class="nextform max"><span class="crown" aria-hidden="true">👑</span><div><b>${g('وصلت', 'وصلتي')} أعلى طور بعائلة لولو</b><br><span class="muted">${esc(ch.name)} ${me('صار', 'صارت')} ${esc(t.name)} ويا${g('ك', 'چ')}</span></div></div>`}
  </section>`;
}

// النقاط: تعبّي الكوب الجاي، وكل ما يتعبى ينضاف ختم هدية
function pointsSection(card, g) {
  const p = card.points; if (!p) return '';
  const pct = Math.round(p.fill * 100);
  const ways = p.ways.map((w) => `<li class="${w.done ? 'done' : ''}"><span class="e" aria-hidden="true">${w.emoji}</span><span>${esc(w.label)}</span>
    <b class="tnum">${w.value ? `+${w.value}` : '🎁'}</b>${w.done ? '<span class="ok" aria-label="تم">✓</span>' : ''}</li>`).join('');
  return `<section class="card pts" aria-labelledby="ptsT">
    <div class="pts-head">
      <div class="pts-cup" role="img" aria-label="الكوب معبّى ${pct}٪ بالنقاط">${sealCupSvg('next', 66, { ink: '#7A1C14', fill: p.fill })}</div>
      <div>
        <h3 id="ptsT">⭐ ${g('نقاطك', 'نقاطچ')}</h3>
        <div class="big"><b class="tnum">${p.points}</b> <span class="muted">من ${p.per} نقطة</span></div>
        <div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="${p.per}" aria-valuenow="${p.points}" aria-label="النقاط"><i style="width:${Math.max(3, pct)}%"></i></div>
      </div>
    </div>
    <p class="pts-line">${esc(p.line)}</p>
    <details class="ways-box"><summary>${g('شلون تجمع نقاط؟', 'شلون تجمعين نقاط؟')}</summary>
      <ul class="ways">${ways}</ul>
      <p class="muted small">كل ${p.per} نقطة = ختم هدية على ${g('كارتك', 'كارتچ')}. مجموع اللي ${g('جمعته', 'جمعتيه')} من البداية: <b class="tnum">${p.total}</b> نقطة.</p>
    </details>
  </section>`;
}

// تقييم Google: إذا النقاط شغّالة، الكاشير يضيفها بعد ما يشوف التقييم المنشور
const reviewWay = (card) => card.points?.ways?.find((w) => w.key === 'review') || null;
const reviewDone = (card) => { const w = reviewWay(card); return w ? w.done : card.perms.review; };

// الأذونات والتقييم: نفس الخطوات بشاشة الترحيب وبالكارت
// إذا الموبايل ما يگدر يسأل الزبون (رفض قبل، أو آيفون من Safari) نطلّعله «شلون أفعّلها؟»
// واتساب المحل: بعد التسجيل الزبون يدز من واتسابه رسالة جاهزة لرقم المحل،
// بيها رسالة الترحيب ورابط تحميل بطاقة الترحيب ورابط كارته، فتبقى كلها عنده بالمحادثة
const waKey = () => `lulu_wa_${token}`;
const waDone = () => localStorage.getItem(waKey()) === '1';
function siteBase() {
  const u = state.joinUrl && /^https?:/i.test(state.joinUrl) ? state.joinUrl : new URL('./', location.href).href;
  return u.replace(/\/+$/, '');
}
function waJoinText(card, base = siteBase()) {
  const g = gx(card.gender);
  const first = (card.name || '').trim().split(/\s+/)[0] || g('زبون جديد', 'زبونة جديدة');
  const per = Number(card.perReward) || 10;
  const gift = card.points?.ways?.find((w) => w.key === 'welcome' && w.done);
  const t = encodeURIComponent(token);
  return [
    'هلا CHA i ENJOY 👋',
    `آني ${first}، خلصت تسجيلي بكارت الوفاء ✅`,
    '',
    '🏮 أهلاً وسهلاً بعائلة CHA i ENJOY 茶乙己 💛',
    `☕ كل مشروب = ختم، و${stampsWord(per)} = مشروب مجاني من اختياري`,
    gift ? `🎁 هدية الانضمام: ${pointsN(gift.value)} ⭐` : null,
    `🎫 كود كارتي: ${card.code}`,
    '',
    '🖼️ بطاقة الترحيب (للتحميل):',
    `${base}/w/${t}`,
    '',
    '💳 رابط كارتي:',
    `${base}/c/${t}`,
  ].filter((l) => l !== null).join('\n');
}
function waJoinHref(card) {
  return `https://wa.me/${SHOP_WA}?text=${encodeURIComponent(waJoinText(card))}`;
}
// زر فتح الواتساب (بشاشة الترحيب وبصفحة الكارت)
const waBtn = (card, g, { big = false } = {}) => `<a class="btn wa${big ? ' block' : ' small'}" data-wa href="${esc(waJoinHref(card))}" target="_blank" rel="noopener">📲 ${big ? g('افتح الواتساب ودز الرسالة', 'افتحي الواتساب ودزي الرسالة') : g('افتح الواتساب', 'افتحي الواتساب')}</a>`;

function permSteps(card, g, { wa: withWa = true, pre = '', perms = true } = {}) {
  const v = card.points?.values || {};
  const pts = (k) => (card.points && Number(v[k]) > 0 ? `<span class="plus">+${pointsN(v[k])}</span>` : '');
  const ch = state.channels;
  const iosNoPush = isIOS() && !isStandalone();
  const btn = (k) => `<button class="btn gold small" data-perm="${k}">${g('فعّل', 'فعّلي')}</button>`;
  // الإشعارات
  let notifyBtn = ''; let notifyHelp = ''; let notifyShow = card.perms.notify; let notifyD = `${g('توصلك', 'توصلچ')} الهدايا والعروض أول بأول`;
  if (!card.perms.notify) {
    if (iosNoPush) {
      if (ch.apple) { notifyBtn = `<a class="btn gold small" href="/wallet/pass/${encodeURIComponent(token)}">Apple Wallet</a>`; notifyD = `${g('ضيف', 'ضيفي')} الكارت لـ Apple Wallet وتوصل${g('ك', 'چ')} الإشعارات عليه، أو ${g('ضيفه', 'ضيفيه')} للشاشة الرئيسية`; }
      if (ch.vapidPublicKey) notifyHelp = howToHtml('notify', card.gender, { open: !ch.apple });
    } else if (ch.vapidPublicKey && pushSupported()) {
      if (notifPerm === 'denied') { notifyD = 'الإشعارات مسكّرة من إعدادات المتصفح'; notifyHelp = howToHtml('notify', card.gender, { open: true }); }
      else notifyBtn = btn('notify');
    } else if (ch.vapidPublicKey) {
      notifyD = `هذا المتصفح ما يدعم الإشعارات. ${g('افتح', 'افتحي')} رابط الكارت بـ Chrome و${g('فعّلها', 'فعّليها')} من هناك`;
      notifyShow = true;
    }
    notifyShow = notifyShow || Boolean(notifyBtn || notifyHelp);
  }
  // الموقع
  let locBtn = ''; let locHelp = ''; let locShow = card.perms.location; let locD = `${g('نذكرك', 'نذكرچ')} لما ${g('تكون قريب', 'تكونين قريبة')} من المحل`;
  if (!card.perms.location && 'geolocation' in navigator && state.brand.shop) {
    if (geoPerm === 'denied') { locD = 'الموقع مسكّر من إعدادات الموبايل أو المتصفح'; locHelp = howToHtml('location', card.gender, { open: true }); }
    else { locBtn = btn('location'); locHelp = howToHtml('location', card.gender); }
    locShow = true;
  }
  const wa = waDone();
  const rows = [
    { k: 'icon', cls: 'icn', show: iconOffer(), done: false, icon: '<img src="icons/icon-192.png" alt="" width="30" height="30">', t: g('أيقونة كارتك على شاشتك', 'أيقونة كارتچ على شاشتچ'),
      d: 'تفتح بضغطة، مثل أي تطبيق', btn: `<button class="btn gold small" data-icon>${g('ضيفها', 'ضيفيها')}</button>`, help: '' },
    { k: 'wa', show: withWa, done: wa, doneLabel: '✓ تم', icon: '📲', t: 'واتساب المحل',
      d: wa ? g('رابط كارتك صار عندك بمحادثة المحل 💛', 'رابط كارتچ صار عندچ بمحادثة المحل 💛')
        : `${g('دز', 'دزي')} لرقم المحل رسالة جاهزة بيها رسالة الترحيب ورابط تحميل بطاقة الترحيب`,
      btn: waBtn(card, g), help: '' },
    { k: 'notify', show: perms && notifyShow, done: card.perms.notify, icon: '🔔', t: 'الإشعارات', d: notifyD, btn: notifyBtn, help: notifyHelp },
    { k: 'location', show: perms && locShow, done: card.perms.location, icon: '📍', t: 'الموقع', d: card.perms.location ? nearPromise(g) : locD, btn: locBtn, help: locHelp },
  ].filter((r) => r.show);
  const list = rows.map((r) => `<li class="${r.done ? 'done' : ''}${r.cls ? ` ${r.cls}` : ''}"><span class="e" aria-hidden="true">${r.icon}</span>
      <div><b>${r.t}</b> ${r.done ? '' : pts(r.k)}<br><span class="muted small">${r.d}</span></div>
      ${r.done ? `<span class="ok">${r.doneLabel || (card.points && Number(v[r.k]) > 0 && card.points.ways.find((w) => w.key === r.k)?.done ? `✓ +${v[r.k]}` : '✓ مفعّل')}</span>` : r.btn}${r.done ? '' : r.help}</li>`).join('');
  // هدية اكتمال التسجيل: تنضاف بس لما الخطوتين يخلصون
  const gift = card.points?.ways?.find((w) => w.key === 'welcome'); const left = (card.perms.notify ? 0 : 1) + (card.perms.location || !state.brand.shop ? 0 : 1);
  const giftRow = perms && gift && !gift.done && left ? `<li class="lock"><span class="e" aria-hidden="true">🎁</span><div><b>هدية اكتمال التسجيل</b> <span class="plus">+${pointsN(gift.value)}</span><br><span class="muted small">باقي ${left === 1 ? 'خطوة وحدة' : 'خطوتين'} وتنضاف ب${g('كارتك', 'كارتچ')}</span></div></li>` : '';
  // التقييم
  let review = '';
  if (card.reviewUrl) {
    const w = reviewWay(card); const done = reviewDone(card);
    const d = w
      ? (done ? g('انضافت نقاط التقييم ⭐ شكراً إلك 💛', 'انضافت نقاط التقييم ⭐ شكراً إلچ 💛')
        : card.perms.review ? `${g('خلصت؟ اكتب اسمك', 'خلصتي؟ اكتبي اسمچ')} مثل ما يطلع على Google، وتنضاف النقاط فوراً`
          : `${g('اكتب رأيك', 'اكتبي رأيچ')} بصراحة على Google، ${g('وارجع أكّد هنا وتنضافلك', 'وارجعي أكّدي هنا وتنضافلچ')} النقاط فوراً`)
      : `${g('رأيك', 'رأيچ')} يفرحنا ويساعد غير${g('ك', 'چ')} يلقانا`;
    review = `<li class="${done ? 'done' : ''}"><span class="e" aria-hidden="true">✍️</span>
      <div><b>${g('قيّمنا', 'قيّمينا')} على Google</b> ${w && !done ? `<span class="plus">+${pointsN(w.value)}</span>` : ''}<br><span class="muted small">${d}</span></div>
      ${done ? `<span class="ok">✓ ${w ? `+${w.value}` : g('شكراً إلك', 'شكراً إلچ')}</span>` : `<button class="btn ghost small" data-review>${card.perms.review ? g('افتح Google', 'افتحي Google') : g('قيّم', 'قيّمي')}</button>`}
      ${w && !done && card.perms.review ? `<div class="rv-ok"><label for="${pre}rvName">${g('اسمك', 'اسمچ')} على Google</label><div><input class="input" id="${pre}rvName" maxlength="60" autocomplete="name" placeholder="${g('مثلاً: Ali Hassan', 'مثلاً: Zainab Ali')}"><button type="button" class="btn gold" data-rvok="${pre}rvName">${g('نشرته', 'نشرته')}، +${w.value}</button></div>
        <small class="muted">نتأكد من التقييم، وإذا ما لگيناه تنسحب النقاط.</small></div>` : ''}</li>`;
  }
  return `<ul class="perm-list">${list}${giftRow}${review}</ul>`;
}

function permsSection(card, g) {
  const missing = iconOffer() || !waDone() || !card.perms.notify || !card.perms.location || (card.reviewUrl && !reviewDone(card));
  if (!missing) return '';
  return `<section class="card" aria-labelledby="permT"><h3 id="permT">🏮 ${g('خلّينا نبقى قريبين منك', 'خلّينا نبقى قريبين منچ')}</h3>${permSteps(card, g, { perms: !gateState(card).locked })}</section>`;
}

// التفعيل السريع: بعد التسجيل، ولما يضغط «أوافق وأفتح كودي» أو «صحّي كارتك» (setup.js)
const setupEnv = (wa) => { const st = gateState(state.card); return { inApp, ios: isIOS(), icon: isStandalone(), needN: st.needN, needL: st.needL, offer: iconOffer() && !st.off.length, wa: wa && !waDone() }; };
function showSetup({ first = false, auto = false } = {}) {
  const was = gateState(state.card); const asleep = was.off.length > 0; const ways = (k) => state.card.points?.ways?.find((w) => w.key === k);
  setup = openSetup({
    asleep, host: asleep ? sleeper() : hostFor('setup', state.card.code), card: () => state.card, env: () => setupEnv(first),
    link: () => `${siteBase()}/c/${encodeURIComponent(token)}`, waHref: () => waJoinHref(state.card), waDone: () => localStorage.setItem(waKey(), '1'),
    points: (k) => (isAsk(k) && !ways(k)?.done ? Number(state.card.points?.values?.[k]) || 0 : 0),
    ask: askPerms, addIcon: ({ guide = false } = {}) => addIcon(state.card.gender, { unlock: isIOS() && gateState(state.card).needN, steps: guide }),
    done() {
      setup = null; render(); arrived?.(); setTimeout(maybeTour, 60);
      if (was.locked && !gateState(state.card).locked && !first) toast(asleep ? sleepCopy(state.card.gender, was.off).done : gx(state.card.gender)('انفتح كودك 🔓 يلا على أول ختم', 'انفتح كودچ 🔓 يلا على أول ختم'), 'ok');
    },
  }, { auto });
  return setup;
}
// يطلب من الموبايل بضغطة وحدة: الإشعارات أول، وراها الموقع. يرجع شنو صار بكل وحدة
async function askPerms(kinds) {
  const out = {};
  if (kinds.includes('notify')) { try { const r = await subscribePush({ ask: true }); out.notify = r.ok ? 'granted' : notifPerm; } catch (err) { out.notify = 'error'; toast(err.message || 'ما گدرنا نفعّل الإشعارات، جرّبوا مرة ثانية', 'err'); } }
  if (kinds.includes('location')) out.location = (await askLocation({ silent: true })) ? 'granted' : geoDenied ? 'denied' : 'error';
  [geoPerm, notifPerm] = await Promise.all([geoState(), notifyState()]); await load({ quiet: true });
  return out;
}

// تطور الشخصية: أنيميشن ثلاثي الأبعاد يلمع
function showEvolution(fromStage) {
  const { card } = state; const g = gx(card.gender);
  const ch = card.character; const t = card.tier;
  const me = gx(charGender(ch.key));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sparks = reduce ? '' : Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * Math.PI * 2; const r = 90 + (i % 5) * 22;
    return `<i style="--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r)}px;--d:${(1.9 + (i % 7) * 0.07).toFixed(2)}s;--s:${0.6 + (i % 4) * 0.25}">✦</i>`;
  }).join('');
  const d = document.createElement('dialog');
  d.className = `evo${reduce ? ' still' : ''}`;
  d.setAttribute('aria-labelledby', 'evoT');
  d.innerHTML = `<div class="evo-rays" aria-hidden="true"></div>
    <div class="evo-stage" aria-hidden="true">
      <img class="evo-old" src="${esc(charImg(ch.key, fromStage))}" alt="" width="220" height="220">
      <img class="evo-new" src="${esc(charImg(ch.key, ch.stage))}" alt="" width="220" height="220">
      <span class="evo-flash"></span><span class="evo-sparks">${sparks}</span>
    </div>
    <div class="evo-text">
      <div class="kicker">✨ تطوّر جديد ✨</div>
      <h2 id="evoT">${esc(ch.name)} ${me('تطوّر', 'تطوّرت')}!</h2>
      <p class="evo-rank">${g('صرت', 'صرتي')} ${t.emoji} <b>${esc(t.name)}</b> <span class="zh">${esc(t.zh)}</span></p>
      ${t.perks?.length ? `<ul class="perks2">${t.perks.slice(0, 2).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <button class="btn gold block" value="ok">${t.next ? `${g('كمّل', 'كمّلي')} للطور الجاي ✨` : `${g('انت', 'انتِ')} الأعلى 👑`}</button>
    </div>`;
  document.body.append(d);
  d.addEventListener('click', (e) => { if (e.target.closest('button[value="ok"]')) d.close(); });
  d.addEventListener('close', () => d.remove());
  d.showModal();
  if (!reduce) setTimeout(() => confetti(), 1500);
}

// نشوف إذا الشخصية تطورت من آخر مرة فتح الكارت
function checkEvolution() {
  const key = `lulu_stage_${token}`;
  const st = state.card.character.stage;
  const prev = localStorage.getItem(key);
  localStorage.setItem(key, String(st));
  if (prev !== null && Number(prev) < st) showEvolution(Number(prev));
}

// كود الكارت يفتح بعد ما الزبون يوافق على الإشعارات والموقع (زر واحد يفعّلهم). الآيفون من المتصفح: الإشعارات تحتاج الشاشة الرئيسية، فنطلب الموقع بس ونشرح الباقي
function gateState(card) {
  const ch = state.channels; const iosNoPush = isIOS() && !isStandalone();
  // شرط تشغيل الحساب: الإشعارات + الموقع (صاحب المحل يكدر يطفيه، والموظفين معفيين)
  const on = card.requirePerms !== false && !card.isStaff;
  const needN = on && !card.perms.notify; const needL = on && Boolean(state.brand.shop) && !card.perms.location;
  return { needN, needL, iosNoPush, off: on ? card.perms.off || [] : [], locked: Boolean(card.paused) || needN || needL };
}
const lockView = (card, id) => unlockBox(card, gateState(card), { id, noShop: !state.brand.shop });
// المالك وقّف الكارت مؤقتاً: ماكو كود، ونودّي الزبون لواتساب المحل
const pausedBox = (card) => { const g = gx(card.gender); return `<section class="unl paused" id="codeGate" aria-labelledby="gateT"><h2 id="gateT">⏸️ ${g('كارتك موقوف مؤقتاً', 'كارتچ موقوف مؤقتاً')}</h2><p>${g('أختامك ونقاطك محفوظة. تواصل ويا المحل حتى يرجع يشتغل.', 'أختامچ ونقاطچ محفوظة. تواصلي ويا المحل حتى يرجع يشتغل.')}</p><a class="btn gold" href="${esc(waLink(state.brand.whatsapp || '9647775997700', `هلا، كارتي ${card.code} موقوف وأريد أعرف السبب.`))}" target="_blank" rel="noopener">💬 ${g('راسل المحل', 'راسلي المحل')}</a></section>`; };
const codeGate = (card) => (card.paused ? pausedBox(card) : gateState(card).locked ? `<section class="unl" id="codeGate" aria-labelledby="gateT">${lockView(card, 'gateT')}</section>` : '');
// كمّل معلوماتك: للزبائن القدام (شغل، ستوري على الانستا)، وللجدد اللي ما كتبوها
const OCC = [['student', '🎓 طالب / طالبة'], ['employee', '💼 موظف / موظفة'], ['self', '🛠 عمل حر'], ['other', 'غير ذلك']];
function profileSection(card, g) {
  const needOcc = (card.profileMissing || []).includes('occupation');
  if (!needOcc && card.instagram) return '';
  return `<section class="card stack profbox" id="profBox">
    <h3>📝 ${g('كمّل معلوماتك', 'كمّلي معلوماتچ')}</h3>
    <p class="muted small" style="margin:0">${g('دقيقة وحدة، وتوصلك عروض تناسبك، ونقاط زيادة لما تنشر ستوري من CHA i ENJOY 📸', 'دقيقة وحدة، وتوصلچ عروض تناسبچ، ونقاط زيادة لما تنشرين ستوري من CHA i ENJOY 📸')}</p>
    ${needOcc ? `<div class="field"><label for="pfOcc">${g('شغلك', 'شغلچ')}</label><select class="input" id="pfOcc"><option value="">—</option>${OCC.map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>` : ''}
    ${!card.instagram ? `<div class="field"><label for="pfIg">${g('حسابك بالانستا', 'حسابچ بالانستا')} <small class="muted">(${g('اختياري', 'اختياري')})</small></label><input class="input" id="pfIg" dir="ltr" style="text-align:right" maxlength="40" autocomplete="off" autocapitalize="none" placeholder="@username"></div>` : ''}
    <button class="btn" id="pfSave">${g('احفظ', 'احفظي')} ✅</button>
  </section>`;
}

// رأيك بنا (كل فترة): نجوم + شنو عجبك + شنو نضيف. الجواب يوصل لصاحب المحل بس
const sv = { rating: 0, liked: '', suggestion: '' };
function surveySection(card, g) {
  if (!card.surveyDue) return '';
  return `<section class="card stack svybox" id="svyBox">
    <h3>💛 ${g('شلون كانت تجربتك وياها؟', 'شلون كانت تجربتچ وياها؟')}</h3>
    <p class="muted small" style="margin:0">${g('رأيك يوصل لصاحب المحل مباشرة، ونشتغل عليه حتى يصير المكان أحلى إلك.', 'رأيچ يوصل لصاحب المحل مباشرة، ونشتغل عليه حتى يصير المكان أحلى إلچ.')}</p>
    <div class="stars" role="radiogroup" aria-label="التقييم">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star${sv.rating >= n ? ' on' : ''}" data-star="${n}" role="radio" aria-checked="${sv.rating === n}" aria-label="${n} من 5">★</button>`).join('')}</div>
    <input class="input" id="svLiked" maxlength="200" placeholder="${g('شنو عجبك؟ (اختياري)', 'شنو عجبچ؟ (اختياري)')}" value="${esc(sv.liked)}">
    <textarea class="input" id="svSug" maxlength="400" rows="2" placeholder="${g('شنو تحب نضيف للمقهى أو للكارت؟ (اختياري)', 'شنو تحبين نضيف للمقهى أو للكارت؟ (اختياري)')}">${esc(sv.suggestion)}</textarea>
    <div class="row"><button class="btn" id="svSend">${g('أرسل', 'أرسلي')} ✉️</button><button class="linkbtn" id="svSkip">${g('بعدين', 'بعدين')}</button></div>
  </section>`;
}

// تصحيح الاسم: يصير طلب، ويتغير بعد موافقة صاحب المحل
function nameSection(card, g) {
  const req = card.nameRequest;
  const head = `<h3>✏️ ${g('اسمك على الكارت', 'اسمچ على الكارت')}: <bdi>${esc(card.name || '—')}</bdi></h3>`;
  if (req) {
    return `<section class="card stack namefix">${head}
      <div class="note gold" role="status">⏳ ${g('طلبك', 'طلبچ')} لتصحيحه إلى «<bdi>${esc(req.name)}</bdi>» ينتظر موافقة صاحب المحل. أول ما يوافق ${g('يوصلك', 'يوصلچ')} إشعار.</div>
      <button class="linkbtn" id="nameCancel">${g('ألغِ الطلب', 'ألغي الطلب')}</button></section>`;
  }
  return `<section class="card stack namefix">${head}
    <details><summary>${g('الاسم بيه غلط؟ اطلب تصحيحه', 'الاسم بيه غلط؟ اطلبي تصحيحه')}</summary>
      <div class="stack" style="margin-top:10px">
        <label for="newName">${g('اكتب الاسم الصحيح', 'اكتبي الاسم الصحيح')}</label>
        <input class="input" id="newName" maxlength="40" autocomplete="name" value="${esc(card.name || '')}">
        <button class="btn ghost" id="nameReq">${g('أرسل الطلب', 'أرسلي الطلب')}</button>
        <small class="muted">${g('الاسم يتغير بعد موافقة صاحب المحل، ويوصلك إشعار.', 'الاسم يتغير بعد موافقة صاحب المحل، ويوصلچ إشعار.')}</small>
      </div></details></section>`;
}

// «رأيك يهمنا»: رأي لو طلب، يوصل للكاشير وصاحب المحل، لو لصاحب المحل بس
const FB_KIND = { opinion: '💭 رأي', request: '🙋 طلب' };
function feedbackSection(card, g) {
  const list = card.feedback || [];
  const radio = (name, value, label, cur) => `<label><input type="radio" name="${name}" value="${value}"${cur === value ? ' checked' : ''}>${label}</label>`;
  return `<section class="card stack fbbox" id="fbBox">
    <h3>💬 ${g('رأيك يهمنا', 'رأيچ يهمنا')}</h3>
    <p class="muted small" style="margin:0">${g('عندك رأي، فكرة، لو طلب؟ اكتبه هنا ويوصل للمحل مباشرة.', 'عندچ رأي، فكرة، لو طلب؟ اكتبيه هنا ويوصل للمحل مباشرة.')}</p>
    <fieldset class="fbset"><legend>${g('شنو تريد ترسل؟', 'شنو تريدين ترسلين؟')}</legend>
      <div class="segmented">${radio('fbKind', 'opinion', '💭 رأي', fb.kind)}${radio('fbKind', 'request', '🙋 طلب', fb.kind)}</div></fieldset>
    <fieldset class="fbset"><legend>لمنو توصل؟</legend>
      <div class="segmented fbto">${radio('fbTo', 'all', '<b>👥 للكل</b><small>حتى الكاشير يشوفها</small>', fb.to)}${radio('fbTo', 'owner', '<b>🔒 خاص</b><small>صاحب المحل بس</small>', fb.to)}</div></fieldset>
    <label class="sr" for="fbBody">${g('اكتب رسالتك', 'اكتبي رسالتچ')}</label>
    <textarea class="input" id="fbBody" maxlength="500" rows="3" placeholder="${fb.kind === 'request' ? g('مثلاً: أريد مشروب بدون سكر يصير بالمنيو…', 'مثلاً: أريد مشروب بدون سكر يصير بالمنيو…') : g('شنو عجبك، وشنو نگدر نحسّن؟', 'شنو عجبچ، وشنو نگدر نحسّن؟')}"></textarea>
    <div class="row between fbsend"><small class="muted tnum" id="fbCount">${fb.body.length} / 500</small><button class="btn" id="fbSend">${g('أرسل', 'أرسلي')} ✉️</button></div>
    ${list.length ? `<h4 class="fbhead">${g('رسائلك', 'رسائلچ')}</h4><ul class="fblist">${list.map((f) => `<li>
      <div class="row between"><span class="chip">${FB_KIND[f.kind] || ''} · ${f.audience === 'owner' ? '🔒 صاحب المحل' : '👥 الكل'}</span><span class="muted small">${esc(relTime(f.at))}</span></div>
      <p class="fbtext">${esc(f.body)}</p>
      <div class="small ${f.status === 'done' ? 'fbdone' : 'muted'}">${f.status === 'done' ? '✓ انشافت، شكراً إلك' : '⏳ وصلت للمحل'}</div>
      ${f.reply ? `<div class="note gold fbreply"><b>💬 رد CHA i ENJOY:</b> <span>${esc(f.reply)}</span></div>` : ''}</li>`).join('')}</ul>` : ''}
  </section>`;
}

// إذا Google Wallet طلّع خطأ عند الزبون: أسباب شائعة وحلول سريعة، والكارت يبقى شغّال بدونه
function googleHelp(g) {
  return `<details class="gwhelp"><summary>${g('طلع خطأ بـ Google Wallet؟', 'طلع خطأ بـ Google Wallet؟')}</summary>
    <ol class="small" style="margin:8px 0 0;padding-inline-start:20px;display:grid;gap:6px">
      <li>${g('تأكد إن تطبيق «Google Wallet» (المحفظة) مثبت ومحدّث من متجر Play، وافتحه مرة وحدة وسجّل دخولك.', 'تأكدي إن تطبيق «Google Wallet» (المحفظة) مثبت ومحدّث من متجر Play، وافتحيه مرة وحدة وسجّلي دخولچ.')}</li>
      <li>${g('اضغط الزر مرة ثانية، وخلّ نفس حساب Google اللي بالتطبيق.', 'اضغطي الزر مرة ثانية، وخلّي نفس حساب Google اللي بالتطبيق.')}</li>
      <li>${g('إذا استمر الخطأ، لا تشيل هم: اضغط «حط الكارت على الشاشة الرئيسية» بالأعلى، وتوصلك كل الإشعارات. بس تذكير القرب والموبايل بالجيب يحتاج المحفظة 💛', 'إذا استمر الخطأ، لا تشيلين هم: اضغطي «حطي الكارت على الشاشة الرئيسية» بالأعلى، وتوصلچ كل الإشعارات. بس تذكير القرب والموبايل بالجيب يحتاج المحفظة 💛')}</li>
    </ol></details>`;
}

// شنو يشتغل فعلاً: صفحة الويب تعرف الموقع بس وهي مفتوحة. والموبايل بالجيب يحتاج الكارت بالمحفظة
function nearPromise(g) {
  const ch = state.channels; const wallet = isIOS() ? ch.apple : ch.google;
  if (!isIOS() && ch.googleSaved) return `${g('نذكرك', 'نذكرچ')} يم المحل من Google Wallet، حتى لو الموبايل بالجيب`;
  return `يشتغل والكارت مفتوح.${wallet ? ` والموبايل بالجيب؟ ${g('ضيف', 'ضيفي')} الكارت لـ <a href="/wallet/${isIOS() ? 'pass' : 'google'}/${encodeURIComponent(token)}"${isIOS() ? '' : ' data-gsave'}>${isIOS() ? 'Apple' : 'Google'} Wallet</a>` : ''}`;
}

// زر المحفظة قبل ما يتفعّل بالسيرفر: نشرح إنها قريباً، وشنو يسوي لحد ذاك الوقت
// حتى يطلع تذكير القرب من المحفظة والموبايل بالجيب: إعدادات بسيطة بالموبايل (تطلع بس إذا المحفظة مفعّلة)
function walletNearHelp(channels, showApple, showGoogle, g) {
  const apple = showApple && channels.apple; const google = showGoogle && channels.google;
  if (!apple && !google) return '';
  return `<details class="howto wnearhelp"${google && channels.googleSaved ? ' open' : ''}><summary>📍 ${g('حتى يذكّرك', 'حتى يذكّرچ')} لما ${g('تكون قريب', 'تكونين قريبة')} والموبايل بالجيب</summary><ol>
    ${apple ? `<li><b>آيفون:</b> ${g('افتح', 'افتحي')} Wallet ← الكارت ← ••• ← «تفاصيل البطاقة»، و${g('خلي', 'خلّي')} «التحديثات التلقائية» و«السماح بالإشعارات» و«اقتراح على شاشة القفل» شغّالة.</li>
    <li><b>آيفون:</b> ${g('خلي', 'خلّي')} خدمات الموقع شغّالة: الإعدادات ← الخصوصية والأمان ← خدمات الموقع.</li>` : ''}
    ${google ? `<li><b>أندرويد:</b> ${g('خلي', 'خلّي')} إشعارات تطبيق Google Wallet شغّالة.</li>
    <li><b>أندرويد:</b> الإعدادات ← التطبيقات ← Google Wallet ← الأذونات ← الموقع ← «السماح طوال الوقت»، و${g('شغّل', 'شغّلي')} «الموقع الدقيق».</li>` : ''}
  </ol><p class="muted" style="margin:6px 0 0">الموبايل هو اللي يقرر متى يطلّع التذكير، فمرات يتأخر شوية.</p></details>`;
}

function walletSoon(kind) {
  const g = gx(state.card.gender);
  const name = kind === 'apple' ? 'Apple Wallet' : 'Google Wallet';
  const home = isStandalone() ? '' : isIOS() ? howToSteps('notify', state.card.gender).slice(0, 2)
    : [`${g('اضغط', 'اضغطي')} ⋮ بأعلى Chrome`, `${g('اختار', 'اختاري')} «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق» ← «تثبيت»`];
  const d = document.createElement('dialog');
  d.className = 'walletsoon';
  d.innerHTML = `<h2><span class="wicon">${kind === 'apple' ? APPLE_ICON : GOOGLE_ICON}</span> ${name} قريباً 🏮</h2>
    <p>${g(`عائلة لولو دا تجهز كارتك حتى ينضاف لـ ${name} بضغطة، ويطلعلك على شاشة القفل لما تكون قريب من المحل. أول ما يجهز، نفس هذا الزر يضيفه.`, `عائلة لولو دا تجهز كارتچ حتى ينضاف لـ ${name} بضغطة، ويطلعلچ على شاشة القفل لما تكونين قريبة من المحل. أول ما يجهز، نفس هذا الزر يضيفه.`)}</p>
    ${home ? `<p class="muted">${g('لحد ذاك الوقت، حط الكارت على الشاشة الرئيسية حتى يبقى يمك:', 'لحد ذاك الوقت، حطي الكارت على الشاشة الرئيسية حتى يبقى يمچ:')}</p>
    <ol class="steps">${home.map((s) => `<li>${s}</li>`).join('')}</ol>` : ''}
    <div class="row" style="margin-top:14px">${canInstall() ? `<button class="btn gold" value="install">📲 ${g('حطه على الشاشة الرئيسية', 'حطيه على الشاشة الرئيسية')}</button>` : ''}<button class="btn${canInstall() ? ' ghost' : ''}" value="ok">تمام</button></div>`;
  document.body.append(d);
  d.addEventListener('click', (e) => { const v = e.target.closest('button')?.value; if (v) d.close(v); });
  d.addEventListener('close', () => {
    if (d.returnValue === 'install') addIcon(state.card.gender);
    d.remove();
  });
  d.showModal();
}

// الموقع: لما الزبون يدخل ضمن مسافة صاحب المحل (50 م افتراضياً) نطلّعله جملة القرب على الكارت، وإشعار على الموبايل
function onPosition(pos) {
  const shop = state?.brand?.shop; if (!shop) return;
  const v = nearVerdict(pos.coords, shop, shop.radius || 50, nearHere);
  if (v.near === nearHere) return;
  nearHere = v.near;
  softRender();
  if (nearHere) nearNotify();
}

function checkNearby({ ask = false } = {}) {
  const shop = state.brand.shop;
  if (!shop || !('geolocation' in navigator)) return Promise.resolve(false);
  geoDenied = false;
  return new Promise((resolve) => {
    // أول ما الزبون يوافق نكمّل. قراية المكان ممكن تتأخر داخل البنايات، وما نخليه ينتظرها
    const poll = ask ? setInterval(async () => { if (await geoState() === 'granted') { clearInterval(poll); startNearWatch(); resolve(true); } }, 400) : 0;
    navigator.geolocation.getCurrentPosition((pos) => { clearInterval(poll); onPosition(pos); startNearWatch(); resolve(true); },
      (e) => { clearInterval(poll); geoDenied = e?.code === 1; resolve(false); }, ask ? { enableHighAccuracy: false, timeout: 20000, maximumAge: 600000 } : { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  });
}

// يتابع الموقع طول ما الكارت مفتوح قدامه (المتصفح يوقفها لما يطلع من الكارت، ونرجعها لما يرجع)
function startNearWatch() {
  if (nearWatch !== null || !state?.brand?.shop || !state.nearby || !('geolocation' in navigator)) return;
  if (document.visibilityState !== 'visible') return;
  nearWatch = navigator.geolocation.watchPosition(onPosition, () => {}, { enableHighAccuracy: true, maximumAge: 15000, timeout: 30000 });
}
function stopNearWatch() {
  if (nearWatch === null) return;
  try { navigator.geolocation.clearWatch(nearWatch); } catch { /* ignore */ }
  nearWatch = null;
}

// ضغط «إضافة إلى Google Wallet» ورجع: نسأل Google إذا الكارت انحفظ صدگ، ونگوله بصراحة
const G_KEY = 'lulu_gsave';
document.addEventListener('click', (e) => { if (e.target.closest('[data-gsave]')) sessionStorage.setItem(G_KEY, String(Date.now())); });
async function googleBack() {
  const at = Number(sessionStorage.getItem(G_KEY)) || 0; if (!at || !state || state.channels.googleSaved) return; if (Date.now() - at > 15 * 60000) { sessionStorage.removeItem(G_KEY); return; }
  const g = gx(state.card.gender);
  try {
    const r = await api(`/card/${encodeURIComponent(token)}/google-check`, { method: 'POST' });
    if (r.saved) { sessionStorage.removeItem(G_KEY); await load({ quiet: true }); state.channels.googleSaved = true; confetti(); toast(g('كارتك صار بـ Google Wallet ✓ باقي إذن الموقع حتى يذكرك يم المحل', 'كارتچ صار بـ Google Wallet ✓ باقي إذن الموقع حتى يذكرچ يم المحل'), 'ok'); render(); }
  } catch { /* نحاول بالمرة الجاية */ }
}

// إشعار القرب على الموبايل (مرة كل 4 ساعات، حتى ما يزعجه وهو جالس بالمحل)
async function nearNotify() {
  const key = `lulu_near_${token}`;
  if (Date.now() - (Number(localStorage.getItem(key)) || 0) < NEAR_GAP_MS) return;
  localStorage.setItem(key, String(Date.now()));
  try { navigator.vibrate?.([120, 60, 120]); } catch { /* ignore */ }
  if (!pushSupported() || Notification.permission !== 'granted') return;
  const g = gx(state.card.gender);
  try {
    await navigator.serviceWorker.register('/sw.js');
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification(`📍 ${g('انت قريب من', 'انتِ قريبة من')} CHA i ENJOY`, {
      body: state.nearby || g('مر علينا، كوبك ينتظرك ☕', 'مري علينا، كوبچ ينتظرچ ☕'),
      icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', lang: 'ar', dir: 'rtl',
      tag: 'nearby', renotify: true, data: { url: `/card.html?t=${token}` },
    });
  } catch { /* المتصفح ما سمح: تبقى الجملة على الكارت */ }
}

async function quietNearbyCheck() {
  if (!state?.card?.perms?.location || !navigator.permissions?.query) return;
  try { const s = await navigator.permissions.query({ name: 'geolocation' }); if (s.state === 'granted') checkNearby(); } catch { /* المتصفح ما يدعم */ }
}

async function askLocation({ silent = false } = {}) {
  const g = gx(state.card.gender);
  const ok = await checkNearby({ ask: true });
  geoPerm = await geoState();
  if (!ok) { if (!silent) toast(g('ما انفعل الموقع. شوف «شلون أفعّلها؟» يم الموقع', 'ما انفعل الموقع. شوفي «شلون أفعّلها؟» يم الموقع'), 'err'); return false; }
  try {
    const r = await api(`/card/${encodeURIComponent(token)}/perm`, { method: 'POST', body: { kind: 'location' } });
    state.card = r.card; geoOn(token);
    if (r.award && !silent) toast(`📍 الموقع مفعّل! +${r.award.points}${r.welcome ? ` و+${r.welcome} هدية اكتمال التسجيل 🎉` : ' نقطة ⭐'}`, 'ok');
    else if (!silent) toast(`📍 تمام! ${g('نذكرك', 'نذكرچ')} لما ${g('تكون قريب', 'تكونين قريبة')}`, 'ok');
  } catch (err) { if (!silent) toast(err.message, 'err'); }
  return true;
}

async function openReview() {
  const url = state.card.reviewUrl; if (!url) return;
  window.open(url, '_blank', 'noopener');
  try { await api(`/card/${encodeURIComponent(token)}/review`, { method: 'POST' }); state.card.perms.review = true; } catch { /* نسجلها مرة ثانية */ }
}

// رجع من Google وأكد: +20 تنضاف بنفس اللحظة
async function confirmReview(b) {
  const box = document.getElementById(b.dataset.rvok); const name = box.value.trim(); const g = gx(state.card.gender);
  if (name.length < 2) { toast(g('اكتب اسمك مثل ما يطلع على Google', 'اكتبي اسمچ مثل ما يطلع على Google'), 'err'); box.focus(); return false; }
  b.disabled = true;
  try {
    const r = await api(`/card/${encodeURIComponent(token)}/review/done`, { method: 'POST', body: { name } });
    dropDrafts(b.dataset.rvok); state.card = r.card; confetti(); toast(`✍️ شكراً ${g('إلك', 'إلچ')}! انضافت +${r.points} نقطة ⭐`, 'ok'); return true;
  } catch (err) { b.disabled = false; toast(err.message, 'err'); return false; }
}

// أزرار الأذونات (بالترحيب وبالكارت). ترجع true إذا لازم نعيد الرسم
async function handlePermClick(e) {
  if (e.target.closest('[data-icon]')) { await addIcon(state.card.gender); return true; }
  if (e.target.closest('[data-unlock]')) { showSetup({ auto: true }); return false; }
  const b = e.target.closest('[data-perm],[data-review],[data-rvok],[data-wa]'); if (!b) return false;
  // رابط الواتساب يفتح بصفحة ثانية، وإحنا بس نعلّم الخطوة إنها خلصت
  if (b.hasAttribute('data-wa')) { localStorage.setItem(waKey(), '1'); await new Promise((r) => setTimeout(r, 300)); return true; }
  if (b.dataset.rvok) return confirmReview(b);
  b.disabled = true;
  if (b.dataset.perm === 'notify') await enablePush(b);
  else if (b.dataset.perm === 'location') await askLocation();
  else if (b.hasAttribute('data-review')) await openReview();
  b.disabled = false;
  return true;
}

// كل شي ينكتب بالصفحة ينحفظ هنا، حتى يرجع مثل ما هو إذا انرسمت الصفحة من جديد
const drafts = new Map();
const keepDraft = (e) => { if (e.target.id && e.target.matches(EDITABLE)) drafts.set(e.target.id, e.target.value); };
const dropDrafts = (...ids) => ids.forEach((id) => drafts.delete(id));
// تحديث بالخلفية (كل 8 ثواني، الموقع، ختم جديد): ينتظر إذا الزبون يكتب، حتى ما يختفي الكيبورد
const softRender = keepTyping(() => $('#app'), (o) => render(o));
function render(opts = {}) {
  const a = document.activeElement; const at = a?.id && typingIn(app) ? { id: a.id, s: a.selectionStart, e: a.selectionEnd } : null;
  const y = scrollY; softRender.done(); draw(opts);
  for (const [id, v] of drafts) { const el = document.getElementById(id); if (el && el.value !== v) el.value = v; }
  if (at) { const el = document.getElementById(at.id); if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(at.s, at.e); } catch { /* مو كل الخانات بيها تحديد */ } if (scrollY !== y) scrollTo(0, y); } }
}
function draw({ pop = -1 } = {}) {
  if (!state) return;
  const { card, brand, channels } = state;
  const g = gx(card.gender);
  const per = card.perReward;
  const first = (card.name || '').trim().split(/\s+/)[0];
  $('#prog').textContent = card.programName;
  $('#hello').textContent = first ? `${g('هلا بيك', 'هلا بيچ')} يا ${first} 👋` : g('هلا بيك 👋', 'هلا بيچ 👋');
  $('#sub').textContent = `${card.tier.emoji} ${card.tier.name}`; // حالة النشاط (يبتعد، نايم) للمالك بس
  document.title = `${card.programName} – CHA i ENJOY`;
  const isNew = params.get('new') === '1' && card.visits === 0;
  // أزرار المحفظة: الآيفون يشوف Apple Wallet، الأندرويد يشوف Google Wallet، والكمبيوتر يشوف الثنين.
  // Apple Wallet مخفي لحد ما ينضاف حساب المطورين بلوحة المالك، وبعدها يطلع وحده. Google إذا مو مفعّل: الزر يشرح إنه قريباً (walletSoon)
  const android = /Android/i.test(navigator.userAgent);
  const showApple = !android && channels.apple;
  const showGoogle = !isIOS();
  const tok = encodeURIComponent(token);

  paintNav();
  app.innerHTML = `
    <div class="tab" data-tb="home">
    ${seasonBanner(card, g)}
    <section class="ccard" aria-label="كارت الوفاء"><span class="glare" aria-hidden="true"><i></i></span>
      <div class="ctop">${logoLockup({ size: 0.82 })}<span class="tierbadge">${card.tier.emoji} ${esc(card.tier.name)} <span class="zh">${card.tier.zh}</span></span></div>
      <div class="cbody">
        <div>${moonHtml(avatarSrc(card.avatar, token), { size: 86, alt: g('صورة كارتك', 'صورة كارتچ') })}<div class="cname">${esc(first || '')}</div></div>
        ${sealsHtml(card.stamps, per, card.rewards, { pop, fill: card.points?.fill || 0 })}
      </div>
      <div class="cfoot">${esc(card.rewards > 0 ? `🎉 ${g('كوبك المجاني جاهز', 'كوبچ المجاني جاهز')} · ${card.stamps ? `باقي ${stampsWord(per - card.stamps)} على اللي بعده` : g('وكارتك الجديد بدى', 'وكارتچ الجديد بدى')}` : card.progress)}
        <div class="cmeta"><span>الأختام: <b class="tnum">${card.stamps} من ${per}</b></span>${card.points ? `<span>⭐ <b class="tnum">${card.points.points}</b> نقطة</span>` : ''}<span>🎁 مجاني: <b class="tnum">${card.rewards}</b></span></div></div>
    </section>

    ${busy ? `<div class="note gold working"><span class="spinner" aria-hidden="true"></span><span>${esc(busy)}</span></div>` : ''}

    ${card.rewards > 0 ? `<div class="note gold reward"><span class="big" aria-hidden="true">🎁</span>
      <div><b>${g('عندك', 'عندچ')} ${card.rewards > 1 ? `${card.rewards} أكواب مجانية` : esc(card.rewardName)}</b><br>
      <span class="muted">${g('ورّي الكود للكاشير واختار مشروبك من المنيو، بالعافية!', 'ورّي الكود للكاشير واختاري مشروبچ من المنيو، بالعافية!')}</span></div></div>` : ''}

    ${card.birthdayGift ? `<div class="note gold reward bdaygift${card.birthdayGift.lastDay ? ' lastday' : ''}" role="status"><span class="big" aria-hidden="true">🎂</span>
      <div><b>${g('هدية ميلادك', 'هدية ميلادچ')}: ${esc(card.birthdayGift.text)}</b>
      <div class="until">⏳ صالحة لحد <b>${esc(card.birthdayGift.untilLabel)}</b> · <b>${esc(card.birthdayGift.left)}</b></div>
      <span class="muted">${g('ورّي الكود للكاشير وخذ هديتك', 'ورّي الكود للكاشير وخذي هديتچ')} 🎁</span></div></div>` : ''}

    ${card.giftCups?.length ? `<div class="note gold reward giftcups${card.giftCups[0].lastDay ? ' lastday' : ''}" role="status"><span class="big" aria-hidden="true">🎁</span>
      <div><b>${card.giftCups.length > 1 ? `${card.giftCups.length} أكواب هدية ${g('بكارتك', 'بكارتچ')}` : `كوب هدية ${g('بكارتك', 'بكارتچ')}`}</b>
      <ul>${card.giftCups.map((x) => `<li>${esc(x.label)}: <span class="until">⏳ صالح لحد <b>${esc(x.untilLabel)}</b> · <b>${esc(x.left)}</b></span></li>`).join('')}</ul>
      <span class="muted">${g('ورّي الكود للكاشير وخذه قبل ما يخلص وقته', 'ورّي الكود للكاشير وخذيه قبل ما يخلص وقته')} ☕</span></div></div>` : ''}

    ${prizeNotes(card, g)}

    ${nearHere && state.nearby ? `<div class="note gold nearby" role="status"><span class="big" aria-hidden="true">📍</span><div><b>${g('انت قريب من', 'انتِ قريبة من')} CHA i ENJOY</b><br>${esc(state.nearby)}</div></div>` : ''}

    ${codeGate(card, g)}
    ${wardrobeCard(card, g)}
    ${leagueCard(card, g)}
    ${gateState(card).locked ? '' : walletStrip(card, channels)}
    ${doorsCard(card, brand, g)}
    ${todayCard(card, token, g)}
    ${kitchenCard(card, g)}
    ${shillaCard(card, g)}
    ${petsCard(card, g)}

    ${card.offer ? `<section class="note rust"><div class="row between"><b>🏮 عرض عائلة لولو</b><span class="muted" style="font-size:13px">${esc(fmtDate(card.offer.at))}</span></div>
      <p style="margin:6px 0 0">${esc(card.offer.text)}</p></section>` : ''}

    ${surveySection(card, g)}
    ${(card.profileMissing || []).length || !card.birthday ? `<button class="card morelink" type="button" data-tab="me"><span>${g('كمّل معلوماتك', 'كمّلي معلوماتچ')}<small>${!card.birthday ? g('يوم ميلادك حتى نحتفل بيك', 'يوم ميلادچ حتى نحتفل بيچ') : g('حتى توصلك عروض تناسبك', 'حتى توصلچ عروض تناسبچ')}</small></span>${ICON.next}</button>` : ''}
    </div>

    <div class="tab" data-tb="points">
    <button type="button" class="bk" data-tab="home">${ICON.next}<span>الرئيسية</span></button>
    ${pointsSection(card, g)}
    ${evoSection(card, g)}
    ${rankSection(card, g)}
    ${boardSection(card, g)}
    ${card.referralEnabled ? `<section class="card">
      <h3>💛 ${g('ادعُ صديقك', 'ادعي صديقتچ')}</h3>
      <p class="muted">${g('أول ما يزورنا صديقك وياخذ أول ختم، عائلة لولو تضيفلك ختم هدية.', 'أول ما تزورنا صديقتچ وتاخذ أول ختم، عائلة لولو تضيفلچ ختم هدية.')}</p>
      <button class="btn ghost block" id="share">${g('شارك الرابط', 'شاركي الرابط')}</button>
    </section>` : ''}

    <section class="card shareimg">
      <img src="${esc(apiImg(`/api/card/${encodeURIComponent(token)}/share.jpg?v=${card.totalStamps % 5}`))}" alt="${g('صورة كارتك', 'صورة كارتچ')}" width="600" height="314" loading="lazy">
      <div><h3>📸 ${g('صورة كارتك', 'صورة كارتچ')}</h3><p class="muted small">${g('حمّلها وشاركها بالستوري، وخلّي أصدقاءك يشوفون رتبتك', 'حمّليها وشاركيها بالستوري، وخلّي صديقاتچ يشوفون رتبتچ')} ✨</p>
      <a class="btn ghost small" href="${esc(apiImg(`/api/card/${encodeURIComponent(token)}/share.jpg?v=${card.totalStamps % 5}`))}" download="cha-i-enjoy-${esc(card.code)}.jpg">${g('حمّل الصورة', 'حمّلي الصورة')}</a></div>
    </section>
    <section class="card">
      <h3>${g('زياراتك', 'زياراتچ')}</h3>
      ${card.history.length ? `<ul class="list hist">${card.history.map((h) => `<li><span>${esc(histText(h, g, card.tiers))}</span><span>${esc(relTime(h.at))}</span></li>`).join('')}</ul>`
        : `<p class="muted" style="margin:0">${g('بعدك ما خذيت أي ختم. نشوفك قريب ☕', 'بعدچ ما خذيتي أي ختم. نشوفچ قريب ☕')}</p>`}
      <p class="muted" style="font-size:13px;margin:10px 0 0">${card.birthday ? `${g('يوم ميلادك', 'يوم ميلادچ')}: ${esc(fmtBirthday(card.birthday, card.birthYear))} • ` : ''}${g('عضو', 'عضوة')} من ${esc(fmtDate(card.createdAt))}</p>
    </section>
    </div>

    <div class="tab" data-tb="me">
    <button class="card morelink" type="button" data-x="tour"><span>${g('شلون أستعمل التطبيق؟', 'شلون أستعمل التطبيق؟')}<small>جولة من ست خطوات: الكارت والخزانة والكود واللعبة والشلّة</small></span>${ICON.next}</button>
    ${avatarSection(card, brand, g)}
    <section class="stack">
      ${showApple ? appleBadge(token) : ''}
      ${!showGoogle ? '' : !channels.google ? `<a class="btn google block wbtn" href="#" role="button" data-wallet="google">${GOOGLE_ICON} Google Wallet</a>` : channels.googleSaved && channels.googleView ? googleView(channels.googleView) : googleBadge(token)}
      ${(showGoogle && channels.googleSaved) || (showApple && channels.appleSaved) ? `<p class="wsaved" role="status">✓ ${g('كارتك محفوظ بـ', 'كارتچ محفوظ بـ')} ${channels.googleSaved && showGoogle ? 'Google' : 'Apple'} Wallet</p>` : ''}
      ${showApple || (showGoogle && channels.google) ? `<p class="muted" style="font-size:14px;margin:0;text-align:center">${g('كارت بشخصيتك ورتبتك، يتحدث وحده ويذكّرك لما تكون قريب من <bdi class="nw">CHA i ENJOY</bdi>', 'كارت بشخصيتچ ورتبتچ، يتحدث وحده ويذكّرچ لما تكونين قريبة من <bdi class="nw">CHA i ENJOY</bdi>')}</p>` : ''}
      ${walletNearHelp(channels, showApple, showGoogle, g)}
      ${showGoogle && channels.google ? googleHelp(g) : ''}
      ${notifBlock(channels, g)}
      ${iconOffer() ? `<button class="btn ghost block" data-icon>📲 ${g('حط الكارت على الشاشة الرئيسية', 'حطي الكارت على الشاشة الرئيسية')}</button>` : ''}
    </section>

    ${permsSection(card, g)}

    ${!card.birthday ? `<section class="card stack">
      <h3>🎂 ${g('ضيف يوم ميلادك، ومعاه احتمالية الحصول على هدية في عيد ميلادك', 'ضيفي يوم ميلادچ، ومعاه احتمالية الحصول على هدية في عيد ميلادچ')}</h3>
      <div class="three"><select class="input" id="bd-d" aria-label="اليوم"><option value="">اليوم</option>${Array.from({ length: 31 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select>
      <select class="input" id="bd-m" aria-label="الشهر"><option value="">الشهر</option>${MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select>
      <select class="input num" id="bd-y" aria-label="السنة (اختيارية)"><option value="">السنة</option>${years().map((y) => `<option>${y}</option>`).join('')}</select></div>
      <button class="btn ghost" id="saveBd">احفظ</button>
    </section>` : ''}

    ${profileSection(card, g)}
    ${nameSection(card, g)}
    ${greetSection(card, g)}
    ${feedbackSection(card, g)}

    <nav class="links" aria-label="روابط">
      <a href="${esc(brand.menuUrl)}" rel="noopener"><span class="lk">${ICON.menu}</span>المنيو والطلب أونلاين</a>
      <a href="${esc(brand.mapsUrl)}" rel="noopener"><span class="lk">${ICON.pin}</span>موقعنا</a>
      <a href="https://wa.me/${SHOP_WA}?text=${encodeURIComponent(`هلا CHA i ENJOY 👋 كود كارتي: ${card.code}`)}" rel="noopener"><span class="lk">${ICON.chat}</span>واتساب المحل</a>
      <a href="tel:${esc(brand.phone)}"><span class="lk">${ICON.call}</span>اتصل بينا</a>
      <a href="data:text/vcard;charset=utf-8,${encodeURIComponent(shopVcard(brand))}" download="CHA-i-ENJOY.vcf" title="${g('حتى توصلك عروضنا على الواتساب', 'حتى توصلچ عروضنا على الواتساب')}"><span class="lk">${ICON.card}</span>احفظ رقم المحل</a>
      <a href="${esc(brand.instagramUrl)}" rel="noopener"><span class="lk">${ICON.cam}</span>إنستغرام</a>
    </nav>
    </div>`;
  updateHome(lastCard); updatePets(card); dressCard(); lastCard = card;
}
let lastCard = null; // آخر حالة شافتها الشخصية، حتى تعرف شنو الجديد

let opening = null; // الدخولية، إذا شغالة
// بطاقات الاحتفال: كل وحدة تودّي لمكانها
const partyGo = (to) => {
  const tk = encodeURIComponent(token); const k = state.card.kitchen?.enabled; const sh = state.card.shilla?.enabled;
  if ((to === 'league' || to === 'prize') && state.card.league?.enabled) location.href = `/league.html?t=${tk}`; else if (to === 'play' && k) location.href = `/kitchen.html?t=${tk}`; else if (to === 'shilla' && sh) location.href = `/shilla.html?t=${tk}`;
  else { setTab('home'); if (to === 'pets') setTimeout(() => $('.pc-sc')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250); }
};
initSeason();

// ---------- التبويبات والكود ----------
const TABS = ['home', 'points', 'me'];
let tab = TABS.includes(params.get('tab')) ? params.get('tab') : 'home';
function setTab(next, { focus = false } = {}) {
  const changed = tab !== next; tab = next; document.body.dataset.tab = tab; app.dataset.tab = tab; paintNav();
  if (changed) { closeWardrobe(); scrollTo(0, 0); }
  if (focus) $(`#tabs [data-tab="${tab}"]`)?.focus({ preventScroll: true });
}
function paintNav() {
  const card = state?.card; if (!card) return; const k = card.kitchen, sh = card.shilla; const g = gx(card.gender); const tk = encodeURIComponent(token);
  const todo = (card.profileMissing || []).length + (card.birthday ? 0 : 1); const cur = (t) => (t === tab || (t === 'home' && tab === 'points') ? ' aria-current="page"' : '');
  const play = k?.enabled ? `<a data-n="play" href="/kitchen.html?t=${tk}">${ICON.cup}<span>${g('العب', 'العبي')}</span>${k.tries.left ? `<i class="dot" aria-label="المحاولات الباقية">${k.tries.left}</i>` : ''}</a>` : `<a href="${esc(state.brand.menuUrl)}" rel="noopener">${ICON.menu}<span>المنيو</span></a>`;
  const crew = sh?.enabled ? `<a data-n="shilla" href="/shilla.html?t=${tk}">${ICON.crew}<span>الشلّة</span>${sh.joined && (sh.unread || sh.turn) ? `<i class="dot" aria-label="${sh.unread ? 'رسائل جديدة' : 'تحدي ينتظر'}">${sh.unread || '!'}</i>` : ''}</a>` : `<button type="button" data-tab="points">${ICON.star}<span>نقاطي</span></button>`;
  const html = `<div><button type="button" data-tab="home"${cur('home')}>${ICON.home}<span>الرئيسية</span></button>${play}
    <button type="button" class="mid" data-code><span>${ICON.qr}</span><span>كودي</span></button>${crew}
    <button type="button" data-tab="me"${cur('me')}>${ICON.me}<span>حسابي</span>${todo ? '<i class="dot" aria-label="معلومات ناقصة">!</i>' : ''}</button></div>`;
  paintWake();
  const nav = $('#tabs'); if (nav.dataset.h !== html) { const f = nav.contains(document.activeElement) ? document.activeElement.dataset.tab : null; nav.dataset.h = html; nav.innerHTML = html; if (f) $(`[data-tab="${f}"]`, nav)?.focus({ preventScroll: true }); }
}
// زر التفعيل المختصر: طفّى الإشعارات أو الموقع (أو بعده ما فعّلهم)؟ يبقى وياه فوگ الأزرار بكل التبويبات، وضغطته تطلب من الموبايل مباشرة.
// يختفي إذا صندوق الكود نفسه ظاهر على الشاشة، لأن بيه نفس الزر
let wakeEl = null;
function paintWake() {
  const card = state?.card; const st = card && !card.paused ? gateState(card) : null; const on = Boolean(st?.locked);
  if (!on) { wakeEl?.remove(); wakeEl = null; return; }
  if (!wakeEl) { wakeEl = document.createElement('button'); wakeEl.type = 'button'; wakeEl.className = 'wk'; wakeEl.dataset.wake = ''; $('#tabs').before(wakeEl); }
  const html = wakePill(card, st); if (wakeEl.dataset.h !== html) { wakeEl.dataset.h = html; wakeEl.innerHTML = html; } seeWake();
}
function seeWake() { if (!wakeEl) return; const r = tab === 'home' ? $('#codeGate')?.getBoundingClientRect() : null; const near = r && r.width > 0 && r.top < innerHeight - 190 && r.bottom > 150; wakeEl.classList.toggle('off', Boolean(near)); wakeEl.inert = Boolean(near); }
addEventListener('scroll', () => { if (wakeEl) requestAnimationFrame(seeWake); }, { passive: true }); addEventListener('resize', () => seeWake());
// أبواب الصفحة الرئيسية وقائمة اليوم
function act(kind) {
  const g = gx(state.card.gender);
  if (kind === 'picker') openPicker(state.card, state.brand, token);
  else if (kind === 'code') openCode();
  else if (kind === 'pets') { const el = $('#petsCard') || $('.pc'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); el?.classList.add('ping'); setTimeout(() => el?.classList.remove('ping'), 1600); }
  else if (kind === 'invite') shareInvite();
  else if (kind === 'wardrobe') openWardrobe('color');
  else if (kind === 'lookshot') lookShot();
  else if (kind === 'looktoday') { scrollTo({ top: 0, behavior: 'smooth' }); wearToday(); }
  else if (kind === 'tour') { setTab('home'); requestAnimationFrame(tour); }
}
async function shareInvite() {
  const url = `${state.joinUrl}?ref=${encodeURIComponent(state.card.code)}`; const text = `خذ كارت الوفاء من CHA i ENJOY ☕ كل مشروب ختم، وبعد ${state.card.perReward} أختام الكوب المجاني علينا:`;
  if (navigator.share) { navigator.share({ title: 'كارت الوفاء – CHA i ENJOY', text, url }).catch(() => {}); return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); toast('انتسخ الرابط ✅ وجاهز للإرسال', 'ok'); } catch { prompt('انسخ الرابط:', url); }
}
// جولة التعريف: مرة وحدة، وما تطلع فوك شاشة ثانية
// زبون جديد: الترحيب أول، بعده نجمة النقاط، وبعدها الجولة. كل وحدة وحدها
let arrived = null; let arriving = params.get('new') === '1' ? new Promise((ok) => { arrived = () => { arriving = null; ok(); }; }) : null; holdPoints(arriving);
// تذكير Google Wallet: ينتظر لحد ما تخلص باقي الشاشات (الترحيب، النقاط، الجولة)، ويسأل Google أول إذا الكارت محفوظ من قبل
let wnMoment = null; let wnTries = 0;
function askWallet(moment) {
  if (!state || !walletKind(state.channels) || !walletDue(token, moment)) return;
  const waiting = wnMoment; if (!waiting || moment !== 'open') wnMoment = moment;
  wnTries = 0; if (!waiting) setTimeout(tryWallet, 2600);
}
// نسأل Google: الكارت بمحفظته لو لا؟ إذا الزبون شاله من المحفظة، زر الإضافة يرجع يطلع
async function googleSync() {
  try {
    const { saved } = await api(`/card/${encodeURIComponent(token)}/google-check`, { method: 'POST' });
    if (Boolean(saved) !== Boolean(state.channels.googleSaved)) { state.channels.googleSaved = Boolean(saved); await load({ quiet: true }); softRender(); }
    return Boolean(saved);
  } catch { return true; } // بدون نت: نخليها لمرة ثانية
}
const wnBusy = () => Boolean(arriving || tab !== 'home' || document.hidden || !tourSeen() || pointsBusy() || gateState(state.card).locked || document.querySelector('dialog[open]') || document.querySelector('.wd') || typingIn(app));
async function tryWallet() {
  if (!wnMoment) return;
  if (!walletKind(state.channels) || ++wnTries > 60) { wnMoment = null; return; }
  if (wnBusy()) { setTimeout(tryWallet, 1500); return; }
  if (walletKind(state.channels) === 'google' && await googleSync()) { wnMoment = null; return; }
  if (wnBusy()) { setTimeout(tryWallet, 1500); return; }
  const moment = wnMoment; wnMoment = null; openWallet(state.card, token, { moment, auto: true, kind: walletKind(state.channels) || 'google' });
}
const maybeTour = () => { if (arriving || tourSeen() || tab !== 'home' || params.has('n') || (state?.card && gateState(state.card).locked)) return; // الكود أول، وبعده الجولة
  setTimeout(() => { if (pointsBusy()) return maybeTour(); if (!document.querySelector('dialog[open]') && tab === 'home' && !typingIn(app)) tour(); }, 700); };
const tour = () => openTour(state.card, { img: charImg(state.card.character.key, state.card.character.stage) });
// كود الكارت للكاشير: شاشة بيضة وكبيرة حتى ينقري بسرعة
function openCode() {
  const card = state.card; const g = gx(card.gender);
  if (gateState(card).locked) { if (!card.paused) { showSetup({ auto: true }); return; } setTab('home'); $('#codeGate')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } // الكود مقفول: التفعيل بنفس الضغطة
  const d = document.createElement('dialog'); d.className = 'qrd'; d.setAttribute('aria-labelledby', 'qrT');
  d.innerHTML = `<h2 id="qrT">${g('ورّي هذا للكاشير', 'ورّي هذا للكاشير')}</h2><img src="${esc(apiImg(`/api/card/${encodeURIComponent(token)}/qr.svg`))}" alt="كود الكارت ${esc(card.code)}" width="250" height="250">
    <div class="code num">${esc(card.code)}</div><p>كل مشروب = ختم واحد</p><button class="btn block" value="ok">${g('تمام', 'تمام')}</button>`;
  document.body.append(d); d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('button')) d.close(); }); d.addEventListener('close', () => d.remove()); d.showModal();
}
// wallet=1 بالرابط: يفتح الشاشة مباشرة (ينفع برسالة أو ستوري)
function walletOnOpen() {
  countVisit(token);
  if (state.channels.googleSaved && !isIOS()) googleSync();
  if (params.get('wallet') !== '1') { askWallet(state.card.rewards > 0 ? 'ready' : 'open'); return; }
  history.replaceState(null, '', `${location.pathname}?t=${encodeURIComponent(token)}`); params.delete('wallet');
  const ch = state.channels; const kind = walletKind(ch) || (globalThis.LULU_API_IMG ? 'google' : null);
  if (isIOS() ? ch.appleSaved : ch.googleSaved) toast(gx(state.card.gender)('كارتك موجود بمحفظتك ✓', 'كارتچ موجود بمحفظتچ ✓'), 'ok');
  else if (kind) openWallet(state.card, token, { kind });
}
document.addEventListener('click', (e) => {
  if (!state) return; if (e.target.closest('[data-wn]')) { openWallet(state.card, token, { kind: walletKind(state.channels) || 'google' }); return; }
  const t = e.target.closest('[data-tab]:not(main):not(body)'); if (t) { setTab(t.dataset.tab, { focus: t.closest('#tabs') !== null }); return; }
  if (e.target.closest('[data-wake]')) { showSetup({ auto: true }); return; }
  if (e.target.closest('[data-code]')) openCode();
  const x = e.target.closest('[data-x]'); if (x) act(x.dataset.x);
  const sw = e.target.closest('#greetSw');
  if (sw) { const on = sw.getAttribute('aria-checked') !== 'true'; sw.disabled = true; toggleGreet(token, on, gx(state.card.gender)).then((c) => { state.card = c; noteSeason(c); render(); $('#greetSw')?.focus({ preventScroll: true }); }, (err) => { sw.disabled = false; toast(err.message, 'err'); }); }
});
document.body.dataset.tab = tab; app.dataset.tab = tab;
mountHome($('#hs'), {
  token, state: () => state, openCode, goTab: setTab,
  setCard(card) { state.card = card; lastCard = card; },
  async setCharacter(key) { try { const r = await api(`/card/${encodeURIComponent(token)}`, { method: 'PATCH', body: { avatar: `char:${key}` } }); state.card = r.card; render(); } catch (err) { toast(err.message, 'err'); } },
});

petsClicks(document, { token, refresh(card) { state.card = card; render(); } });

// لحظة النقاط: لكل ربح جديد نجمة ذهبية ويا السبب
const gains = () => showGains(state.card, token, { label: (w) => pointWhy(w).replace(/ ?\p{Extended_Pictographic}\uFE0F?$/u, ''), g: gx(state.card.gender) });

// البانر ينرسم من جديد لما يتبدل الموسم أو يصير الأذان (مو كل دقيقة)
const sk = (c) => `${c.greetings}|${c.season?.kind}|${c.season?.key}|${c.season?.day}|${c.season?.before}`;
async function load({ quiet = false } = {}) {
  try {
    const prev = state?.card;
    state = await api(`/card/${encodeURIComponent(token)}`); noteSeason(state.card);
    localStorage.setItem('lulu_card', token);
    // موبايل ما يدعم الإشعارات أبداً (متصفح قديم، أو آيفون قديم حتى من الأيقونة): نعلّمه حتى ما ينقفل حسابه
    if (state.card.requirePerms !== false && !state.card.perms.notify && state.channels.vapidPublicKey && !pushSupported() && !inApp && (!isIOS() || isStandalone())) {
      try { state.card = (await api(`/card/${encodeURIComponent(token)}/perm`, { method: 'POST', body: { kind: 'notify_na' } })).card; } catch { /* */ }
    }
    const c = state.card;
    const g = gx(c.gender);
    let pop = -1;
    if (prev && c.rewards > prev.rewards) askWallet('ready'); else if (prev && c.stamps > prev.stamps) askWallet('stamp');
    if (prev) {
      if (c.tier.index > prev.tier.index) { /* التطور يطلع بأنيميشن (checkEvolution) */ }
      else if (c.rewards > prev.rewards) { confetti(); toast(`مبروك 🎉 ${c.rewardName} جاهز!`, 'ok'); }
      else if (c.stamps > prev.stamps) { pop = c.stamps - 1; toast(c.stamps - prev.stamps > 1 ? `${stampsWord(c.stamps - prev.stamps)} جديدة ☕` : 'ختم جديد ☕', 'ok'); }
      if (prev.nameRequest && !c.nameRequest && prev.name !== c.name) toast(`✅ ${g('تصحّح اسمك', 'تصحّح اسمچ')}: ${c.name}`, 'ok');
      const oldReplies = new Set((prev.feedback || []).filter((f) => f.reply).map((f) => f.id));
      if ((c.feedback || []).some((f) => f.reply && !oldReplies.has(f.id))) toast(`💬 ${g('وصلك رد من', 'وصلچ رد من')} CHA i ENJOY`, 'ok');
    }
    const changed = !prev || ['stamps', 'rewards', 'cardsDone', 'hasPhoto', 'hasStyled'].some((k) => prev[k] !== c[k])
      || prev.offer?.at !== c.offer?.at || JSON.stringify(prev.avatar) !== JSON.stringify(c.avatar) || JSON.stringify(prev.birthdayGift) !== JSON.stringify(c.birthdayGift) || JSON.stringify(prev.giftCups) !== JSON.stringify(c.giftCups)
      || sk(prev) !== sk(c) || JSON.stringify(prev.points) !== JSON.stringify(c.points) || JSON.stringify(prev.perms) !== JSON.stringify(c.perms)
      || prev.name !== c.name || JSON.stringify(prev.nameRequest) !== JSON.stringify(c.nameRequest) || JSON.stringify(prev.feedback) !== JSON.stringify(c.feedback)
      || JSON.stringify(prev.kitchen) !== JSON.stringify(c.kitchen) || JSON.stringify(prev.look) !== JSON.stringify(c.look) || JSON.stringify(prev.talk) !== JSON.stringify(c.talk)
      || JSON.stringify(prev.league) !== JSON.stringify(c.league) || JSON.stringify(prev.startStamp) !== JSON.stringify(c.startStamp)
      || prev.surveyDue !== c.surveyDue || prev.instagram !== c.instagram || prev.occupation !== c.occupation;
    if (!quiet) render({ pop }); else if (changed) softRender({ pop });
    // النقاط الجديدة والرتبة تطلع ورا الدخولية مو فوكها
    const news = async () => { if (!prev) await fromPush(); if (!prev && !setup) await maybeParty({ card: state.card, g, go: partyGo }); gains(); if (!setup) { checkEvolution(); if (!prev) maybeTour(); } cheerDay(state.card, token, g); if (!prev) walletOnOpen(); };
    if (!prev && launching()) opening = runLaunch({ name: c.name, gender: c.gender, force: params.get('scene'), onReveal: enter }).then(news); else if (!launching()) news();
  } catch (err) {
    cancelLaunch();
    if (err.status === 404) {
      if (localStorage.getItem('lulu_card') === token) localStorage.removeItem('lulu_card');
      app.innerHTML = `<section class="card err-page"><h2>ما لكينا هذا الكارت</h2><p class="muted">يمكن انمسح، أو الرابط ناقص.</p><a class="btn" href="/">سوّي كارت جديد</a></section>`;
    } else if (!quiet) toast(err.message, 'err');
  }
}

function b64ToBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
}

// يشترك بالإشعارات ويبلّغ السيرفر. ask = يسأل الزبون (لازم يصير من ضغطته)
async function subscribePush({ ask = false } = {}) {
  notifPerm = ask ? await askNotify() : await notifyState();
  if (notifPerm !== 'granted') return { ok: false };
  await navigator.serviceWorker.register('/sw.js');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription()
    || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(state.channels.vapidPublicKey) });
  const r = await api(`/card/${encodeURIComponent(token)}/push`, { method: 'POST', body: { subscription: sub.toJSON() } });
  pushOn(token, sub.toJSON().endpoint);
  state.card.perms.notify = true;
  return { ok: true, award: r?.award || null };
}

async function enablePush(btn) {
  const g = gx(state.card.gender);
  btn.disabled = true;
  try {
    const r = await subscribePush({ ask: true });
    if (!r.ok) toast(g('ما انفعلت الإشعارات. شوف «شلون أفعّلها؟» يمها', 'ما انفعلت الإشعارات. شوفي «شلون أفعّلها؟» يمها'), 'err');
    else toast(r.award ? `🔔 الإشعارات مفعّلة! +${r.award.points} نقطة ⭐` : 'تمام! الإشعارات مفعّلة 🔔', 'ok');
  } catch (err) {
    toast(err.message || 'ما گدرنا نفعّل الإشعارات', 'err');
  }
  btn.disabled = false;
  await load({ quiet: true });
}

// إذا الزبون وافق بالتسجيل (أو قبل)، نكمّل التفعيل لوحده بدون ما نسأله مرة ثانية
async function autoPerms({ toastAwards = true } = {}) {
  const c = state?.card; if (!c) return;
  [geoPerm, notifPerm] = await Promise.all([geoState(), notifyState()]);
  const jobs = [];
  if (!c.perms.notify && state.channels.vapidPublicKey && pushSupported() && notifPerm === 'granted') {
    jobs.push(subscribePush().then((r) => { if (toastAwards && r.award) toast(`🔔 الإشعارات مفعّلة! +${r.award.points} نقطة ⭐`, 'ok'); }).catch(() => {}));
  }
  if (!c.perms.location && geoPerm === 'granted' && state.brand.shop) jobs.push(askLocation({ silent: true }));
  if (!jobs.length) return;
  await Promise.all(jobs);
  await load({ quiet: true });
}

// طفّى الإشعارات أو الموقع من إعدادات موبايله؟ الكارت ينام ويطلعله شلون يصحّيه. ورجّعها؟ autoPerms يصحّيه لوحده
async function watchPerms() {
  if (!state?.card || setup) { setup?.refresh(); return; }
  const c = await reportOff(token, state.card); if (c) { state.card = c; softRender(); }
}

// كوده بعده مقفول (ما كمّل التفعيل، أو طفّاه): الشاشة تطلع لوحدها مرة باليوم، وأول ما يفتح من أيقونته بالآيفون. والباقي يبقى الصندوق بالصفحة
function remindSetup() {
  if (!state?.card || state.card.paused || setup || !gateState(state.card).locked || params.has('n') || document.querySelector('dialog[open]') || typingIn(app)) return;
  const key = `lulu_su_${token}`; const day = new Date(Date.now() + 10800000).toISOString().slice(0, 10); if (localStorage.getItem(key) === day) return;
  localStorage.setItem(key, day); showSetup({ first: state.card.visits === 0 && isStandalone() });
}

// جاي من إشعار (n=1): الشخصية اللي وصّلته تستقبله بنفس الرسالة. وإذا الكارت مفتوح، تنزلله من فوگ
async function fromPush() {
  const host = params.get('h'); const kind = params.get('k'); if (!params.has('n') || !host) return;
  history.replaceState(null, '', `${location.pathname}?t=${encodeURIComponent(token)}`);
  if (kind === 'wallet') { helloGo(kind); return; } // شاشة المحفظة نفسها تحچي، ماكو داعي لشاشتين
  if (!hostOk(host) || kind === 'update' || document.querySelector('dialog[open]')) return;
  if (await openHello({ card: state.card, kind, host, body: state.card.notice?.text || '' }) === 'go') helloGo(kind);
}
function helloGo(kind) {
  setTab('home');
  if (kind === 'wake') { if (gateState(state.card).locked) showSetup(); }
  else if (kind === 'wallet') { const k = walletKind(state.channels); if (k && !gateState(state.card).locked) openWallet(state.card, token, { kind: k }); }
  else if (kind === 'league' || kind === 'champion') document.querySelector(kind === 'league' ? '.lgc' : '.kc')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  else if (['reward', 'birthday', 'gift', 'gift_lastday', 'monthly'].includes(kind)) openCode();
}
try { navigator.serviceWorker?.addEventListener?.('message', (e) => {
  const m = e.data; if (m?.type !== 'hello' || !state?.card || !hostOk(m.host)) return; load({ quiet: true });
  dropHello({ card: state.card, kind: m.kind, host: m.host, body: m.body || '', onTap: () => helloGo(m.kind) });
  setTimeout(async () => { try { const r = await navigator.serviceWorker.ready; for (const n of await r.getNotifications({ tag: m.tag })) n.close(); } catch { /* المتصفح ما يدعم */ } }, 6000);
}); } catch { /* المتصفح ما يدعم */ }

async function stylize() {
  const g = gx(state.card.gender);
  busy = g('عائلة لولو دا تحوّل صورتك لطابع صيني 🏮 تاخذ دقيقة تقريباً…', 'عائلة لولو دا تحوّل صورتچ لطابع صيني 🏮 تاخذ دقيقة تقريباً…');
  render();
  try {
    const r = await api(`/card/${encodeURIComponent(token)}/photo/stylize`, { method: 'POST' });
    state.card = r.card;
    toast(g('صارت صورتك بالطابع الصيني ✨', 'صارت صورتچ بالطابع الصيني ✨'), 'ok');
  } catch (err) { toast(err.message, 'err'); }
  busy = '';
  render();
}

async function patchAvatar(avatar) {
  try {
    const r = await api(`/card/${encodeURIComponent(token)}`, { method: 'PATCH', body: { avatar } });
    state.card = r.card; render(); toast('تغيّرت صورة الكارت ✨', 'ok');
    $('#avatarBox')?.setAttribute('open', '');
  } catch (err) { toast(err.message, 'err'); }
}

app.addEventListener('change', async (e) => {
  if (e.target.name === 'char') patchAvatar(`char:${e.target.value}`);
  if (e.target.name === 'fbKind') { fb.kind = e.target.value; const t = $('#fbBody'); if (t) t.placeholder = fb.kind === 'request' ? 'مثلاً: أريد مشروب بدون سكر يصير بالمنيو…' : gx(state.card.gender)('شنو عجبك، وشنو نگدر نحسّن؟', 'شنو عجبچ، وشنو نگدر نحسّن؟'); }
  if (e.target.name === 'fbTo') fb.to = e.target.value;
  if (e.target.id === 'photoFile') {
    const file = e.target.files?.[0]; if (!file) return;
    uploadPhoto(() => resizeImage(file, 640));
  }
});
// يرفع الصورة (من المعرض أو من الكاميرا) ويحطها على الكارت
async function uploadPhoto(getPhoto) {
  const g = gx(state.card.gender);
  busy = g('دا نرفع صورتك…', 'دا نرفع صورتچ…'); render();
  try {
    const photo = await getPhoto();
    const r = await api(`/card/${encodeURIComponent(token)}/photo`, { method: 'POST', body: { photo } });
    state.card = r.card; toast(g('انحطت صورتك على الكارت 📷', 'انحطت صورتچ على الكارت 📷'), 'ok');
  } catch (err) { toast(err.message, 'err'); }
  busy = ''; render();
}
app.addEventListener('change', keepDraft);
app.addEventListener('input', (e) => {
  keepDraft(e);
  if (e.target.id !== 'fbBody') return;
  fb.body = e.target.value;
  const n = $('#fbCount'); if (n) n.textContent = `${fb.body.length} / 500`;
});
app.addEventListener('click', async (e) => {
  if (e.target.closest('#camShot')) {
    const shot = await takePhoto(state.card.gender);
    if (shot) uploadPhoto(async () => shot);
  }
});

app.addEventListener('click', async (e) => {
  const wl = e.target.closest('[data-wallet]');
  if (wl) { e.preventDefault(); walletSoon(wl.dataset.wallet); return; }
  if (e.target.closest('[data-icon],[data-unlock],[data-perm],[data-review],[data-rvok],[data-wa]')) { if (await handlePermClick(e)) render(); return; }
  const t = e.target.closest('button'); if (!t) return;
  const g = gx(state.card.gender);
  if (t.id === 'stylize') stylize();
  if (t.id === 'pfSave') {
    const body = {};
    if ($('#pfOcc')?.value) body.occupation = $('#pfOcc').value;
    if ($('#pfIg')?.value.trim()) body.instagram = $('#pfIg').value.trim();
    if (!Object.keys(body).length) { toast(g('اختار شغلك أو اكتب حسابك أول', 'اختاري شغلچ أو اكتبي حسابچ أول'), 'err'); return; }
    t.disabled = true; t.dataset.sending = '';
    try { const r = await api(`/card/${encodeURIComponent(token)}`, { method: 'PATCH', body }); dropDrafts('pfOcc', 'pfIg'); state.card = r.card; render(); toast(g('انحفظت معلوماتك 💛', 'انحفظت معلوماتچ 💛'), 'ok'); }
    catch (err) { t.disabled = false; delete t.dataset.sending; toast(err.message, 'err'); }
  }
  if (t.dataset.star) { sv.rating = Number(t.dataset.star); sv.liked = $('#svLiked')?.value || ''; sv.suggestion = $('#svSug')?.value || ''; render(); }
  if (t.id === 'svSkip') {
    try { const r = await api(`/card/${encodeURIComponent(token)}/survey/skip`, { method: 'POST', body: {} }); state.card = r.card; render(); } catch { /* */ }
  }
  if (t.id === 'svSend') {
    if (!sv.rating) { toast(g('اختار عدد النجوم أول ⭐', 'اختاري عدد النجوم أول ⭐'), 'err'); return; }
    t.disabled = true; t.dataset.sending = '';
    try {
      const r = await api(`/card/${encodeURIComponent(token)}/survey`, { method: 'POST', body: { rating: sv.rating, liked: $('#svLiked')?.value, suggestion: $('#svSug')?.value } });
      Object.assign(sv, { rating: 0, liked: '', suggestion: '' }); dropDrafts('svLiked', 'svSug'); state.card = r.card; render();
      toast(g('شكراً إلك، رأيك وصل 💛', 'شكراً إلچ، رأيچ وصل 💛'), 'ok');
    } catch (err) { t.disabled = false; delete t.dataset.sending; toast(err.message, 'err'); }
  }
  if (t.id === 'nameReq') {
    const name = $('#newName').value.trim();
    t.disabled = true; t.dataset.sending = '';
    try {
      const r = await api(`/card/${encodeURIComponent(token)}/name`, { method: 'POST', body: { name } });
      dropDrafts('newName'); state.card = r.card; render();
      toast(g('انرسل طلبك ✅ ينتظر موافقة صاحب المحل', 'انرسل طلبچ ✅ ينتظر موافقة صاحب المحل'), 'ok');
    } catch (err) { t.disabled = false; delete t.dataset.sending; toast(err.message, 'err'); }
  }
  if (t.id === 'fbSend') {
    if (fb.body.trim().length < 3) { toast(g('اكتب رسالتك أول (3 أحرف على الأقل)', 'اكتبي رسالتچ أول (3 أحرف على الأقل)'), 'err'); $('#fbBody')?.focus(); return; }
    t.disabled = true; t.dataset.sending = '';
    try {
      const r = await api(`/card/${encodeURIComponent(token)}/feedback`, { method: 'POST', body: { kind: fb.kind, audience: fb.to, body: fb.body } });
      fb.body = ''; dropDrafts('fbBody');
      state.card = r.card; render();
      toast(`${fb.kind === 'request' ? g('وصل طلبك', 'وصل طلبچ') : g('وصل رأيك', 'وصل رأيچ')} ${fb.to === 'owner' ? 'لصاحب المحل' : 'للمحل'} 💛 ${g('شكراً إلك', 'شكراً إلچ')}`, 'ok');
    } catch (err) { t.disabled = false; delete t.dataset.sending; toast(err.message, 'err'); }
  }
  if (t.id === 'nameCancel') {
    try { const r = await api(`/card/${encodeURIComponent(token)}/name`, { method: 'DELETE' }); state.card = r.card; render(); toast('انلغى الطلب', 'ok'); } catch (err) { toast(err.message, 'err'); }
  }
  if (t.dataset.av) patchAvatar(t.dataset.av);
  if (t.id === 'rmPhoto') {
    const ok = await confirmDialog(g('تمسح صورتك؟', 'تمسحين صورتچ؟'), g('ترجع شخصية من عائلة لولو على كارتك.', 'ترجع شخصية من عائلة لولو على كارتچ.'), { ok: 'إي، امسحها', cancel: 'لا' });
    if (!ok) return;
    try { const r = await api(`/card/${encodeURIComponent(token)}/photo`, { method: 'DELETE' }); state.card = r.card; render(); toast('انمسحت الصورة', 'ok'); } catch (err) { toast(err.message, 'err'); }
  }
  if (t.id === 'share') shareInvite();
  if (t.id === 'saveBd') {
    const d = $('#bd-d').value; const m = $('#bd-m').value; const y = $('#bd-y').value;
    if (!d || !m) { toast(g('اختار اليوم والشهر (السنة اختيارية)', 'اختاري اليوم والشهر (السنة اختيارية)'), 'err'); return; }
    if (Number(d) > new Date(Number(y) || 2000, Number(m), 0).getDate()) { toast(`${MONTHS[m - 1]}${y ? ` ${y}` : ''} ما بيه ${d} يوم 🙂`, 'err'); return; }
    try {
      await api(`/card/${encodeURIComponent(token)}`, { method: 'PATCH', body: { birthday: y ? `${y}-${m}-${d}` : `${m}-${d}` } });
      dropDrafts('bd-d', 'bd-m', 'bd-y'); toast(g('انحفظ 🎂 عائلة لولو راح تتذكرك', 'انحفظ 🎂 عائلة لولو راح تتذكرچ'), 'ok');
      load();
    } catch (err) { toast(err.message, 'err'); }
  }
});

$('#del').addEventListener('click', async () => {
  const g = gx(state?.card?.gender);
  const ok = await confirmDialog(g('تريد تحذف الكارت؟', 'تريدين تحذفين الكارت؟'), g('راح تنمسح أختامك وأكوابك المجانية ورتبتك وكل بياناتك، وما نگدر نرجعها.', 'راح تنمسح أختامچ وأكوابچ المجانية ورتبتچ وكل بياناتچ، وما نگدر نرجعها.'), { ok: 'إي، احذفه', cancel: 'لا، خلّيه' });
  if (!ok) return;
  try {
    await api(`/card/${encodeURIComponent(token)}`, { method: 'DELETE' });
    localStorage.removeItem('lulu_card');
    location.href = '/';
  } catch (err) { toast(err.message, 'err'); }
});

if (!token) location.replace('/');
else {
  const isNewCard = params.get('new') === '1';
  if (isNewCard) localStorage.setItem(`lulu_stage_${token}`, '0');
  await load(); await opening;
  const wantStylize = params.get('stylize') === '1';
  if (params.get('new') || wantStylize) history.replaceState(null, '', `${location.pathname}?t=${encodeURIComponent(token)}`);
  if (wantStylize && state?.card?.hasPhoto && state.brand.stylize) stylize();
  else if (isNewCard && state?.card) { await autoPerms({ toastAwards: false }); confetti(); showSetup({ first: true }); if (params.get('shilla') && state.card.shilla?.joined) $('dialog.su')?.addEventListener('close', () => { toast(`${gx(state.card.gender)('دخلت', 'دخلتي')} شلّة «${state.card.shilla.name}» 🎉`, 'ok'); $('.shc')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, { once: true }); }
  if (!setup) arrived?.();
  if (!isNewCard || wantStylize) autoPerms().then(watchPerms).then(remindSetup);
  quietNearbyCheck(); googleBack();
  // تحديث تلقائي: أول ما الكاشير يضيف ختم، الكارت يتحدث قدام الزبون
  setInterval(() => { if (document.visibilityState === 'visible' && !busy) load({ quiet: true }); }, 8000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (!busy) googleBack().finally(() => load({ quiet: true })).then(() => autoPerms()).then(watchPerms); quietNearbyCheck(); } else stopNearWatch();
  });
  if (pushSupported() && Notification.permission === 'granted') navigator.serviceWorker.register('/sw.js').catch(() => {});
  // sw.js يحتاج يعرف إن الزبون يفتح كارته، حتى يقرر كم تلويحة يرسم بالإشعار
  globalThis.caches?.open('lulu-push').then((c) => c.put('/__open', new Response(JSON.stringify(Date.now())))).catch(() => {});
}
