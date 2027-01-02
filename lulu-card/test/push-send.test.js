// الإرسال نفسه: كل قائمة وحدها (الزبون، الكادر، زبون الطلب)، الاشتراك الميت ينمسح من قائمته هو، والتعبان نجربه مرة ثانية
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';
import { permGaps } from '../src/shared/wake.js';

const db = await setup(); db.setSetting('require_perms', true);
const L = await import('../src/loyalty.js');
const P = await import('../src/push.js');
const sub = (n) => ({ endpoint: `https://push.test/${n}`, keys: { p256dh: 'a', auth: 'b' } });
const count = (t) => db.getDb().prepare(`SELECT COUNT(*) n FROM ${t}`).get().n;
const fail = (statusCode) => Object.assign(new Error(String(statusCode)), statusCode ? { statusCode } : {});
let plan = {}; const got = [];
P.resetPushForTests(async (s, data) => { const n = s.endpoint.split('/').pop(); const f = plan[n]; if (f) { const r = f(); if (r) throw r; } got.push([n, JSON.parse(data)]); });
const alive = setInterval(() => {}, 1000); after(() => clearInterval(alive)); // مثل السيرفر: الانتظار قبل المحاولة الثانية ما يسدّ البرنامج
const play = (p) => { plan = p; got.length = 0; };
async function member(...subs) { const c = L.createCard(person()); subs.forEach((n) => P.saveSubscription(c.id, sub(n))); await L.grantPermission(c, 'notify'); return L.getCardById(c.id); }

test('الزبون طفّى إشعاراته من الموبايل (410): اشتراكه ينمسح، وكارته ينام لحد ما يفعّلها', async () => {
  const c = await member('c1'); P.saveStaffSubscription({ role: 'owner' }, sub('boss')); play({ c1: () => fail(410) });
  assert.equal(await P.sendWebPush(c.id, { title: 'x' }), 0); assert.equal(count('push_subs'), 0); assert.equal(count('staff_push'), 1, 'قائمة الكادر ما تنلمس');
  assert.deepEqual(permGaps(L.getCardById(c.id), db.getSettings()).off, ['notify']);
  P.saveSubscription(c.id, sub('c1b')); await L.grantPermission(L.getCardById(c.id), 'notify'); play({});
  assert.deepEqual(permGaps(L.getCardById(c.id), db.getSettings()).off, []); assert.equal(await P.sendWebPush(c.id, { title: 'x' }), 1);
});

test('عنده موبايلين وواحد ميت: يوصله على الثاني، وكارته يبقى صاحي', async () => {
  const c = await member('d1', 'd2'); play({ d1: () => fail(404) });
  assert.equal(await P.sendWebPush(c.id, { title: 'x' }), 1); assert.deepEqual(got.map((x) => x[0]), ['d2']); assert.deepEqual(permGaps(L.getCardById(c.id), db.getSettings()).off, []);
});

test('خدمة الإشعارات تعبانة لحظة: نجرب مرة ثانية. وإذا بقت تعبانة ما نگول الزبون طفّاها', async () => {
  const c = await member('e1'); let n = 0; play({ e1: () => (n++ ? null : fail(503)) });
  assert.equal(await P.sendWebPush(c.id, { title: 'x' }), 1); assert.equal(n, 2);
  play({ e1: () => fail(0) }); assert.equal(await P.sendWebPush(c.id, { title: 'x' }), 0); assert.deepEqual(permGaps(L.getCardById(c.id), db.getSettings()).off, []);
  assert.equal(db.getDb().prepare('SELECT COUNT(*) n FROM push_subs WHERE card_id = ?').get(c.id).n, 1);
});

test('كل إشعار إله عنوان: عنوان موضوعه، أو عنوان صاحب المحل، أو اسم الكارت', async () => {
  const { deliver } = await import('../src/notify.js'); const c = await member('t1'); play({});
  for (const [p, want] of [[{ kind: 'welcome', body: 'هلا', title: undefined }, 'كارت الوفاء'], [{ kind: 'update', body: 'جديد', title: undefined }, /الجديد/], [{ kind: 'broadcast', body: 'x', title: 'عنواني' }, 'عنواني']]) {
    got.length = 0; await deliver(c, p); assert.equal(got.length, 1); if (typeof want === 'string') assert.equal(got[0][1].title, want); else assert.match(got[0][1].title, want);
  }
});

test('الكادر: كل الأجهزة سوية وبالصوت، والميت ينمسح من قائمة الكادر بس', async () => {
  P.saveStaffSubscription({ role: 'cashier' }, sub('till')); P.saveStaffSubscription({ role: 'cashier' }, sub('old')); const cards = count('push_subs'); play({ old: () => fail(410) });
  assert.equal(await P.notifyStaff(['owner', 'cashier'], { title: 'طلب' }), 2); assert.deepEqual(got.map((x) => x[0]).sort(), ['boss', 'till']); assert.ok(got.every((x) => x[1].sound === true));
  assert.equal(count('staff_push'), 2); assert.equal(count('push_subs'), cards);
});
