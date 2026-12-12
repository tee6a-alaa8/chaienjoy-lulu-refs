// بيانات تجريبية للتجربة المحلية فقط (أسماء وهمية). التشغيل: npm run seed
// لا تشغّله على سيرفر الزبائن الحقيقي.
import { openDb, getDb, setSetting } from '../src/db.js';
import { createCard } from '../src/loyalty.js';

openDb();
const db = getDb();
if (db.prepare('SELECT COUNT(*) n FROM cards').get().n > 0 && !process.argv.includes('--force')) {
  console.log('بقاعدة البيانات زبائن، ما ضفت شي. (استخدم --force إذا متأكد)');
  process.exit(0);
}
const names = ['زينب', 'علي', 'مريم', 'حسين', 'نور', 'سارة', 'يوسف', 'هبة', 'مصطفى', 'رقية', 'عمر', 'دعاء', 'أحمد', 'آية', 'محمد', 'رنا', 'كرار', 'شهد', 'زيد', 'تبارك', 'عبدالله', 'فاطمة', 'حيدر', 'ملاك', null, null];
let seed = 7;
const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
const per = 6;
const iso = (daysAgo, hour) => {
  const d = new Date(Date.now() - daysAgo * 86400000); d.setUTCHours(hour - 3, Math.floor(rnd() * 60));
  if (d.getTime() > Date.now()) d.setTime(d.getTime() - 86400000); // لا أوقات بالمستقبل
  return d.toISOString();
};
const ins = db.prepare('INSERT INTO events (card_id, type, amount, staff, at) VALUES (?, ?, ?, ?, ?)');

for (let i = 0; i < 42; i++) {
  const name = names[i % names.length];
  const bday = rnd() < 0.7 ? `${1 + Math.floor(rnd() * 12)}-${1 + Math.floor(rnd() * 28)}` : null;
  const c = createCard({ name, birthday: bday });
  const joined = Math.floor(rnd() * 40);
  db.prepare('UPDATE cards SET created_at = ? WHERE id = ?').run(iso(joined, 18), c.id);
  db.prepare("UPDATE events SET at = ? WHERE card_id = ? AND type = 'join'").run(iso(joined, 18), c.id);
  const visits = Math.floor(rnd() * rnd() * 14) + (rnd() < 0.85 ? 1 : 0);
  let stamps = 0; let rewards = 0; let total = 0; let redeemed = 0; let last = null;
  // الزيارات بالترتيب (الأقدم أول)، والمشروب المجاني ينصرف بزيارة بعد اللي كمّل بيها الأختام
  const days = Array.from({ length: visits }, () => Math.floor(rnd() * (joined + 1))).sort((a, b) => b - a);
  for (const daysAgo of days) {
    const at = iso(daysAgo, 17 + Math.floor(rnd() * 6));
    if (rewards && rnd() < 0.6) { rewards--; redeemed++; ins.run(c.id, 'redeem', 1, 'cashier', at); }
    const n = rnd() < 0.2 ? 2 : 1;
    ins.run(c.id, 'stamp', n, 'cashier', at);
    stamps += n; total += n;
    if (!last || at > last) last = at;
    while (stamps >= per) { stamps -= per; rewards++; ins.run(c.id, 'reward', 1, 'cashier', at); }
  }
  db.prepare('UPDATE cards SET stamps = ?, rewards = ?, total_stamps = ?, total_redeemed = ?, visits = ?, last_visit_at = ? WHERE id = ?')
    .run(stamps, rewards, total, redeemed, visits, last, c.id);
}
const mid = db.prepare("INSERT INTO messages (kind, body, segment, audience, delivered, at) VALUES ('broadcast', ?, 'all', 38, 21, ?)")
  .run('☔ جو المطر يريدله هوت چوكليت، لولو تنتظرك', iso(3, 19)).lastInsertRowid;
db.prepare("INSERT INTO messages (kind, body, segment, audience, delivered, at) VALUES ('winback', ?, 'auto', 5, 3, ?)")
  .run('اشتقنالك! 🥺 صارلك فترة ما مريت علينا. تعال هالأسبوع ولولو تنتظرك', iso(1, 19));
db.prepare("UPDATE cards SET offer_text = ?, offer_at = ? WHERE rowid % 3 = 0").run('☔ جو المطر يريدله هوت چوكليت، لولو تنتظرك', iso(3, 19));
setSetting('last_auto_run', '');
console.log('✓ انضافت 42 زبون تجريبي', mid ? '' : '');
