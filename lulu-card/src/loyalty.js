// منطق كارت لولو: التسجيل، الأختام، المشروب المجاني، الدعوات، والرسائل.
import crypto from 'node:crypto';
import { getDb, getSettings, nowIso, randomToken } from './db.js';
import { deliver } from './notify.js';
import { daysAgoIso, normalizeBirthday, localParts } from './time.js';

const CODE_ALPHABET = 'ACDEFHJKMNPRTUVWXY34679'; // بدون حروف تتشابه (O/0، I/1، B/8...)
const RECENT_STAMP_SECONDS = 45;

export class LoyaltyError extends Error {
  constructor(code, message, status = 400, extra = {}) {
    super(message); this.code = code; this.status = status; Object.assign(this, extra);
  }
}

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

function cleanText(s, max) {
  if (s == null) return null;
  const t = String(s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
}

function cleanPhone(s) {
  if (!s) return null;
  const digits = String(s).replace(/[^\d+]/g, '');
  return /^\+?\d{8,15}$/.test(digits) ? digits : null;
}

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

// اللي يشوفه الزبون بصفحة الكارت
export function publicCard(card, settings = getSettings()) {
  const per = Number(settings.stamps_per_reward);
  const history = getDb().prepare(
    "SELECT type, amount, at FROM events WHERE card_id = ? AND type IN ('stamp','redeem','bonus','reward') ORDER BY id DESC LIMIT 12",
  ).all(card.id);
  return {
    code: card.code,
    name: card.name,
    birthday: card.birthday,
    stamps: card.stamps,
    rewards: card.rewards,
    perReward: per,
    left: per - card.stamps,
    rewardName: settings.reward_name,
    programName: settings.program_name,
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
  return {
    code: card.code,
    name: card.name,
    stamps: card.stamps,
    rewards: card.rewards,
    perReward: Number(settings.stamps_per_reward),
    rewardName: settings.reward_name,
    visits: card.visits,
    lastVisitAt: card.last_visit_at,
    lastStampAt: last?.at || null,
    offer: card.offer_text ? { text: card.offer_text, at: card.offer_at } : null,
    birthdayToday: card.birthday === md,
    createdAt: card.created_at,
  };
}

// ---------- التسجيل ----------
export function createCard({ name, birthday, phone, ref } = {}) {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = nowIso();
  const referrer = ref ? getCardByCode(ref) : null;
  const card = {
    id,
    code: newCode(),
    token: randomToken(18),
    name: cleanText(name, 40),
    birthday: normalizeBirthday(birthday),
    phone: cleanPhone(phone),
    referred_by: referrer?.id || null,
  };
  db.prepare(`INSERT INTO cards (id, code, token, name, birthday, phone, referred_by, created_at, updated_ms)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(card.id, card.code, card.token, card.name, card.birthday, card.phone, card.referred_by, now, Date.now());
  logEvent(id, 'join', 1);
  return getCardById(id);
}

export function updateProfile(card, { name, birthday, phone }) {
  const db = getDb();
  if (name !== undefined) db.prepare('UPDATE cards SET name = ? WHERE id = ?').run(cleanText(name, 40), card.id);
  if (phone !== undefined) db.prepare('UPDATE cards SET phone = ? WHERE id = ?').run(cleanPhone(phone), card.id);
  if (birthday !== undefined) {
    // تاريخ الميلاد ينحط مرة وحدة بس (حتى ما تتكرر هدية الميلاد)
    if (card.birthday) throw new LoyaltyError('birthday_locked', 'تاريخ الميلاد محفوظ، ما يتغير من هنا. كلم الكاشير إذا بيه غلط.');
    const b = normalizeBirthday(birthday);
    if (!b) throw new LoyaltyError('bad_birthday', 'تاريخ الميلاد مو صحيح');
    db.prepare('UPDATE cards SET birthday = ? WHERE id = ?').run(b, card.id);
  }
  touch(card.id);
  return getCardById(card.id);
}

export function deleteCard(card) {
  const db = getDb();
  for (const t of ['events', 'card_messages', 'push_subs', 'apple_regs']) db.prepare(`DELETE FROM ${t} WHERE card_id = ?`).run(card.id);
  db.prepare('DELETE FROM cards WHERE id = ?').run(card.id);
}

// ---------- الأختام ----------
// يضيف أختام، وكل ما يكمل العدد يتحول لمشروب مجاني
function applyStamps(cardId, count, type, staff) {
  const db = getDb();
  const per = Number(getSettings().stamps_per_reward);
  const c = getCardById(cardId);
  let stamps = c.stamps + count;
  let earned = 0;
  while (stamps >= per) { stamps -= per; earned++; }
  db.prepare('UPDATE cards SET stamps = ?, rewards = rewards + ?, total_stamps = total_stamps + ?, updated_ms = ? WHERE id = ?')
    .run(stamps, earned, count, Date.now(), cardId);
  logEvent(cardId, type, count, staff);
  if (earned) logEvent(cardId, 'reward', earned, staff);
  return earned;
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
  const earned = applyStamps(card.id, n, 'stamp', staff);
  db.prepare('UPDATE cards SET visits = visits + 1, last_visit_at = ? WHERE id = ?').run(nowIso(), card.id);

  const settings = getSettings();
  const updated = getCardById(card.id);
  const left = Number(settings.stamps_per_reward) - updated.stamps;
  const body = earned
    ? `مبروك 🎉 ${settings.reward_name} جاهز! ورّي الكارت للكاشير وخذه`
    : `ختم جديد ☕ باقي ${left} على ${settings.reward_name}`;
  const delivery = await sendToCard(updated, earned ? 'reward' : 'stamp', body, { setOffer: false });

  // هدية الدعوة: أول ختم للصديق = ختم هدية للي دعاه
  let referral = null;
  if (firstEver && updated.referred_by && !updated.referral_paid && settings.referral_enabled) {
    db.prepare('UPDATE cards SET referral_paid = 1 WHERE id = ?').run(updated.id);
    const referrer = getCardById(updated.referred_by);
    if (referrer) {
      const rEarned = applyStamps(referrer.id, 1, 'bonus', 'referral');
      const who = updated.name ? `صديقك ${updated.name}` : 'صديقك';
      const r = getCardById(referrer.id);
      const rBody = rEarned
        ? `${who} زارنا لأول مرة 💛 وصار عندك ${settings.reward_name}!`
        : `${who} زارنا لأول مرة 💛 لولو ضافتلك ختم هدية`;
      await sendToCard(r, 'referral', rBody, { setOffer: false });
      referral = { referrerCode: r.code };
    }
  }
  return { card: getCardById(card.id), earned, delivery, referral };
}

export async function redeem(card, { staff = null } = {}) {
  if (card.rewards < 1) throw new LoyaltyError('no_reward', 'ما عنده مشروب مجاني حالياً');
  getDb().prepare('UPDATE cards SET rewards = rewards - 1, total_redeemed = total_redeemed + 1, updated_ms = ? WHERE id = ?')
    .run(Date.now(), card.id);
  logEvent(card.id, 'redeem', 1, staff);
  const updated = getCardById(card.id);
  await sendToCard(updated, 'redeem', 'بالعافية 💛 استمتع بمشروبك المجاني من لولو', { setOffer: false, notify: false });
  return { card: updated };
}

// هدية من صاحب المحل (مثلاً تعويض أو مسابقة)
export async function giftReward(card, { staff = null, note = null } = {}) {
  getDb().prepare('UPDATE cards SET rewards = rewards + 1, updated_ms = ? WHERE id = ?').run(Date.now(), card.id);
  logEvent(card.id, 'bonus', 1, staff || 'gift');
  const settings = getSettings();
  const body = cleanText(note, 160) || `لولو حاطتلك ${settings.reward_name} هدية 🎁`;
  await sendToCard(getCardById(card.id), 'gift', body, { setOffer: true });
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
  if (!messageId && (result.web || result.apple)) db.prepare('UPDATE messages SET delivered = 1 WHERE id = ?').run(mid);
  return result;
}

const SEGMENTS = {
  all: ['1 = 1', () => []],
  active: ['last_visit_at >= ?', () => [daysAgoIso(30)]],
  inactive: ['(last_visit_at IS NULL OR last_visit_at < ?)', () => [daysAgoIso(30)]],
  rewards: ['rewards > 0', () => []],
};

export function segmentCount(segment = 'all') {
  const [where, args] = SEGMENTS[segment] || SEGMENTS.all;
  return getDb().prepare(`SELECT COUNT(*) n FROM cards WHERE ${where}`).get(...args()).n;
}

export async function broadcast(text, segment = 'all', kind = 'broadcast') {
  const body = cleanText(text, 160);
  if (!body) throw new LoyaltyError('empty', 'اكتب نص العرض أول');
  const seg = SEGMENTS[segment] ? segment : 'all';
  const [where, args] = SEGMENTS[seg];
  const db = getDb();
  const cards = db.prepare(`SELECT * FROM cards WHERE ${where}`).all(...args());
  const mid = Number(db.prepare('INSERT INTO messages (kind, body, segment, audience, at) VALUES (?, ?, ?, ?, ?)')
    .run(kind, body, seg, cards.length, nowIso()).lastInsertRowid);
  let delivered = 0;
  const BATCH = 25;
  for (let i = 0; i < cards.length; i += BATCH) {
    const results = await Promise.allSettled(
      cards.slice(i, i + BATCH).map((c) => sendToCard(c, kind, body, { setOffer: true, messageId: mid })),
    );
    for (const r of results) if (r.status === 'fulfilled' && (r.value.web || r.value.apple)) delivered++;
  }
  db.prepare('UPDATE messages SET delivered = ? WHERE id = ?').run(delivered, mid);
  return { id: mid, audience: cards.length, delivered };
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
  return {
    customers: total,
    newThisWeek: one('SELECT COUNT(*) n FROM cards WHERE created_at >= ?', week).n,
    visitsThisWeek: one("SELECT COUNT(*) n FROM events WHERE type = 'stamp' AND at >= ?", week).n,
    redeemedThisWeek: one("SELECT COALESCE(SUM(amount),0) n FROM events WHERE type = 'redeem' AND at >= ?", week).n,
    redeemedTotal: one("SELECT COALESCE(SUM(amount),0) n FROM events WHERE type = 'redeem'").n,
    rewardsWaiting: one('SELECT COALESCE(SUM(rewards),0) n FROM cards').n,
    returningRate: visited ? Math.round((returning / visited) * 100) : 0,
    withWallet: one('SELECT COUNT(DISTINCT card_id) n FROM apple_regs').n,
    withPush: one('SELECT COUNT(DISTINCT card_id) n FROM push_subs').n,
    inactive: segmentCount('inactive'),
    daily,
  };
}

export function listCustomers({ q = '', limit = 50, all = false } = {}) {
  const db = getDb();
  const lim = all ? -1 : Math.min(Math.max(Number(limit) || 50, 1), 500);
  const term = String(q).trim();
  const code = normalizeCode(term);
  const like = `%${term}%`;
  const rows = term
    ? db.prepare(`SELECT * FROM cards WHERE name LIKE ? OR phone LIKE ? ${code ? 'OR code LIKE ?' : ''}
                  ORDER BY COALESCE(last_visit_at, created_at) DESC LIMIT ?`)
      .all(...[like, like, ...(code ? [`%${code}%`] : []), lim])
    : db.prepare('SELECT * FROM cards ORDER BY COALESCE(last_visit_at, created_at) DESC LIMIT ?').all(lim);
  const wallet = new Set(db.prepare('SELECT DISTINCT card_id FROM apple_regs').all().map((r) => r.card_id));
  const push = new Set(db.prepare('SELECT DISTINCT card_id FROM push_subs').all().map((r) => r.card_id));
  return rows.map((c) => ({
    code: c.code, name: c.name, birthday: c.birthday, phone: c.phone, stamps: c.stamps, rewards: c.rewards,
    visits: c.visits, lastVisitAt: c.last_visit_at, createdAt: c.created_at, totalRedeemed: c.total_redeemed,
    wallet: wallet.has(c.id), push: push.has(c.id),
  }));
}

export function listMessages(limit = 30) {
  return getDb().prepare(
    "SELECT id, kind, body, segment, audience, delivered, at FROM messages WHERE kind IN ('broadcast','birthday','winback','gift') AND audience > 0 ORDER BY id DESC LIMIT ?",
  ).all(limit);
}
