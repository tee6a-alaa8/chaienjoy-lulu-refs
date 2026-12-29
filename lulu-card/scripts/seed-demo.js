// بيانات تجريبية للتجربة المحلية فقط (أسماء وأرقام وهمية). التشغيل: npm run seed
// لا تشغّله على سيرفر الزبائن الحقيقي.
import { openDb, getDb, getSettings, setSetting } from '../src/db.js';
import { createCard, setExtras } from '../src/loyalty.js';
import { tierInfo } from '../src/shared/program.js';
import { localParts } from '../src/time.js';
import { samplePlay } from '../demo/play-seed.js';

openDb();
const db = getDb();
if (db.prepare('SELECT COUNT(*) n FROM cards').get().n > 0 && !process.argv.includes('--force')) {
  console.log('بقاعدة البيانات زبائن، ما ضفت شي. (استخدم --force إذا متأكد)');
  process.exit(0);
}
// [الاسم، الجنس]: أغلب جمهور المحل بنات
const people = [
  ['زينب حسن', 'f'], ['علي كريم', 'm'], ['مريم سعد', 'f'], ['حسين جاسم', 'm'], ['نور الهدى', 'f'], ['سارة محمود', 'f'],
  ['يوسف عمر', 'm'], ['هبة علي', 'f'], ['مصطفى خالد', 'm'], ['رقية أحمد', 'f'], ['عمر فاروق', 'm'], ['دعاء يونس', 'f'],
  ['أحمد سالم', 'm'], ['آية محمد', 'f'], ['محمد ياسين', 'm'], ['رنا طلال', 'f'], ['كرار حيدر', 'm'], ['شهد ماهر', 'f'],
  ['زيد نبيل', 'm'], ['تبارك سامي', 'f'], ['عبدالله رعد', 'm'], ['فاطمة الزهراء', 'f'], ['حيدر عباس', 'm'], ['ملاك وليد', 'f'],
  ['بنين صلاح', 'f'], ['ريام فراس', 'f'], ['غدير منذر', 'f'], ['ليث مهند', 'm'], ['دانية بشار', 'f'], ['إسراء نزار', 'f'],
  ['أمنية عادل', 'f'], ['سجاد رائد', 'm'], ['رسل هاني', 'f'], ['زهراء قاسم', 'f'], ['حوراء ثامر', 'f'], ['يقين سعد', 'f'],
];
const AVATARS = { f: ['lulu', 'noor', 'mimi', 'lin', 'mom', 'teta'], m: ['leo', 'zain', 'omar', 'bao', 'jiddo', 'dad'] };
let seed = 11;
const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
const settings = getSettings();
const per = Number(settings.stamps_per_reward);
const iso = (daysAgo, hour) => {
  const d = new Date(Date.now() - daysAgo * 86400000); d.setUTCHours(hour - 3, Math.floor(rnd() * 60));
  if (d.getTime() > Date.now()) d.setTime(d.getTime() - 86400000); // لا أوقات بالمستقبل
  return d.toISOString();
};
const ins = db.prepare('INSERT INTO events (card_id, type, amount, staff, at) VALUES (?, ?, ?, ?, ?)');
// كم زيارة لكل زبون: أغلبهم قليل، وكم واحد وفي جداً (حتى تبين كل الرتب)
const visitPlan = [118, 72, 64, 38, 33, 31, 24, 21, 18, 16, 14, 12, 11, 10, 9, 9, 8, 7, 6, 6, 5, 5, 4, 4, 3, 3, 3, 2, 2, 2, 1, 1, 1, 0, 0, 0];

