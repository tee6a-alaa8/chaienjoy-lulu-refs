import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const { runAutomations } = await import('../src/automations.js');
const { localParts } = await import('../src/time.js');
const { nearbyPhraseIndex } = await import('../src/shared/program.js');

const exec = (sql, ...a) => db.getDb().prepare(sql).run(...a);
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();

test('waits for the send hour and runs once a day', async () => {
  db.setSetting('send_hour', 23);
  const early = new Date('2026-12-12T08:00:00Z'); // 11:00 بغداد
  assert.equal((await runAutomations({ now: early })).skipped, true);
  db.setSetting('send_hour', 10);
  assert.equal((await runAutomations({ now: early })).skipped, false);
  assert.equal((await runAutomations({ now: early })).skipped, true);
});

test('birthday: gendered message + free cup once a year', async () => {
  const { md } = localParts();
  const her = L.createCard(person({ name: 'مريم', birthday: `2000-${md}` }));
  const him = L.createCard(person({ name: 'كرار', gender: 'm', birthday: `1999-${md}` }));
  const r = await runAutomations({ force: true });
  assert.equal(r.birthday.audience, 2);
  const a = L.getCardById(her.id);
  assert.equal(a.rewards, 1);
  assert.equal(a.offer_text, 'كل عام وانتِ بخير يا مريم 🎂 عائلة لولو حاطتلچ كوب مجاني بالكارت، تعالي خذيه!');
  assert.equal(L.getCardById(him.id).offer_text, 'كل عام وانت بخير يا كرار 🎂 عائلة لولو حاطتلك كوب مجاني بالكارت، تعال خذه!');
  const again = await runAutomations({ force: true });
  assert.equal(again.birthday.audience, 0);
  assert.equal(L.getCardById(her.id).rewards, 1);
});

test('win-back: one personalised message per absence, again only after a new visit', async () => {
  const c = L.createCard(person({ name: 'غدير' }));
  exec('UPDATE cards SET stamps = 7, last_visit_at = ?, created_at = ? WHERE id = ?', daysAgo(20), daysAgo(40), c.id);
  const fresh = L.createCard(person({ name: 'جديد', gender: 'm' }));
  let r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 1);
  assert.equal(L.getCardById(c.id).offer_text, 'اشتقنالچ يا غدير 🥺 صارلچ فترة ما مريتي علينا. باقي 3 أكواب على كوبچ المجاني، ولولو تنتظرچ');
  assert.equal(L.getCardById(fresh.id).offer_text, null);
  r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 0);
  // رجعت زارتنا، وبعدين غابت مرة ثانية
  exec('UPDATE cards SET last_visit_at = ? WHERE id = ?', daysAgo(15), c.id);
  exec("UPDATE card_messages SET at = ? WHERE card_id = ? AND kind = 'winback'", daysAgo(30), c.id);
  r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 1);
});

test('nudge: "almost there" for customers 1–2 cups away who have not come for a few days', async () => {
  const close = L.createCard(person({ name: 'حيدر', gender: 'm' }));
  const far = L.createCard(person({ name: 'بعيد', gender: 'm' }));
  exec('UPDATE cards SET stamps = 9, visits = 3, last_visit_at = ? WHERE id = ?', daysAgo(6), close.id);
  exec('UPDATE cards SET stamps = 4, visits = 3, last_visit_at = ? WHERE id = ?', daysAgo(6), far.id);
  let r = await runAutomations({ force: true });
  assert.equal(r.nudge.audience, 1);
  assert.equal(L.getCardById(close.id).offer_text, 'حيدر، باقي كوب واحد بس على كوب مجاني من اختيارك 🎁 نشوفك اليوم؟');
  r = await runAutomations({ force: true });
  assert.equal(r.nudge.audience, 0);
});

test('monthly: the top rank (emperor/empress) gets a free cup once a month', async () => {
  const queen = L.createCard(person({ name: 'آية' }));
  exec('UPDATE cards SET cards_done = 10, total_stamps = 100, visits = 60, last_visit_at = ? WHERE id = ?', daysAgo(1), queen.id);
  db.setSetting('last_month_run', '2000-01');
  let r = await runAutomations({ force: true });
  assert.equal(r.monthly.audience, 1);
  const q = L.getCardById(queen.id);
  assert.equal(q.rewards, 1);
  assert.match(q.offer_text, /^👑 آية، هدية الإمبراطورة لهذا الشهر وصلت: كوب مجاني من اختيارچ صار بكارتچ/);
  assert.match(q.offer_text, /لأنچ من أوفى/);
  r = await runAutomations({ force: true });
  assert.equal(r.monthly.audience, 0);
});

test('nearby phrase rotation refreshes Wallet cards silently', async () => {
  db.setSetting('nearby_phrase_index', -1);
  const c = L.createCard(person());
  exec("INSERT INTO google_objects (card_id, created_at) VALUES (?, ?)", c.id, new Date().toISOString());
  const before = L.getCardById(c.id).updated_ms;
  const r = await runAutomations({ force: true });
  assert.equal(r.nearby.rotated, true);
  assert.equal(Number(db.getSettings().nearby_phrase_index), nearbyPhraseIndex(db.getSettings()));
  assert.ok(L.getCardById(c.id).updated_ms >= before);
  assert.equal(L.getCardById(c.id).offer_text, null); // تحديث صامت: بدون رسالة
  assert.equal((await runAutomations({ force: true })).nearby.rotated, false);
});

test('turning an automation off stops it', async () => {
  db.setSetting('winback_enabled', false);
  const c = L.createCard(person());
  exec('UPDATE cards SET created_at = ? WHERE id = ?', daysAgo(60), c.id);
  const r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 0);
});
