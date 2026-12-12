import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, ageLastStamp } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const { resetPushForTests, saveSubscription } = await import('../src/push.js');

const sent = [];
resetPushForTests(async (sub, data) => { sent.push(JSON.parse(data)); });

test('join creates a card with a short readable code', () => {
  const c = L.createCard({ name: '  زينب  ', birthday: '2001-3-7', phone: '0777 123 4567' });
  assert.match(c.code, /^[ACDEFHJKMNPRTUVWXY34679]{6}$/);
  assert.equal(c.name, 'زينب');
  assert.equal(c.birthday, '03-07');
  assert.equal(c.phone, '07771234567');
  assert.ok(c.token.length >= 16);
  assert.equal(L.getCardByCode(c.code.toLowerCase().split('').join(' ')).id, c.id);
});

test('bad birthday is ignored at join, and locked once set', () => {
  const c = L.createCard({ birthday: '02-31' });
  assert.equal(c.birthday, null);
  const u = L.updateProfile(c, { birthday: '02-29' });
  assert.equal(u.birthday, '02-29');
  assert.throws(() => L.updateProfile(u, { birthday: '05-05' }), /محفوظ/);
});

test('six stamps make a free drink, extra stamps carry over', async () => {
  const c = L.createCard({ name: 'علي' });
  let r = await L.addStamps(c, { count: 4 });
  assert.equal(r.card.stamps, 4); assert.equal(r.earned, 0);
  ageLastStamp(db, c.id);
  r = await L.addStamps(r.card, { count: 3 });
  assert.equal(r.card.stamps, 1); assert.equal(r.card.rewards, 1); assert.equal(r.earned, 1);
  assert.equal(r.card.visits, 2);
  assert.equal(r.card.total_stamps, 7);
});

test('a second stamp within 45 seconds needs confirmation', async () => {
  const c = L.createCard();
  await L.addStamps(c);
  await assert.rejects(L.addStamps(L.getCardById(c.id)), (e) => e.code === 'recent_stamp' && e.status === 409);
  const r = await L.addStamps(L.getCardById(c.id), { force: true });
  assert.equal(r.card.stamps, 2);
});

test('stamp count must be 1..10', async () => {
  const c = L.createCard();
  await assert.rejects(L.addStamps(c, { count: 0 }), /1 إلى 10/);
  await assert.rejects(L.addStamps(c, { count: 11 }), /1 إلى 10/);
});

test('redeem uses one free drink and fails when none', async () => {
  const c = L.createCard();
  await assert.rejects(L.redeem(c), (e) => e.code === 'no_reward');
  await L.addStamps(c, { count: 6 });
  const r = await L.redeem(L.getCardById(c.id));
  assert.equal(r.card.rewards, 0); assert.equal(r.card.total_redeemed, 1);
});

test('referral: friend first stamp gives the inviter one bonus stamp, only once', async () => {
  const inviter = L.createCard({ name: 'سارة' });
  const friend = L.createCard({ name: 'نور', ref: inviter.code });
  assert.equal(friend.referred_by, inviter.id);
  const r = await L.addStamps(friend);
  assert.equal(r.referral.referrerCode, inviter.code);
  assert.equal(L.getCardById(inviter.id).stamps, 1);
  ageLastStamp(db, friend.id);
  await L.addStamps(L.getCardById(friend.id));
  assert.equal(L.getCardById(inviter.id).stamps, 1);
});

test('web push goes to subscribed cards; stamp text says how many are left', async () => {
  const c = L.createCard();
  assert.equal(saveSubscription(c.id, { endpoint: 'http://not-https', keys: { p256dh: 'a', auth: 'b' } }), false);
  assert.ok(saveSubscription(c.id, { endpoint: 'https://push.example/abc', keys: { p256dh: 'x', auth: 'y' } }));
  sent.length = 0;
  const r = await L.addStamps(c, { count: 2 });
  assert.equal(sent.length, 1);
  assert.match(sent[0].body, /باقي 4/);
  assert.equal(sent[0].url, `/card.html?t=${c.token}`);
  assert.deepEqual(L.getCardById(c.id).notice_text, sent[0].body);
  assert.equal(r.card.stamps, 2);
});

test('broadcast reaches the right segment and becomes the card offer', async () => {
  const before = L.segmentCount('all');
  const r = await L.broadcast('  عرض اليوم: البوبل كراميل بـ 4,000  ', 'all');
  assert.equal(r.audience, before);
  assert.ok(r.delivered >= 1);
  const any = db.getDb().prepare('SELECT * FROM cards LIMIT 1').get();
  assert.equal(any.offer_text, 'عرض اليوم: البوبل كراميل بـ 4,000');
  await assert.rejects(L.broadcast('   '), /اكتب/);
  const withRewards = await L.broadcast('مشروبك المجاني ينتظرك', 'rewards');
  assert.equal(withRewards.audience, L.segmentCount('rewards'));
  assert.ok(L.listMessages().some((m) => m.id === withRewards.id));
});

test('stats and customer search', async () => {
  const s = L.stats();
  assert.ok(s.customers >= 8);
  assert.ok(s.visitsThisWeek >= 5);
  assert.equal(typeof s.returningRate, 'number');
  const found = L.listCustomers({ q: 'زينب' });
  assert.equal(found[0].name, 'زينب');
});

test('delete removes the card and its data', async () => {
  const c = L.createCard({ name: 'حذف' });
  await L.addStamps(c);
  L.deleteCard(c);
  assert.equal(L.getCardById(c.id), null);
  assert.equal(db.getDb().prepare('SELECT COUNT(*) n FROM events WHERE card_id = ?').get(c.id).n, 0);
});
