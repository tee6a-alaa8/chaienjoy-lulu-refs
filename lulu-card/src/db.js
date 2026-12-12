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
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

// الإعدادات الافتراضية (صاحب المحل يغيرها من لوحة التحكم)
export const DEFAULT_SETTINGS = {
  program_name: 'كارت لولو',
  stamps_per_reward: 6,
  reward_name: 'مشروب مجاني',
  birthday_enabled: true,
  birthday_gift: true, // يضيف مشروب مجاني للكارت بيوم الميلاد
  birthday_text: 'كل عام وانت بخير 🎂 لولو حاطتلك مشروب مجاني بالكارت، تعال خذه!',
  winback_enabled: true,
  winback_days: 14,
  winback_text: 'اشتقنالك! 🥺 صارلك فترة ما مريت علينا. تعال هالأسبوع ولولو تنتظرك',
  nearby_enabled: true,
  nearby_text: 'قريب من CHA i ENJOY؟ مر علينا ☕ لولو تنتظرك',
  latitude: '',
  longitude: '',
  referral_enabled: true,
  send_hour: 19, // ساعة إرسال الرسائل التلقائية بتوقيت بغداد
  maps_url: '',
  last_auto_run: '',
};

let db;

export function openDb(file) {
  const target = file ?? path.join(config.dataDir, 'lulu-card.db');
  if (target !== ':memory:') fs.mkdirSync(path.dirname(target), { recursive: true });
  db = new DatabaseSync(target);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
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
