import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const { runAutomations } = await import('../src/automations.js');
const { localParts } = await import('../src/time.js');
const P = { ...await import('../src/shared/program.js'), ...await import('../src/shared/messages.js') };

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

test('birthday: a varied gendered greeting once a year, and no gift unless the owner picks one', async () => {
  const { md } = localParts();
  const her = L.createCard(person({ name: 'مريم', birthday: `2000-${md}` }));
  const him = L.createCard(person({ name: 'كرار', gender: 'm', birthday: `1999-${md}` }));
  const r = await runAutomations({ force: true });
  assert.equal(r.birthday.audience, 2);
  const a = L.getCardById(her.id); const b = L.getCardById(him.id);
  assert.equal(a.rewards, 0);
  assert.equal(a.bday_gift, null);
  assert.ok(P.BIRTHDAY_TEXTS_F.map((t) => P.renderText(t, { gender: 'f', name: 'مريم' })).includes(a.offer_text), a.offer_text);
  assert.ok(P.BIRTHDAY_TEXTS_M.map((t) => P.renderText(t, { gender: 'm', name: 'كرار' })).includes(b.offer_text), b.offer_text);
  // كل تهنئة تذكر اسم المحل، مو بس اللي انختارت هالمرة
  for (const t of [...P.BIRTHDAY_TEXTS_F, ...P.BIRTHDAY_TEXTS_M]) assert.match(t, /CHA i ENJOY/);
  assert.equal(L.staffCard(a).birthdayGift, null);
  assert.equal((await runAutomations({ force: true })).birthday.audience, 0);
});

test('birthday greetings vary between customers and between years', () => {
  const s = db.getSettings();
  const seen = new Set(Array.from({ length: 30 }, (_, i) => P.birthdayPhrase(s, { id: `card-${i}`, gender: 'f' }, 2026)));
  assert.ok(seen.size >= 4, `only ${seen.size} different greetings`);
  const years = new Set([2026, 2027, 2028, 2029].map((y) => P.birthdayPhrase(s, { id: 'card-x', gender: 'm' }, y)));
  assert.equal(years.size, 4); // كل سنة جملة جديدة
});

test('birthday gift: the owner picks a discount with a time limit; the customer sees the last day, the cashier uses it once', async () => {
  const { md, ymd } = localParts();
  db.setSetting('birthday_gift_type', 'discount'); db.setSetting('birthday_discount', 25); db.setSetting('birthday_gift_days', 3);
  try {
    const c = L.createCard(person({ name: 'نبأ', birthday: `2002-${md}` }));
    await runAutomations({ force: true });
    let card = L.getCardById(c.id);
    const until = P.ymdPlus(ymd, 2);
    assert.equal(card.bday_gift, 'خصم 25% على الطلب');
    assert.equal(card.bday_gift_until, until);
    assert.equal(card.rewards, 0);
    assert.ok(card.offer_text.endsWith(`🎁 هديتچ: خصم 25% على الطلب، صالحة لحد ${P.dayLabel(until)}. اعرضيها للكاشير.`), card.offer_text);
    const pub = L.publicCard(card).birthdayGift;
    assert.deepEqual([pub.text, pub.until, pub.left, pub.lastDay], ['خصم 25% على الطلب', until, 'باقي 3 أيام', false]);
    assert.equal(L.staffCard(card).birthdayGift.untilLabel, P.dayLabel(until));
    const r = await L.useBirthdayGift(card, { staff: 'cashier' });
    assert.equal(r.gift.text, 'خصم 25% على الطلب');
    card = L.getCardById(c.id);
    assert.equal(L.staffCard(card).birthdayGift, null);
    await assert.rejects(L.useBirthdayGift(card), (e) => e.code === 'no_birthday_gift');
    // انتهى وقتها: ما تطلع وما تنستخدم
    exec('UPDATE cards SET bday_gift_used_at = NULL, bday_gift_until = ? WHERE id = ?', P.ymdPlus(ymd, -1), c.id);
    card = L.getCardById(c.id);
    assert.equal(L.publicCard(card).birthdayGift, null);
    await assert.rejects(L.useBirthdayGift(card), (e) => e.code === 'no_birthday_gift');
  } finally { db.setSetting('birthday_gift_type', 'none'); db.setSetting('birthday_gift_days', 7); }
});

