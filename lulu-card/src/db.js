// قاعدة البيانات: SQLite المدمج ويا Node (بدون مكتبات إضافية).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import { GAME_DEFAULTS } from './shared/kitchen.js';
import { SHILLA_DEFAULTS } from './shared/shilla.js';
import { LEAGUE_DEFAULTS } from './shared/league.js';
import { BIRTHDAY_TEXTS_M, BIRTHDAY_TEXTS_F, WINBACK_TEXTS_M, WINBACK_TEXTS_F, NUDGE_TEXTS_M, NUDGE_TEXTS_F, NEARBY_M, NEARBY_F } from './shared/lines.js';
import { SEASON_DEFAULTS, FRIDAY_GREETINGS_M, FRIDAY_GREETINGS_F } from './shared/occasions.js';
import { RETIRED_LINES, PAST_DEFAULTS } from './retired-lines.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,              -- UUID، هو نفسه serialNumber بكارت Apple
  code TEXT UNIQUE NOT NULL,        -- كود قصير يقراه الكاشير (مثل K7Q4M2)
  token TEXT UNIQUE NOT NULL,       -- سر الكارت: رابط صفحة الزبون + توكن Apple
  name TEXT,
  birthday TEXT,                    -- MM-DD
  birth_year INTEGER,               -- سنة الميلاد (اختيارية)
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
  points INTEGER NOT NULL DEFAULT 0,       -- نقاط الكوب الجاي (تتصفر لما يتعبى الكوب وينضاف ختم هدية)
  total_points INTEGER NOT NULL DEFAULT 0, -- كل النقاط من البداية
  notify_ok TEXT,                   -- متى وافق على الإشعارات
  location_ok TEXT,                 -- متى وافق على الموقع
  review_at TEXT,                   -- متى داس على تقييم Google
  wa_opt_out INTEGER NOT NULL DEFAULT 0,   -- 1 = طلب يوقف رسائل الواتساب، 2 = المالك وقّفها
  wa_count INTEGER NOT NULL DEFAULT 0,     -- كم رسالة واتساب وصلته (حتى تتبدل صورة البطاقة كل مرة)
  wa_last_at TEXT,                  -- آخر رسالة واتساب تسويقية
  wa_inbound_at TEXT,               -- آخر مرة راسلنا هو (نافذة الـ 24 ساعة المجانية)
  bday_gift TEXT,                   -- هدية الميلاد (مثل: خصم 20% على الطلب)
  bday_gift_until TEXT,             -- آخر يوم للهدية YYYY-MM-DD (بتوقيت بغداد)
  bday_gift_used_at TEXT,           -- متى استلمها من الكاشير
  is_staff INTEGER NOT NULL DEFAULT 0,     -- موظف بالمحل (حدده صاحب المحل من المسجلين): إله كوب الموظف بخصم
  staff_at TEXT,
  occupation TEXT,                  -- student | employee | other (حتى نرسل إشعارات خاصة للطلاب)
  instagram TEXT,                   -- حساب الانستا (اختياري): نعرفه من الستوريات ونعطيه نقاط
  profile_at TEXT,                  -- متى كمّل معلوماته الإضافية
  survey_at TEXT,                   -- آخر مرة جاوب على استبيان الرضا
  greet_off INTEGER NOT NULL DEFAULT 0, -- 1 = ما يريد تهاني الجمعة ورمضان والأعياد، 2 = المالك وقّفها
  perms_free INTEGER NOT NULL DEFAULT 0, -- 1 = المالك أعفاه من شرط الإشعارات والموقع
  paused_at TEXT,                   -- متى المالك وقّف الكارت مؤقتاً (null = شغّال)
  paused_why TEXT,
  league_nick TEXT,                 -- الدوري: لقب جاهز بدل الاسم (src/shared/league.js)
  league_hide INTEGER NOT NULL DEFAULT 0,
  league_mute INTEGER NOT NULL DEFAULT 0,
  home TEXT,
  notify_off TEXT, location_off TEXT, wake_at TEXT, wake_n INTEGER NOT NULL DEFAULT 0, -- الكارت النايم
  wallet_at TEXT, wallet_n INTEGER NOT NULL DEFAULT 0, -- تذكير المحفظة
  look TEXT,                        -- لوك الشخصية اللي اختاره الزبون (JSON: outfit, color, prop, style)
  created_at TEXT NOT NULL,
  updated_ms INTEGER NOT NULL       -- آخر تغيير (Apple passesUpdatedSince)
);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id TEXT NOT NULL,
  type TEXT NOT NULL,               -- join | stamp | reward | redeem | bonus
  amount INTEGER NOT NULL DEFAULT 1,
  staff TEXT,
  at TEXT NOT NULL,
  order_no TEXT,                    -- رقم الطلب/الوصل اللي كتبه الكاشير
  staff_id INTEGER,                 -- حساب الموظف اللي سوّى العملية
  note TEXT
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
  created_at TEXT NOT NULL,
  saved_at TEXT                     -- Google أكدت إن الكارت صار بمحفظته (hasUsers)
);
CREATE TABLE IF NOT EXISTS gift_cups (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- كوب هدية إله مدة (الترقية، الإمبراطور الشهري، هدية المحل، جائزة السحب)
  card_id TEXT NOT NULL,
  source TEXT NOT NULL,             -- rankup | monthly | owner | draw
  until TEXT NOT NULL,              -- آخر يوم (YYYY-MM-DD بتوقيت بغداد)
  created_at TEXT NOT NULL,
  used_at TEXT,                     -- الكاشير صرفه
  expired_at TEXT,                  -- خلص وقته وانشال من الكارت
  reminded_at TEXT                  -- انرسل تذكير «اليوم آخر يوم»
);
CREATE INDEX IF NOT EXISTS gift_cups_card ON gift_cups(card_id, until);
-- مطبخ لولو: كل جولة بصف (النتيجة يحسبها السيرفر)
CREATE TABLE IF NOT EXISTS play_rounds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  id_pub TEXT UNIQUE NOT NULL,
  card_id TEXT NOT NULL,
  drink INTEGER NOT NULL,
  ymd TEXT NOT NULL,                -- يوم الجولة بتوقيت بغداد
  started_at TEXT NOT NULL,
  done_at TEXT,                     -- فارغ = بدأ وما كمّل (ما تنحسب محاولة، لحد مرتين باليوم)
  level INTEGER NOT NULL DEFAULT 0,
  ms INTEGER,
  score INTEGER NOT NULL DEFAULT 0,
  stars INTEGER NOT NULL DEFAULT 0,
  result TEXT,
  duel INTEGER                      -- رقم التحدي إذا الجولة إله
);
CREATE INDEX IF NOT EXISTS play_rounds_card ON play_rounds(card_id, ymd);
CREATE INDEX IF NOT EXISTS play_rounds_day ON play_rounds(ymd, done_at);
-- شلّة لولو: مجموعة أصدقاء من 2 لـ 6، بدعوة بس
CREATE TABLE IF NOT EXISTS shillas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE NOT NULL,        -- رمز الدعوة
  name TEXT NOT NULL,
  emblem TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  closed_at TEXT                    -- طلع آخر واحد، أو حذفها صاحب المحل
);
CREATE TABLE IF NOT EXISTS shilla_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pub TEXT UNIQUE NOT NULL,         -- رقم يبين للأصدقاء بدل رقم الكارت
  shilla_id INTEGER NOT NULL,
  card_id TEXT UNIQUE NOT NULL,     -- شلّة وحدة لكل زبون
  joined_at TEXT NOT NULL,
  seen_id INTEGER NOT NULL DEFAULT 0,
  muted INTEGER NOT NULL DEFAULT 0,
  pinged_at TEXT
);
CREATE INDEX IF NOT EXISTS shilla_members_s ON shilla_members(shilla_id);
-- جمل وملصقات جاهزة بس (ماكو كتابة حرة)
CREATE TABLE IF NOT EXISTS shilla_msgs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shilla_id INTEGER NOT NULL,
  card_id TEXT,
  kind TEXT NOT NULL,               -- say | sticker | meet | duel | duelend | sys
  key TEXT NOT NULL,
  data TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shilla_msgs_s ON shilla_msgs(shilla_id, id);
