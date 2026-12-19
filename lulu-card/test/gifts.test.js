// أكواب الهدية إلها مدة يحددها صاحب المحل: كوب الترقية، هدية الإمبراطور الشهرية، هدية صاحب المحل، وجائزة السحب
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const P = await import('../src/shared/program.js');
const { localParts } = await import('../src/time.js');
const { runAutomations } = await import('../src/automations.js');
const { passJson } = await import('../src/wallet/pass.js');
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const exec = (sql, ...a) => db.getDb().prepare(sql).run(...a);
const json = (method, body, cookie) => ({
  method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined,
});
const login = async (pin) => ((await fetch(`${base}/api/staff/login`, json('POST', { pin }))).headers.get('set-cookie') || '').split(';')[0];
const today = () => localParts().ymd;

test('rank-up gift cup: valid for the owner-set days, shown on the card, and spent before the earned cups', async () => {
  db.setSetting('gift_days_rankup', 30);
  const c = L.createCard(person({ name: 'رسل' }));
  for (let i = 0; i < 3; i++) await L.addStamps(L.getCardById(c.id), { count: 10, force: true });
  const card = L.getCardById(c.id);
  assert.equal(card.cards_done, 3);
  assert.equal(card.rewards, 4); // 3 أكواب أختام + كوب الترقية
  const cups = L.publicCard(card).giftCups;
  assert.equal(cups.length, 1);
  assert.equal(cups[0].source, 'rankup');
  assert.equal(cups[0].until, P.ymdPlus(today(), 29));
  assert.equal(cups[0].left, 'باقي 30 يوم');
  assert.match(card.notice_text, /صالح لحد/);
  assert.deepEqual(L.staffCard(card).giftCups.map((g) => g.label), ['🎊 كوب الترقية']);

  const r = await L.redeem(card);
  assert.equal(r.giftCup.source, 'rankup');
  assert.equal(r.card.rewards, 3);
  assert.deepEqual(L.publicCard(r.card).giftCups, []);
  const r2 = await L.redeem(r.card);
  assert.equal(r2.giftCup, null); // كوب أختام عادي، ما إله مدة
  assert.equal(r2.card.rewards, 2);
});

test('expired gift cups leave the card, once, and show in its history', () => {
  const c = L.createCard(person({ name: 'نبأ' }));
  L.addGiftCup(c.id, 'owner', { today: P.ymdPlus(today(), -20) }); // صالح 14 يوم: خلص
  const live = L.addGiftCup(c.id, 'draw', { today: today() });
  assert.equal(L.getCardById(c.id).rewards, 2);
  assert.deepEqual(L.expireGiftCups({ today: today() }), [c.id]);
  assert.deepEqual(L.expireGiftCups({ today: today() }), []);
  const card = L.getCardById(c.id);
  assert.equal(card.rewards, 1);
  const pub = L.publicCard(card);
  assert.deepEqual(pub.giftCups.map((g) => [g.source, g.until]), [['draw', live]]);
  assert.equal(pub.history[0].type, 'gift_expired');
});

test('an expired cup is never spent: redeem refuses when only that cup was left', async () => {
  const c = L.createCard(person({ name: 'ضحى' }));
  L.addGiftCup(c.id, 'owner', { today: P.ymdPlus(today(), -30) });
  await assert.rejects(L.redeem(L.getCardById(c.id)), { code: 'no_reward' });
  assert.equal(L.getCardById(c.id).rewards, 0);
});

