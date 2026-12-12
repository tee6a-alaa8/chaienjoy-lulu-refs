// قاعدة البيانات: SQLite المدمج ويا Node (بدون مكتبات إضافية).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,              -- UUID، هو نفسه serialNumber بكارت Apple
  code TEXT UNIQUE NOT NULL,        -- كود قصير يقراه الكاشير (مثل K7Q4M2)
  token TEXT UNIQUE NOT NULL,       -- سر الكارت: رابط صفحة الزبون + توكن Apple
  name TEXT,
  birthday TEXT,                    -- MM-DD
  phone TEXT,
  stamps INTEGER NOT NULL DEFAULT 0,
  rewards INTEGER NOT NULL DEFAULT 0,
  total_stamps INTEGER NOT NULL DEFAULT 0,
  total_redeemed INTEGER NOT NULL DEFAULT 0,
  visits INTEGER NOT NULL DEFAULT 0,
  last_visit_at TEXT,
  offer_text TEXT,
  offer_at TEXT,
  notice_text TEXT,                 -- آخر خبر (حقل changeMessage بكارت Apple = نص الإشعار)
  notice_at TEXT,
  referred_by TEXT,                 -- id الكارت اللي دعاه
  referral_paid INTEGER NOT NULL DEFAULT 0,
  gender TEXT,                      -- m | f (حتى نخاطبه صح ونقترح شخصية)
  avatar TEXT,                      -- char:<key> | photo | styled
  photo_v INTEGER NOT NULL DEFAULT 0,   -- نسخة الصورة الشخصية (0 = ماكو)
  styled_v INTEGER NOT NULL DEFAULT 0,  -- نسخة الصورة بالطابع الصيني (0 = ماكو)
  cards_done INTEGER NOT NULL DEFAULT 0, -- كم كارت كمّل (كل كارت = كوب مجاني من الأختام)
  tier TEXT NOT NULL DEFAULT 'bud',
  tier_at TEXT,
  consent_at TEXT,                  -- وافق على حفظ رقمه والتواصل وياه
  created_at TEXT NOT NULL,
  updated_ms INTEGER NOT NULL       -- آخر تغيير (Apple passesUpdatedSince)
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id TEXT NOT NULL,
  type TEXT NOT NULL,               -- join | stamp | reward | redeem | bonus
  amount INTEGER NOT NULL DEFAULT 1,
  staff TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS events_card ON events(card_id, at);
