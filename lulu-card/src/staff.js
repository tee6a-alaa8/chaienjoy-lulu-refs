// حسابات الموظفين: كل واحد إله رمز سري خاص بيه (يظهر اسمه بكل ختم وبكل كوب مجاني).
// مسؤول المحل (manager) يشوف صفحة المراجعة. صاحب المحل (owner) يدير كل شي، ورمزه من إعدادات السيرفر.
import crypto from 'node:crypto';
import { getDb, nowIso } from './db.js';

export const MAX_STAFF = 7;
export const STAFF_ROLES = ['cashier', 'manager'];
export const DEFAULT_TEAM = [
  { name: 'أرقم ميسر', role: 'manager' },
  { name: 'علاء', role: 'cashier' },
  { name: 'عبدالرحمن', role: 'cashier' },
  { name: 'عبدالله', role: 'cashier' },
  { name: 'عبدالصمد', role: 'cashier' },
  { name: 'سارة', role: 'cashier' },
];

export class StaffError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}

const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString('hex');
const safeEq = (a, b) => { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const view = (r) => ({ id: r.id, name: r.name, role: r.role, active: Boolean(r.active), hasPin: Boolean(r.pin_hash), lastLoginAt: r.last_login_at || null });

// أول مرة بس: نضيف الفريق الافتراضي بدون رموز (صاحب المحل يحدد الرموز من لوحة التحكم)
export function seedStaff() {
  const db = getDb();
  if (db.prepare('SELECT COUNT(*) n FROM staff').get().n > 0) return false;
  const ins = db.prepare('INSERT INTO staff (name, role, active, created_at) VALUES (?, ?, 1, ?)');
  for (const m of DEFAULT_TEAM) ins.run(m.name, m.role, nowIso());
  return true;
}

export const getStaff = (id) => getDb().prepare('SELECT * FROM staff WHERE id = ?').get(Number(id)) || null;
export function listStaff({ activeOnly = false } = {}) {
  return getDb().prepare(`SELECT * FROM staff ${activeOnly ? 'WHERE active = 1' : ''} ORDER BY role = 'manager' DESC, id`).all().map(view);
}
// أسماء بس (الكاشير يختار منها وقت تبديل الموظف)
export const teamNames = () => listStaff({ activeOnly: true }).filter((m) => m.hasPin).map(({ id, name, role }) => ({ id, name, role }));

const cleanName = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);

export function createStaff({ name, role = 'cashier' } = {}) {
  const n = cleanName(name);
  if (n.length < 2) throw new StaffError('bad_name', 'اكتبوا اسم الموظف');
  if (!STAFF_ROLES.includes(role)) throw new StaffError('bad_role', 'الدور غلط');
  const db = getDb();
  if (db.prepare('SELECT COUNT(*) n FROM staff WHERE active = 1').get().n >= MAX_STAFF) {
    throw new StaffError('too_many', `الحد الأقصى ${MAX_STAFF} حسابات. عطّلوا حساب قبل ما تضيفون جديد`, 409);
  }
  const id = Number(db.prepare('INSERT INTO staff (name, role, active, created_at) VALUES (?, ?, 1, ?)').run(n, role, nowIso()).lastInsertRowid);
  return view(getStaff(id));
}

export function updateStaff(id, { name, role, active } = {}) {
  const row = getStaff(id);
  if (!row) throw new StaffError('not_found', 'الموظف مو موجود', 404);
  const db = getDb();
  if (name !== undefined) {
    const n = cleanName(name);
    if (n.length < 2) throw new StaffError('bad_name', 'اكتبوا اسم الموظف');
    db.prepare('UPDATE staff SET name = ? WHERE id = ?').run(n, row.id);
  }
  if (role !== undefined) {
    if (!STAFF_ROLES.includes(role)) throw new StaffError('bad_role', 'الدور غلط');
    db.prepare('UPDATE staff SET role = ? WHERE id = ?').run(role, row.id);
  }
  if (active !== undefined) {
    if (active && !row.active && db.prepare('SELECT COUNT(*) n FROM staff WHERE active = 1').get().n >= MAX_STAFF) {
      throw new StaffError('too_many', `الحد الأقصى ${MAX_STAFF} حسابات فعّالة`, 409);
    }
    db.prepare('UPDATE staff SET active = ? WHERE id = ?').run(active ? 1 : 0, row.id);
  }
  return view(getStaff(row.id));
}

// الرمز: 4 إلى 8 أرقام، ولازم ما يتكرر مع موظف ثاني (حتى الرمز لحاله يعرّف الموظف)
export const PIN_RE = /^\d{4,8}$/;
export function pinTaken(pin, { exceptId = null, reserved = [] } = {}) {
  if (reserved.some((r) => r && safeEq(r, pin))) return true;
  return getDb().prepare('SELECT * FROM staff WHERE pin_hash IS NOT NULL').all()
    .some((r) => r.id !== exceptId && safeEq(hashPin(pin, r.pin_salt), r.pin_hash));
}
function randomPin(exceptId, reserved) {
  for (let i = 0; i < 200; i++) {
    const pin = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    if (!pinTaken(pin, { exceptId, reserved })) return pin;
  }
  throw new StaffError('no_pin', 'ما قدرت أولّد رمز، جرّبوا مرة ثانية', 500);
}
export function setStaffPin(id, pin, { reserved = [] } = {}) {
  const row = getStaff(id);
  if (!row) throw new StaffError('not_found', 'الموظف مو موجود', 404);
  const value = pin == null || pin === '' ? randomPin(row.id, reserved) : String(pin).trim();
  if (!PIN_RE.test(value)) throw new StaffError('bad_pin', 'الرمز لازم يكون من 4 إلى 8 أرقام');
  if (pinTaken(value, { exceptId: row.id, reserved })) throw new StaffError('pin_taken', 'هذا الرمز مستخدم عند موظف ثاني. اختاروا رمز غيره', 409);
  const salt = crypto.randomBytes(12).toString('hex');
  getDb().prepare('UPDATE staff SET pin_salt = ?, pin_hash = ? WHERE id = ?').run(salt, hashPin(value, salt), row.id);
  return { ...view(getStaff(row.id)), pin: value }; // الرمز يطلع هنا مرة وحدة بس
}
export function generateAllPins({ reserved = [] } = {}) {
  return getDb().prepare('SELECT id FROM staff WHERE active = 1 ORDER BY id').all().map(({ id }) => {
    const r = setStaffPin(id, null, { reserved });
    return { id: r.id, name: r.name, role: r.role, pin: r.pin };
  });
}

// الرمز → الموظف (فعّال وعنده رمز)
export function verifyStaffPin(pin) {
  const p = String(pin ?? '').trim();
  if (!PIN_RE.test(p)) return null;
  for (const r of getDb().prepare('SELECT * FROM staff WHERE active = 1 AND pin_hash IS NOT NULL').all()) {
    if (safeEq(hashPin(p, r.pin_salt), r.pin_hash)) return r;
  }
  return null;
}
// تبديل الموظف: نتأكد من رمز هذا الموظف بالذات
export function verifyStaffPinFor(id, pin) {
  const r = getStaff(id);
  const p = String(pin ?? '').trim();
  if (!r || !r.active || !r.pin_hash || !PIN_RE.test(p)) return null;
  return safeEq(hashPin(p, r.pin_salt), r.pin_hash) ? r : null;
}
export const touchLogin = (id) => getDb().prepare('UPDATE staff SET last_login_at = ? WHERE id = ?').run(nowIso(), Number(id));