test('owner gift: valid for the owner-set days, the message says until when, and the cashier redeem names it', async () => {
  const owner = await login('999999');
  const cashier = await login('111111');
  let r = await fetch(`${base}/api/admin/settings`, json('PUT', { gift_days_owner: 0 }, owner));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { gift_days_draw: 91 }, owner));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { gift_days_owner: 3, gift_lastday_enabled: false }, owner));
  const s = (await r.json()).settings;
  assert.equal(s.gift_days_owner, 3);
  assert.equal(s.gift_lastday_enabled, false);

  const c = L.createCard(person({ name: 'كرار', gender: 'm' }));
  r = await fetch(`${base}/api/admin/card/${c.code}/gift`, json('POST', {}, owner));
  const g = await r.json();
  assert.equal(g.until, P.ymdPlus(today(), 2));
  assert.equal(g.untilLabel, P.dayLabel(g.until));
  assert.equal(g.card.giftCups[0].left, 'باقي 3 أيام');
  assert.ok(L.getCardById(c.id).offer_text.endsWith(`⏳ صالح لحد ${P.dayLabel(g.until)}`));

  r = await fetch(`${base}/api/staff/card/${c.code}/redeem`, json('POST', { orderNo: '2001' }, cashier));
  const red = await r.json();
  assert.equal(red.giftCup.label, '🎁 هدية من CHA i ENJOY');
  assert.deepEqual(red.card.giftCups, []);
  db.setSetting('gift_days_owner', 14);
  db.setSetting('gift_lastday_enabled', true);
});

test('draw prizes are timed with the draw days', async () => {
  db.setSetting('gift_days_draw', 5);
  const c = L.createCard(person({ name: 'فاطمة' }));
  exec("UPDATE cards SET last_visit_at = ?, visits = 1 WHERE id = ?", new Date().toISOString(), c.id);
  const before = L.getCardById(c.id).rewards;
  const r = await L.runDraw({ segment: 'all', winners: 50, gift: true }); // كل كروت هذا الملف أقل من 50، فالكل يفوز
  assert.ok(r.pool < 50);
  const card = L.getCardById(c.id);
  assert.equal(card.rewards, before + 1);
  const cup = L.publicCard(card).giftCups.find((g) => g.source === 'draw');
  assert.equal(cup.until, P.ymdPlus(today(), 4));
  assert.equal(cup.label, '🎉 جائزة السحب');
  assert.match(card.offer_text, /فزتي بسحب CHA i ENJOY.*صالح لحد/);
  db.setSetting('gift_days_draw', 14);
});

test('monthly emperor cup is timed, and the last day sends one reminder', async () => {
  db.setSetting('gift_days_monthly', 10);
  db.setSetting('last_month_run', '');
  const c = L.createCard(person({ name: 'زهراء' }));
  exec('UPDATE cards SET cards_done = 12, tier = ? WHERE id = ?', 'emperor', c.id);
  let r = await runAutomations({ force: true });
  assert.ok(r.monthly.audience >= 1);
  let card = L.getCardById(c.id);
  assert.match(card.offer_text, /الإمبراطورة/);
  assert.match(card.offer_text, /صالح لحد/);
  const monthly = L.publicCard(card).giftCups.find((g) => g.source === 'monthly');
  assert.equal(monthly.until, P.ymdPlus(today(), 9));

  // كوب آخر يومه اليوم: تذكير وحدة بس
  const d = L.createCard(person({ name: 'مريم' }));
  L.addGiftCup(d.id, 'rankup', { today: P.ymdPlus(today(), -29) });
  assert.equal(L.publicCard(L.getCardById(d.id)).giftCups[0].lastDay, true);
  r = await runAutomations({ force: true });
  assert.equal(r.lastday.audience, 1);
  card = L.getCardById(d.id);
  assert.match(card.offer_text, /^⏳ مريم، اليوم آخر يوم لهديتچ: 🎊 كوب الترقية\. مري علينا/);
  r = await runAutomations({ force: true });
  assert.equal(r.lastday.audience, 0);
  db.setSetting('gift_days_monthly', 30);
});

test('wallet pass back shows each gift cup with its last day', () => {
  const c = L.createCard(person({ name: 'آية' }));
  const until = L.addGiftCup(c.id, 'owner', { today: today() });
  const j = passJson(L.getCardById(c.id));
  const f = j.storeCard.backFields.find((x) => x.key === 'giftcups');
  assert.equal(f.label, '🎁 أكواب هديتچ');
  assert.match(f.value, new RegExp(`هدية من CHA i ENJOY: صالح لحد ${P.dayLabel(until)}`));
});
