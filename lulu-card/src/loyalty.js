// منطق كارت الوفاء: التسجيل، الأختام، الكوب المجاني، الرتب، التصنيفات، الدعوات، السحوبات، والرسائل.
import crypto from 'node:crypto';
import { getDb, getSettings, nowIso, randomToken } from './db.js';
import { deliver } from './notify.js';
import { daysAgoIso, normalizeBirthday, localParts } from './time.js';
import {
  CHARACTERS, characterByKey, tierInfo, tiersFrom, activityStatus, STATUSES, progressLine, tierLine, stampMessage,
  textContext, renderText, normalizePhone, prettyPhone, waLink, firstName, cupsWord, rewardName, genderize, fillPerk,
} from './shared/program.js';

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

function logEvent(cardId, type, amount = 1, staff = null) {
  getDb().prepare('INSERT INTO events (card_id, type, amount, staff, at) VALUES (?, ?, ?, ?, ?)')
    .run(cardId, type, amount, staff, nowIso());
}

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
  if (a === 'styled' && card.styled_v) return { kind: 'styled', v: card.styled_v };
  if ((a === 'photo' || a === 'styled') && card.photo_v) return { kind: 'photo', v: card.photo_v };
  const key = a.startsWith('char:') && characterByKey(a.slice(5)) ? a.slice(5) : (card.gender === 'm' ? 'dad' : 'lulu');
  return { kind: 'char', key };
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
      tier: { key: t.key, name: t.name, emoji: t.emoji, zh: t.zh, color: t.color }, phone: c.phone,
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

