// منطق كارت الوفاء: التسجيل، الأختام، الكوب المجاني، الرتب، التصنيفات، الدعوات، السحوبات، والرسائل.
import { cardUrl } from './home.js';
import { config } from './config.js';
import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import { getDb, getSettings, nowIso, randomToken, activeGiftCupRows, sentCount } from './db.js';
import { deliver } from './notify.js';
import { sendWhatsApp, waWanted } from './whatsapp.js';
import { daysAgoIso, normalizeBirthday, localParts } from './time.js';
import {
  CHARACTERS, characterByKey, tierInfo, tiersFrom, activityStatus, STATUSES, progressLine, tierLine,   textContext, renderText, normalizePhone, prettyPhone, waLink, firstName, cupsWord, rewardName, genderize, fillPerk,
  tierView, defaultChar, pointsInfo, pointRule, POINT_RULES, hoursLabel, characterLines, stampsWord, birthYearOf, ageOf,
  birthdayGiftOf, GROUP_SEGMENTS, groupTexts, vcardEntry, giftSource, giftCupDays, giftCupView, giftValidLine, ymdPlus,
  pointsN,
} from './shared/program.js';
import { stampMessage, redeemLine, referralLine } from './shared/messages.js';
import { permGaps, sleepCashier, sleepCopy } from './shared/wake.js';
import { linkWhatsApp, PAUSED_CASHIER } from './shared/customer-file.js';
import { seasonFor } from './shared/occasions.js';
import { ideasView, IDEA_MAX } from './shared/ideas.js';
import { kitchen as Kit } from './kitchen.js';
import { shilla as Sh } from './shilla.js';
import { league as Lg } from './league.js';

const CODE_ALPHABET = 'ACDEFHJKMNPRTUVWXY34679'; // بدون حروف تتشابه (O/0، I/1، B/8...)
const RECENT_STAMP_SECONDS = 45;

export class LoyaltyError extends Error {
  constructor(code, message, status = 400, extra = {}) {
    super(message); this.code = code; this.status = status; Object.assign(this, extra);
  }
}
// خطأ يوصل للزبون: الرسالة بصيغته ([مذكر|مؤنث])
export const customerError = (gender, code, message, status = 400, extra = {}) => new LoyaltyError(code, genderize(message, gender), status, extra);

function newCode() {
  const db = getDb();
  for (let i = 0; i < 20; i++) {
    let c = '';
    for (const b of crypto.randomBytes(6)) c += CODE_ALPHABET[b % CODE_ALPHABET.length];
    if (!db.prepare('SELECT 1 FROM cards WHERE code = ?').get(c)) return c;
  }
  throw new Error('could not allocate card code');
}

export const normalizeCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export function cleanText(s, max) {
  if (s == null) return null;
  const t = String(s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
}

const cleanGender = (g) => (g === 'm' || g === 'f' ? g : null);
const cleanAvatar = (a) => (typeof a === 'string' && /^char:/.test(a) && characterByKey(a.slice(5)) ? a : null);
const perOf = (settings) => Number(settings.stamps_per_reward);

function touch(cardId) {
  getDb().prepare('UPDATE cards SET updated_ms = ? WHERE id = ?').run(Date.now(), cardId);
}

// منو سوّى العملية (موظف + رقم الطلب): يتمرر بدون ما نغير توقيع كل دالة
const actorStore = new AsyncLocalStorage();
export const withActor = (actor, fn) => actorStore.run(actor || {}, fn);
const actorNow = () => actorStore.getStore() || {};

export function logEvent(cardId, type, amount = 1, staff = null) {
  const a = actorNow();
  getDb().prepare('INSERT INTO events (card_id, type, amount, staff, at, order_no, staff_id, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(cardId, type, amount, staff, nowIso(), a.orderNo || null, a.id > 0 ? a.id : null, a.note || null);
}

// رقم الطلب (من الوصل): نحوّل الأرقام العربية، ونقبل حروف وأرقام وشرطة فقط
const ARABIC_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };
export function cleanOrderNo(s) {
  const t = String(s ?? '').replace(/[٠-٩۰-۹]/g, (d) => ARABIC_DIGITS[d]).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);
  return t || null;
}
// شاشة الكاشير تمرر strict: بدون رقم طلب ما يمشي الختم أو الصرف. نفس الرقم ما ينعاد لنفس العملية خلال 24 ساعة
function claimOrder(type) {
  const a = actorNow();
  if (!a.strict) return null;
  const no = cleanOrderNo(a.orderNo);
  if (!no) {
    if (getSettings().require_order_no === false) return null;
    throw new LoyaltyError('order_required', 'اكتب رقم الطلب (من الوصل) أول');
  }
  a.orderNo = no;
  if (getDb().prepare('SELECT 1 FROM events WHERE order_no = ? AND type = ? AND at >= ?').get(no, type, daysAgoIso(1))) {
    throw new LoyaltyError('order_used', `رقم الطلب ${no} انسجل من قبل. تأكد من الوصل`, 409);
  }
  return no;
}

// الكارت الموقوف من المالك: ما ينضاف عليه ولا ينصرف منه شي
function mustBeOpen(card) { if (getCardById(card.id)?.paused_at) throw new LoyaltyError('paused', PAUSED_CASHIER, 423); }

// ---------- القراءة ----------
export const getCardById = (id) => getDb().prepare('SELECT * FROM cards WHERE id = ?').get(id) || null;
export const getCardByToken = (t) => (t ? getDb().prepare('SELECT * FROM cards WHERE token = ?').get(String(t)) || null : null);
export const getCardByCode = (c) => {
  const code = normalizeCode(c);
  return code ? getDb().prepare('SELECT * FROM cards WHERE code = ?').get(code) || null : null;
};
export const getCardByPhone = (p) => {
  const phone = normalizePhone(p);
  return phone ? getDb().prepare('SELECT * FROM cards WHERE phone = ?').get(phone) || null : null;
};

const visits30Of = (cardId) => getDb().prepare("SELECT COUNT(*) n FROM events WHERE card_id = ? AND type = 'stamp' AND at >= ?")
  .get(cardId, daysAgoIso(30)).n;

export function statusOf(card, visits30 = visits30Of(card.id)) {
  return activityStatus({ ...card, visits30 });
}

// الصورة اللي تطلع على الكارت: شخصية من عائلة لولو أو صورته (أو صورته بالطابع الصيني)
export function avatarOf(card) {
  const a = card.avatar || '';
  if (a === 'styled' && card.styled_v) return { kind: 'styled', v: card.styled_v, stage: stageOf(card) };
  if ((a === 'photo' || a === 'styled') && card.photo_v) return { kind: 'photo', v: card.photo_v, stage: stageOf(card) };
  const key = a.startsWith('char:') && characterByKey(a.slice(5)) ? a.slice(5) : defaultChar(card.gender);
  return { kind: 'char', key, stage: stageOf(card) };
}
// طور الشخصية = رقم الرتبة (0..4): تتطور ويا الزبون
export function stageOf(card, settings = getSettings()) {
  return tierInfo(card.cards_done || 0, 0, perOf(settings), settings, card.gender).index;
}

// ترتيب الزبون بين الأوفياء (حسب الكروت المكتملة، بعدين مجموع الأكواب)
export function rankOf(card) {
  const db = getDb();
  const ahead = db.prepare('SELECT COUNT(*) n FROM cards WHERE cards_done > ? OR (cards_done = ? AND total_stamps > ?)')
    .get(card.cards_done, card.cards_done, card.total_stamps).n;
  return { position: ahead + 1, of: db.prepare('SELECT COUNT(*) n FROM cards').get().n };
}

// لوحة الأوفياء: all = من البداية (الكروت المكتملة)، month = أكواب هذا الشهر (للمسابقات)
export function leaderboard({ period = 'all', limit = 10 } = {}) {
  const db = getDb();
  const lim = Math.min(Math.max(Number(limit) || 10, 1), 100);
  const settings = getSettings();
  const rows = period === 'month'
    ? db.prepare(`SELECT c.*, SUM(e.amount) month_cups FROM events e JOIN cards c ON c.id = e.card_id
                  WHERE e.type = 'stamp' AND e.at >= ? GROUP BY c.id ORDER BY month_cups DESC, MAX(e.at) ASC LIMIT ?`)
      .all(monthStartIso(), lim)
    : db.prepare('SELECT * FROM cards WHERE total_stamps > 0 ORDER BY cards_done DESC, total_stamps DESC, created_at ASC LIMIT ?').all(lim);
  return rows.map((c, i) => {
    const t = tierInfo(c.cards_done, c.stamps, perOf(settings), settings, c.gender);
    return {
      position: i + 1, code: c.code, name: c.name, firstName: firstName(c.name), gender: c.gender, avatar: avatarOf(c),
      cardsDone: c.cards_done, totalStamps: c.total_stamps, monthCups: c.month_cups ?? null,
      tier: { key: t.key, name: t.name, emoji: t.emoji, zh: t.zh, color: t.color, index: t.index }, phone: c.phone,
    };
  });
}

function monthStartIso(now = new Date()) {
  const { year, month } = localParts(now);
  // أول الشهر بتوقيت بغداد (UTC+3)
  return new Date(Date.UTC(year, Number(month) - 1, 1, -3)).toISOString();
}

function tierBlock(card, settings) {
  const t = tierInfo(card.cards_done, card.stamps, perOf(settings), settings, card.gender);
  return { ...t, line: tierLine(t, card.gender) };
}

// النقاط ويا طرق جمعها (اللي انحسبت مرة وحدة تنعلّم)
function pointsBlock(card, settings) {
  const info = pointsInfo({ points: card.points, gender: card.gender, settings });
  const done = new Set(getDb().prepare("SELECT DISTINCT staff FROM events WHERE card_id = ? AND type = 'points'").all(card.id).map((r) => r.staff));
  if (card.birthday) done.add('birthday');
  const vals = settings.points_values || {};
  const ctx = { gender: card.gender };
  const ways = POINT_RULES.filter((r) => r.key === 'gift' || Number(vals[r.key]) > 0).map((r) => ({
    key: r.key, emoji: r.emoji, once: r.once, value: Number(vals[r.key]) || 0, done: r.once && done.has(r.key),
    label: renderText(r.label, ctx).replace('{streak}', settings.streak_visits).replace('{quiet}', hoursLabel(settings.quiet_from, settings.quiet_to)),
  }));
  return { ...info, total: card.total_points, ways };
}

// الشخصية التفاعلية: طورها، وكلامها اللي يشجع الزبون
function characterBlock(card, settings) {
  const per = perOf(settings);
  const t = tierInfo(card.cards_done, card.stamps, per, settings, card.gender);
  const av = avatarOf(card);
  const key = av.kind === 'char' ? av.key : defaultChar(card.gender);
  const ch = characterByKey(key);
  const pts = settings.points_enabled ? pointsInfo({ points: card.points, gender: card.gender, settings }) : null;
  return {
    key, name: ch.name, stage: t.index, maxStage: tiersFrom(settings).length - 1,
    lines: characterLines({ info: t, gender: card.gender, left: per - card.stamps, rewards: card.rewards, charName: ch.name, charGender: ch.gender, points: pts }),
  };
}

// اللي يشوفه الزبون بصفحة الكارت
export function publicCard(card, settings = getSettings()) {
  const per = perOf(settings);
  const history = getDb().prepare(
    "SELECT type, amount, staff, at FROM events WHERE card_id = ? AND type IN ('stamp','redeem','bonus','reward','rankup','points','gift_expired','name') ORDER BY id DESC LIMIT 15",
  ).all(card.id);
  const status = statusOf(card);
  const friends = Sh.brief(card); const kitchen = Kit.brief(card, settings); const race = Lg.brief(card);
  // لوحة الأوفياء القديمة تبقى لحد ما يبدي الدوري، وبعدها «زبون الشهر» بصفحة الدوري
  const board = settings.leaderboard_public && !(race && !race.soon)
    ? leaderboard({ limit: 5 }).map((r) => ({ position: r.position, firstName: r.firstName || 'صديق لولو', avatar: r.avatar.kind === 'char' ? r.avatar : { kind: 'initial' }, tier: r.tier, cardsDone: r.cardsDone, me: r.code === card.code }))
    : [];
  return {
    code: card.code,
    name: card.name,
    gender: card.gender,
    phone: prettyPhone(card.phone),
    birthday: card.birthday,
    birthYear: card.birth_year || null,
    avatar: avatarOf(card),
    hasPhoto: Boolean(card.photo_v),
    hasStyled: Boolean(card.styled_v),
    stamps: card.stamps,
    rewards: card.rewards,
    perReward: per,
    left: per - card.stamps,
    rewardName: rewardName(settings, card.gender),
    programName: settings.program_name,
    progress: progressLine({ stamps: card.stamps, per, rewards: card.rewards, gender: card.gender, reward: rewardName(settings, card.gender) }),
    tier: tierBlock(card, settings),
    tiers: tiersFrom(settings).map((t) => ({ ...tierView(t, card.gender), perks: t.perks.map((p) => fillPerk(p, per, card.gender)) })),
    points: settings.points_enabled ? pointsBlock(card, settings) : null,
    // آخر النقاط اللي ربحها، حتى تطلعله لحظة النجمة ويا السبب أول ما يفتح
    gains: getDb().prepare("SELECT id, amount, staff why FROM events WHERE card_id = ? AND type = 'points' AND amount > 0 AND at >= ? ORDER BY id DESC LIMIT 12").all(card.id, daysAgoIso(14)),
    perms: { notify: Boolean(card.notify_ok && !card.notify_off), location: Boolean(card.location_ok && !card.location_off), review: Boolean(card.review_at), off: permGaps(card, settings).off },
    requirePerms: settings.require_perms !== false && !card.perms_free,
    paused: Boolean(card.paused_at),
    reviewUrl: settings.review_url || null,
    character: characterBlock(card, settings),
    whatsapp: { optOut: Boolean(card.wa_opt_out) },
    greetings: !card.greet_off,
    season: seasonFor(card, settings, localParts().ymd),
    status: { key: status, ...STATUSES[status] },
    rank: rankOf(card),
    leaderboard: board,
    cardsDone: card.cards_done,
    totalStamps: card.total_stamps,
    totalRedeemed: card.total_redeemed,
    visits: card.visits,
    offer: card.offer_text ? { text: card.offer_text, at: card.offer_at } : null,
    notice: card.notice_text && card.notice_at >= daysAgoIso(3) ? { text: card.notice_text, at: card.notice_at } : null, // آخر رسالة وصلته، تطلع ويا الشخصية لما يضغط الإشعار
    birthdayGift: birthdayGiftOf(card, localParts().ymd),
    giftCups: giftCupsOf(card),
    referralEnabled: Boolean(settings.referral_enabled),
    createdAt: card.created_at,
    nameRequest: nameRequestView(pendingNameRequest(card.id)),
    feedback: cardFeedback(card.id),
    occupation: card.occupation || null,
    instagram: card.instagram || null,
    profileMissing: profileMissing(card),
    isStaff: Boolean(card.is_staff),
    staffCup: staffCupState(card, settings),
    surveyDue: surveyDue(card, settings),
    kitchen,
    look: kitchen.look || Kit.lookOf(card, settings),
    shilla: friends,
    league: race,
    startStamp: Lg.startOf(card.id),
    talk: Kit.talk(card, settings, kitchen, friends),
    history,
  };
}

