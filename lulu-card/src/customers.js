// تحكم المالك بكل زبون: ملفه الكامل، رابط كارته، تعديل معلوماته، التصحيح، الإيقاف المؤقت، ورسائله.
// كل عملية هنا للمالك بس، وتنكتب بالسجل.
import { config } from './config.js';
import { getDb, nowIso } from './db.js';
import * as L from './loyalty.js';
import { normalizeBirthday } from './time.js';
import { birthYearOf, prettyPhone } from './shared/program.js';
import { historyRows, linkWhatsApp, checkFix, fixNotice } from './shared/customer-file.js';

const set = (card, cols) => {
  const keys = Object.keys(cols);
  getDb().prepare(`UPDATE cards SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_ms = ? WHERE id = ?`).run(...Object.values(cols), Date.now(), card.id);
  return L.getCardById(card.id);
};

// رابط الكارت على الدومين الرسمي. يفتح الكارت كامل، فما يطلع إلا للمالك وصاحب الكارت
export const cardLink = (card) => `${config.baseUrl}/c/${card.token}`;
export function logLink(card, how) {
  const word = { copy: 'نسخ', whatsapp: 'واتساب', qr: 'كود QR' }[how];
  if (word) L.audit('owner', 'card_link', card, word);
}

export function customerFile(card) {
  const db = getDb(); const id = card.id;
  const events = db.prepare(`SELECT e.*, s.name AS staff_name FROM events e LEFT JOIN staff s ON s.id = e.staff_id WHERE e.card_id = ? ORDER BY e.id DESC LIMIT 80`).all(id);
  const messages = db.prepare(`SELECT m.kind, m.at, x.body, x.segment FROM card_messages m LEFT JOIN messages x ON x.id = m.message_id WHERE m.card_id = ? ORDER BY m.rowid DESC LIMIT 40`).all(id)
    .map((m) => ({ ...m, body: m.segment === 'auto' ? null : m.body })); // الرسائل الجماعية: بالسجل عنوان مو نص الزبون
  const url = cardLink(card);
  return {
    hasPhoto: Boolean(card.photo_v), birthday: card.birthday, birthYear: card.birth_year || null, createdAt: card.created_at, phoneLocal: prettyPhone(card.phone),
    link: url, whatsappLink: linkWhatsApp(card, url),
    totals: { redeemed: card.total_redeemed, points: card.total_points },
    reach: {
      devices: db.prepare('SELECT COUNT(*) n FROM push_subs WHERE card_id = ?').get(id).n, notify: Boolean(card.notify_ok && !card.notify_off), location: Boolean(card.location_ok && !card.location_off), offSince: card.notify_off || card.location_off || null,
      apple: Boolean(db.prepare('SELECT 1 FROM apple_regs WHERE card_id = ?').get(id)), google: Boolean(db.prepare('SELECT 1 FROM google_objects WHERE card_id = ? AND saved_at IS NOT NULL').get(id)),
    },
    // 0 = شغّالة، 1 = الزبون وقّفها (ما نرجعها بدون موافقته)، 2 = المالك وقّفها
    mute: { greetings: card.greet_off, whatsapp: card.wa_opt_out }, permsFree: Boolean(card.perms_free),
    paused: card.paused_at ? { at: card.paused_at, why: card.paused_why || '' } : null,
    history: historyRows(events, messages, card),
  };
}