CREATE INDEX IF NOT EXISTS events_type ON events(type, at);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,               -- broadcast | birthday | winback | stamp | reward | referral
  body TEXT NOT NULL,
  segment TEXT,
  audience INTEGER NOT NULL DEFAULT 0,
  delivered INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS card_messages (
  card_id TEXT NOT NULL,
  message_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS card_messages_card ON card_messages(card_id, kind, at);
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint TEXT PRIMARY KEY,
  card_id TEXT NOT NULL,
  sub_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS apple_regs (
  device_id TEXT NOT NULL,
  push_token TEXT NOT NULL,
  card_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (device_id, card_id)
);
CREATE TABLE IF NOT EXISTS google_objects (
  card_id TEXT PRIMARY KEY,         -- كروت ضغط أصحابها "إضافة إلى Google Wallet"
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS draws (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT,
  segment TEXT NOT NULL,
  pool INTEGER NOT NULL,
  winners TEXT NOT NULL,            -- JSON: [card_id]
  gift INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

// الإعدادات الافتراضية (صاحب المحل يغيرها من لوحة التحكم)
export const DEFAULT_SETTINGS = {
  program_name: 'كارت الوفاء',
  stamps_per_reward: 10,
  reward_name: 'كوب مجاني من [اختيارك|اختيارچ]', // [للولد|للبنت]
  birthday_enabled: true,
  birthday_gift: true, // يضيف كوب مجاني للكارت بيوم الميلاد
  birthday_text: 'كل عام و[انت|انتِ] بخير يا {name} 🎂 عائلة لولو [حاطتلك|حاطتلچ] كوب مجاني بالكارت، [تعال|تعالي] [خذه|خذيه]!',
  winback_enabled: true,
  winback_days: 14,
  winback_text: '[اشتقنالك|اشتقنالچ] يا {name} 🥺 [صارلك|صارلچ] فترة ما [مريت|مريتي] علينا. باقي {left} على [كوبك|كوبچ] المجاني، ولولو [تنتظرك|تنتظرچ]',
  // تذكير "قربت": اللي باقيله كوبين أو أقل وما زارنا من فترة
  nudge_enabled: true,
  nudge_days: 5,
  nudge_text: '{name}، باقي {left} بس على {reward} 🎁 [نشوفك|نشوفچ] اليوم؟',
  // رسالة القرب من المحل (Apple Wallet): تتبدل كل كم يوم حتى تبقى جديدة
  nearby_enabled: true,
  nearby_rotate_days: 3,
  nearby_phrases: [
    '{name}، [انت قريب|انتِ قريبة] من CHA i ENJOY ☕ باقي {left} على [كوبك|كوبچ] المجاني',
    'ريحة الشاي واصلتك؟ 茶 [مر|مري] علينا يا {name}، لولو تنتظرك',
    'خطوتين [وتوصل|وتوصلين] لـ CHA i ENJOY 🏮 ختم جديد [يقربك|يقربچ] من رتبة {next}',
    'الجو [يناديك|يناديچ] لكوب دافي ☕ [تعال|تعالي] [خذ|خذي] [ختمك|ختمچ] اليوم',
    'شيف باو [حضّرلك|حضّرلچ] مكان 🐼 باقي {left} و[كوبك|كوبچ] المجاني صار [إلك|إلچ]',
    'تيتا تگول: لا [تعبر|تعبرين] بدون ما [تسلم|تسلمين] 🫖 CHA i ENJOY [قريب منك|قريب منچ]',
  ],
  // موقع CHA i ENJOY (Plus Code 95P3+433 الموصل، دقة ~3 متر). منه تطلع رسالة "قريب من المحل" بـ Apple Wallet و Google Wallet
  latitude: '36.385262',
  longitude: '43.152672',
  referral_enabled: true,
  // الرتب (حسب عدد الكروت المكتملة) ومميزاتها. فارغ = الافتراضي (src/shared/program.js)
  tiers: null,
  rankup_gift: true, // كوب هدية لما يوصل لرتبة جديدة من "يشم" وفوك
  emperor_monthly: true, // كوب مجاني كل شهر لأعلى رتبة
  leaderboard_public: true, // الزبون يشوف لوحة الأوفياء (الاسم الأول بس)
  ai_daily_limit: 60, // كم صورة تتحول للطابع الصيني باليوم (لكل المحل)
  send_hour: 19, // ساعة إرسال الرسائل التلقائية بتوقيت بغداد
  maps_url: 'https://maps.app.goo.gl/xkquB5N1zC4NjrH79',
  last_auto_run: '',
  last_month_run: '',
  nearby_phrase_index: -1,
};

let db;

export function openDb(file) {
  const target = file ?? path.join(config.dataDir, 'lulu-card.db');
  if (target !== ':memory:') fs.mkdirSync(path.dirname(target), { recursive: true });
  db = new DatabaseSync(target);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  migrate(db);
  db.exec(SCHEMA);
  db.exec('CREATE INDEX IF NOT EXISTS cards_rank ON cards(cards_done DESC, total_stamps DESC)');
  // رقم الواتساب ما يتكرر. (إذا قاعدة قديمة بيها أرقام مكررة، نكتفي بالفحص بالكود)
  try { db.exec('CREATE UNIQUE INDEX IF NOT EXISTS cards_phone ON cards(phone) WHERE phone IS NOT NULL'); } catch (e) {
    console.warn('[db] أرقام مكررة بالقاعدة القديمة، الفهرس الفريد ما انضاف:', e.message);
  }
  return db;
}

// ترقية قاعدة بيانات النسخة الأولى: نضيف الأعمدة الجديدة بدون ما نمسح شي
const V2_COLUMNS = {
  gender: 'TEXT', avatar: 'TEXT', photo_v: 'INTEGER NOT NULL DEFAULT 0', styled_v: 'INTEGER NOT NULL DEFAULT 0',
  cards_done: 'INTEGER NOT NULL DEFAULT 0', tier: "TEXT NOT NULL DEFAULT 'bud'", tier_at: 'TEXT', consent_at: 'TEXT',
};
function migrate(d) {
  const exists = d.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'cards'").get();
  if (!exists) return;
  const have = new Set(d.prepare('PRAGMA table_info(cards)').all().map((c) => c.name));
  let added = false;
  for (const [col, type] of Object.entries(V2_COLUMNS)) {
    if (!have.has(col)) { d.exec(`ALTER TABLE cards ADD COLUMN ${col} ${type}`); added = true; }
  }
  if (added) {
    // الكروت المكتملة سابقاً = عدد المرات اللي الأختام صارت كوب مجاني
    d.exec(`UPDATE cards SET cards_done = COALESCE((SELECT SUM(amount) FROM events e WHERE e.card_id = cards.id AND e.type = 'reward'), 0)`);
    d.exec(`UPDATE cards SET tier = CASE WHEN cards_done >= 10 THEN 'emperor' WHEN cards_done >= 6 THEN 'gold'
            WHEN cards_done >= 3 THEN 'jade' WHEN cards_done >= 1 THEN 'leaf' ELSE 'bud' END`);
  }
}

export function getDb() {
  if (!db) openDb();
  return db;
}

export function closeDb() {
  if (db) db.close();
  db = undefined;
}

export const nowIso = () => new Date().toISOString();

// ---------- الإعدادات ----------
export function getSettings() {
  const rows = getDb().prepare('SELECT key, value FROM settings').all();
  const out = { ...DEFAULT_SETTINGS };
  for (const { key, value } of rows) {
    try { out[key] = JSON.parse(value); } catch { out[key] = value; }
  }
  return out;
}

export function getSetting(key) {
  const row = getDb().prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return DEFAULT_SETTINGS[key];
  try { return JSON.parse(row.value); } catch { return row.value; }
}

export function setSetting(key, value) {
  getDb().prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, JSON.stringify(value));
}

// قيمة سرية تنولد مرة وحدة وتنحفظ (مثل مفتاح الجلسة)
export function secretSetting(key, make) {
  let v = getSetting(key);
  if (!v) { v = make(); setSetting(key, v); }
  return v;
}

export const randomToken = (bytes = 18) => crypto.randomBytes(bytes).toString('base64url');