// اللي يشوفه الكاشير
export function staffCard(card, settings = getSettings()) {
  const { md } = localParts();
  const last = getDb().prepare("SELECT at FROM events WHERE card_id = ? AND type = 'stamp' ORDER BY id DESC LIMIT 1").get(card.id);
  const status = statusOf(card);
  const t = tierBlock(card, settings);
  return {
    code: card.code,
    name: card.name,
    gender: card.gender,
    phone: prettyPhone(card.phone),
    avatar: avatarOf(card),
    stamps: card.stamps,
    rewards: card.rewards,
    perReward: perOf(settings),
    rewardName: rewardName(settings, card.gender),
    tier: { key: t.key, name: t.name, emoji: t.emoji, zh: t.zh, color: t.color, index: t.index, perks: t.perks, next: t.next, cupsLeft: t.cupsLeft },
    status: { key: status, ...STATUSES[status] },
    cardsDone: card.cards_done,
    totalStamps: card.total_stamps,
    points: settings.points_enabled ? { points: card.points, per: Number(settings.points_per_stamp) || 100, total: card.total_points } : null,
    pointPresets: settings.points_enabled ? (settings.points_presets || []) : [],
    review: settings.points_enabled && Number(settings.points_values?.review) > 0
      ? { points: Number(settings.points_values.review), done: Boolean(getDb().prepare("SELECT 1 FROM events WHERE card_id = ? AND type = 'points' AND staff = 'review'").get(card.id)) }
      : null,
    waOptOut: Boolean(card.wa_opt_out),
    visits: card.visits,
    lastVisitAt: card.last_visit_at,
    lastStampAt: last?.at || null,
    offer: card.offer_text ? { text: card.offer_text, at: card.offer_at } : null,
    birthdayToday: card.birthday === md,
    birthdayGift: birthdayGiftOf(card, localParts().ymd),
    giftCups: giftCupsOf(card),
    occupation: card.occupation || null,
    instagram: card.instagram || null,
    permsMissing: missingPerms(card, settings), permsOff: permGaps(card, settings).off,
    prizes: Lg.activePrizes(card.id).map((p) => Lg.prizeView(p, card)), startStamp: Lg.startOf(card.id),
    paused: Boolean(card.paused_at),
    isStaff: Boolean(card.is_staff),
    staffCup: staffCupState(card, settings),
    orderRequired: settings.require_order_no !== false,
    createdAt: card.created_at,
  };
}

// ---------- التسجيل ----------
// أول مرة يمسح QR: الاسم، رقم الواتساب، الجنس (حتى نخاطبه صح)، والشخصية أو الصورة. يوم الميلاد اختياري.
export function validateJoin({ name, phone, gender, consent } = {}) {
  const g = cleanGender(gender);
  const err = (code, msg, status) => customerError(g, code, msg, status);
  const n = cleanText(name, 40);
  if (!n || n.length < 2) throw err('bad_name', '[اكتب اسمك|اكتبي اسمچ] حتى نعرف [نخاطبك|نخاطبچ]');
  const p = normalizePhone(phone);
  if (!p) throw err('bad_phone', 'رقم الواتساب مو صحيح. [اكتبه|اكتبيه] هيج: 07xx xxx xxxx');
  if (!g) throw err('bad_gender', 'گلّنا شلون نخاطبك: ولد لو بنت؟');
  if (!consent) throw err('no_consent', 'لازم [توافق|توافقين] على حفظ [رقمك|رقمچ] حتى [نراسلك|نراسلچ]');
  if (getDb().prepare('SELECT 1 FROM cards WHERE phone = ?').get(p)) {
    throw err('phone_taken', 'هذا الرقم عنده كارت من قبل. [اطلب|اطلبي] من الكاشير [يرسلك|يرسلچ] رابط [كارتك|كارتچ] على الواتساب 💬', 409);
  }
  return { name: n, phone: p, gender: g };
}