// اللي يشوفه الزبون بصفحة الكارت
export function publicCard(card, settings = getSettings()) {
  const per = perOf(settings);
  const history = getDb().prepare(
    "SELECT type, amount, staff, at FROM events WHERE card_id = ? AND type IN ('stamp','redeem','bonus','reward','rankup') ORDER BY id DESC LIMIT 12",
  ).all(card.id);
  const status = statusOf(card);
  const board = settings.leaderboard_public
    ? leaderboard({ limit: 5 }).map((r) => ({ position: r.position, firstName: r.firstName || 'صديق لولو', avatar: r.avatar.kind === 'char' ? r.avatar : { kind: 'initial' }, tier: r.tier, cardsDone: r.cardsDone, me: r.code === card.code }))
    : [];
  return {
    code: card.code,
    name: card.name,
    gender: card.gender,
    phone: prettyPhone(card.phone),
    birthday: card.birthday,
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
    tiers: tiersFrom(settings).map((t) => ({ key: t.key, name: card.gender === 'f' ? t.f : t.m, zh: t.zh, emoji: t.emoji, color: t.color, min: t.min,
      perks: t.perks.map((p) => fillPerk(p, per, card.gender)) })),
    status: { key: status, ...STATUSES[status] },
    rank: rankOf(card),
    leaderboard: board,
    cardsDone: card.cards_done,
    totalStamps: card.total_stamps,
    totalRedeemed: card.total_redeemed,
    visits: card.visits,
    offer: card.offer_text ? { text: card.offer_text, at: card.offer_at } : null,
    referralEnabled: Boolean(settings.referral_enabled),
    createdAt: card.created_at,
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
    tier: { key: t.key, name: t.name, emoji: t.emoji, zh: t.zh, color: t.color, perks: t.perks, next: t.next, cupsLeft: t.cupsLeft },
    status: { key: status, ...STATUSES[status] },
    cardsDone: card.cards_done,
    totalStamps: card.total_stamps,
    visits: card.visits,
    lastVisitAt: card.last_visit_at,
    lastStampAt: last?.at || null,
    offer: card.offer_text ? { text: card.offer_text, at: card.offer_at } : null,
    birthdayToday: card.birthday === md,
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

export function createCard({ name, birthday, phone, gender, avatar, ref, consent } = {}) {
  const v = validateJoin({ name, phone, gender, consent });
  const db = getDb();
  const id = crypto.randomUUID();
  const now = nowIso();
  const referrer = ref ? getCardByCode(ref) : null;
  const av = cleanAvatar(avatar) || `char:${v.gender === 'm' ? 'dad' : 'lulu'}`;
  db.prepare(`INSERT INTO cards (id, code, token, name, birthday, phone, gender, avatar, referred_by, consent_at, created_at, updated_ms)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, newCode(), randomToken(18), v.name, normalizeBirthday(birthday), v.phone, v.gender, av, referrer?.id || null, now, now, Date.now());
  logEvent(id, 'join', 1);
  return getCardById(id);
}

export function updateProfile(card, { name, birthday, phone, gender, avatar }) {
  const db = getDb();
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
    db.prepare('UPDATE cards SET birthday = ? WHERE id = ?').run(b, card.id);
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
  for (const t of ['events', 'card_messages', 'push_subs', 'apple_regs', 'google_objects']) db.prepare(`DELETE FROM ${t} WHERE card_id = ?`).run(card.id);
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
      db.prepare('UPDATE cards SET rewards = rewards + 1 WHERE id = ?').run(cardId);
      logEvent(cardId, 'bonus', 1, 'rankup');
      rankUp = { ...after, gift: true };
    }
  }
  return { earned, rankUp };
}

export async function addStamps(card, { count = 1, staff = null, force = false } = {}) {
  const n = Math.trunc(Number(count));
  if (!(n >= 1 && n <= 10)) throw new LoyaltyError('bad_count', 'عدد الأختام لازم يكون من 1 إلى 10');
  const db = getDb();
  const last = db.prepare("SELECT at FROM events WHERE card_id = ? AND type = 'stamp' ORDER BY id DESC LIMIT 1").get(card.id);
  if (last && !force) {
    const secs = Math.round((Date.now() - Date.parse(last.at)) / 1000);
    if (secs < RECENT_STAMP_SECONDS) {
      throw new LoyaltyError('recent_stamp', `انضاف ختم لهذا الكارت قبل ${secs} ثانية. متأكد تريد تضيف مرة ثانية؟`, 409, { seconds: secs });
    }
  }
  const firstEver = card.total_stamps === 0;
  const { earned, rankUp } = applyStamps(card.id, n, 'stamp', staff);
  db.prepare('UPDATE cards SET visits = visits + 1, last_visit_at = ? WHERE id = ?').run(nowIso(), card.id);

  const settings = getSettings();
  const updated = getCardById(card.id);
  const body = stampMessage({
    name: updated.name, gender: updated.gender, left: perOf(settings) - updated.stamps, reward: rewardName(settings, updated.gender),
    earned, rankUp, rankGift: Boolean(rankUp?.gift),
  });
  const kind = rankUp ? 'rankup' : earned ? 'reward' : 'stamp';
  const delivery = await sendToCard(updated, kind, body, { setOffer: false });

  // هدية الدعوة: أول ختم للصديق = ختم هدية للي دعاه
  let referral = null;
  if (firstEver && updated.referred_by && !updated.referral_paid && settings.referral_enabled) {
    db.prepare('UPDATE cards SET referral_paid = 1 WHERE id = ?').run(updated.id);
    const referrer = getCardById(updated.referred_by);
    if (referrer) {
      const r1 = applyStamps(referrer.id, 1, 'bonus', 'referral');
      const r = getCardById(referrer.id);
      const rf = r.gender === 'f';
      // "صديقك/صديقتك/صديقچ/صديقتچ": جنس الصديق + جنس صاحب الكارت
      const fr = `${updated.gender === 'f' ? 'صديقت' : 'صديق'}${rf ? 'چ' : 'ك'}`;
      const who = updated.name ? `${fr} ${firstName(updated.name)}` : fr;
      const visited = updated.gender === 'f' ? 'زارتنا' : 'زارنا';
      const rBody = r1.rankUp
        ? stampMessage({ name: r.name, gender: r.gender, reward: rewardName(settings, r.gender), rankUp: r1.rankUp, rankGift: Boolean(r1.rankUp.gift) })
        : r1.earned
          ? `${who} ${visited} لأول مرة 💛 وصار ${rf ? 'عندچ' : 'عندك'} ${rewardName(settings, r.gender)}!`
          : `${who} ${visited} لأول مرة 💛 عائلة لولو ${rf ? 'ضافتلچ' : 'ضافتلك'} ختم هدية`;
      await sendToCard(r, 'referral', rBody, { setOffer: false });
      referral = { referrerCode: r.code };
    }
  }
  return { card: getCardById(card.id), earned, rankUp, delivery, referral };
}

export async function redeem(card, { staff = null } = {}) {
  if (card.rewards < 1) throw new LoyaltyError('no_reward', 'ما عنده كوب مجاني حالياً');
  getDb().prepare('UPDATE cards SET rewards = rewards - 1, total_redeemed = total_redeemed + 1, updated_ms = ? WHERE id = ?')
    .run(Date.now(), card.id);
  logEvent(card.id, 'redeem', 1, staff);
  const updated = getCardById(card.id);
  const body = updated.gender === 'f' ? 'بالعافية 💛 استمتعي بكوبچ المجاني من عائلة لولو' : 'بالعافية 💛 استمتع بكوبك المجاني من عائلة لولو';
  await sendToCard(updated, 'redeem', body, { setOffer: false, notify: false });
  return { card: updated };
}

// هدية من صاحب المحل (تعويض، مسابقة، سحب)
export async function giftReward(card, { staff = null, note = null } = {}) {
  getDb().prepare('UPDATE cards SET rewards = rewards + 1, updated_ms = ? WHERE id = ?').run(Date.now(), card.id);
  logEvent(card.id, 'bonus', 1, staff || 'gift');
  const settings = getSettings();
  const fresh = getCardById(card.id);
  const body = renderText(cleanText(note, 160) || `{name}، عائلة لولو [حاطتلك|حاطتلچ] {reward} هدية 🎁`, textContext(fresh, settings));
  await sendToCard(fresh, 'gift', body, { setOffer: true });
  return { card: getCardById(card.id) };
}

// ---------- الرسائل ----------
// يرسل رسالة لكارت واحد: يحفظها، يحدّث كارت Apple، ويدز إشعار ويب.
// notify=false: يتحدث كارت Apple بصمت (بدون إشعار) وما ينرسل إشعار ويب.
export async function sendToCard(card, kind, body, { setOffer = true, messageId = null, notify = true } = {}) {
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
  const result = await deliver(getCardById(card.id), { title: settings.program_name, body, kind }, { web: notify });
  if (!messageId && (result.web || result.apple || result.google)) db.prepare('UPDATE messages SET delivered = 1 WHERE id = ?').run(mid);
  return result;
}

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
  'tier:bud': '🌱 برعم', 'tier:leaf': '🍃 ورقة', 'tier:jade': '💚 يشم', 'tier:gold': '🌟 ذهبي/ة', 'tier:emperor': '👑 إمبراطور/ة الشاي',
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
    default:
      if (seg.startsWith('tier:')) return cards.filter((c) => c.tierKey === seg.slice(5));
      return cards.filter((c) => c.statusKey === seg);
  }
}

export const segmentCount = (segment = 'all') => segmentCards(segment).length;

export function segmentCounts() {
  return Object.fromEntries(Object.keys(SEGMENTS).map((k) => [k, segmentCount(k)]));
}

// رسالة جماعية: النص يقبل {name} {left} {reward} {tier} {next} و [مذكر|مؤنث] ويتخصص لكل زبون
export async function broadcast(text, segment = 'all', kind = 'broadcast') {
  const body = cleanText(text, 200);
  if (!body) throw new LoyaltyError('empty', 'اكتب نص العرض أول');
  const seg = SEGMENTS[segment] ? segment : 'all';
  const cards = segmentCards(seg);
  const db = getDb();
  const mid = Number(db.prepare('INSERT INTO messages (kind, body, segment, audience, at) VALUES (?, ?, ?, ?, ?)')
    .run(kind, body, seg, cards.length, nowIso()).lastInsertRowid);
  const settings = getSettings();
  let delivered = 0;
  const BATCH = 25;
  for (let i = 0; i < cards.length; i += BATCH) {
    const results = await Promise.allSettled(
      cards.slice(i, i + BATCH).map((c) => sendToCard(c, kind, renderText(body, textContext(c, settings)), { setOffer: true, messageId: mid })),
    );
    for (const r of results) if (r.status === 'fulfilled' && (r.value.web || r.value.apple || r.value.google)) delivered++;
  }
  db.prepare('UPDATE messages SET delivered = ? WHERE id = ?').run(delivered, mid);
  return { id: mid, audience: cards.length, delivered };
}

// روابط واتساب جاهزة لتصنيف معيّن (صاحب المحل يدوسها وحدة وحدة، أو يصدّر الأرقام)
export function whatsappList(segment = 'all', text = '') {
  const settings = getSettings();
  const t = cleanText(text, 600) || '';
  return segmentCards(segment).filter((c) => c.phone).map((c) => {
    const msg = t ? renderText(t, textContext(c, settings)) : '';
    return { code: c.code, name: c.name, phone: prettyPhone(c.phone), status: c.statusKey, tier: c.tierKey, link: waLink(c.phone, msg) };
  });
}

// رابط الكارت على الواتساب (الكاشير يرسله لزبون مسح الكارت أو بدّل موبايله)
export function cardLinkMessage(card, baseUrl) {
  const f = card.gender === 'f';
  const text = `أهلاً ${firstName(card.name) || ''} 💛 هذا رابط ${getSettings().program_name} مالت${f ? 'چ' : 'ك'} من CHA i ENJOY: ${baseUrl}/c/${card.token}`;
  return waLink(card.phone, text.replace(/\s+/g, ' '));
}

// ---------- السحوبات والمسابقات ----------
export async function runDraw({ segment = 'month_visitors', winners = 1, gift = false, title = '', note = '' } = {}) {
  const seg = SEGMENTS[segment] ? segment : 'month_visitors';
  const n = Math.trunc(Number(winners));
  if (!(n >= 1 && n <= 50)) throw new LoyaltyError('bad_winners', 'عدد الفائزين لازم يكون من 1 إلى 50');
  const pool = segmentCards(seg);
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
    for (const c of picked) await giftReward(c, { staff: `draw:${id}`, note: msg });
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
    withGoogle: one('SELECT COUNT(*) n FROM google_objects').n,
    withPush: one('SELECT COUNT(DISTINCT card_id) n FROM push_subs').n,
    withPhone: one('SELECT COUNT(*) n FROM cards WHERE phone IS NOT NULL').n,
    inactive: cards.filter((c) => c.statusKey === 'away').length,
    per: perOf(settings),
    tiers: tiersFrom(settings).map((t) => ({ key: t.key, name: t.m, nameF: t.f, emoji: t.emoji, zh: t.zh, color: t.color, min: t.min, n: count(t.key, 'tierKey') })),
    statuses: Object.entries(STATUSES).map(([key, s]) => ({ key, ...s, n: count(key, 'statusKey') })),
    daily,
  };
}

export function listCustomers({ q = '', limit = 50, all = false, segment = 'all', sort = 'recent' } = {}) {
  const db = getDb();
  const lim = all ? Infinity : Math.min(Math.max(Number(limit) || 50, 1), 500);
  const term = String(q).trim();
  let rows = segmentCards(segment);
  if (term) {
    const code = normalizeCode(term);
    const digits = term.replace(/\D/g, '');
    const phoneTail = digits.length >= 4 ? digits.replace(/^0/, '') : '';
    rows = rows.filter((c) => (c.name || '').includes(term) || (phoneTail && (c.phone || '').includes(phoneTail)) || (code && c.code.includes(code)));
  }
  const by = {
    recent: (a, b) => (b.last_visit_at || b.created_at).localeCompare(a.last_visit_at || a.created_at),
    top: (a, b) => b.cards_done - a.cards_done || b.total_stamps - a.total_stamps,
    away: (a, b) => (a.last_visit_at || a.created_at).localeCompare(b.last_visit_at || b.created_at),
  }[sort] || ((a, b) => 0);
  rows.sort(by);
  const wallet = new Set(db.prepare('SELECT DISTINCT card_id FROM apple_regs UNION SELECT card_id FROM google_objects').all().map((r) => r.card_id));
  const push = new Set(db.prepare('SELECT DISTINCT card_id FROM push_subs').all().map((r) => r.card_id));
  return rows.slice(0, lim).map((c) => ({
    code: c.code, name: c.name, gender: c.gender, birthday: c.birthday, phone: prettyPhone(c.phone), phoneIntl: c.phone,
    avatar: avatarOf(c), stamps: c.stamps, rewards: c.rewards, cardsDone: c.cards_done, totalStamps: c.total_stamps,
    visits: c.visits, visits30: c.visits30, lastVisitAt: c.last_visit_at, createdAt: c.created_at, totalRedeemed: c.total_redeemed,
    tier: c.tierKey, status: c.statusKey, wallet: wallet.has(c.id), push: push.has(c.id),
  }));
}

export function listMessages(limit = 30) {
  return getDb().prepare(
    "SELECT id, kind, body, segment, audience, delivered, at FROM messages WHERE kind IN ('broadcast','birthday','winback','nudge','gift','monthly') AND audience > 0 ORDER BY id DESC LIMIT ?",
  ).all(limit);
}

export { CHARACTERS };