// تعديل المعلومات: بس اللي تغيّر ينحفظ وينكتب بالسجل
export function editCustomer(card, body = {}) {
  let c = card; const log = (what, from, to) => L.audit('owner', 'edit_customer', c, `${what}: ${from || '—'} → ${to || '—'}`);
  if (body.phone !== undefined && String(body.phone).trim() !== prettyPhone(c.phone)) {
    const was = c.phone; c = L.updateProfile(c, { phone: body.phone }); if (c.phone !== was) log('الرقم (آخر 4)', String(was || '').slice(-4), String(c.phone).slice(-4));
  }
  if (body.gender !== undefined && body.gender !== c.gender) { c = L.updateProfile(c, { gender: body.gender }); log('الجنس', '', c.gender === 'f' ? 'بنت' : 'ولد'); }
  if (body.birthday !== undefined) {
    const raw = String(body.birthday || '').trim(); const now = c.birthday ? (c.birth_year ? `${c.birth_year}-${c.birthday}` : c.birthday) : '';
    if (raw !== now) {
      const b = raw ? normalizeBirthday(raw) : null; if (raw && !b) throw new L.LoyaltyError('bad_birthday', 'تاريخ الميلاد مو صحيح');
      c = set(c, { birthday: b, birth_year: raw ? birthYearOf(raw) : null }); log('الميلاد', now, raw);
    }
  }
  if (body.name !== undefined && String(body.name).trim() !== (c.name || '')) c = L.adminSetName(c, body.name);
  if (body.occupation !== undefined || body.instagram !== undefined) c = L.setExtras(c, { occupation: body.occupation, instagram: body.instagram });
  if (body.isStaff !== undefined && Boolean(body.isStaff) !== Boolean(c.is_staff)) c = L.setStaffFlag(c, Boolean(body.isStaff));
  // الرسائل: المالك يوقفها ويرجعها، بس اللي وقّفه الزبون بنفسه ما نرجعه عليه
  for (const [key, col, word] of [['greetings', 'greet_off', 'التهاني'], ['whatsapp', 'wa_opt_out', 'الواتساب']]) {
    if (body[key] === undefined) continue; const on = Boolean(body[key]); const cur = c[col];
    if (on === !cur) continue;
    if (on && cur === 1) throw new L.LoyaltyError('customer_choice', `الزبون وقّف ${word} بنفسه، وبس هو يكدر يرجعها`, 409);
    c = set(c, { [col]: on ? 0 : 2 }); L.audit('owner', on ? 'unmute' : 'mute', c, word);
  }
  return c;
}

// بعض الموبايلات ما تقبل الإشعارات أو الموقع: المالك يفتح الحساب لهذا الزبون بدون الشرط
export function waivePerms(card, on) {
  if (Boolean(card.perms_free) === Boolean(on)) return card;
  const c = set(card, { perms_free: on ? 1 : 0 }); L.audit('owner', on ? 'perms_waived' : 'perms_required', c, c.name); return c;
}

export function pauseCard(card, on, why = '') {
  if (Boolean(card.paused_at) === Boolean(on)) return card;
  const reason = L.cleanText(why, 80);
  if (on && (!reason || reason.length < 3)) throw new L.LoyaltyError('why', 'اكتبوا سبب الإيقاف، حتى يبقى بالسجل');
  const c = set(card, { paused_at: on ? nowIso() : null, paused_why: on ? reason : null });
  L.audit('owner', on ? 'paused' : 'resumed', c, on ? reason : c.name); return c;
}

// تصحيح غلط: سحب أختام أو نقاط أو كوب مجاني انضاف بالغلط
export async function fixCard(card, body = {}) {
  const db = getDb(); L.expireGiftCups({ cardId: card.id }); const fresh = L.getCardById(card.id);
  const f = checkFix(fresh, body); if (f.error) throw new L.LoyaltyError('bad_fix', f.error);
  const cols = { [f.k.col]: fresh[f.k.col] - f.n };
  if (f.k.col === 'stamps') cols.total_stamps = Math.max(0, fresh.total_stamps - f.n);
  if (f.k.col === 'points') cols.total_points = Math.max(0, fresh.total_points - f.n);
  // كوب الهدية إله مدة ومسجل لحاله: نلغي آخر واحد انضاف حتى يبقى العدد مضبوط
  if (f.k.col === 'rewards') for (const g of db.prepare('SELECT id FROM gift_cups WHERE card_id = ? AND used_at IS NULL AND expired_at IS NULL ORDER BY id DESC LIMIT ?').all(card.id, f.n)) db.prepare('UPDATE gift_cups SET expired_at = ? WHERE id = ?').run(nowIso(), g.id);
  const c = set(fresh, cols);
  db.prepare('INSERT INTO events (card_id, type, amount, staff, at, note) VALUES (?, ?, ?, ?, ?, ?)').run(c.id, f.k.event, -f.n, 'owner', nowIso(), f.why);
  L.audit('owner', 'fix', c, `${f.k.word(f.n)} · ${f.why}`);
  if (body.tell) await L.sendToCard(c, 'fix', fixNotice(c, f), { setOffer: false, whatsapp: false });
  return { card: L.getCardById(c.id), taken: f.n };
}