export function createCard({ name, birthday, phone, gender, avatar, ref, consent, occupation, instagram } = {}) {
  const v = validateJoin({ name, phone, gender, consent });
  const occ = cleanOccupation(occupation);
  const ig = cleanInstagram(instagram);
  const db = getDb();
  const id = crypto.randomUUID();
  const now = nowIso();
  const referrer = ref ? getCardByCode(ref) : null;
  const av = cleanAvatar(avatar) || `char:${defaultChar(v.gender)}`;
  const bd = normalizeBirthday(birthday);
  db.prepare(`INSERT INTO cards (id, code, token, name, birthday, birth_year, phone, gender, avatar, referred_by, consent_at, created_at, updated_ms)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, newCode(), randomToken(18), v.name, bd, bd ? birthYearOf(birthday) : null, v.phone, v.gender, av, referrer?.id || null, now, now, Date.now());
  logEvent(id, 'join', 1);
  if (occ || ig) db.prepare('UPDATE cards SET occupation = ?, instagram = ?, profile_at = ? WHERE id = ?').run(occ, ig, occ ? now : null, id);
  const settings = getSettings();
  if (settings.points_enabled) {
    joinGift(id, settings);
    if (normalizeBirthday(birthday)) awardOnce(getCardById(id), 'birthday', settings);
  }
  return getCardById(id);
}

export function updateProfile(card, { name, birthday, phone, gender, avatar, occupation, instagram }) {
  const db = getDb();
  if (occupation !== undefined || instagram !== undefined) setExtras(card, { occupation, instagram });
  if (name !== undefined) {
    const n = cleanText(name, 40);
    if (!n || n.length < 2) throw new LoyaltyError('bad_name', 'الاسم قصير');
    db.prepare('UPDATE cards SET name = ? WHERE id = ?').run(n, card.id);
  }
  if (phone !== undefined) {
    const p = normalizePhone(phone);
    if (!p) throw new LoyaltyError('bad_phone', 'رقم الواتساب مو صحيح');
    const other = db.prepare('SELECT id FROM cards WHERE phone = ? AND id != ?').get(p, card.id);
    if (other) throw new LoyaltyError('phone_taken', 'هذا الرقم مسجّل على كارت ثاني', 409);
    db.prepare('UPDATE cards SET phone = ? WHERE id = ?').run(p, card.id);
  }
  if (gender !== undefined) {
    const g = cleanGender(gender);
    if (!g) throw new LoyaltyError('bad_gender', 'گلّنا شلون نخاطبك: ولد لو بنت؟');
    db.prepare('UPDATE cards SET gender = ? WHERE id = ?').run(g, card.id);
  }
  if (avatar !== undefined) setAvatarChoice(card, avatar);
  if (birthday !== undefined) {
    // تاريخ الميلاد ينحط مرة وحدة بس (حتى ما تتكرر هدية الميلاد)
    if (card.birthday) throw new LoyaltyError('birthday_locked', 'تاريخ الميلاد محفوظ وما يتغير من هنا. إذا بيه غلط، الكاشير يگدر يصلحه.');
    const b = normalizeBirthday(birthday);
    if (!b) throw new LoyaltyError('bad_birthday', 'تاريخ الميلاد مو صحيح');
    db.prepare('UPDATE cards SET birthday = ?, birth_year = ? WHERE id = ?').run(b, birthYearOf(birthday), card.id);
    const settings = getSettings();
    if (settings.points_enabled) awardOnce(getCardById(card.id), 'birthday', settings);
  }
  touch(card.id);
  return getCardById(card.id);
}

// يختار شنو يطلع على الكارت: char:<key> أو photo أو styled
export function setAvatarChoice(card, avatar) {
  const fresh = getCardById(card.id);
  let value = cleanAvatar(avatar);
  if (avatar === 'photo' && fresh.photo_v) value = 'photo';
  if (avatar === 'styled' && fresh.styled_v) value = 'styled';
  if (!value) throw customerError(fresh.gender, 'bad_avatar', '[اختار|اختاري] شخصية أو صورة');
  getDb().prepare('UPDATE cards SET avatar = ?, updated_ms = ? WHERE id = ?').run(value, Date.now(), card.id);
  return getCardById(card.id);
}

export function deleteCard(card) {
  const db = getDb();
  Sh.forget(card.id); // يطلع من شلته أول
  for (const t of ['events', 'card_messages', 'push_subs', 'apple_regs', 'google_objects', 'wa_messages', 'gift_cups', 'name_requests', 'review_claims', 'feedback', 'surveys', 'play_rounds', 'play_points', 'play_stickers', 'play_missions', 'play_champions', 'shilla_points', 'shilla_reports', 'league_members', 'league_results', 'league_months', 'prizes', 'start_stamps']) db.prepare(`DELETE FROM ${t} WHERE card_id = ?`).run(card.id);
  db.prepare('UPDATE orders SET card_id = NULL WHERE card_id = ?').run(card.id); // الطلب يبقى للحسابات، بدون ربطه بالكارت
  db.prepare('DELETE FROM cards WHERE id = ?').run(card.id);
}

// ---------- الأختام والرتب ----------
// يضيف أختام، وكل ما يكمل العدد يتحول لكوب مجاني ويحسب كارت مكتمل (يرفع الرتبة)
function applyStamps(cardId, count, type, staff) {
  const db = getDb();
  const settings = getSettings();
  const per = perOf(settings);
  const c = getCardById(cardId);
  let stamps = c.stamps + count;
  let earned = 0;
  while (stamps >= per) { stamps -= per; earned++; }
  const cardsDone = c.cards_done + earned;
  const before = tierInfo(c.cards_done, 0, per, settings, c.gender);
  const after = tierInfo(cardsDone, 0, per, settings, c.gender);
  db.prepare('UPDATE cards SET stamps = ?, rewards = rewards + ?, total_stamps = total_stamps + ?, cards_done = ?, updated_ms = ? WHERE id = ?')
    .run(stamps, earned, count, cardsDone, Date.now(), cardId);
  logEvent(cardId, type, count, staff);
  if (earned) logEvent(cardId, 'reward', earned, staff);
  let rankUp = null;
  if (after.index > before.index) {
    db.prepare('UPDATE cards SET tier = ?, tier_at = ? WHERE id = ?').run(after.key, nowIso(), cardId);
    logEvent(cardId, 'rankup', after.index, staff);
    rankUp = after;
    // كوب هدية للرتب العالية (من "يشم" وفوك)
    if (settings.rankup_gift && after.index >= 2) {
      const until = addGiftCup(cardId, 'rankup', { settings });
      logEvent(cardId, 'bonus', 1, 'rankup');
      rankUp = { ...after, gift: true, giftUntil: until };
    }
  }
  return { earned, rankUp };
}

export async function addStamps(card, { count = 1, staff = null, force = false, drink = null } = {}) {
  const n = Math.trunc(Number(count));
  if (!(n >= 1 && n <= 10)) throw new LoyaltyError('bad_count', 'عدد الأختام لازم يكون من 1 إلى 10');
  mustBeOpen(card);
  const miss = missingPerms(card);
  if (miss.length) throw permsError(card, miss);
  const db = getDb();
  claimOrder('stamp');
  const last = db.prepare("SELECT at FROM events WHERE card_id = ? AND type = 'stamp' ORDER BY id DESC LIMIT 1").get(card.id);
  if (last && !force) {
    const secs = Math.round((Date.now() - Date.parse(last.at)) / 1000);
    if (secs < RECENT_STAMP_SECONDS) {
      throw new LoyaltyError('recent_stamp', `انضاف ختم لهذا الكارت قبل ${secs} ثانية. متأكد تريد تضيف مرة ثانية؟`, 409, { seconds: secs });
    }
  }
  const firstEver = card.total_stamps === 0; const place = Lg.mark(card.id); // مكانه بالدوري قبل هاي الزيارة
  let { earned, rankUp } = applyStamps(card.id, n, 'stamp', staff);
  db.prepare('UPDATE cards SET visits = visits + 1, last_visit_at = ? WHERE id = ?').run(nowIso(), card.id);

  const settings = getSettings();
  // نقاط الزيارة: ساعات الهدوء، والحماس (عدة زيارات بأسبوع)
  // ختم البداية: هدية أول شراء (المالك أرسلها للي سجل وما اشترى)
  const started = Lg.takeStart(card.id, n);
  if (started) { const r = applyStamps(card.id, 1, 'bonus', 'start'); earned += r.earned; rankUp = rankUp || r.rankUp; }
  const visitPoints = settings.points_enabled ? visitBonuses(card.id, settings) : [];
  for (const vp of visitPoints) {
    const r = addPointsRaw(card.id, vp.points, vp.reason, staff, settings);
    if (r.earned) earned += r.earned;
    if (r.rankUp && !rankUp) rankUp = r.rankUp;
  }
  // نقاط مطبخ لولو المعلقة تتفعل بأول شراء، والصنف (إذا الكاشير اختاره) يفتح ملصق بالألبوم
  const played = settings.points_enabled ? Kit.takePending(card.id) : 0;
  if (played) {
    const r = addPointsRaw(card.id, played, 'play', staff, settings);
    visitPoints.push({ reason: 'play', points: played });
    if (r.earned) earned += r.earned;
    if (r.rankUp && !rankUp) rankUp = r.rankUp;
  }
  // الشلّة: 3 أصدقاء اشتروا بنفس اليوم، ونقاط الكوب الكبير المعلقة
  if (settings.points_enabled) {
    for (const [reason, points] of [['shilla_meet', Sh.onStamp(card.id)], ['shilla_cup', Sh.takePending(card.id)], ['league', Lg.takePoints(card.id)]]) {
      if (!points) continue;
      const r = addPointsRaw(card.id, points, reason, staff, settings);
      visitPoints.push({ reason, points });
      if (r.earned) earned += r.earned;
      if (r.rankUp && !rankUp) rankUp = r.rankUp;
    }
  }
  const sticker = drink ? Kit.giveSticker(card.id, drink) : null;
  const updated = getCardById(card.id); const race = Lg.onStars(card.id, place);
  const body = stampMessage({
    name: updated.name, gender: updated.gender, left: perOf(settings) - updated.stamps, reward: rewardName(settings, updated.gender),
    earned, rankUp, rankGift: Boolean(rankUp?.gift), giftUntil: rankUp?.giftUntil, id: updated.id, turn: updated.visits,
  }) + pointsSuffix(updated, visitPoints, settings) + (sticker?.fresh ? ` · ملصق جديد ${updated.gender === 'f' ? 'بألبومچ' : 'بألبومك'}: ${sticker.name} 🧋` : '') + (started ? ` · 🌱 ختم البداية: ختم ثاني هدية` : '') + (race?.line && !rankUp && !earned ? ` · ${race.line}` : '');
  const kind = rankUp ? 'rankup' : earned ? 'reward' : 'stamp';
  const delivery = await sendToCard(updated, kind, body, { setOffer: false });

  // هدية الدعوة: أول ختم للصديق = ختم هدية للي دعاه
  let referral = null;
  if (firstEver && updated.referred_by && !updated.referral_paid && settings.referral_enabled) {
    db.prepare('UPDATE cards SET referral_paid = 1 WHERE id = ?').run(updated.id);
    const referrer = getCardById(updated.referred_by);
    if (referrer) {
      const r1 = withActor({}, () => applyStamps(referrer.id, 1, 'bonus', 'referral'));
      const r = getCardById(referrer.id);
      const rf = r.gender === 'f';
      // "صديقك/صديقتك/صديقچ/صديقتچ": جنس الصديق + جنس صاحب الكارت
      const fr = `${updated.gender === 'f' ? 'صديقت' : 'صديق'}${rf ? 'چ' : 'ك'}`;
      const who = updated.name ? `${fr} ${firstName(updated.name)}` : fr;
      const visited = updated.gender === 'f' ? 'زارتنا' : 'زارنا';
      const rBody = r1.rankUp
        ? stampMessage({ name: r.name, gender: r.gender, reward: rewardName(settings, r.gender), rankUp: r1.rankUp, rankGift: Boolean(r1.rankUp.gift), giftUntil: r1.rankUp.giftUntil, id: r.id, turn: r.visits })
        : r1.earned
          ? `${who} ${visited} لأول مرة 💛 وصار ${rf ? 'عندچ' : 'عندك'} ${rewardName(settings, r.gender)}!`
          : `${who} ${visited} لأول مرة 💛 ${referralLine(r, sentCount(r.id, 'referral'))}`;
      await sendToCard(r, 'referral', rBody, { setOffer: false });
      referral = { referrerCode: r.code };
    }
  }
  return { card: getCardById(card.id), earned, rankUp, delivery, referral, points: visitPoints, sticker };
}

// ---------- النقاط ----------
// كل points_per_stamp نقطة = ختم هدية. ترجع كم ختم انضاف (وإذا الختم كمّل كوب أو رفع الرتبة)
function addPointsRaw(cardId, amount, reason, staff, settings = getSettings()) {
  const n = Math.trunc(Number(amount));
  if (!(n > 0)) return { stamps: 0, earned: 0, rankUp: null };
  const db = getDb();
  const per = Math.max(10, Number(settings.points_per_stamp) || 100);
  const c = getCardById(cardId);
  let pts = c.points + n;
  let bonus = 0;
  while (pts >= per) { pts -= per; bonus++; }
  db.prepare('UPDATE cards SET points = ?, total_points = total_points + ?, updated_ms = ? WHERE id = ?').run(pts, n, Date.now(), cardId);
  logEvent(cardId, 'points', n, reason);
  let earned = 0; let rankUp = null;
  if (bonus) {
    const r = applyStamps(cardId, bonus, 'bonus', 'points');
    earned = r.earned; rankUp = r.rankUp;
  }
  return { stamps: bonus, earned, rankUp };
}

// نقاط تنحسب مرة وحدة بس (الانضمام، الإشعارات، الموقع، الميلاد)
function awardOnce(card, key, settings = getSettings()) {
  const value = Number(settings.points_values?.[key]) || 0;
  if (!settings.points_enabled || value <= 0) return null;
  const got = getDb().prepare("SELECT 1 FROM events WHERE card_id = ? AND type = 'points' AND staff = ?").get(card.id, key);
  if (got) return null;
  return { key, points: value, ...addPointsRaw(card.id, value, key, null, settings) };
}

// هدية الانضمام تنضاف لما يكتمل التسجيل فعلاً: الإشعارات والموقع مفعّلين (إذا المحل طافي الشرط، من أول لحظة)
function joinGift(cardId, settings = getSettings()) {
  const card = getCardById(cardId);
  return missingPerms(card, settings).length ? null : awardOnce(card, 'welcome', settings);
}
// 💳 الكارت صار بمحفظة الموبايل (Google أو Apple أكّدت إنه انحفظ): نقاط هدية مرة وحدة
export function walletGiftPoints(cardId) {
  const settings = getSettings(); const card = getCardById(cardId);
  return card && !card.paused_at && !missingPerms(card, settings).length ? awardOnce(card, 'wallet', settings) : null;
}
const hasPoints = (cardId, key) => Boolean(getDb().prepare("SELECT 1 FROM events WHERE card_id = ? AND type = 'points' AND staff = ?").get(cardId, key));

// نقاط الزيارة: بساعات الهدوء، أو كمّل streak_visits زيارات خلال streak_days يوم (مرة وحدة لكل فترة)
function visitBonuses(cardId, settings) {
  const out = [];
  const vals = settings.points_values || {};
  const hour = Number(localParts().hour);
  const from = Number(settings.quiet_from); const to = Number(settings.quiet_to);
  if (Number(vals.quiet) > 0 && Number.isFinite(from) && Number.isFinite(to) && from !== to
    && (from < to ? hour >= from && hour < to : hour >= from || hour < to)) {
    out.push({ reason: 'quiet', points: Number(vals.quiet) });
  }
  const need = Math.max(2, Number(settings.streak_visits) || 3);
  const days = Math.max(1, Number(settings.streak_days) || 7);
  if (Number(vals.streak) > 0) {
    const db = getDb();
    const since = daysAgoIso(days);
    const visits = db.prepare("SELECT COUNT(*) n FROM events WHERE card_id = ? AND type = 'stamp' AND at >= ?").get(cardId, since).n;
    const already = db.prepare("SELECT 1 FROM events WHERE card_id = ? AND type = 'points' AND staff = 'streak' AND at >= ?").get(cardId, since);
    if (visits >= need && !already) out.push({ reason: 'streak', points: Number(vals.streak) });
  }
  return out;
}

const VISIT_WHY = { play: '🧋 نقاط اللعب', shilla_meet: '👯 لمّة الشلّة', shilla_cup: '🧋 كوب الشلّة', league: '🏆 دوري لولو' };
function pointsSuffix(card, visitPoints, settings) {
  if (!visitPoints.length) return '';
  const f = card.gender === 'f';
  const sum = visitPoints.reduce((a, v) => a + v.points, 0);
  const why = visitPoints.map((v) => (v.reason === 'quiet' ? '🌙 زيارة الهدوء' : VISIT_WHY[v.reason] || '🔥 الحماس')).join(' و');
  return ` · ${why}: +${pointsN(sum)} ⭐ (${f ? 'عندچ' : 'عندك'} ${card.points} من ${Number(settings.points_per_stamp) || 100})`;
}

const POINT_REASON = { play: '🧋 مطبخ لولو', shilla_meet: '👯 تلاقيتوا بالمحل', shilla_cup: '🧋 امتلى كوب الشلّة', league: '🏆 دوري لولو', welcome: '🎉 هدية الانضمام', notify: '🔔 تفعيل الإشعارات', location: '📍 تفعيل الموقع', birthday: '🎂 يوم الميلاد', streak: '🔥 زيارات الأسبوع', quiet: '🌙 زيارة بساعات الهدوء', review: '✍️ التقييم على Google' };

// يرسل خبر النقاط للزبون (ويا الختم الهدية إذا تعبى الكوب)
// gift: نقاط هدية من الكاشير أو صاحب المحل. توصل إشعار دائماً، ويا السبب إذا انكتب (why)
async function announcePoints(card, { points, reason, stamps, earned, rankUp, gift = false, why = '' }, settings = getSettings()) {
  const fresh = getCardById(card.id);
  const body = pointsBody(fresh, { points, reason, stamps, earned, rankUp, gift, why }, settings);
  await sendToCard(fresh, earned || rankUp ? (rankUp ? 'rankup' : 'reward') : 'points', body, { setOffer: false, notify: Boolean(gift || stamps || earned || rankUp) });
  return body;
}

export function pointsBody(card, { points, reason, stamps, earned, rankUp, gift = false, why = '' }, settings = getSettings()) {
  const f = card.gender === 'f';
  const per = Number(settings.points_per_stamp) || 100;
  const label = POINT_REASON[reason] || reason;
  const name = firstName(card.name);
  // سطر الهدية: «زينب، انضافتلچ +50 نقطة ⭐ · السبب: …»
  const giftHead = `${name ? `${name}، ` : ''}${f ? 'انضافتلچ' : 'انضافتلك'} +${pointsN(points)} ⭐${why ? ` · السبب: ${why}` : ' هدية من CHA i ENJOY 🎁'}`;
  if (rankUp) {
    const msg = stampMessage({ name: card.name, gender: card.gender, reward: rewardName(settings, card.gender), rankUp, rankGift: Boolean(rankUp.gift), giftUntil: rankUp.giftUntil, id: card.id, turn: card.visits });
    return gift ? `${giftHead}. ${msg}` : msg;
  }
  if (earned) {
    const msg = `النقاط عبّت الكوب وكمّل ${f ? 'كارتچ' : 'كارتك'}! ${f ? 'صار عندچ' : 'صار عندك'} ${rewardName(settings, card.gender)} 🎁`;
    return gift ? `${giftHead}. ${msg}` : `⭐ ${msg}`;
  }
  if (stamps) {
    const msg = `انضاف ${f ? 'إلچ' : 'إلك'} ختم هدية ✨ باقي ${stampsWord(perOf(settings) - card.stamps)} على الكوب المجاني`;
    return gift ? `${giftHead}، وتعبى الكوب! ${msg}` : `⭐ ${label}: +${pointsN(points)}، وتعبى الكوب! ${msg}`;
  }
  if (gift) return `${giftHead}. ${f ? 'صار عندچ' : 'صار عندك'} ${card.points} من ${per}، ولما ${f ? 'تكملين' : 'تكمل'} ${per} ينضاف ختم هدية ☕`;
  return `⭐ ${label}: +${pointsN(points)}. ${f ? 'عندچ' : 'عندك'} ${card.points} من ${per}، ولما يتعبى الكوب ينضاف ختم هدية`;
}

// رسالة الترحيب بعد التسجيل: شكر، تأكيد إن التسجيل نجح، وإنه صار من عائلة CHA i ENJOY (واتساب المحل ويا صورة بطاقته)
export function welcomeText(card, settings = getSettings()) {
  const f = card.gender === 'f';
  const welcomePts = Number(settings.points_values?.welcome) || 0;
  const gift = !settings.points_enabled || welcomePts <= 0 ? ''
    : hasPoints(card.id, 'welcome') ? ` وهدية الانضمام ${pointsN(welcomePts)} ⭐ صارت ${f ? 'بكارتچ' : 'بكارتك'}.`
      : ` وهدية الانضمام ${pointsN(welcomePts)} ⭐ تنضاف أول ما ${f ? 'تفعّلين' : 'تفعّل'} الإشعارات والموقع.`;
  return renderText(String(settings.welcome_text || DEFAULT_WELCOME).replace(/\{gift\}/g, gift), textContext(card, settings));
}
const DEFAULT_WELCOME = 'تم تسجيل[ك|چ] بنجاح 🎉 و[صرت|صرتي] من عائلة CHA i ENJOY 🏮{gift}';

export async function sendWelcome(card) {
  const fresh = getCardById(card.id);
  if (!fresh) return null;
  return sendToCard(fresh, 'welcome', welcomeText(fresh), { setOffer: false, notify: false });
}

// شنو ناقص حتى يشتغل الحساب: الإشعارات والموقع (الموظفين معفيين)
export function missingPerms(card, settings = getSettings()) {
  return permGaps(card, settings).missing;
}
// كارت نايم: ما ينصرف منه ولا ينضاف له شي لحد ما يصحى. then: شنو يصير بعدها (بكلام الكاشير)
function mustBeAwake(card, then) {
  const fresh = getCardById(card.id); const { off } = permGaps(fresh, getSettings());
  if (off.length) throw new LoyaltyError('card_asleep', sleepCashier(fresh.gender, off, then), 409, { missing: off });
}
// الزبون طفى الإشعارات أو الموقع. إذا عنده جهاز ثاني بعده يستلم، الكارت ما ينام
export function permissionOff(card, kind, { endpoint } = {}) {
  const col = { notify: 'notify', location: 'location' }[kind]; if (!col) throw new LoyaltyError('bad_perm', 'إذن مو معروف');
  const db = getDb();
  if (kind === 'notify') {
    if (endpoint) db.prepare('DELETE FROM push_subs WHERE card_id = ? AND endpoint = ?').run(card.id, String(endpoint));
    // اشترك قبل ما نحفظ عنوان الجهاز عنده: إذا عنده جهاز واحد بس، فهو هذا
    else if (db.prepare('SELECT COUNT(*) n FROM push_subs WHERE card_id = ?').get(card.id).n === 1) db.prepare('DELETE FROM push_subs WHERE card_id = ?').run(card.id);
    if (String(card.notify_ok || '').startsWith('na:') || db.prepare('SELECT 1 FROM push_subs WHERE card_id = ? LIMIT 1').get(card.id)) return card;
  }
  if (!card[`${col}_ok`] || card[`${col}_off`]) return card;
  db.prepare(`UPDATE cards SET ${col}_off = ?, updated_ms = ? WHERE id = ?`).run(nowIso(), Date.now(), card.id);
  return getCardById(card.id);
}
export function permsError(card, missing) {
  const { off } = permGaps(card, getSettings()); if (off.length) return new LoyaltyError('perms_needed', sleepCashier(card.gender, missing), 409, { missing });
  const f = card.gender === 'f';
  const what = missing.map((k) => (k === 'notify' ? '🔔 الإشعارات' : '📍 الموقع')).join(' و');
  return new LoyaltyError('perms_needed', `${f ? 'الزبونة ما فعّلت' : 'الزبون ما فعّل'} ${what}. خلّي${f ? 'ها تفتح كارتها وتضغط' : 'ه يفتح كارته ويضغط'} «أوافق وأفتح كودي»، وبعدها ينحط الختم.`, 409, { missing });
}

// الزبون وافق على الإشعارات أو الموقع (من صفحة الكارت)
// notify_na: موبايله ما يدعم الإشعارات أبداً (متصفح قديم): نعتبره مكمّل بدون نقاط الإشعارات
export async function grantPermission(card, kind) {
  if (kind === 'notify_na') {
    if (!card.notify_ok) getDb().prepare('UPDATE cards SET notify_ok = ?, updated_ms = ? WHERE id = ?').run(`na:${nowIso()}`, Date.now(), card.id);
    const welcome = await finishJoin(card.id);
    return { card: getCardById(card.id), award: null, welcome };
  }
  const col = { notify: 'notify_ok', location: 'location_ok' }[kind];
  if (!col) throw new LoyaltyError('bad_perm', 'إذن مو معروف');
  const db = getDb();
  const offCol = `${kind}_off`; // رجع شغّلها: الكارت يصحى
  if (!card[col] || card[offCol]) db.prepare(`UPDATE cards SET ${col} = COALESCE(${col}, ?), ${offCol} = NULL, updated_ms = ? WHERE id = ?`).run(nowIso(), Date.now(), card.id);
  const settings = getSettings();
  const award = awardOnce(getCardById(card.id), kind, settings);
  if (award) await announcePoints(card, { ...award, reason: kind }, settings);
  const welcome = await finishJoin(card.id, settings);
  return { card: getCardById(card.id), award, welcome };
}

// كملت كل خطوات التفعيل: هدية الانضمام
async function finishJoin(cardId, settings = getSettings()) {
  const gift = joinGift(cardId, settings);
  if (gift) await announcePoints(getCardById(cardId), { ...gift, reason: 'welcome' }, settings);
  return gift;
}

// داس على تقييم Google (نسجل الضغطة بس). النقاط تنضاف لما يأكد إنه نشره (claimReview) أو يورّيه للكاشير (reviewPoints)
export function markReviewClick(card) {
  if (!card.review_at) getDb().prepare('UPDATE cards SET review_at = ?, updated_ms = ? WHERE id = ?').run(nowIso(), Date.now(), card.id);
  logEvent(card.id, 'review_click', 1);
  return getCardById(card.id);
}

// الزبون رجع من Google وأكد إنه نشر تقييمه: النقاط تنضاف فوراً، ويطلع بقائمة المراجعة عند الكاشير وصاحب المحل
export async function claimReview(card, googleName) {
  const settings = getSettings(); const f = card.gender === 'f';
  if (!settings.points_enabled || !(Number(settings.points_values?.review) > 0)) throw new LoyaltyError('review_off', 'نقاط التقييم مطفية حالياً');
  if (!card.review_at) throw customerError(card.gender, 'review_first', '[افتح|افتحي] صفحة المحل على Google و[اكتب|اكتبي] [تقييمك|تقييمچ] أول');
  const { off } = permGaps(card, settings); if (off.length) throw new LoyaltyError('card_asleep', sleepCopy(card.gender, off).safe, 409, { missing: off });
  if (hasPoints(card.id, 'review')) throw customerError(card.gender, 'review_done', '[أخذت|أخذتي] نقاط التقييم من قبل 💛', 409);
  const db = getDb();
  if (db.prepare("SELECT 1 FROM review_claims WHERE card_id = ? AND status = 'removed'").get(card.id)) throw customerError(card.gender, 'review_ask_staff', 'هالمرة [ورّي تقييمك|ورّي تقييمچ] للكاشير، وهو يضيف النقاط', 409);
  const name = cleanText(googleName, 60);
  if (!name || name.length < 2) throw customerError(card.gender, 'bad_google_name', '[اكتب اسمك|اكتبي اسمچ] مثل ما يطلع على Google، حتى نلگى التقييم');
  db.prepare("INSERT INTO review_claims (card_id, google_name, status, at) VALUES (?, ?, 'new', ?)").run(card.id, name, nowIso());
  const award = awardOnce(getCardById(card.id), 'review', settings);
  await announcePoints(card, { ...award, reason: 'review', gift: true, why: POINT_REASON.review }, settings);
  return { card: getCardById(card.id), award, googleName: name, f };
}
const claimView = (r) => ({ id: r.id, googleName: r.google_name, at: r.at, code: r.code, name: r.name, gender: r.gender });
// التقييمات اللي بعد ما تأكد منها المحل
export function reviewClaims() {
  return getDb().prepare(`SELECT r.*, c.code, c.name, c.gender FROM review_claims r JOIN cards c ON c.id = r.card_id WHERE r.status = 'new' ORDER BY r.id DESC LIMIT 50`).all().map(claimView);
}
// المحل يتأكد: موجود = يبقى، ما موجود = تنسحب نقاط التقييم ويوصل الزبون خبر واضح
export async function decideReviewClaim(id, found, by = 'cashier') {
  const db = getDb();
  const r = db.prepare("SELECT * FROM review_claims WHERE id = ? AND status = 'new'").get(Number(id));
  if (!r) throw new LoyaltyError('no_claim', 'هذا التقييم انراجع من قبل', 404);
  db.prepare('UPDATE review_claims SET status = ?, decided_at = ?, decided_by = ? WHERE id = ?').run(found ? 'ok' : 'removed', nowIso(), by, r.id);
  if (found) return { card: getCardById(r.card_id), removed: 0 };
  const ev = db.prepare("SELECT id, amount FROM events WHERE card_id = ? AND type = 'points' AND staff = 'review'").get(r.card_id);
  const n = ev?.amount || 0;
  if (ev) {
    db.prepare("UPDATE events SET staff = 'review_old' WHERE id = ?").run(ev.id);
    db.prepare('UPDATE cards SET points = MAX(0, points - ?), total_points = MAX(0, total_points - ?), updated_ms = ? WHERE id = ?').run(n, n, Date.now(), r.card_id);
    logEvent(r.card_id, 'points', -n, 'review_void');
  }
  const card = getCardById(r.card_id); const f = card.gender === 'f';
  await sendToCard(card, 'points', `ما لگينا ${f ? 'تقييمچ' : 'تقييمك'} على Google، فانسحبت ${pointsN(n)}. إذا منشور، ${f ? 'ورّيه للكاشير وترجع إلچ' : 'ورّيه للكاشير وترجع إلك'} 💛`, { setOffer: false });
  return { card: getCardById(r.card_id), removed: n };
}

// تقييم Google: الزبون يورّي الكاشير تقييمه المنشور، والكاشير يضيف النقاط (مرة وحدة لكل زبون)
// النقاط على كتابة التقييم نفسه، مو على إنه يكون إيجابي
export async function reviewPoints(card) {
  mustBeOpen(card); mustBeAwake(card, 'وبعدها تنضاف النقاط');
  const settings = getSettings();
  if (!settings.points_enabled) throw new LoyaltyError('points_off', 'النقاط مطفية من الإعدادات');
  if (!(Number(settings.points_values?.review) > 0)) throw new LoyaltyError('review_off', 'نقاط التقييم مطفية من الإعدادات');
  markReviewClick(card);
  const award = awardOnce(getCardById(card.id), 'review', settings);
  if (!award) throw new LoyaltyError('review_done', card.gender === 'f' ? 'أخذت نقاط التقييم من قبل' : 'أخذ نقاط التقييم من قبل', 409);
  getDb().prepare("UPDATE review_claims SET status = 'ok', decided_at = ?, decided_by = 'cashier' WHERE card_id = ? AND status != 'ok'").run(nowIso(), card.id);
  // الزبون ممكن طلع من المحل: نوصله إشعار
  await announcePoints(card, { ...award, reason: 'review', gift: true, why: POINT_REASON.review }, settings);
  return { card: getCardById(card.id), award };
}

// هدية نقاط من الكاشير أو صاحب المحل
// نقاط تلقائية لزبون ثاني (مثلاً صديقه بالشلّة وصل هسه والاثنين صاروا بالمحل)
export async function awardPoints(cardId, points, reason) {
  const settings = getSettings(); const card = getCardById(cardId); if (!card || !settings.points_enabled || !(points > 0)) return null;
  const r = addPointsRaw(cardId, points, reason, null, settings);
  return announcePoints(card, { points, reason, ...r, gift: true, why: POINT_REASON[reason] || reason }, settings);
}

export async function giftPoints(card, { points, reason = '', staff = null } = {}) {
  mustBeOpen(card); mustBeAwake(card, 'وبعدها تنضاف النقاط');
  const n = Math.trunc(Number(points));
  if (!(n >= 1 && n <= 1000)) throw new LoyaltyError('bad_points', 'عدد النقاط لازم يكون من 1 إلى 1000');
  const settings = getSettings();
  if (!settings.points_enabled) throw new LoyaltyError('points_off', 'النقاط مطفية من الإعدادات');
  const why = cleanText(reason, 60);
  const r = addPointsRaw(card.id, n, why || '🎁 هدية من CHA i ENJOY', staff || 'gift', settings);
  const body = await announcePoints(card, { points: n, reason: why, ...r, gift: true, why }, settings);
  return { card: getCardById(card.id), ...r, body };
}

export async function redeem(card, { staff = null } = {}) {
  mustBeOpen(card); mustBeAwake(card, 'وبعدها ينصرف الكوب المجاني');
  claimOrder('redeem');
  expireGiftCups({ cardId: card.id });
  const current = getCardById(card.id);
  if (current.rewards < 1) throw new LoyaltyError('no_reward', 'ما عنده كوب مجاني حالياً');
  const db = getDb();
  const today = localParts().ymd;
  // كوب الهدية اللي ينتهي أول ينصرف أول، وبعدين كوب الأختام (اللي ما إله مدة)
  const gift = db.prepare('SELECT * FROM gift_cups WHERE card_id = ? AND used_at IS NULL AND expired_at IS NULL AND until >= ? ORDER BY until, id LIMIT 1').get(card.id, today);
  if (gift) db.prepare('UPDATE gift_cups SET used_at = ? WHERE id = ?').run(nowIso(), gift.id);
  db.prepare('UPDATE cards SET rewards = rewards - 1, total_redeemed = total_redeemed + 1, updated_ms = ? WHERE id = ?')
    .run(Date.now(), card.id);
  logEvent(card.id, 'redeem', 1, staff);
  const updated = getCardById(card.id);
  const body = redeemLine(updated, updated.total_redeemed);
  await sendToCard(updated, 'redeem', body, { setOffer: false, notify: false });
  return { card: updated, giftCup: gift ? giftCupView(gift, today, updated.gender) : null };
}

// ---------- أكواب الهدية (إلها مدة يحددها صاحب المحل) ----------
// ينضاف للكارت كوب مجاني عادي، ويتسجل وياه آخر يوم إله. يرجّع آخر يوم
export function addGiftCup(cardId, source, { settings = getSettings(), today = localParts().ymd } = {}) {
  const src = giftSource(source);
  const until = ymdPlus(today, giftCupDays(settings, src) - 1);
  const db = getDb();
  db.prepare('INSERT INTO gift_cups (card_id, source, until, created_at) VALUES (?, ?, ?, ?)').run(cardId, src, until, nowIso());
  db.prepare('UPDATE cards SET rewards = rewards + 1, updated_ms = ? WHERE id = ?').run(Date.now(), cardId);
  return until;
}
// أكواب الهدية الفعّالة للكارت (الأقرب انتهاءً أول)
export function giftCupsOf(card, today = localParts().ymd) {
  return activeGiftCupRows(card.id, today).map((r) => giftCupView(r, today, card.gender)).filter(Boolean);
}
// الأكواب اللي خلص وقتها تنشال من الكارت. يرجّع أرقام الكروت اللي تغيرت
export function expireGiftCups({ cardId = null, today = localParts().ymd } = {}) {
  const db = getDb();
  const rows = cardId
    ? db.prepare('SELECT id, card_id FROM gift_cups WHERE used_at IS NULL AND expired_at IS NULL AND until < ? AND card_id = ?').all(today, cardId)
    : db.prepare('SELECT id, card_id FROM gift_cups WHERE used_at IS NULL AND expired_at IS NULL AND until < ?').all(today);
  const changed = new Set();
  for (const r of rows) {
    db.prepare('UPDATE gift_cups SET expired_at = ? WHERE id = ?').run(nowIso(), r.id);
    db.prepare('UPDATE cards SET rewards = MAX(rewards - 1, 0), updated_ms = ? WHERE id = ?').run(Date.now(), r.card_id);
    logEvent(r.card_id, 'gift_expired', 1, null);
    changed.add(r.card_id);
  }
  return [...changed];
}

// الكاشير ينطي هدية الميلاد (خصم أو مشروب أو هدية) قبل ما تنتهي
export async function useBirthdayGift(card, { staff = null } = {}) {
  mustBeOpen(card); mustBeAwake(card, 'وبعدها تنصرف هدية الميلاد');
  const gift = birthdayGiftOf(card, localParts().ymd);
  if (!gift) throw new LoyaltyError('no_birthday_gift', 'ما عنده هدية ميلاد فعّالة (يمكن انستخدمت أو انتهى وقتها)');
  claimOrder('bday_used');
  getDb().prepare('UPDATE cards SET bday_gift_used_at = ?, updated_ms = ? WHERE id = ?').run(nowIso(), Date.now(), card.id);
  logEvent(card.id, 'bday_used', 1, staff);
  const updated = getCardById(card.id);
  const body = updated.gender === 'f' ? `بالعافية 💛 استمتعي بهدية ميلادچ: ${gift.text} 🎂` : `بالعافية 💛 استمتع بهدية ميلادك: ${gift.text} 🎂`;
  await sendToCard(updated, 'redeem', body, { setOffer: false, notify: false });
  return { card: updated, gift };
}

// الكاشير ينطي جائزة الدوري (إضافة مجانية أو كوب) ويا شراء
export async function usePrize(card, prizeId, { staff = null } = {}) {
  mustBeOpen(card); mustBeAwake(card, 'وبعدها تنصرف الجائزة'); const a = actorNow();
  Lg.checkPrize(card, prizeId);
  const no = a.strict ? cleanOrderNo(a.orderNo) : null; // جائزة وحدة بكل طلب، حتى كل جائزة تجيب شراء
  if (no && getDb().prepare("SELECT 1 FROM events WHERE order_no = ? AND type = 'prize' AND at >= ?").get(no, daysAgoIso(1))) throw new LoyaltyError('one_prize', 'جائزة وحدة بكل طلب. الثانية تبقى بالكارت للطلب الجاي', 409);
  claimOrder('prize');
  const p = Lg.handOver(card, prizeId, { staff, staffId: a.id > 0 ? a.id : null, orderNo: a.orderNo || null });
  logEvent(card.id, 'prize', 1, staff);
  const fresh = getCardById(card.id); touch(card.id);
  await sendToCard(fresh, 'redeem', genderize(`بالعافية 💛 [استمتع|استمتعي] بجائزة ${p.label}: ${p.text}`, fresh.gender), { setOffer: false, notify: false });
  return { card: fresh, prize: p };
}

// هدية من صاحب المحل (تعويض، مسابقة، سحب)
export async function giftReward(card, { staff = null, note = null, source = 'owner' } = {}) {
  const settings = getSettings();
  const until = addGiftCup(card.id, source, { settings });
  logEvent(card.id, 'bonus', 1, staff || 'gift');
  const fresh = getCardById(card.id);
  const text = renderText(cleanText(note, 160) || `{name}، عائلة لولو [حاطتلك|حاطتلچ] {reward} هدية 🎁`, textContext(fresh, settings));
  const body = `${text} ${giftValidLine(until)}`;
  await sendToCard(fresh, 'gift', body, { setOffer: true });
  return { card: getCardById(card.id), until };
}

// ---------- الرسائل ----------
// يرسل رسالة لكارت واحد: يحفظها، يحدّث كارت Apple و Google، ويدز إشعار ويب، وواتساب من رقم المحل إذا مطلوب.
// notify=false: يتحدث كارت Apple بصمت (بدون إشعار) وما ينرسل إشعار ويب.
// whatsapp: true/false، أو بدون = حسب الإعدادات ونوع الرسالة (الكوب المجاني، الرتبة، الرسائل التلقائية)
export async function sendToCard(card, kind, body, { setOffer = true, messageId = null, notify = true, whatsapp, ttl, title, url } = {}) {
  const db = getDb();
  const now = nowIso();
  let mid = messageId;
  if (!mid) {
    mid = Number(db.prepare('INSERT INTO messages (kind, body, audience, at) VALUES (?, ?, 1, ?)').run(kind, body, now).lastInsertRowid);
  }
  if (setOffer) db.prepare('UPDATE cards SET offer_text = ?, offer_at = ? WHERE id = ?').run(body, now, card.id);
  if (notify) db.prepare('UPDATE cards SET notice_text = ?, notice_at = ? WHERE id = ?').run(body, now, card.id);
  db.prepare('INSERT INTO card_messages (card_id, message_id, kind, at) VALUES (?, ?, ?, ?)').run(card.id, mid, kind, now);
  touch(card.id);
  const settings = getSettings();
  const fresh = getCardById(card.id);
  const result = await deliver(fresh, { title, body, kind, ...(url && { url }) }, { web: notify, ttl });
  const wantWa = whatsapp === undefined ? waWanted(kind, settings) : Boolean(whatsapp);
  result.whatsapp = wantWa ? (await sendWhatsApp(fresh, { kind, body })).status : null;
  if (!messageId && reached(result)) db.prepare('UPDATE messages SET delivered = 1 WHERE id = ?').run(mid);
  return result;
}
// وصلت الرسالة بأي قناة؟
export const reached = (r) => Boolean(r && (r.web || r.apple || r.google || r.whatsapp === 'sent'));

// ---------- التصنيفات (للعروض، الواتساب، والسحوبات) ----------
export const SEGMENTS = {
  all: 'الكل',
  new: '🆕 الجدد',
  regular: '🔁 الدائمين',
  active: '🔥 النشيطين',
  cooling: '⚠️ اللي دا يبتعدون',
  away: '💤 الغايبين',
  near_reward: '🎯 قربوا على الكوب المجاني',
  rewards: '🎁 عندهم كوب ما استلموه',
  birthday_month: '🎂 ميلادهم هذا الشهر',
  month_visitors: '📅 زاروا هذا الشهر',
  'tier:bud': '🌱🌸 بذرة / زهرة الشاي', 'tier:leaf': '🏮🫧 فارس / لؤلؤة الشاي', 'tier:jade': '💚💎 أمير / أميرة اليشم',
  'tier:gold': '🐉🦚 التنين / العنقاء الذهبية', 'tier:emperor': '👑 إمبراطور / إمبراطورة الشاي',
  points_near: '⭐ نقاطهم قربت تعبّي الكوب',
  asleep: '😴 كارتهم نايم (طفوا الإشعارات أو الموقع)',
  no_notify: '🔕 ما فعّلوا الإشعارات',
  no_review: '✍️ ما قيّمونا على Google بعد',
  students: '🎓 الطلاب',
  staff: '🧑‍🍳 الموظفين',
};

// كل الزبائن ويا حالتهم ورتبتهم (حساب واحد لكل القائمة)
function enrichedCards(where = '1 = 1', args = []) {
  const db = getDb();
  const v30 = new Map(db.prepare("SELECT card_id, COUNT(*) n FROM events WHERE type = 'stamp' AND at >= ? GROUP BY card_id")
    .all(daysAgoIso(30)).map((r) => [r.card_id, r.n]));
  const settings = getSettings();
  const per = perOf(settings);
  return db.prepare(`SELECT * FROM cards WHERE ${where}`).all(...args).map((c) => ({
    ...c,
    visits30: v30.get(c.id) || 0,
    statusKey: activityStatus({ ...c, visits30: v30.get(c.id) || 0 }),
    tierKey: tierInfo(c.cards_done, c.stamps, per, settings, c.gender).key,
    tierIndex: tierInfo(c.cards_done, c.stamps, per, settings, c.gender).index,
    left: per - c.stamps,
  }));
}

export function segmentCards(segment = 'all') {
  const seg = SEGMENTS[segment] ? segment : 'all';
  const cards = enrichedCards();
  const { month } = localParts();
  const monthStart = monthStartIso();
  switch (seg) {
    case 'all': return cards;
    case 'near_reward': return cards.filter((c) => c.stamps > 0 && c.left <= 2);
    case 'rewards': return cards.filter((c) => c.rewards > 0);
    case 'birthday_month': return cards.filter((c) => c.birthday?.startsWith(`${month}-`));
    case 'month_visitors': return cards.filter((c) => c.last_visit_at && c.last_visit_at >= monthStart);
    case 'points_near': {
      const per = Number(getSettings().points_per_stamp) || 100;
      return cards.filter((c) => c.points >= per * 0.7);
    }
    case 'asleep': { const s = getSettings(); return cards.filter((c) => permGaps(c, s).off.length); }
    case 'no_notify': return cards.filter((c) => !c.notify_ok);
    case 'no_review': return cards.filter((c) => !c.review_at && c.visits >= 1);
    case 'students': return cards.filter((c) => c.occupation === 'student');
    case 'staff': return cards.filter((c) => c.is_staff);
    default:
      if (seg.startsWith('tier:')) return cards.filter((c) => c.tierKey === seg.slice(5));
      return cards.filter((c) => c.statusKey === seg);
  }
}

export const segmentCount = (segment = 'all') => segmentCards(segment).length;

export function segmentCounts() {
  return Object.fromEntries(Object.keys(SEGMENTS).map((k) => [k, segmentCount(k)]));
}

// رسالة جماعية: النص يقبل {name} {left} {reward} {tier} {next} {points} و [مذكر|مؤنث] ويتخصص لكل زبون.
// whatsapp=true: تنرسل هم من واتساب المحل ويا صورة بطاقة كل زبون
// gender: 'f' للبنات بس، 'm' للشباب بس (بدون = الكل)
// title و url: عنوان الإشعار والصفحة اللي ينفتح عليها (بدونهم: اسم البرنامج وكارت الزبون)
export async function broadcast(text, segment = 'all', kind = 'broadcast', { whatsapp = false, gender = null, title, url } = {}) {
  const body = cleanText(text, IDEA_MAX);
  if (!body) throw new LoyaltyError('empty', 'اكتب نص العرض أول');
  const seg = SEGMENTS[segment] ? segment : 'all';
  const cards = ofGender(segmentCards(seg), gender).filter((c) => !c.paused_at);
  const db = getDb();
  const mid = Number(db.prepare('INSERT INTO messages (kind, body, segment, audience, at) VALUES (?, ?, ?, ?, ?)')
    .run(kind, body, seg, cards.length, nowIso()).lastInsertRowid);
  const settings = getSettings();
  let delivered = 0; let waSent = 0;
  const BATCH = 10;
  for (let i = 0; i < cards.length; i += BATCH) {
    const results = await Promise.allSettled(
      cards.slice(i, i + BATCH).map((c) => sendToCard(c, kind, renderText(body, textContext(c, settings)), { setOffer: true, messageId: mid, title, url, whatsapp: whatsapp && waWanted(kind, settings, { broadcast: true }) })),
    );
    for (const r of results) {
      if (r.status !== 'fulfilled') continue;
      if (reached(r.value)) delivered++;
      if (r.value.whatsapp === 'sent') waSent++;
    }
  }
  db.prepare('UPDATE messages SET delivered = ? WHERE id = ?').run(delivered, mid);
  return { id: mid, audience: cards.length, delivered, whatsapp: waSent };
}

// روابط واتساب جاهزة لتصنيف معيّن (صاحب المحل يدوسها وحدة وحدة، أو يصدّر الأرقام). اللي وقّف الواتساب ما يطلع
export function whatsappList(segment = 'all', text = '', gender = null) {
  const settings = getSettings();
  const t = cleanText(text, 600) || '';
  return ofGender(segmentCards(segment), gender).filter((c) => c.phone && !c.wa_opt_out).map((c) => {
    const msg = t ? renderText(t, textContext(c, settings)) : '';
    return { code: c.code, name: c.name, phone: prettyPhone(c.phone), status: c.statusKey, tier: c.tierKey, link: waLink(c.phone, msg) };
  });
}

// ---------- واتساب المجموعات ----------
// كل صنف من الزبائن القليلين الحضور: البنات وحدهم والشباب وحدهم (حتى الكلام يكون بصيغتهم)، ويا جمل اليوم المتجددة.
// صاحب المحل يفتح واتساب المحل ويختار قائمة البث، فكل زبون توصله الرسالة لحاله.
const ofGender = (cards, gender) => (gender === 'f' || gender === 'm' ? cards.filter((c) => (gender === 'f' ? c.gender === 'f' : c.gender !== 'f')) : cards);
const groupCards = (segment, gender) => ofGender(segmentCards(segment), gender).filter((c) => c.phone && !c.wa_opt_out);
const checkGroup = (segment, gender) => {
  if (!GROUP_SEGMENTS.includes(segment) || !['m', 'f'].includes(gender)) throw new LoyaltyError('bad_group', 'المجموعة مو معروفة');
};

export function waGroups(now = Date.now()) {
  const per = perOf(getSettings());
  const last = Object.fromEntries(getDb().prepare("SELECT segment, MAX(at) at FROM messages WHERE kind = 'wa_group' GROUP BY segment").all().map((r) => [r.segment, r.at]));
  return GROUP_SEGMENTS.map((segment) => {
    const side = (g) => ({ gender: g, count: groupCards(segment, g).length, texts: groupTexts(segment, g, per, now), lastSent: last[`${segment}:${g}`] || null });
    return { segment, label: SEGMENTS[segment], total: segmentCards(segment).length, f: side('f'), m: side('m') };
  });
}

// أرقام المجموعة كملف جهات اتصال (حتى تنضاف لقائمة البث بواتساب المحل)
export function groupVcf(segment, gender) {
  checkGroup(segment, gender);
  return groupCards(segment, gender).map((c) => vcardEntry({
    name: c.name ? cleanText(c.name, 60) : `زبون ${c.code}`, phone: c.phone, note: `CHA i ENJOY · ${SEGMENTS[segment]} · كود ${c.code}`,
  })).join('');
}
export function groupPhones(segment, gender) {
  checkGroup(segment, gender);
  return groupCards(segment, gender).map((c) => c.phone);
}

// يسجّل إن صاحب المحل فتح الواتساب لهالمجموعة (حتى يعرف آخر مرة وما يكثّر رسائل)
export function logGroupSend(segment, gender, text) {
  checkGroup(segment, gender);
  const body = cleanText(text, 400);
  if (!body) throw new LoyaltyError('empty', 'نص الرسالة فارغ');
  const n = groupCards(segment, gender).length;
  getDb().prepare('INSERT INTO messages (kind, body, segment, audience, at) VALUES (?, ?, ?, ?, ?)').run('wa_group', body, `${segment}:${gender}`, n, nowIso());
  return { audience: n };
}

// رابط الكارت على الواتساب (الكاشير يرسله لزبون مسح الكارت أو بدّل موبايله)
export const cardLinkMessage = (card) => linkWhatsApp(card, `${config.baseUrl}/c/${card.token}`);

// ---------- السحوبات والمسابقات ----------
export async function runDraw({ segment = 'month_visitors', winners = 1, gift = false, title = '', note = '' } = {}) {
  const seg = SEGMENTS[segment] ? segment : 'month_visitors';
  const n = Math.trunc(Number(winners));
  if (!(n >= 1 && n <= 50)) throw new LoyaltyError('bad_winners', 'عدد الفائزين لازم يكون من 1 إلى 50');
  const pool = segmentCards(seg).filter((c) => !c.paused_at);
  if (!pool.length) throw new LoyaltyError('empty_pool', 'ماكو زبائن بهذا التصنيف حالياً');
  // خلط عشوائي آمن (Fisher–Yates ويا crypto)
  const arr = pool.slice();
  for (let i = arr.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  const picked = arr.slice(0, Math.min(n, arr.length));
  const db = getDb();
  const id = Number(db.prepare('INSERT INTO draws (title, segment, pool, winners, gift, at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(cleanText(title, 80), seg, pool.length, JSON.stringify(picked.map((c) => c.id)), gift ? 1 : 0, nowIso()).lastInsertRowid);
  if (gift) {
    const msg = cleanText(note, 160) || '🎉 مبروك يا {name}! [فزت|فزتي] بسحب CHA i ENJOY، و{reward} صار بكارت[ك|چ]';
    for (const c of picked) await giftReward(c, { staff: `draw:${id}`, note: msg, source: 'draw' });
  }
  return { id, pool: pool.length, winners: picked.map((c) => drawWinner(c)) };
}

function drawWinner(c) {
  return { code: c.code, name: c.name, phone: prettyPhone(c.phone), link: c.phone ? waLink(c.phone) : null, avatar: avatarOf(c) };
}

export function listDraws(limit = 10) {
  return getDb().prepare('SELECT * FROM draws ORDER BY id DESC LIMIT ?').all(limit).map((d) => ({
    id: d.id, title: d.title, segment: d.segment, pool: d.pool, gift: Boolean(d.gift), at: d.at,
    winners: JSON.parse(d.winners).map((id) => getCardById(id)).filter(Boolean).map(drawWinner),
  }));
}

// ---------- لوحة التحكم ----------
export function stats() {
  const db = getDb();
  const one = (sql, ...a) => db.prepare(sql).get(...a);
  const week = daysAgoIso(7);
  const total = one('SELECT COUNT(*) n FROM cards').n;
  const returning = one('SELECT COUNT(*) n FROM cards WHERE visits >= 2').n;
  const visited = one('SELECT COUNT(*) n FROM cards WHERE visits >= 1').n;
  const daily = db.prepare(
    "SELECT substr(datetime(at, '+3 hours'), 1, 10) d, COUNT(*) n FROM events WHERE type = 'stamp' AND at >= ? GROUP BY d ORDER BY d",
  ).all(daysAgoIso(14));
  const cards = enrichedCards();
  const count = (key, field) => cards.filter((c) => c[field] === key).length;
  const settings = getSettings();
  return {
    customers: total,
    newThisWeek: one('SELECT COUNT(*) n FROM cards WHERE created_at >= ?', week).n,
    visitsThisWeek: one("SELECT COUNT(*) n FROM events WHERE type = 'stamp' AND at >= ?", week).n,
    cupsThisWeek: one("SELECT COALESCE(SUM(amount),0) n FROM events WHERE type = 'stamp' AND at >= ?", week).n,
    redeemedThisWeek: one("SELECT COALESCE(SUM(amount),0) n FROM events WHERE type = 'redeem' AND at >= ?", week).n,
    redeemedTotal: one("SELECT COALESCE(SUM(amount),0) n FROM events WHERE type = 'redeem'").n,
    rewardsWaiting: one('SELECT COALESCE(SUM(rewards),0) n FROM cards').n,
    returningRate: visited ? Math.round((returning / visited) * 100) : 0,
    withWallet: one('SELECT COUNT(DISTINCT card_id) n FROM apple_regs').n,
    withGoogle: one('SELECT COUNT(*) n FROM google_objects WHERE saved_at IS NOT NULL').n,
    withPush: one('SELECT COUNT(DISTINCT card_id) n FROM push_subs').n,
    withPhone: one('SELECT COUNT(*) n FROM cards WHERE phone IS NOT NULL').n,
    inactive: cards.filter((c) => c.statusKey === 'away').length,
    per: perOf(settings),
    tiers: tiersFrom(settings).map((t) => {
      const m = tierView(t, 'm'); const f = tierView(t, 'f');
      return { key: t.key, name: m.name, nameF: f.name, emoji: m.emoji, emojiF: f.emoji, zh: m.zh, zhF: f.zh, color: t.color, min: t.min, n: count(t.key, 'tierKey') };
    }),
    pointsTotal: one('SELECT COALESCE(SUM(total_points),0) n FROM cards').n,
    pointsPer: Math.max(10, Number(settings.points_per_stamp) || 100), pointsEnabled: Boolean(settings.points_enabled),
    withLocation: one('SELECT COUNT(*) n FROM cards WHERE location_ok IS NOT NULL').n,
    reviewClicks: one('SELECT COUNT(*) n FROM cards WHERE review_at IS NOT NULL').n,
    // اللي ورّوا تقييمهم للكاشير وأخذوا النقاط
    reviewsDone: one("SELECT COUNT(DISTINCT card_id) n FROM events WHERE type = 'points' AND staff = 'review'").n,
    waSent: one("SELECT COUNT(*) n FROM wa_messages WHERE status IN ('sent','delivered','read') AND at >= ?", week).n,
    waOptOut: one('SELECT COUNT(*) n FROM cards WHERE wa_opt_out > 0').n,
    nameRequests: one("SELECT COUNT(*) n FROM name_requests WHERE status = 'pending'").n,
    feedbackNew: one("SELECT COUNT(*) n FROM feedback WHERE status = 'new'").n,
    statuses: Object.entries(STATUSES).map(([key, s]) => ({ key, ...s, n: count(key, 'statusKey') })),
    daily,
  };
}

// ---------- تصحيح الاسم: الزبون يطلب، وصاحب المحل يوافق أو يرفض ----------
export function pendingNameRequest(cardId) {
  return getDb().prepare("SELECT * FROM name_requests WHERE card_id = ? AND status = 'pending' ORDER BY id DESC LIMIT 1").get(cardId) || null;
}
const nameRequestView = (r) => (r ? { id: r.id, name: r.new_name, oldName: r.old_name, at: r.at } : null);

export function requestNameChange(card, name) {
  const fresh = getCardById(card.id);
  const err = (code, msg, status) => customerError(fresh.gender, code, msg, status);
  const n = cleanText(name, 40);
  if (!n || n.length < 2) throw err('bad_name', '[اكتب|اكتبي] الاسم الصحيح (حرفين على الأقل)');
  if (n === fresh.name) throw err('same_name', 'هذا نفس الاسم اللي على [كارتك|كارتچ] هسه');
  const db = getDb();
  const pending = pendingNameRequest(card.id);
  // حتى ما يصير إزعاج: لحد 3 طلبات بالشهر (تعديل الطلب المنتظر ما ينحسب طلب جديد)
  const recent = db.prepare('SELECT COUNT(*) n FROM name_requests WHERE card_id = ? AND at >= ?').get(card.id, daysAgoIso(30)).n;
  if (!pending && recent >= 3) throw err('too_many_requests', '[طلبت|طلبتي] تصحيح الاسم أكثر من مرة هالشهر. [كلّم|كلّمي] الكاشير بالمحل', 429);
  if (pending) db.prepare('UPDATE name_requests SET new_name = ?, at = ? WHERE id = ?').run(n, nowIso(), pending.id);
  else db.prepare("INSERT INTO name_requests (card_id, old_name, new_name, status, at) VALUES (?, ?, ?, 'pending', ?)").run(card.id, fresh.name, n, nowIso());
  touch(card.id);
  return getCardById(card.id);
}

export function cancelNameRequest(card) {
  getDb().prepare("UPDATE name_requests SET status = 'cancelled', decided_at = ? WHERE card_id = ? AND status = 'pending'").run(nowIso(), card.id);
  touch(card.id);
  return getCardById(card.id);
}

export function nameRequests({ limit = 100 } = {}) {
  return getDb().prepare(`SELECT r.id, r.old_name, r.new_name, r.at, c.code, c.name, c.gender, c.phone, c.avatar, c.photo_v, c.styled_v, c.cards_done
    FROM name_requests r JOIN cards c ON c.id = r.card_id WHERE r.status = 'pending' ORDER BY r.id LIMIT ?`).all(Math.min(Math.max(Number(limit) || 100, 1), 500))
    .map((r) => ({ id: r.id, oldName: r.old_name, newName: r.new_name, at: r.at, code: r.code, name: r.name, gender: r.gender, phone: prettyPhone(r.phone), avatar: avatarOf(r) }));
}

// صاحب المحل يوافق (يتغير الاسم بالكارت والمحفظة) أو يرفض. بالحالتين يوصل الزبون إشعار
export async function decideNameRequest(id, { approve, staff = 'owner' } = {}) {
  const db = getDb();
  const r = db.prepare('SELECT * FROM name_requests WHERE id = ?').get(Number(id));
  if (!r) throw new LoyaltyError('not_found', 'الطلب مو موجود', 404);
  if (r.status !== 'pending') throw new LoyaltyError('already_decided', 'هذا الطلب انحسم من قبل', 409);
  const card = getCardById(r.card_id);
  if (!card) throw new LoyaltyError('not_found', 'الكارت مو موجود', 404);
  db.prepare('UPDATE name_requests SET status = ?, decided_at = ? WHERE id = ?').run(approve ? 'approved' : 'rejected', nowIso(), r.id);
  const f = card.gender === 'f';
  if (approve) {
    db.prepare('UPDATE cards SET name = ?, updated_ms = ? WHERE id = ?').run(r.new_name, Date.now(), card.id);
    logEvent(card.id, 'name', 1, staff);
    const fresh = getCardById(card.id);
    await sendToCard(fresh, 'name', `✅ ${f ? 'تصحّح اسمچ' : 'تصحّح اسمك'} على الكارت وصار «${r.new_name}». شكراً ${f ? 'إلچ' : 'إلك'} 💛`, { setOffer: false });
    return { card: getCardById(card.id), approved: true };
  }
  touch(card.id);
  await sendToCard(card, 'name', f
    ? `ما انقبل تغيير الاسم إلى «${r.new_name}». إذا اسمچ على الكارت بيه غلط، كلّمي الكاشير بالمحل ويساعدچ 💛`
    : `ما انقبل تغيير الاسم إلى «${r.new_name}». إذا اسمك على الكارت بيه غلط، كلّم الكاشير بالمحل ويساعدك 💛`, { setOffer: false });
  return { card: getCardById(card.id), approved: false };
}

// ---------- آراء وطلبات الزبائن: الزبون يكتب من كارته، ويختار توصل للكاشير وصاحب المحل أو لصاحب المحل بس ----------
export const FEEDBACK_KINDS = ['opinion', 'request'];
export const FEEDBACK_AUDIENCES = ['all', 'owner'];
// نص بأكثر من سطر: نشيل رموز التحكم ونخلي الأسطر (لحد سطرين فاضيين)
function cleanMultiline(s, max) {
  if (s == null) return null;
  const t = String(s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return t ? t.slice(0, max) : null;
}
const feedbackView = (r) => ({ id: r.id, kind: r.kind, audience: r.audience, body: r.body, status: r.status, reply: r.reply || null, at: r.at, doneAt: r.done_at || null });
export function cardFeedback(cardId, limit = 5) {
  return getDb().prepare('SELECT * FROM feedback WHERE card_id = ? ORDER BY id DESC LIMIT ?').all(cardId, limit).map(feedbackView);
}

export function sendFeedback(card, { kind, audience, body } = {}) {
  const fresh = getCardById(card.id);
  const err = (code, msg, status) => customerError(fresh.gender, code, msg, status);
  if (!FEEDBACK_KINDS.includes(kind)) throw err('bad_kind', '[اختار|اختاري] رأي لو طلب');
  if (!FEEDBACK_AUDIENCES.includes(audience)) throw err('bad_audience', '[اختار|اختاري] لمنو توصل الرسالة');
  const text = cleanMultiline(body, 500);
  if (!text || text.length < 3) throw err('bad_body', '[اكتب|اكتبي] [رأيك|رأيچ] لو [طلبك|طلبچ] (3 أحرف على الأقل)');
  const db = getDb();
  // حتى ما يصير إزعاج: لحد 5 رسائل باليوم لكل كارت
  const today = db.prepare('SELECT COUNT(*) n FROM feedback WHERE card_id = ? AND at >= ?').get(card.id, daysAgoIso(1)).n;
  if (today >= 5) throw err('too_many_feedback', '[دزيت|دزيتي] رسائل هواية اليوم. [جرّب|جرّبي] باچر، لو [كلّم|كلّمي] الكاشير بالمحل', 429);
  db.prepare("INSERT INTO feedback (card_id, kind, audience, body, status, at) VALUES (?, ?, ?, ?, 'new', ?)").run(card.id, kind, audience, text, nowIso());
  touch(card.id);
  return getCardById(card.id);
}

// الكاشير يشوف بس الرسائل اللي الزبون اختار توصل للكاشير وصاحب المحل. صاحب المحل يشوف الكل
export function feedbackList({ role = 'cashier', status = 'new', limit = 100 } = {}) {
  const where = [];
  const args = [];
  if (status === 'new' || status === 'done') { where.push('f.status = ?'); args.push(status); }
  if (role !== 'owner') where.push("f.audience = 'all'");
  const lim = Math.min(Math.max(Number(limit) || 100, 1), 500);
  return getDb().prepare(`SELECT f.*, c.code, c.name, c.gender, c.phone, c.avatar, c.photo_v, c.styled_v, c.cards_done
    FROM feedback f JOIN cards c ON c.id = f.card_id ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY f.id DESC LIMIT ?`).all(...args, lim)
    .map((r) => ({ ...feedbackView(r), doneBy: r.done_by || null, code: r.code, name: r.name, gender: r.gender, phone: prettyPhone(r.phone), avatar: avatarOf(r) }));
}
export function feedbackCount(role = 'cashier') {
  return getDb().prepare(`SELECT COUNT(*) n FROM feedback WHERE status = 'new'${role === 'owner' ? '' : " AND audience = 'all'"}`).get().n;
}

// "تم": الكاشير يعلّم على رسائل الكاشير بس. صاحب المحل يكدر يرد، والرد يوصل للزبون إشعار
export async function closeFeedback(id, { role = 'cashier', reply } = {}) {
  const db = getDb();
  const r = db.prepare('SELECT * FROM feedback WHERE id = ?').get(Number(id));
  if (!r) throw new LoyaltyError('not_found', 'الرسالة مو موجودة', 404);
  if (role !== 'owner' && r.audience !== 'all') throw new LoyaltyError('forbidden', 'هذي الرسالة لصاحب المحل بس', 403);
  const text = role === 'owner' ? cleanText(reply, 300) : null;
  if (r.status === 'done' && !text) throw new LoyaltyError('already_done', 'هذي الرسالة متعلّم عليها من قبل', 409);
  db.prepare("UPDATE feedback SET status = 'done', done_by = ?, done_at = ?, reply = COALESCE(?, reply) WHERE id = ?")
    .run(role, nowIso(), text, r.id);
  const card = getCardById(r.card_id);
  if (card) {
    touch(card.id);
    if (text) {
      const f = card.gender === 'f';
      const what = r.kind === 'request' ? (f ? 'طلبچ' : 'طلبك') : (f ? 'رأيچ' : 'رأيك');
      await sendToCard(card, 'feedback', `💬 رد CHA i ENJOY على ${what}: ${text}`, { setOffer: false });
    }
  }
  return feedbackView(db.prepare('SELECT * FROM feedback WHERE id = ?').get(r.id));
}

export function listCustomers({ q = '', limit = 50, all = false, segment = 'all', sort = 'recent' } = {}) {
  const db = getDb();
  const lim = all ? Infinity : Math.min(Math.max(Number(limit) || 50, 1), 500);
  const term = String(q).trim();
  let rows = segmentCards(segment);
  if (term) {
    const code = normalizeCode(term);
    const digits = term.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
    const phoneTail = digits.length >= 4 ? digits.replace(/^(00964|964|0)/, '') : '';
    rows = rows.filter((c) => (c.name || '').includes(term) || (phoneTail && (c.phone || '').includes(phoneTail)) || (code && c.code.includes(code)) || (term.length >= 3 && (c.instagram || '').toLowerCase().includes(term.replace(/^@/, '').toLowerCase())));
  }
  const by = {
    recent: (a, b) => (b.last_visit_at || b.created_at).localeCompare(a.last_visit_at || a.created_at),
    top: (a, b) => b.cards_done - a.cards_done || b.total_stamps - a.total_stamps,
    away: (a, b) => (a.last_visit_at || a.created_at).localeCompare(b.last_visit_at || b.created_at),
  }[sort] || ((a, b) => 0);
  rows.sort(by);
  const wallet = new Set(db.prepare('SELECT DISTINCT card_id FROM apple_regs UNION SELECT card_id FROM google_objects WHERE saved_at IS NOT NULL').all().map((r) => r.card_id));
  const push = new Set(db.prepare('SELECT DISTINCT card_id FROM push_subs').all().map((r) => r.card_id));
  return rows.slice(0, lim).map((c) => ({
    code: c.code, name: c.name, gender: c.gender, birthday: c.birthday, birthYear: c.birth_year || null, age: ageOf(c.birth_year, c.birthday), phone: prettyPhone(c.phone), phoneIntl: c.phone,
    avatar: avatarOf(c), stamps: c.stamps, rewards: c.rewards, cardsDone: c.cards_done, totalStamps: c.total_stamps,
    visits: c.visits, visits30: c.visits30, lastVisitAt: c.last_visit_at, createdAt: c.created_at, totalRedeemed: c.total_redeemed,
    tier: c.tierKey, tierIndex: c.tierIndex, status: c.statusKey, wallet: wallet.has(c.id), push: push.has(c.id),
    points: c.points, totalPoints: c.total_points, review: Boolean(c.review_at), location: Boolean(c.location_ok), waOptOut: Boolean(c.wa_opt_out),
    paused: Boolean(c.paused_at), occupation: c.occupation || null, instagram: c.instagram || null, isStaff: Boolean(c.is_staff), notify: Boolean(c.notify_ok), hasPhoto: Boolean(c.photo_v),
  }));
}

// الجمل الجاهزة لرسالة صاحب المحل، وكل جملة إمتى انرسلت آخر مرة
export function messageIdeas() {
  const s = getSettings(); const sent = Object.fromEntries(getDb().prepare("SELECT body, MAX(at) at FROM messages WHERE kind = 'broadcast' AND audience > 0 GROUP BY body").all().map((r) => [r.body, r.at]));
  return ideasView(s, (t, g) => sampleText(t, g, s), sent);
}
// شكل الرسالة عند زبون نموذجي (باقيله 3 أختام)
export const sampleText = (text, gender, s = getSettings()) => renderText(text, textContext({ name: gender === 'f' ? 'سارة' : 'علي', gender, stamps: Number(s.stamps_per_reward) - 3, cards_done: 1 }, s));
export function listMessages(limit = 30) {
  return getDb().prepare(
    "SELECT id, kind, body, segment, audience, delivered, at FROM messages WHERE kind IN ('broadcast','birthday','winback','nudge','gift','monthly','friday','ramadan','occasion','exam','pride','update','wake','wallet') AND audience > 0 ORDER BY id DESC LIMIT ?",
  ).all(limit);
}

export { CHARACTERS };

// ================= الإصدار 1.5: حسابات الموظفين، رقم الطلب، المراجعة، تعديل الحسابات =================
export const OCCUPATIONS = { student: 'طالب / طالبة', employee: 'موظف / موظفة', self: 'عمل حر', other: 'غير ذلك' };

export function cleanOccupation(s) {
  if (s == null || s === '') return null;
  if (!OCCUPATIONS[s]) throw new LoyaltyError('bad_occupation', 'اختار الشغل من القائمة');
  return s;
}
// حساب الانستا (اختياري): نقبل @name أو الرابط، ونرجّع الاسم بدون @
export function cleanInstagram(s) {
  const t = String(s ?? '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  if (!t) return null;
  if (!/^[A-Za-z0-9._]{1,30}$/.test(t)) throw new LoyaltyError('bad_instagram', 'حساب الانستا مو صحيح. اكتبه مثل: chaienjoy_mosul');
  return t.toLowerCase();
}
// الزبون يكمّل معلوماته (مهنة، انستا). المهنة تحدد إذا يوصله عروض الطلاب
export function setExtras(card, { occupation, instagram } = {}) {
  const db = getDb();
  const occ = occupation === undefined ? undefined : cleanOccupation(occupation);
  const ig = instagram === undefined ? undefined : cleanInstagram(instagram);
  if (occ !== undefined) db.prepare('UPDATE cards SET occupation = ?, profile_at = ? WHERE id = ?').run(occ, nowIso(), card.id);
  if (ig !== undefined) db.prepare('UPDATE cards SET instagram = ? WHERE id = ?').run(ig, card.id);
  touch(card.id);
  return getCardById(card.id);
}
// شنو ناقص من معلومات الزبون (للزبائن القدماء): تظهر لهم ملاحظة يكملونها
export function profileMissing(card) {
  const m = [];
  if (!card.occupation) m.push('occupation');
  if (!card.birthday) m.push('birthday');
  return m;
}

// سجل العمليات الحساسة (حذف، تعديل، هدايا يدوية)
export function audit(actor, action, card, detail = '') {
  getDb().prepare('INSERT INTO audit (at, actor, action, card_code, detail) VALUES (?, ?, ?, ?, ?)')
    .run(nowIso(), String(actor || ''), action, card?.code || null, String(detail || '').slice(0, 300));
}
export const auditList = (limit = 100) => getDb().prepare('SELECT id, at, actor, action, card_code AS code, detail FROM audit ORDER BY id DESC LIMIT ?')
  .all(Math.min(Math.max(Number(limit) || 100, 1), 500));

// ---------- كوب الموظف: خصم على كوب واحد باليوم، برقم الوصل ----------
export function staffCupState(card, settings = getSettings()) {
  if (!card.is_staff) return null;
  const perDay = Math.max(1, Number(settings.staff_cup_per_day) || 1);
  const discount = Math.min(100, Math.max(1, Number(settings.staff_cup_discount) || 50));
  const today = localParts().ymd;
  const rows = getDb().prepare("SELECT at FROM events WHERE card_id = ? AND type = 'staff_cup' AND at >= ?").all(card.id, daysAgoIso(2));
  const usedToday = rows.filter((r) => localParts(new Date(r.at)).ymd === today).length;
  return { discount, perDay, usedToday, available: usedToday < perDay };
}
export function useStaffCup(card, { staff = null } = {}) {
  const fresh = getCardById(card.id);
  mustBeOpen(card);
  if (!fresh?.is_staff) throw new LoyaltyError('not_staff', 'هذا الكارت مو كارت موظف', 403);
  const st = staffCupState(fresh);
  if (!st.available) throw new LoyaltyError('staff_cup_used', 'هذا الموظف سحب كوبه اليوم من قبل', 409);
  claimOrder('staff_cup');
  logEvent(fresh.id, 'staff_cup', 1, staff);
  touch(fresh.id);
  return { card: getCardById(fresh.id), discount: st.discount, receipt: actorNow().orderNo || null, at: nowIso() };
}
// صاحب المحل يحدد مين من المسجلين موظف
export function setStaffFlag(card, on, { by = 'owner' } = {}) {
  getDb().prepare('UPDATE cards SET is_staff = ?, staff_at = ? WHERE id = ?').run(on ? 1 : 0, on ? nowIso() : null, card.id);
  audit(by, on ? 'staff_on' : 'staff_off', card, card.name);
  touch(card.id);
  return getCardById(card.id);
}
export const staffCustomers = () => getDb().prepare('SELECT * FROM cards WHERE is_staff = 1 ORDER BY name').all()
  .map((c) => ({ code: c.code, name: c.name, avatar: avatarOf(c), phone: prettyPhone(c.phone), cup: staffCupState(c) }));

// ---------- تعديلات صاحب المحل على حساب زبون ----------
export function adminSetName(card, name, { by = 'owner' } = {}) {
  const n = cleanText(name, 40);
  if (!n || n.length < 2) throw new LoyaltyError('bad_name', 'الاسم قصير');
  getDb().prepare('UPDATE cards SET name = ? WHERE id = ?').run(n, card.id);
  logEvent(card.id, 'name', 1, by);
  audit(by, 'rename', card, `${card.name} → ${n}`);
  touch(card.id);
  return getCardById(card.id);
}
export function adminDeleteCard(card, { by = 'owner', reason = '' } = {}) {
  audit(by, 'delete', card, `${card.name} · ${String(card.phone || '').slice(-4)}${reason ? ` · ${cleanText(reason, 80)}` : ''}`);
  deleteCard(card);
}
// ختم هدية من صاحب المحل بدون رقم طلب (يتسجل بالمراجعة باسم الهدية)
export async function ownerGiftStamps(card, { count = 1, note = '', by = 'owner' } = {}) {
  const n = Math.trunc(Number(count));
  if (!(n >= 1 && n <= 10)) throw new LoyaltyError('bad_count', 'عدد الأختام من 1 إلى 10');
  const why = cleanText(note, 80);
  return withActor({ ...actorNow(), strict: false, orderNo: null, note: why ? `هدية: ${why}` : 'هدية من صاحب المحل' }, async () => {
    const { earned, rankUp } = applyStamps(card.id, n, 'bonus', 'gift');
    audit(by, 'gift_stamps', card, `${n}${why ? ` · ${why}` : ''}`);
    const updated = getCardById(card.id);
    const settings = getSettings();
    const f = updated.gender === 'f';
    const body = `🎁 ${firstName(updated.name)}، عائلة لولو ${f ? 'ضافتلچ' : 'ضافتلك'} ${stampsWord(n)} هدية${why ? ` (${why})` : ''}!`
      + (earned ? ` وصار ${f ? 'عندچ' : 'عندك'} ${rewardName(settings, updated.gender)} 🎉` : '');
    await sendToCard(updated, rankUp ? 'rankup' : 'gift', body, { setOffer: false });
    return { card: getCardById(card.id), earned, rankUp };
  });
}
// رسالة أو إشعار خاص لزبون واحد من صاحب المحل
export async function notifyOne(card, text, { whatsapp = false } = {}) {
  const body = cleanText(text, IDEA_MAX);
  if (!body) throw new LoyaltyError('empty', 'اكتب الرسالة أول');
  const fresh = getCardById(card.id);
  const rendered = renderText(body, textContext(fresh, getSettings()));
  const result = await sendToCard(fresh, 'direct', rendered, { setOffer: true, whatsapp: Boolean(whatsapp) });
  audit('owner', 'direct_message', fresh, rendered.slice(0, 120));
  return { card: getCardById(card.id), result };
}
// نقاط ستوري الانستا: صاحب المحل أو الكاشير يشوف الستوري ويمنح النقاط (مرة كل 3 أيام)
export const STORY_POINTS = 5;
export async function storyPoints(card, { staff = null } = {}) {
  mustBeOpen(card); mustBeAwake(card, 'وبعدها تنضاف النقاط');
  const settings = getSettings();
  if (!settings.points_enabled) throw new LoyaltyError('points_off', 'النقاط مطفية من الإعدادات');
  if (!card.instagram) throw new LoyaltyError('no_instagram', 'هذا الزبون ما ضاف حساب الانستا');
  // ستوري حلو واحترافي = 5 نقاط بس (ثابتة، حسب طلب صاحب المحل)
  const n = STORY_POINTS;
  if (getDb().prepare("SELECT 1 FROM events WHERE card_id = ? AND type = 'points' AND staff = 'story' AND at >= ?").get(card.id, daysAgoIso(3))) {
    throw new LoyaltyError('story_recent', 'هذا الزبون أخذ نقاط ستوري قبل أقل من 3 أيام', 409);
  }
  const why = '📸 ستوري على الانستا';
  const r = addPointsRaw(card.id, n, 'story', 'story', settings);
  const body = await announcePoints(card, { points: n, reason: 'story', ...r, gift: true, why }, settings);
  audit(staff || 'owner', 'story_points', card, `${n} · @${card.instagram}`);
  return { card: getCardById(card.id), ...r, body, points: n };
}

// ---------- سجل الأختام والأكواب المجانية (للمراجعة) ----------
const REVIEW_TYPES = {
  stamp: 'ختم', redeem: 'كوب مجاني', bday_used: 'هدية ميلاد', staff_cup: 'كوب موظف', prize: 'جائزة الدوري', bonus: 'ختم/كوب هدية', points: 'نقاط', fix_stamp: 'تصحيح أختام', fix_points: 'تصحيح نقاط', fix_cup: 'تصحيح كوب',
};
export function reviewList({ type = 'all', staffId = null, from = null, to = null, q = '', limit = 200, core = false } = {}) {
  const kinds = core ? ['stamp', 'redeem', 'staff_cup', 'bday_used'] : Object.keys(REVIEW_TYPES); // core: عمليات الكاشير فقط (بدون النقاط والهدايا)
  const where = [`e.type IN (${kinds.map(() => '?').join(',')})`];
  const args = [...kinds];
  if (REVIEW_TYPES[type]) { where.push('e.type = ?'); args.push(type); }
  if (Number(staffId) > 0) { where.push('e.staff_id = ?'); args.push(Number(staffId)); }
  if (from) { where.push('e.at >= ?'); args.push(`${String(from).slice(0, 10)}T00:00:00`); }
  if (to) { where.push('e.at <= ?'); args.push(`${String(to).slice(0, 10)}T23:59:59.999Z`); }
  const term = cleanOrderNo(q);
  if (String(q).trim() && term) { where.push('e.order_no LIKE ?'); args.push(`%${term}%`); }
  const lim = Math.min(Math.max(Number(limit) || 200, 1), 1000);
  const rows = getDb().prepare(`SELECT e.id, e.type, e.amount, e.staff, e.staff_id, e.order_no, e.note, e.at, c.code, c.name, c.gender, s.name AS staff_name
    FROM events e JOIN cards c ON c.id = e.card_id LEFT JOIN staff s ON s.id = e.staff_id
    WHERE ${where.join(' AND ')} ORDER BY e.id DESC LIMIT ?`).all(...args, lim);
  return rows.map((r) => ({
    id: r.id, type: r.type, typeName: REVIEW_TYPES[r.type], amount: r.amount, orderNo: r.order_no || null, note: r.note || null, at: r.at,
    by: r.staff_name || (r.staff === 'owner' ? 'صاحب المحل' : r.staff === 'gift' ? 'هدية' : r.staff === 'cashier' ? 'كاشير' : r.staff || '—'),
    byId: r.staff_id || null, code: r.code, name: r.name, gender: r.gender,
  }));
}
// ملخص لمسؤول المحل: كل موظف شنو سوّى اليوم وبآخر 7 أيام + ملاحظات (ختم بدون رقم طلب، أختام هواية بنفس الساعة)
export function teamSummary() {
  const db = getDb();
  const today = localParts().ymd;
  const rows = db.prepare(`SELECT e.type, e.at, e.staff_id, e.order_no, e.amount FROM events e
    WHERE e.type IN ('stamp','redeem','staff_cup','bday_used') AND e.at >= ?`).all(daysAgoIso(7));
  const names = new Map(db.prepare('SELECT id, name, role FROM staff').all().map((r) => [r.id, r]));
  const per = new Map();
  const bucket = (id) => { if (!per.has(id)) per.set(id, { id, name: names.get(id)?.name || (id ? 'محذوف' : 'بدون اسم'), role: names.get(id)?.role || null, today: { stamp: 0, redeem: 0, staff_cup: 0, bday_used: 0 }, week: { stamp: 0, redeem: 0, staff_cup: 0, bday_used: 0 }, noOrder: 0 }); return per.get(id); };
  for (const r of rows) {
    const b = bucket(r.staff_id || 0);
    b.week[r.type] += r.type === 'stamp' ? r.amount : 1;
    if (localParts(new Date(r.at)).ymd === today) b.today[r.type] += r.type === 'stamp' ? r.amount : 1;
    if (!r.order_no) b.noOrder++;
  }
  return [...per.values()].sort((a, b) => (b.week.stamp + b.week.redeem) - (a.week.stamp + a.week.redeem));
}

// ---------- رضا الزبون: سؤال كل فترة، والجواب يوصل لصاحب المحل ----------
export function surveyDue(card, settings = getSettings()) {
  if (!settings.survey_enabled) return false;
  if (card.total_stamps < 3 && card.visits < 2) return false; // بعده جديد، ما نزعجه
  const every = Math.max(7, Number(settings.survey_every_days) || 30);
  return !card.survey_at || Date.parse(card.survey_at) < Date.now() - every * 86400000;
}
export function skipSurvey(card) {
  getDb().prepare('UPDATE cards SET survey_at = ? WHERE id = ?').run(nowIso(), card.id);
  return getCardById(card.id);
}
export function submitSurvey(card, { rating, liked = '', suggestion = '' } = {}) {
  const fresh = getCardById(card.id);
  const r = Math.trunc(Number(rating));
  if (!(r >= 1 && r <= 5)) throw customerError(fresh.gender, 'bad_rating', '[اختار|اختاري] تقييم من 1 إلى 5 نجوم');
  const l = cleanMultiline(liked, 300);
  const sg = cleanMultiline(suggestion, 400);
  const db = getDb();
  db.prepare('INSERT INTO surveys (card_id, rating, liked, suggestion, at) VALUES (?, ?, ?, ?, ?)').run(card.id, r, l, sg, nowIso());
  db.prepare('UPDATE cards SET survey_at = ? WHERE id = ?').run(nowIso(), card.id);
  // يوصل لصاحب المحل مثل أي رسالة من زبون
  const body = `⭐ تقييم ${r}/5${l ? `\nعجبه: ${l}` : ''}${sg ? `\nيقترح: ${sg}` : ''}`;
  db.prepare("INSERT INTO feedback (card_id, kind, audience, body, status, at) VALUES (?, 'opinion', 'owner', ?, 'new', ?)").run(card.id, body, nowIso());
  touch(card.id);
  return { card: getCardById(card.id), body };
}
export function surveyStats() {
  const db = getDb();
  const all = db.prepare('SELECT COUNT(*) n, AVG(rating) avg FROM surveys').get();
  const last = db.prepare('SELECT s.rating, s.liked, s.suggestion, s.at, c.name, c.code FROM surveys s JOIN cards c ON c.id = s.card_id ORDER BY s.id DESC LIMIT 20').all();
  return { count: all.n, average: all.avg ? Math.round(all.avg * 10) / 10 : null, last };
}