CREATE TABLE IF NOT EXISTS shilla_duels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shilla_id INTEGER NOT NULL,
  drink INTEGER NOT NULL,
  a TEXT NOT NULL,
  b TEXT NOT NULL,
  a_score INTEGER,
  b_score INTEGER,
  winner TEXT,
  day TEXT,
  at TEXT NOT NULL,
  done_at TEXT
);
CREATE INDEX IF NOT EXISTS shilla_duels_s ON shilla_duels(shilla_id);
CREATE TABLE IF NOT EXISTS shilla_cups (
  shilla_id INTEGER NOT NULL,
  week TEXT NOT NULL,
  drops INTEGER NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (shilla_id, week)
);
CREATE TABLE IF NOT EXISTS shilla_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id TEXT NOT NULL,
  key TEXT NOT NULL,                -- cup:الشلّة:الأسبوع أو meet:الشلّة:اليوم
  ymd TEXT NOT NULL,
  points INTEGER NOT NULL,
  until TEXT NOT NULL,
  taken_at TEXT,
  UNIQUE (card_id, key)
);
CREATE TABLE IF NOT EXISTS shilla_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  shilla_id INTEGER NOT NULL,
  card_id TEXT NOT NULL,
  about_id TEXT,
  reason TEXT NOT NULL,
  at TEXT NOT NULL,
  done_at TEXT
);
-- نقاط اللعب: معلقة لحد ما يشتري (taken_at) أو يخلص وقتها (until)
CREATE TABLE IF NOT EXISTS play_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id TEXT NOT NULL,
  ymd TEXT NOT NULL,
  points INTEGER NOT NULL,
  until TEXT NOT NULL,
  taken_at TEXT,
  UNIQUE (card_id, ymd)
);
CREATE TABLE IF NOT EXISTS play_stickers (
  card_id TEXT NOT NULL,
  drink INTEGER NOT NULL,
  n INTEGER NOT NULL DEFAULT 1,
  first_at TEXT NOT NULL,
  last_at TEXT NOT NULL,
  PRIMARY KEY (card_id, drink)
);
CREATE TABLE IF NOT EXISTS play_missions (
  card_id TEXT NOT NULL,
  week TEXT NOT NULL,
  key TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (card_id, week)
);
CREATE TABLE IF NOT EXISTS play_champions (
  week TEXT PRIMARY KEY,            -- سبت الأسبوع
  card_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS league_groups (  -- دوري لولو: مجموعة الأسبوع (20 زبون). prizes: الجائزة انحجزت من سقف الشهر
  id INTEGER PRIMARY KEY AUTOINCREMENT, week TEXT NOT NULL, grp INTEGER NOT NULL, level INTEGER NOT NULL DEFAULT 0, band INTEGER NOT NULL DEFAULT 0,
  prizes INTEGER NOT NULL DEFAULT 1, closed_at TEXT, UNIQUE (week, grp)
);
CREATE TABLE IF NOT EXISTS league_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT, week TEXT NOT NULL, grp INTEGER NOT NULL, level INTEGER NOT NULL DEFAULT 0, card_id TEXT NOT NULL, joined_at TEXT NOT NULL, UNIQUE (week, card_id)
);
CREATE TABLE IF NOT EXISTS league_results (  -- نتيجة الأسبوع: المركز، والدوري الجاي، والجائزة
  id INTEGER PRIMARY KEY AUTOINCREMENT, week TEXT NOT NULL, card_id TEXT NOT NULL, grp INTEGER NOT NULL, level INTEGER NOT NULL, pos INTEGER NOT NULL, n INTEGER NOT NULL, stars INTEGER NOT NULL,
  move INTEGER NOT NULL DEFAULT 0, next INTEGER NOT NULL DEFAULT 0, prize_id INTEGER, seen_at TEXT, told_at TEXT, at TEXT NOT NULL, UNIQUE (week, card_id)
);
CREATE TABLE IF NOT EXISTS league_months (month TEXT PRIMARY KEY, card_id TEXT NOT NULL, stars INTEGER NOT NULL, prize_id INTEGER, told_at TEXT, at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS prizes (  -- جوائز ما تنصرف إلا ويا شراء: إضافة مجانية، كوب، أو نقاط. cups: كم كوب مدفوع وياها
  id INTEGER PRIMARY KEY AUTOINCREMENT, card_id TEXT NOT NULL, source TEXT NOT NULL, kind TEXT NOT NULL, amount INTEGER NOT NULL DEFAULT 1, day TEXT NOT NULL, until TEXT NOT NULL,
  used_at TEXT, staff TEXT, staff_id INTEGER, order_no TEXT, cups INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS prizes_card ON prizes(card_id, until);
CREATE TABLE IF NOT EXISTS start_stamps (card_id TEXT PRIMARY KEY, until TEXT NOT NULL, sent_at TEXT NOT NULL, used_at TEXT, cups INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS draws (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT,
  segment TEXT NOT NULL,
  pool INTEGER NOT NULL,
  winners TEXT NOT NULL,            -- JSON: [card_id]
  gift INTEGER NOT NULL DEFAULT 0,
  at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wa_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  body TEXT NOT NULL,
  variant INTEGER NOT NULL DEFAULT 0,  -- شكل البطاقة اللي انرسلت
  mode TEXT,                        -- template | session | manual
  wa_id TEXT,                       -- رقم الرسالة عند Meta
  status TEXT NOT NULL,             -- queued | sent | delivered | read | failed | skipped
  error TEXT,
  at TEXT NOT NULL,
  status_at TEXT
);
CREATE INDEX IF NOT EXISTS wa_messages_card ON wa_messages(card_id, at);
CREATE INDEX IF NOT EXISTS wa_messages_waid ON wa_messages(wa_id);
CREATE TABLE IF NOT EXISTS name_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- الزبون يطلب تصحيح اسمه، والاسم يتغير بس بعد موافقة صاحب المحل
  card_id TEXT NOT NULL,
  old_name TEXT,
  new_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | approved | rejected | cancelled
  at TEXT NOT NULL,
  decided_at TEXT
);
CREATE INDEX IF NOT EXISTS name_requests_card ON name_requests(card_id, status);
CREATE TABLE IF NOT EXISTS review_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- الزبون گال نشرت تقييمي على Google: النقاط تنضاف فوراً، والمحل يتأكد ويكدر يسحبها
  card_id TEXT NOT NULL,
  google_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new', -- new | ok | removed
  at TEXT NOT NULL,
  decided_at TEXT,
  decided_by TEXT
);
CREATE INDEX IF NOT EXISTS review_claims_card ON review_claims(card_id, status);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- سجل العمليات الحساسة: حذف حساب، تعديل اسم، تحديد موظف، هدية أختام
  at TEXT NOT NULL,
  actor TEXT,
  action TEXT NOT NULL,
  card_code TEXT,
  detail TEXT
);
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- رأي أو طلب من الزبون، يروح للكاشير وصاحب المحل أو لصاحب المحل بس
  card_id TEXT NOT NULL,
  kind TEXT NOT NULL, -- opinion | request
  audience TEXT NOT NULL, -- all (الكاشير وصاحب المحل) | owner (صاحب المحل بس)
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new', -- new | done
  reply TEXT,
  done_by TEXT,
  at TEXT NOT NULL,
  done_at TEXT
);
CREATE INDEX IF NOT EXISTS feedback_card ON feedback(card_id, at);
CREATE INDEX IF NOT EXISTS feedback_status ON feedback(status, audience);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- طلبات المنيو. التفاصيل كاملة بـ json (نفس شكل menu/js/flow.js)
  token TEXT NOT NULL UNIQUE,  -- سر رابط المتابعة عند الزبون
  key TEXT UNIQUE,             -- مفتاح من موبايل الزبون: نفس الضغطة ما تسجل طلبين
  status TEXT NOT NULL,
  card_id TEXT,                -- كارت الوفاء إذا الزبون عنده
  json TEXT NOT NULL,
  at_ms INTEGER NOT NULL,
  updated_ms INTEGER NOT NULL,
  rings INTEGER NOT NULL DEFAULT 0,
  rung_ms INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS orders_status ON orders(status, at_ms);
