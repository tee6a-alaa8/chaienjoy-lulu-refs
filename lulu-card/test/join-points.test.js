// نقاط التسجيل تنضاف بس على الخطوات المكتملة، وتقييم Google ينضاف أول ما الزبون يأكد
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const db = await setup();
db.setSetting('require_perms', true);
db.setSetting('latitude', 36.37); db.setSetting('longitude', 43.15);
const L = await import('../src/loyalty.js');
const { BRAND } = await import('../src/config.js');
const { createEngine, stateFromSeed } = await import('../demo/engine.js');
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());
const json = (method, body, cookie) => ({ method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
const login = async (pin) => ((await fetch(`${base}/api/staff/login`, json('POST', { pin }))).headers.get('set-cookie') || '').split(';')[0];
const pts = (id) => L.getCardById(id).points;
const engine = () => createEngine(stateFromSeed({ brand: BRAND, settings: { ...db.DEFAULT_SETTINGS, require_perms: true, latitude: 36.37, longitude: 43.15 }, cards: [], events: [], messages: [], waMessages: [] }, Date.now()));
const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'k', auth: 'a' } };

test('signing up alone gives no points; each step pays when it is done, and the join gift comes last', async () => {
  let r = await fetch(`${base}/api/join`, json('POST', person({ name: 'رامي', gender: 'm' })));
  const { token } = await r.json(); const id = L.getCardByToken(token).id;
  assert.equal(pts(id), 0);
  assert.match(L.welcomeText(L.getCardById(id)), /هدية الانضمام 20 نقطة ⭐ تنضاف أول ما تفعّل الإشعارات والموقع/);
  r = await (await fetch(`${base}/api/card/${token}/perm`, json('POST', { kind: 'location' }))).json();
  assert.equal(r.award.points, 10); assert.equal(r.welcome, 0); assert.equal(pts(id), 10);
  assert.equal(r.card.points.ways.find((w) => w.key === 'welcome').done, false);
  await fetch(`${base}/api/card/${token}/push`, json('POST', { subscription: sub }));
  assert.equal(pts(id), 50); // 10 موقع + 20 إشعارات + 20 اكتمال التسجيل
  await fetch(`${base}/api/card/${token}/perm`, json('POST', { kind: 'location' }));
  assert.equal(pts(id), 50); // مرة وحدة بس
  assert.match(L.welcomeText(L.getCardById(id)), /صارت بكارتك/);
});

test('Google review: confirming after opening Google adds 20 at once; the shop can withdraw a review it cannot find', async () => {
  const c = L.createCard(person({ name: 'سارة', gender: 'f' })); const url = `${base}/api/card/${c.token}/review`;
  let r = await fetch(`${url}/done`, json('POST', { name: 'Sara A' }));
  assert.equal(r.status, 400); assert.equal((await r.json()).error, 'review_first');
  await fetch(url, { method: 'POST' });
  r = await fetch(`${url}/done`, json('POST', { name: ' ' })); assert.equal((await r.json()).error, 'bad_google_name');
  r = await fetch(`${url}/done`, json('POST', { name: 'Sara A' })); let b = await r.json();
  assert.equal(r.status, 201); assert.equal(b.points, 20); assert.equal(pts(c.id), 20);
  assert.equal(b.card.points.ways.find((w) => w.key === 'review').done, true);
  assert.equal((await fetch(`${url}/done`, json('POST', { name: 'Sara A' }))).status, 409);
  // المحل يراجع
  assert.equal((await fetch(`${base}/api/staff/review-claims`)).status, 401);
  const cashier = await login('111111');
  b = await (await fetch(`${base}/api/staff/review-claims`, json('GET', null, cashier))).json();
  assert.equal(b.items[0].googleName, 'Sara A'); assert.equal(b.items[0].code, c.code);
  b = await (await fetch(`${base}/api/staff/review-claims/${b.items[0].id}`, json('POST', { found: false }, cashier))).json();
  assert.equal(b.removed, 20); assert.equal(b.items.length, 0); assert.equal(pts(c.id), 0);
  r = await fetch(`${url}/done`, json('POST', { name: 'Sara A' })); assert.equal((await r.json()).error, 'review_ask_staff');
  // ورّته للكاشير: ترجع النقاط
  r = await fetch(`${base}/api/staff/card/${c.code}/review`, json('POST', {}, cashier)); assert.equal(r.status, 200); assert.equal(pts(c.id), 20);
});

test('the demo follows the same rules for sign-up points and the Google review', async () => {
  const e = engine();
  let [, b] = await e.handle('POST', '/api/join', person({ name: 'مريم', gender: 'f', occupation: 'student', instagram: '@m.ali' }), null); const u = `/api/card/${b.token}`;
  const get = async () => (await e.handle('GET', u, undefined, null))[1].card;
  assert.equal((await get()).points.total, 0); assert.equal((await get()).occupation, 'student'); assert.equal((await get()).instagram, 'm.ali');
  await e.handle('POST', `${u}/perm`, { kind: 'location' }, null); assert.equal((await get()).points.total, 10);
  await e.handle('POST', `${u}/push`, { subscription: sub }, null); assert.equal((await get()).points.total, 50);
  await e.handle('POST', `${u}/review`, {}, null);
  let s; [s, b] = await e.handle('POST', `${u}/review/done`, { name: 'Maryam' }, null);
  assert.equal(s, 201); assert.equal(b.points, 20); assert.equal((await get()).points.total, 70);
  [, b] = await e.handle('GET', '/api/staff/review-claims', undefined, 'cashier'); assert.equal(b.items.length, 1);
  [, b] = await e.handle('POST', `/api/staff/review-claims/${b.items[0].id}`, { found: false }, 'cashier'); assert.equal(b.removed, 20); assert.equal((await get()).points.total, 50);
});