test('birthday gift: a free drink or the owner\'s own gift also has a time limit (not an extra cup on the card)', async () => {
  const { md, ymd } = localParts();
  db.setSetting('birthday_gift_type', 'cup'); db.setSetting('birthday_gift_days', 1);
  try {
    const him = L.createCard(person({ name: 'سجاد', gender: 'm', birthday: `2001-${md}` }));
    await runAutomations({ force: true });
    const a = L.getCardById(him.id);
    assert.equal(a.rewards, 0);
    assert.equal(a.bday_gift, 'كوب مجاني من اختيارك');
    assert.equal(a.bday_gift_until, ymd);
    assert.deepEqual([L.publicCard(a).birthdayGift.left, L.publicCard(a).birthdayGift.lastDay], ['اليوم آخر يوم، لحد 12 بالليل', true]);
    db.setSetting('birthday_gift_type', 'custom'); db.setSetting('birthday_gift_text', 'قطعة تشيز كيك هدية');
    const her = L.createCard(person({ name: 'رسل', birthday: `2003-${md}` }));
    await runAutomations({ force: true });
    assert.equal(L.getCardById(her.id).bday_gift, 'قطعة تشيز كيك هدية');
  } finally { db.setSetting('birthday_gift_type', 'none'); db.setSetting('birthday_gift_days', 7); }
});

test('win-back: one personalised message per absence, again only after a new visit', async () => {
  const c = L.createCard(person({ name: 'غدير' }));
  exec('UPDATE cards SET stamps = 7, last_visit_at = ?, created_at = ? WHERE id = ?', daysAgo(20), daysAgo(40), c.id);
  const fresh = L.createCard(person({ name: 'جديد', gender: 'm' }));
  let r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 1);
  const got = L.getCardById(c.id);
  const options = P.WINBACK_TEXTS_F.map((t) => P.renderText(t, P.textContext(got, db.getSettings())));
  assert.ok(options.includes(got.offer_text), got.offer_text);
  assert.match(got.offer_text, /غدير/);
  assert.equal(L.getCardById(fresh.id).offer_text, null);
  r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 0);
  // رجعت زارتنا، وبعدين غابت مرة ثانية
  exec('UPDATE cards SET last_visit_at = ? WHERE id = ?', daysAgo(15), c.id);
  exec("UPDATE card_messages SET at = ? WHERE card_id = ? AND kind = 'winback'", daysAgo(30), c.id);
  r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 1);
});

test('win-back: different customers get different reminder texts', async () => {
  const ids = Array.from({ length: 12 }, (_, i) => L.createCard(person({ name: `زبونة${i}` })).id);
  for (const id of ids) exec('UPDATE cards SET stamps = 2, last_visit_at = ?, created_at = ? WHERE id = ?', daysAgo(25), daysAgo(60), id);
  await runAutomations({ force: true });
  const texts = new Set(ids.map((id) => L.getCardById(id).offer_text.replace(/زبونة\d+/, '')));
  assert.ok(texts.size >= 3, `only ${texts.size} different texts`);
});

test('nudge: "almost there" for customers 1–2 cups away who have not come for a few days', async () => {
  const close = L.createCard(person({ name: 'حيدر', gender: 'm' }));
  const far = L.createCard(person({ name: 'بعيد', gender: 'm' }));
  exec('UPDATE cards SET stamps = 9, visits = 3, last_visit_at = ? WHERE id = ?', daysAgo(6), close.id);
  exec('UPDATE cards SET stamps = 4, visits = 3, last_visit_at = ? WHERE id = ?', daysAgo(6), far.id);
  let r = await runAutomations({ force: true });
  assert.equal(r.nudge.audience, 1);
  const got = L.getCardById(close.id);
  const options = P.NUDGE_TEXTS_M.map((t) => P.renderText(t, P.textContext(got, db.getSettings())));
  assert.ok(options.includes(got.offer_text), got.offer_text);
  assert.match(got.offer_text, /ختم واحد/);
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
  exec("INSERT INTO google_objects (card_id, created_at, saved_at) VALUES (?, ?, ?)", c.id, new Date().toISOString(), new Date().toISOString());
  const before = L.getCardById(c.id).updated_ms;
  const r = await runAutomations({ force: true });
  assert.equal(r.nearby.rotated, true);
  assert.equal(Number(db.getSettings().nearby_phrase_index), Math.floor(Date.now() / 86400000 / Number(db.getSettings().nearby_rotate_days)));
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