people.forEach(([name, gender], i) => {
  const year = new Date().getFullYear() - 17 - Math.floor(rnd() * 18); // أغلب الزبائن من 18 لـ 34
  const bday = rnd() < 0.7 ? `${year}-${1 + Math.floor(rnd() * 12)}-${1 + Math.floor(rnd() * 28)}` : null;
  rnd(); const phone = `0730${String(i + 1).padStart(7, '0')}`; // أرقام عرض متسلسلة، حتى زر الواتساب ما يوصل لشخص حقيقي
  const c = createCard({ name, birthday: bday, phone, gender, consent: true, avatar: `char:${AVATARS[gender][i % AVATARS[gender].length]}` });
  if (i % 3 === 1) setExtras(c, { occupation: 'student' }); // طلاب، حتى تبين رسائل الامتحانات
  const visits = visitPlan[i];
  const joined = visits > 40 ? 300 + Math.floor(rnd() * 60) : visits > 12 ? 90 + Math.floor(rnd() * 90) : Math.floor(rnd() * 60);
  db.prepare('UPDATE cards SET created_at = ? WHERE id = ?').run(iso(joined, 18), c.id);
  db.prepare("UPDATE events SET at = ? WHERE card_id = ? AND type = 'join'").run(iso(joined, 18), c.id);
  let stamps = 0; let rewards = 0; let total = 0; let redeemed = 0; let cardsDone = 0; let last = null;
  // بعضهم صار يبتعد أو غايب (آخر زيارة قبل فترة)
  const lastGap = i % 7 === 5 ? 18 + Math.floor(rnd() * 10) : i % 9 === 4 ? 35 + Math.floor(rnd() * 20) : 0;
  const days = Array.from({ length: visits }, () => lastGap + Math.floor(rnd() * Math.max(1, joined - lastGap + 1))).sort((a, b) => b - a);
  for (const daysAgo of days) {
    const at = iso(daysAgo, 17 + Math.floor(rnd() * 6));
    if (rewards && rnd() < 0.7) { rewards--; redeemed++; ins.run(c.id, 'redeem', 1, 'cashier', at); }
    const n = rnd() < 0.2 ? 2 : 1;
    ins.run(c.id, 'stamp', n, 'cashier', at);
    stamps += n; total += n;
    if (!last || at > last) last = at;
    while (stamps >= per) { stamps -= per; rewards++; cardsDone++; ins.run(c.id, 'reward', 1, 'cashier', at); }
  }
  const tier = tierInfo(cardsDone, stamps, per, settings, gender).key;
  db.prepare('UPDATE cards SET stamps = ?, rewards = ?, total_stamps = ?, total_redeemed = ?, visits = ?, last_visit_at = ?, cards_done = ?, tier = ? WHERE id = ?')
    .run(stamps, rewards, total, redeemed, visits, last, cardsDone, tier, c.id);
});

// الأذونات، النقاط، تقييم Google، وسجل واتساب المحل (حتى تبين بالتجربة). كلها تحت 100 نقطة حتى ما تتحول لأختام
const vals = settings.points_values || {};
const insWa = db.prepare('INSERT INTO wa_messages (card_id, kind, body, variant, mode, status, at) VALUES (?, ?, ?, ?, ?, ?, ?)');
const all = db.prepare('SELECT id, name, gender, created_at, visits, last_visit_at FROM cards ORDER BY rowid').all();
all.forEach((c, i) => {
  const f = c.gender === 'f';
  const joinedAgo = Math.max(0, Math.round((Date.now() - Date.parse(c.created_at)) / 86400000));
  const after = (d) => iso(Math.max(0, joinedAgo - d), 19);
  db.prepare("UPDATE events SET at = ? WHERE card_id = ? AND type = 'points'").run(c.created_at, c.id); // هدية الانضمام والميلاد يوم التسجيل
  let pts = db.prepare("SELECT COALESCE(SUM(amount),0) n FROM events WHERE card_id = ? AND type = 'points'").get(c.id).n;
  const set = {};
  const award = (key, at, staff = key, value = Number(vals[key]) || 0) => { if (value) { ins.run(c.id, 'points', value, staff, at); pts += value; } };
  if (i % 3 !== 2) { set.notify_ok = after(0); award('notify', set.notify_ok); }
  if (i % 2 === 0) { set.location_ok = after(0); award('location', set.location_ok); }
  if (c.visits >= 6 && i % 3 === 0) { set.review_at = after(5); award('review', set.review_at); }
  else if (i % 5 === 1 && c.visits) award('gift', after(3), '📸 ستوري وتاك لحسابنا', 20);
  db.prepare('UPDATE cards SET points = ?, total_points = ?, notify_ok = ?, location_ok = ?, review_at = ?, wa_opt_out = ? WHERE id = ?')
    .run(pts, pts, set.notify_ok || null, set.location_ok || null, set.review_at || null, i === 7 ? 1 : 0, c.id);
  // واتساب: الترحيب للجدد، والكوب المجاني للي كمّلوا كارت قريب
  let n = 0;
  const first = c.name.split(' ')[0];
  if (joinedAgo <= 45) insWa.run(c.id, 'welcome', `تم تسجيل${f ? 'چ' : 'ك'} بنجاح 🎉 و${f ? 'صرتي' : 'صرت'} رسمياً من عائلة CHA i ENJOY 🏮`, n++ % 5, 'template', 'read', c.created_at);
  const reward = db.prepare("SELECT at FROM events WHERE card_id = ? AND type = 'reward' ORDER BY id DESC LIMIT 1").get(c.id);
  if (reward && Date.now() - Date.parse(reward.at) < 30 * 86400000) {
    insWa.run(c.id, 'reward', `مبروك يا ${first}! ${f ? 'كمّلتي' : 'كمّلت'} الكارت و${f ? 'صار عندچ' : 'صار عندك'} كوب مجاني 🎁`, n++ % 5, 'template', i % 2 ? 'read' : 'delivered', reward.at);
  }
  if (n) db.prepare('UPDATE cards SET wa_count = ? WHERE id = ?').run(n, c.id);
});

