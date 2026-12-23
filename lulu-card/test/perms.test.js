// شرط تشغيل الحساب: الكاشير ما يكدر يختم إلا بعد ما الزبون يفعّل الإشعارات والموقع. ونقاط الستوري = 5 بس
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const db = await setup();
db.setSetting('require_perms', true);
db.setSetting('latitude', 36.37); db.setSetting('longitude', 43.15);
const L = await import('../src/loyalty.js');
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());
const json = (method, body, cookie) => ({
  method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined,
});
const login = async (pin) => ((await fetch(`${base}/api/staff/login`, json('POST', { pin }))).headers.get('set-cookie') || '').split(';')[0];

test('a card works only after notifications and location are on (staff exempt, owner can switch it off)', async () => {
  const cashier = await login('111111');
  const c = L.createCard(person({ gender: 'f' }));
  // الكارت يقول إن الشرط شغّال
  let r = await fetch(`${base}/api/card/${c.token}`); let pub = (await r.json()).card;
  assert.equal(pub.requirePerms, true);
  // الكاشير يشوف شنو ناقص، والختم مرفوض برسالة واضحة
  r = await fetch(`${base}/api/staff/card/${c.code}`, { headers: { cookie: cashier } });
  assert.deepEqual((await r.json()).card.permsMissing, ['notify', 'location']);
  r = await fetch(`${base}/api/staff/card/${c.code}/stamp`, json('POST', { orderNo: 'P1' }, cashier));
  assert.equal(r.status, 409);
  const err = await r.json();
  assert.equal(err.error, 'perms_needed');
  assert.match(err.message, /ما فعّلت 🔔 الإشعارات و📍 الموقع/);
  // تفعّل الموقع بس: بعده مرفوض
  await fetch(`${base}/api/card/${c.token}/perm`, json('POST', { kind: 'location' }));
  r = await fetch(`${base}/api/staff/card/${c.code}/stamp`, json('POST', { orderNo: 'P2' }, cashier));
  assert.equal(r.status, 409);
  // موبايل ما يدعم الإشعارات: ينعلّم بدون نقاط، والختم يشتغل
  const before = L.getCardById(c.id).total_points;
  r = await fetch(`${base}/api/card/${c.token}/perm`, json('POST', { kind: 'notify_na' }));
  pub = (await r.json()).card;
  assert.equal(pub.perms.notify, true);
  assert.equal(L.getCardById(c.id).total_points, before + 20); // نقاط الإشعارات ما تنحسب، بس اكتمل التسجيل فتنضاف هديته
  r = await fetch(`${base}/api/staff/card/${c.code}/stamp`, json('POST', { orderNo: 'P3' }, cashier));
  assert.equal(r.status, 200);

  // الموظفين معفيين
  const s = L.createCard(person({ gender: 'm' }));
  db.getDb().prepare('UPDATE cards SET is_staff = 1 WHERE id = ?').run(s.id);
  r = await fetch(`${base}/api/staff/card/${s.code}/stamp`, json('POST', { orderNo: 'P4' }, cashier));
  assert.equal(r.status, 200);

  // صاحب المحل يطفي الشرط
  const owner = await login('999999');
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { require_perms: false }, owner));
  assert.equal(r.status, 200);
  const d = L.createCard(person({ gender: 'm' }));
  r = await fetch(`${base}/api/staff/card/${d.code}/stamp`, json('POST', { orderNo: 'P5' }, cashier));
  assert.equal(r.status, 200);
  r = await fetch(`${base}/api/card/${d.token}`);
  assert.equal((await r.json()).card.requirePerms, false);
});

test('story points are a fixed 5, and the old 20-point story gift is gone', async () => {
  assert.equal(L.STORY_POINTS, 5);
  const owner = await login('999999');
  const c = L.createCard(person({ gender: 'f' }));
  await fetch(`${base}/api/card/${c.token}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ instagram: '@zainab.story' }) });
  const r = await fetch(`${base}/api/admin/card/${c.code}/story`, json('POST', {}, owner));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).points, 5);
  assert.ok(!db.DEFAULT_SETTINGS.points_presets.some((p) => /ستوري/.test(p.label)));
});
