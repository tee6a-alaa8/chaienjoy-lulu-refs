// الكارت النايم: الزبون طفى الإشعارات أو الموقع بعد ما فعّلهم. الكود والنقاط والهدايا تتوقف، وما يضيع شي، وتذكير خفيف يتباعد
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';
import { permGaps, sleepCopy, sleepCashier, wakeDue, wakeText, WAKE_GAPS, notifyTurnedOff, locationTurnedOff } from '../src/shared/wake.js';
import { walletPush, walletPushDue, PUSH_GAPS } from '../src/shared/wallet-nudge.js';

const db = await setup();
db.setSetting('require_perms', true); db.setSetting('latitude', 36.37); db.setSetting('longitude', 43.15);
const L = await import('../src/loyalty.js');
const { runAutomations } = await import('../src/automations.js');
const { saveSubscription } = await import('../src/push.js');
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0); const base = `http://127.0.0.1:${server.address().port}`; after(() => server.close());
const json = (method, body, cookie) => ({ method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
const cashier = ((await fetch(`${base}/api/staff/login`, json('POST', { pin: '111111' }))).headers.get('set-cookie') || '').split(';')[0];
const sql = (q, ...a) => db.getDb().prepare(q).run(...a); const DAY = 86400000; const ago = (d) => new Date(Date.now() - d * DAY).toISOString();
const sub = (c, n = 1, host = 'fcm.googleapis.com') => saveSubscription(c.id, { endpoint: `https://${host}/fcm/send/${c.id}-${n}`, keys: { p256dh: 'BA'.repeat(40), auth: 'abcdefgh' } });
async function awake(over = {}) { const c = L.createCard(person(over)); sub(c); await L.grantPermission(c, 'notify'); await L.grantPermission(L.getCardById(c.id), 'location'); return L.getCardById(c.id); }

test('طفى الموقع: كل شي يتوقف عند الكاشير برسالة واضحة، والأختام والنقاط محفوظة، وأول ما يشغّله يرجع', async () => {
  const c = await awake({ gender: 'f', name: 'زينب' }); await L.addStamps(c, { count: 3 }); sql('UPDATE cards SET rewards = 1 WHERE id = ?', c.id);
  const before = L.getCardById(c.id);
  const r = await fetch(`${base}/api/card/${c.token}/perm/off`, json('POST', { kind: 'location' })); assert.equal(r.status, 200);
  const pub = (await r.json()).card; assert.deepEqual(pub.perms.off, ['location']); assert.equal(pub.perms.location, false); assert.equal(pub.stamps, 3); assert.equal(pub.rewards, 1);
  for (const [path, body] of [['stamp', { orderNo: 'W1', force: true }], ['redeem', { orderNo: 'W2' }], ['points', { points: 10 }]]) {
    const x = await fetch(`${base}/api/staff/card/${c.code}/${path}`, json('POST', body, cashier)); assert.equal(x.status, 409, path);
    const e = await x.json(); assert.match(e.message, /كارت الزبونة نايم 😴 لأن الموقع مطفي.*صحّي كارتچ/, path);
  }
  const now = L.getCardById(c.id); for (const k of ['stamps', 'rewards', 'points', 'total_points']) assert.equal(now[k], before[k], k);
  const back = await L.grantPermission(now, 'location'); assert.equal(back.award, null, 'نقاط التفعيل مرة وحدة'); assert.deepEqual(permGaps(back.card, db.getSettings()).off, []);
  assert.equal((await fetch(`${base}/api/staff/card/${c.code}/stamp`, json('POST', { orderNo: 'W3', force: true }, cashier))).status, 200);
});
test('طفى الإشعارات من موبايل وعنده موبايل ثاني يستلم: الكارت يبقى صاحي', async () => {
  const c = await awake(); sub(c, 2);
  L.permissionOff(c, 'notify', { endpoint: `https://fcm.googleapis.com/fcm/send/${c.id}-1` }); assert.deepEqual(permGaps(L.getCardById(c.id), db.getSettings()).off, []);
  L.permissionOff(L.getCardById(c.id), 'notify', { endpoint: `https://fcm.googleapis.com/fcm/send/${c.id}-2` }); assert.deepEqual(permGaps(L.getCardById(c.id), db.getSettings()).off, ['notify']);
});
test('الموظف، واللي أعفاه المالك، وموبايل ما يدعم الإشعارات: ما ينام كارتهم', async () => {
  const s = db.getSettings(); const c = { ...(await awake()), location_off: ago(1) };
  assert.deepEqual(permGaps({ ...c, is_staff: 1 }, s).missing, []); assert.deepEqual(permGaps({ ...c, perms_free: 1 }, s).missing, []); assert.deepEqual(permGaps(c, { ...s, require_perms: false }).missing, []);
  const na = L.createCard(person()); await L.grantPermission(na, 'notify_na'); L.permissionOff(L.getCardById(na.id), 'notify'); assert.equal(L.getCardById(na.id).notify_off, null);
});
test('ما نحكم غلط: «اسألني» بالموقع مو طفي، والجهاز اللي ما تفعّل أبداً ما ينحسب', () => {
  assert.equal(locationTurnedOff(true, 'prompt'), false); assert.equal(locationTurnedOff(true, 'denied'), true); assert.equal(locationTurnedOff(false, 'denied'), false);
  assert.equal(notifyTurnedOff(true, 'default'), true); assert.equal(notifyTurnedOff(true, 'granted'), false); assert.equal(notifyTurnedOff(false, 'denied'), false);
});
test('التذكير يتباعد: يوم، 3، أسبوع، أسبوعين، 3 أسابيع، ويبدي من جديد إذا صحى ونام', () => {
  const now = Date.now(); const off = (d, n, last) => ({ location_off: new Date(now - d * DAY).toISOString(), wake_n: n, wake_at: last == null ? null : new Date(now - last * DAY).toISOString() });
  assert.equal(wakeDue(off(0.5, 0), now), false); assert.equal(wakeDue(off(1, 0), now), true);
  WAKE_GAPS.slice(1).forEach((gap, i) => { assert.equal(wakeDue(off(90, i + 1, gap - 1), now), false); assert.equal(wakeDue(off(90, i + 1, gap), now), true); });
  assert.equal(wakeDue(off(1, 5, 40), now), true, 'نومة جديدة: التذكير القديم ما ينحسب'); assert.equal(wakeDue({}, now), false);
});
test('الكلام لطيف وبالصيغتين، ويذكر الشي المطفي بالضبط', () => {
  for (const [off, word] of [[['notify'], 'الإشعارات مطفية'], [['location'], 'الموقع مطفي'], [['notify', 'location'], 'الإشعارات والموقع مطفيين']]) {
    for (const gender of ['m', 'f']) {
      for (let n = 0; n < 6; n++) { const t = wakeText({ gender }, off, n); assert.ok(!/\{(?!name\})|undefined/.test(t), t); assert.ok(gender === 'f' || !/چ/.test(t), t); assert.ok(!/الموقع.*شغّلها|الموقع.*شغّليها/.test(t) || off.length === 1 && off[0] === 'notify', t); const s = sleepCopy(gender, off, n); assert.ok(gender === 'f' || !/چ/.test(Object.values(s).join('')), s.line); }
      assert.ok(sleepCashier(gender, off).includes(word));
    }
  }
});
test('الحملة اليومية تذكّر صاحب الكارت النايم مرة، وما تعيدها ثاني يوم', async () => {
  const c = await awake({ name: 'حسن', gender: 'm' }); sql('UPDATE cards SET location_off = ? WHERE id = ?', ago(1.2), c.id);
  const r = await runAutomations({ force: true }); assert.equal(r.wake.audience, 1); const x = L.getCardById(c.id); assert.equal(x.wake_n, 1); assert.match(x.notice_text, /حسن/); assert.doesNotMatch(x.notice_text, /[{}]/);
  assert.equal((await runAutomations({ force: true })).wake.audience, 0); await L.grantPermission(x, 'location'); assert.equal(L.getCardById(c.id).location_off, null);
  db.setSetting('wake_enabled', false); sql('UPDATE cards SET location_off = ?, wake_at = NULL WHERE id = ?', ago(5), c.id); assert.ok(!(await runAutomations({ force: true })).wake?.audience); db.setSetting('wake_enabled', true);
});
test('تذكير المحفظة: 3 أيام، أسبوعين، وبعدها كل شهر، وبالصيغتين', () => {
  const now = Date.now(); const at = (d) => new Date(now - d * DAY).toISOString();
  assert.equal(walletPushDue({ created_at: at(2), wallet_n: 0 }, now), false); assert.equal(walletPushDue({ created_at: at(3), wallet_n: 0 }, now), true);
  PUSH_GAPS.slice(1).forEach((gap, i) => { assert.equal(walletPushDue({ created_at: at(200), wallet_n: i + 1, wallet_at: at(gap - 1) }, now), false); assert.equal(walletPushDue({ created_at: at(200), wallet_n: i + 1, wallet_at: at(gap) }, now), true); });
  for (let n = 0; n < 5; n++) { assert.match(walletPush({ gender: 'f' }, n, 15), /چ.*15 نقطة/); assert.ok(!/چ/.test(walletPush({ gender: 'm' }, n, 15))); }
});
