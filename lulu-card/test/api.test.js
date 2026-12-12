import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';

await setup();
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const json = (method, body, cookie) => ({
  method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined,
});
async function login(pin) {
  const r = await fetch(`${base}/api/staff/login`, json('POST', { pin }));
  return { status: r.status, cookie: (r.headers.get('set-cookie') || '').split(';')[0], body: await r.json() };
}

let card;

test('customer joins and opens the card', async () => {
  const r = await fetch(`${base}/api/join`, json('POST', { name: 'دعاء', birthday: '07-21' }));
  assert.equal(r.status, 201);
  card = await r.json();
  const c = await (await fetch(`${base}/api/card/${card.token}`)).json();
  assert.equal(c.card.name, 'دعاء');
  assert.equal(c.card.perReward, 6);
  assert.equal(c.channels.apple, false);
  assert.ok(c.channels.vapidPublicKey.length > 40);
  assert.equal(c.brand.phone, '07775997700');
  assert.equal((await fetch(`${base}/api/card/nope`)).status, 404);
  const qr = await fetch(`${base}/api/card/${card.token}/qr.svg`);
  assert.match(await qr.text(), /<svg/);
  assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
});

test('short link redirects to the card page', async () => {
  const r = await fetch(`${base}/c/${card.token}`, { redirect: 'manual' });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), `/card.html?t=${card.token}`);
});

test('cashier needs the right PIN; owner pages need the owner PIN', async () => {
  assert.equal((await login('000000')).status, 401);
  const cashier = await login('111111');
  assert.equal(cashier.body.role, 'cashier');
  assert.equal((await fetch(`${base}/api/staff/card/${card.code}`)).status, 401);
  const look = await fetch(`${base}/api/staff/card/${card.code}`, { headers: { cookie: cashier.cookie } });
  assert.equal(look.status, 200);
  assert.equal((await fetch(`${base}/api/admin/stats`, { headers: { cookie: cashier.cookie } })).status, 401);
  const owner = await login('999999');
  assert.equal((await fetch(`${base}/api/admin/stats`, { headers: { cookie: owner.cookie } })).status, 200);
  assert.equal((await fetch(`${base}/api/staff/card/${card.code}`, { headers: { cookie: 'lc_session=owner.9999999999999.forged' } })).status, 401);
});

test('stamp through the API, duplicate guard returns 409 with seconds', async () => {
  const { cookie } = await login('111111');
  let r = await fetch(`${base}/api/staff/card/${card.code}/stamp`, json('POST', { count: 2 }, cookie));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).card.stamps, 2);
  r = await fetch(`${base}/api/staff/card/${card.code}/stamp`, json('POST', {}, cookie));
  assert.equal(r.status, 409);
  const body = await r.json();
  assert.equal(body.error, 'recent_stamp');
  assert.equal(typeof body.seconds, 'number');
  r = await fetch(`${base}/api/staff/card/${card.code}/stamp`, json('POST', { force: true, count: 4 }, cookie));
  const done = await r.json();
  assert.equal(done.earned, 1);
  r = await fetch(`${base}/api/staff/card/${card.code}/redeem`, json('POST', {}, cookie));
  assert.equal((await r.json()).card.rewards, 0);
});

test('owner: settings validation, broadcast, gift, export', async () => {
  const { cookie } = await login('999999');
  let r = await fetch(`${base}/api/admin/settings`, json('PUT', { stamps_per_reward: 50 }, cookie));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { stamps_per_reward: 8, latitude: '36.34', maps_url: 'http://insecure' }, cookie));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { stamps_per_reward: 8, latitude: '36.34', reward_name: 'مشروب مجاني' }, cookie));
  const s = (await r.json()).settings;
  assert.equal(s.stamps_per_reward, 8);
  assert.equal(s.latitude, '36.34');
  r = await fetch(`${base}/api/admin/broadcast`, json('POST', { text: 'جو المطر: هوت چوكليت ينتظرك ☔', segment: 'active' }, cookie));
  const b = await r.json();
  assert.equal(b.audience, 1);
  r = await fetch(`${base}/api/admin/card/${card.code}/gift`, json('POST', {}, cookie));
  assert.equal((await r.json()).card.rewards, 1);
  r = await fetch(`${base}/api/admin/export.csv`, { headers: { cookie } });
  const csv = await r.text();
  assert.ok(csv.includes('دعاء'));
  const msgs = await (await fetch(`${base}/api/admin/messages`, { headers: { cookie } })).json();
  assert.ok(msgs.messages.length >= 1);
});

test('only wrong PINs count toward the login lockout', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await login('111111')).status, 200);
  for (let i = 0; i < 8; i++) assert.equal((await login('123456')).status, 401);
  assert.equal((await login('111111')).status, 429);
});

test('customer can add a web-push subscription and delete the card', async () => {
  let r = await fetch(`${base}/api/card/${card.token}/push`, json('POST', { subscription: { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'k', auth: 'a' } } }));
  assert.equal(r.status, 201);
  r = await fetch(`${base}/api/card/${card.token}/push`, json('POST', { subscription: { endpoint: 'javascript:alert(1)' } }));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/card/${card.token}`, json('DELETE'));
  assert.equal(r.status, 200);
  assert.equal((await fetch(`${base}/api/card/${card.token}`)).status, 404);
});