CREATE TABLE IF NOT EXISTS order_subs (
  endpoint TEXT NOT NULL, order_id INTEGER NOT NULL, sub_json TEXT NOT NULL, PRIMARY KEY (endpoint, order_id)
);
CREATE TABLE IF NOT EXISTS staff (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- حسابات الكاشير: كل موظف إله رمز سري خاص بيه
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'cashier', -- cashier | manager (مسؤول المحل)
  pin_salt TEXT,
  pin_hash TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  last_login_at TEXT
);
CREATE TABLE IF NOT EXISTS staff_faces (
  account TEXT PRIMARY KEY,         -- بصمة الوجه لكل حساب: s3 = موظف رقم 3، و owner = المالك
  data BLOB NOT NULL,               -- قياسات الوجه (أرقام) مشفّرة. ماكو أي صورة هنا
  stamp TEXT NOT NULL,              -- ختم الرمز وقت التسجيل: إذا تغيّر الرمز تنلغي البصمة
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  base INTEGER,                     -- عدد المسحات الأساسية (فارغ = بصمة قديمة من موديل واحد)
  power INTEGER                     -- قوة البصمة من 1 إلى 3، من تجربة الدخول وقت التسجيل
);
CREATE TABLE IF NOT EXISTS shop_phones (
  id TEXT PRIMARY KEY,              -- موبايلات المحل المسموح بيها الدخول ببصمة الوجه
  name TEXT NOT NULL,
  added_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_used_at TEXT
);
CREATE TABLE IF NOT EXISTS staff_push (
  endpoint TEXT PRIMARY KEY,        -- أجهزة الكاشير وصاحب المحل اللي توصلها إشعارات الرسائل
  role TEXT NOT NULL,               -- cashier | manager | owner
  staff_id INTEGER,
  sub_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS surveys (
  id INTEGER PRIMARY KEY AUTOINCREMENT, -- استبيان رضا الزبون
  card_id TEXT NOT NULL,
  rating INTEGER NOT NULL,          -- 1..5
  liked TEXT,
  suggestion TEXT,
  at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS surveys_card ON surveys(card_id, at);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
-- مفاتيح وشهادات المحافظ اللي تنرفع من لوحة صاحب المحل (ما تطلع بأي API)
CREATE TABLE IF NOT EXISTS wallet_secrets (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

// الإعدادات الافتراضية (صاحب المحل يغيرها من لوحة التحكم)
export const DEFAULT_SETTINGS = {
  orders_open: true, // استقبال الطلبات من المنيو (إذا طفى، المنيو يرجع للواتساب بس)
  orders_gift_by: 'cashier', // منو يكدر يهدي توصيل مجاني: cashier (الكل) | manager | owner
  orders_off: {}, // أصناف المنيو غير المتوفرة مؤقتاً، يوقفها الكادر من شاشة الطلبات
  orders_transfer: null, // حساب المحل للتحويل { label, number, name }، يكتبه صاحب المحل من شاشة الطلبات
  program_name: 'كارت الوفاء',
  require_order_no: true, // رقم الطلب إجباري على الكاشير لفتح الختم والصرف
  require_perms: true, // الحساب يشتغل (أختام) بس بعد ما الزبون يفعّل الإشعارات والموقع
  legacy_cashier_enabled: true, // رمز الكاشير المشترك القديم (اطفوه بعد ما تعطون كل موظف رمزه)
  staff_cup_per_day: 1, // كوب الموظف: كم كوب باليوم
  staff_cup_discount: 50, // نسبة خصم كوب الموظف
  survey_enabled: true, // سؤال الرضا كل فترة
  survey_every_days: 30,
  friday_enabled: true, // رسالة الجمعة
  friday_texts_m: FRIDAY_GREETINGS_M, friday_texts_f: FRIDAY_GREETINGS_F, // صاحب المحل يكدر يعدل الجمل
  ...SEASON_DEFAULTS, // الجمعة ودعاؤها، رمضان، المناسبات، الامتحانات، فخورين بيك
  announce_updates: true, // إشعار «صار شي جديد» بعد كل تحديث
  announce_text: null, // نص «شنو الجديد» (بدونه ما ينرسل إشعار التحديث)
  announce_version: null, // آخر نسخة انرسل عنها إشعار
  announce_menu: null, // آخر إشعار «المنيو تحدّث» انرسل (menu-news.js)
  stamps_per_reward: 10,
  reward_name: 'كوب مجاني من [اختيارك|اختيارچ]', // [للولد|للبنت]
  birthday_enabled: true,
  // جمل التهنئة: كل زبون توصله جملة، وتتبدل كل سنة
  birthday_texts_m: BIRTHDAY_TEXTS_M,
  birthday_texts_f: BIRTHDAY_TEXTS_F,
  // هدية الميلاد يقررها صاحب المحل: none (تهنئة بس) | cup (مشروب مجاني) | discount (خصم) | custom (هدية يكتبها)
  birthday_gift_type: 'none',
  birthday_discount: 20,
  birthday_gift_text: 'قطعة حلو مجانية ويا المشروب',
  birthday_gift_days: 7, // الهدية صالحة كم يوم من يوم الميلاد
  // أكواب الهدية: كل نوع صالح كم يوم (صاحب المحل يحددها). كوب الأختام ما إله مدة
  gift_days_rankup: 30,
  gift_days_monthly: 30,
  gift_days_owner: 14,
  gift_days_draw: 14,
  gift_days_champion: 14,
  gift_lastday_enabled: true, // تذكير «اليوم آخر يوم لهديتك»
  winback_enabled: true,
  winback_days: 14,
  winback_texts_m: WINBACK_TEXTS_M,
  winback_texts_f: WINBACK_TEXTS_F,
  // تذكير "قربت": اللي باقيله كوبين أو أقل وما زارنا من فترة
  nudge_enabled: true,
  wallet_nudge_enabled: true, // 💳 تذكير أصحاب الأندرويد يضيفون الكارت لمحفظة Google
  wake_enabled: true, // 😴 تذكير اللي طفى الإشعارات أو الموقع
  nudge_days: 5,
  nudge_texts_m: NUDGE_TEXTS_M,
  nudge_texts_f: NUDGE_TEXTS_F,
  // رسالة القرب من المحل (Apple Wallet وصفحة الكارت): تتبدل كل كم يوم حتى تبقى جديدة.
  // قائمة للولد وقائمة للبنات: كلام وإطراء مختلف لكل واحد. (nearby_phrases القديمة احتياط)
  nearby_enabled: true,
  nearby_radius_m: 50, // التذكير يطلع ضمن هالمسافة (متر) من باب المحل
  nearby_rotate_days: 3,
  nearby_phrases_m: NEARBY_M,
  nearby_phrases_f: NEARBY_F,
  nearby_phrases: [
    '{name}، [انت قريب|انتِ قريبة] من CHA i ENJOY ☕ باقي {left} على [كوبك|كوبچ] المجاني',
    'ريحة القهوة [واصلتك|واصلتچ]؟ ☕ [مر|مري] علينا يا {name}، لولو [تنتظرك|تنتظرچ]',
    'خطوتين [وتوصل|وتوصلين] لـ CHA i ENJOY 🏮 ختم جديد [يقربك|يقربچ] من رتبة {next}',
    'الجو [يناديك|يناديچ] لكوب دافي ☕ [تعال|تعالي] [خذ|خذي] [ختمك|ختمچ] اليوم',
    'شيف باو [حضّرلك|حضّرلچ] مكان 🐼 باقي {left} و[كوبك|كوبچ] المجاني صار [إلك|إلچ]',
    'تيتا تگول: لا [تعبر|تعبرين] بدون ما [تسلم|تسلمين] 🏮 CHA i ENJOY [قريب منك|قريب منچ]',
  ],
  // موقع CHA i ENJOY (Plus Code 95P3+433 الموصل، دقة ~3 متر). منه تطلع رسالة "قريب من المحل" بـ Apple Wallet و Google Wallet
  latitude: '36.385262',
  longitude: '43.152672',
  referral_enabled: true,
  // ---------- النقاط: كل points_per_stamp نقطة = ختم هدية (تتعبى بالكوب الجاي شوية شوية) ----------
  points_enabled: true,
  points_per_stamp: 100,
  points_values: { welcome: 20, notify: 20, location: 10, wallet: 15, birthday: 10, review: 20, streak: 30, quiet: 15, story: 5 },
  quiet_from: 14, // ساعات الهدوء (بتوقيت بغداد): زيارة بيها تاخذ نقاط
  quiet_to: 17,
  streak_visits: 3, // كم زيارة خلال streak_days يوم = نقاط "الحماس"
  streak_days: 7,
  // هدايا جاهزة بلوحة التحكم والكاشير
  points_presets: [
    { label: '🎉 مناسبة خاصة', points: 20 },
    { label: '🏆 الفوز بمسابقة', points: 50 },
    { label: '💛 اعتذار عن تأخير', points: 30 },
  ],
  // ---------- تقييم Google: الزبون يأكد إنه نشر تقييمه وتنضاف points_values.review فوراً، والمحل يراجع القائمة (النقاط على التقييم نفسه، مو على إنه إيجابي) ----------
  review_url: 'https://share.google/XdlniHyhUIdYT2CyD',
  // ---------- الواتساب من رقم المحل (WhatsApp Business Cloud API) ----------
  wa_enabled: true, // يشتغل لما تنضاف مفاتيح Meta بالسيرفر
  wa_welcome: true, // رسالة ترحيب أول ما يسجل الزبون: شكر + تأكيد التسجيل + صورة بطاقته
  // {gift} = سطر هدية الانضمام (النقاط) إذا موجودة
  welcome_text: 'تم تسجيل[ك|چ] بنجاح 🎉 و[صرت|صرتي] رسمياً من عائلة CHA i ENJOY 🏮 شكراً [لأنك|لأنچ] [اخترتنا|اخترتينا] 💛 [كارتك|كارتچ] جاهز: [اجمع|اجمعي] {left} وبعدها {reward} علينا 🎁{gift} [ننتظرك|ننتظرچ] بأي وقت، مفتحين 24 ساعة ☕',
  wa_auto: true, // الرسائل التلقائية (الميلاد، الاشتياق، قربت، الشهري) تروح واتساب هم
  wa_milestones: true, // الكوب المجاني والرتبة الجديدة توصل واتساب ويا صورة البطاقة
  wa_min_days: 3, // ما نرسل رسالة تسويقية لنفس الزبون أكثر من مرة كل كم يوم
  // الرتب (حسب عدد الكروت المكتملة) ومميزاتها. فارغ = الافتراضي (src/shared/program.js)
  tiers: null,
  rankup_gift: true, // كوب هدية لما يوصل لرتبة جديدة من "يشم" وفوك
  emperor_monthly: true, // كوب مجاني كل شهر لأعلى رتبة
  ...SHILLA_DEFAULTS, // شلّة لولو: نقاط الكوب الكبير ونتلاقى بالمحل
  ...LEAGUE_DEFAULTS, // دوري لولو: الجوائز والسقف بالشهر وساعات النجوم الدبل
  ...GAME_DEFAULTS, // مطبخ لولو: المحاولات والنقاط والحد الشهري وصنف اليوم
  exam_from: '', exam_to: '', // فترة امتحانات الطلاب (YYYY-MM-DD)، الشخصية تشجعهم بيها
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
  fixStoryPreset(db);
  freshLines(db);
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
// النسخة الثالثة: النقاط، الأذونات، تقييم Google، والواتساب
const V3_COLUMNS = {
  points: 'INTEGER NOT NULL DEFAULT 0', total_points: 'INTEGER NOT NULL DEFAULT 0', notify_ok: 'TEXT', location_ok: 'TEXT',
  birth_year: 'INTEGER',
  review_at: 'TEXT', wa_opt_out: 'INTEGER NOT NULL DEFAULT 0', wa_count: 'INTEGER NOT NULL DEFAULT 0', wa_last_at: 'TEXT', wa_inbound_at: 'TEXT',
  bday_gift: 'TEXT', bday_gift_until: 'TEXT', bday_gift_used_at: 'TEXT',
};
// النسخة الرابعة: حسابات الموظفين، رقم الطلب، معلومات الزبون الإضافية
const V4_COLUMNS = {
  is_staff: 'INTEGER NOT NULL DEFAULT 0', staff_at: 'TEXT', occupation: 'TEXT', instagram: 'TEXT', profile_at: 'TEXT', survey_at: 'TEXT', look: 'TEXT', greet_off: 'INTEGER NOT NULL DEFAULT 0',
  perms_free: 'INTEGER NOT NULL DEFAULT 0', paused_at: 'TEXT', paused_why: 'TEXT', // المالك: أعفاه من شرط التفعيل، أو وقّف كارته مؤقتاً
  league_nick: 'TEXT', league_hide: 'INTEGER NOT NULL DEFAULT 0', league_mute: 'INTEGER NOT NULL DEFAULT 0', // الدوري: لقب جاهز، إخفاء الاسم، وإيقاف إشعاراته
  home: 'TEXT', // الرابط اللي الزبون سجل منه (src/home.js)
  notify_off: 'TEXT', location_off: 'TEXT', wake_at: 'TEXT', wake_n: 'INTEGER NOT NULL DEFAULT 0', wallet_at: 'TEXT', wallet_n: 'INTEGER NOT NULL DEFAULT 0', // الكارت النايم: متى انطفت الإشعارات أو الموقع، وآخر تذكير (src/shared/wake.js)
};
const V4_EVENT_COLUMNS = { order_no: 'TEXT', staff_id: 'INTEGER', note: 'TEXT' };
// الستوري صار +5 بس (زر خاص بعد ما يشوفون الستوري). نشيل هدية «ستوري 20» القديمة إذا محفوظة
function fixStoryPreset(d) {
  const row = d.prepare("SELECT value FROM settings WHERE key = 'points_presets'").get();
  if (!row) return;
  try {
    const list = JSON.parse(row.value);
    if (!Array.isArray(list)) return;
    const kept = list.filter((p) => !/ستوري/.test(String(p?.label || '')));
    if (kept.length !== list.length) d.prepare("UPDATE settings SET value = ? WHERE key = 'points_presets'").run(JSON.stringify(kept));
  } catch { /* نخليها مثل ما هي */ }
}

// قوائم الجمل المحفوظة بالإعدادات: إذا هي نفسها قائمتنا القديمة (صاحب المحل ما غيّر بيها شي)، نمسح النسخة المحفوظة
// حتى توصله الجمل الجديدة. وإذا كتب جمله الخاصة أو شال جمل ما تعجبه تبقى قائمته، بس تنشال منها الجمل اللي أوقفناها.
const LINE_LISTS = ['birthday_texts', 'winback_texts', 'nudge_texts', 'nearby_phrases', 'friday_texts', 'pride_texts'].flatMap((k) => [`${k}_m`, `${k}_f`]);
export const listPrint = (key, list) => crypto.createHash('sha1').update(`${key}\n${list.join('\n')}`).digest('hex').slice(0, 16);
function freshLines(d) {
  const retired = new Set(RETIRED_LINES);
  for (const key of LINE_LISTS) {
    const row = d.prepare('SELECT value FROM settings WHERE key = ?').get(key); if (!row) continue;
    let list; try { list = JSON.parse(row.value); } catch { continue; } if (!Array.isArray(list)) continue;
    const known = new Set(DEFAULT_SETTINGS[key]); const kept = list.filter((x) => !retired.has(x));
    const ours = PAST_DEFAULTS.has(listPrint(key, list)) || (kept.length < list.length && kept.every((x) => known.has(x)));
    if (ours) d.prepare('DELETE FROM settings WHERE key = ?').run(key);
    else if (kept.length < list.length) d.prepare('UPDATE settings SET value = ? WHERE key = ?').run(JSON.stringify(kept), key);
  }
}

function migrate(d) {
  const exists = d.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'cards'").get();
  if (!exists) return;
  const have = new Set(d.prepare('PRAGMA table_info(cards)').all().map((c) => c.name));
  for (const [col, type] of Object.entries(V3_COLUMNS)) {
    if (!have.has(col)) d.exec(`ALTER TABLE cards ADD COLUMN ${col} ${type}`);
  }
  for (const [col, type] of Object.entries(V4_COLUMNS)) {
    if (!have.has(col)) d.exec(`ALTER TABLE cards ADD COLUMN ${col} ${type}`);
  }
  const haveG = new Set(d.prepare('PRAGMA table_info(google_objects)').all().map((c) => c.name));
  if (haveG.size && !haveG.has('saved_at')) d.exec('ALTER TABLE google_objects ADD COLUMN saved_at TEXT');
  const haveEv = new Set(d.prepare('PRAGMA table_info(events)').all().map((c) => c.name));
  for (const [col, type] of Object.entries(V4_EVENT_COLUMNS)) {
    if (haveEv.size && !haveEv.has(col)) d.exec(`ALTER TABLE events ADD COLUMN ${col} ${type}`);
  }
  const haveF = new Set(d.prepare('PRAGMA table_info(staff_faces)').all().map((c) => c.name));
  for (const col of ['base', 'power']) if (haveF.size && !haveF.has(col)) d.exec(`ALTER TABLE staff_faces ADD COLUMN ${col} INTEGER`);
  const haveR = new Set(d.prepare('PRAGMA table_info(play_rounds)').all().map((c) => c.name));
  if (haveR.size && !haveR.has('duel')) d.exec('ALTER TABLE play_rounds ADD COLUMN duel INTEGER');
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
// أكواب الهدية الفعّالة لكارت (ما انصرفت وما خلص وقتها)، الأقرب انتهاءً أول
export function activeGiftCupRows(cardId, today) {
  return getDb().prepare('SELECT * FROM gift_cups WHERE card_id = ? AND used_at IS NULL AND expired_at IS NULL AND until >= ? ORDER BY until, id').all(cardId, today);
}

export function getSettings() {
  const rows = getDb().prepare('SELECT key, value FROM settings').all();
  const out = { ...DEFAULT_SETTINGS };
  for (const { key, value } of rows) {
    try { out[key] = JSON.parse(value); } catch { out[key] = value; }
  }
  out.points_values = { ...DEFAULT_SETTINGS.points_values, ...out.points_values }; // طريقة جديدة لجمع النقاط تشتغل حتى إذا المحل حافظ قيمه من قبل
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

// كم رسالة من هذا النوع وصلت هذا الزبون؟ نستخدمها حتى تجيه الجملة اللي بعدها كل مرة وما تتكرر
export const sentCount = (cardId, ...kinds) => getDb().prepare(`SELECT COUNT(*) n FROM card_messages WHERE card_id = ? AND kind IN (${kinds.map(() => '?').join(',')})`).get(cardId, ...kinds).n;