const offer = '☔ جو المطر يريدله هوت چوكليت. لولو تنتظركم';
db.prepare("INSERT INTO messages (kind, body, segment, audience, delivered, at) VALUES ('broadcast', ?, 'all', 33, 19, ?)").run(offer, iso(3, 20));
db.prepare("INSERT INTO messages (kind, body, segment, audience, delivered, at) VALUES ('nudge', ?, 'auto', 4, 3, ?)")
  .run('🎯 قرّبت على الكوب (جمل متعددة)', iso(2, 20));
db.prepare("INSERT INTO messages (kind, body, segment, audience, delivered, at) VALUES ('winback', ?, 'auto', 5, 3, ?)")
  .run('🥺 اشتقنالك (جمل متعددة)', iso(1, 20));
db.prepare('UPDATE cards SET offer_text = ?, offer_at = ? WHERE rowid % 3 = 0').run(offer, iso(3, 20));
// آراء وطلبات تجريبية: وحدة للكل، وحدة لصاحب المحل بس، ووحدة انرد عليها
const insFb = db.prepare('INSERT INTO feedback (card_id, kind, audience, body, status, reply, done_by, at, done_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
const fbFor = (i) => all[i % all.length].id;
insFb.run(fbFor(1), 'opinion', 'all', 'الهوت چوكليت كلش طيب 😍 بس الموسيقى شوية عالية بالطابق الثاني', 'new', null, null, iso(0, 10), null);
insFb.run(fbFor(4), 'request', 'owner', 'ممكن تسوون مشروب بدون سكر للي يتبعون دايت؟', 'new', null, null, iso(1, 21), null);
insFb.run(fbFor(6), 'request', 'all', 'ياريت يصير شاحن موبايل على الطاولات', 'done', 'أكيد! انضافت شواحن بالطابق الأول من هالأسبوع 🔌', 'owner', iso(4, 18), iso(3, 12));
// مطبخ لولو: جولات ونقاط معلقة وملصقات وبطل الأسبوع الفات
const kit = samplePlay(db.prepare('SELECT id, is_staff FROM cards ORDER BY rowid').all(), localParts().ymd);
const put = (table, rows) => { if (!rows.length) return; const k = Object.keys(rows[0]); const q = db.prepare(`INSERT INTO ${table} (${k.join(', ')}) VALUES (${k.map(() => '?').join(', ')})`); rows.forEach((r) => q.run(...k.map((x) => r[x]))); };
put('play_rounds', kit.rounds); put('play_points', kit.points); put('play_stickers', kit.stickers.map((x) => ({ ...x, last_at: x.first_at }))); put('play_missions', kit.missions); put('play_champions', kit.champions);
setSetting('last_auto_run', '');
console.log(`✓ انضافوا ${people.length} زبون تجريبي`);
