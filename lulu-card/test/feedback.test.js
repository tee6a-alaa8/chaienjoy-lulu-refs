// آراء وطلبات الزبائن: الزبون يكتب من كارته ويختار توصل للكاشير وصاحب المحل، أو لصاحب المحل بس.
// الكاشير يشوف ويعلّم "تم" على رسائل الكاشير بس، وصاحب المحل يشوف الكل ويرد، والرد يوصل للزبون إشعار.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

await setup();
const L = await import('../src/loyalty.js');
const { resetPushForTests, saveSubscription } = await import('../src/push.js');
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const sent = [];
resetPushForTests(async (sub, data) => { sent.push(JSON.parse(data)); });
const json = (method, body, cookie) => ({
  method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined,
});
const login = async (pin) => ((await fetch(`${base}/api/staff/login`, json('POST', { pin }))).headers.get('set-cookie') || '').split(';')[0];

test('feedback: the customer sends an opinion to everyone and a request to the owner only', async () => {
  const c = L.createCard(person({ name: 'سارة أحمد', gender: 'f' }));
  saveSubscription(c.id, { endpoint: `https://push.example/${c.id}`, keys: { p256dh: 'x', auth: 'y' } });

  let r = await fetch(`${base}/api/card/${c.token}/feedback`, json('POST', { kind: 'opinion', audience: 'all', body: '  الكرك اليوم جان طيب كلش  \n\n\n\nشكراً  ' }));
  assert.equal(r.status, 201);
  let card = (await r.json()).card;
  assert.equal(card.feedback.length, 1);
  assert.deepEqual([card.feedback[0].kind, card.feedback[0].audience, card.feedback[0].status], ['opinion', 'all', 'new']);
  assert.equal(card.feedback[0].body, 'الكرك اليوم جان طيب كلش\n\nشكراً'); // الأسطر الفاضية الزايدة تنشال

  r = await fetch(`${base}/api/card/${c.token}/feedback`, json('POST', { kind: 'request', audience: 'owner', body: 'ممكن تضيفون حليب شوفان؟' }));
  assert.equal(r.status, 201);
  card = (await r.json()).card;
  assert.equal(card.feedback.length, 2);
  assert.equal(card.feedback[0].audience, 'owner'); // الأحدث أول

  // قيم غلط: مرفوضة وبصيغة البنت
  for (const bad of [{ kind: 'x', audience: 'all', body: 'نص' }, { kind: 'opinion', audience: 'x', body: 'نص طويل' }, { kind: 'opinion', audience: 'all', body: ' ' }]) {
    r = await fetch(`${base}/api/card/${c.token}/feedback`, json('POST', bad));
    assert.equal(r.status, 400);
    assert.match((await r.json()).message, /اختاري|اكتبي/);
  }

  // الكاشير يشوف بس الرسالة اللي للكل
  const cashier = await login('111111');
  let list = await (await fetch(`${base}/api/staff/feedback`, json('GET', null, cashier))).json();
  const mine = list.items.filter((i) => i.code === c.code);
  assert.deepEqual(mine.map((i) => i.audience), ['all']);
  assert.equal(mine[0].name, 'سارة أحمد');
  const ownerOnly = card.feedback.find((f) => f.audience === 'owner');
  r = await fetch(`${base}/api/staff/feedback/${ownerOnly.id}`, json('POST', {}, cashier));
  assert.equal(r.status, 403);
  // الكاشير يعلّم "تم" (بدون رد، وما يوصل إشعار)
  const before = sent.length;
  r = await fetch(`${base}/api/staff/feedback/${mine[0].id}`, json('POST', { reply: 'الكاشير ما يرد' }, cashier));
  assert.equal(r.status, 200);
  const done = (await r.json()).item;
  assert.deepEqual([done.status, done.reply], ['done', null]);
  assert.equal(sent.length, before);

  // صاحب المحل يشوف الكل ويرد على الطلب، والزبونة يوصلها إشعار بالرد
  const owner = await login('999999');
  list = await (await fetch(`${base}/api/staff/feedback`, json('GET', null, owner))).json();
  assert.ok(list.items.some((i) => i.id === ownerOnly.id));
  assert.equal(list.role, 'owner');
  r = await fetch(`${base}/api/staff/feedback/${ownerOnly.id}`, json('POST', { reply: 'أكيد، من الأسبوع الجاي 💛' }, owner));
  assert.equal(r.status, 200);
  assert.deepEqual([(await r.json()).item.reply], ['أكيد، من الأسبوع الجاي 💛']);
  assert.match(sent.at(-1).body, /رد CHA i ENJOY على طلبچ: أكيد، من الأسبوع الجاي/);
  card = (await (await fetch(`${base}/api/card/${c.token}`)).json()).card;
  assert.deepEqual(card.feedback.map((f) => f.status), ['done', 'done']);
  assert.equal(card.feedback[0].reply, 'أكيد، من الأسبوع الجاي 💛');

  // العداد بلوحة صاحب المحل
  const stats = await (await fetch(`${base}/api/admin/stats`, json('GET', null, owner))).json();
  assert.equal(stats.stats.feedbackNew, 0); // الرسالتين صار عليهن "تم"
});

test('feedback: at most 5 a day per card, and the customer must be signed in to see the inbox', async () => {
  const c = L.createCard(person({ name: 'علي كريم', gender: 'm' }));
  for (let i = 0; i < 5; i++) {
    const r = await fetch(`${base}/api/card/${c.token}/feedback`, json('POST', { kind: 'opinion', audience: 'owner', body: `رسالة ${i + 1}` }));
    assert.equal(r.status, 201);
  }
  const r = await fetch(`${base}/api/card/${c.token}/feedback`, json('POST', { kind: 'opinion', audience: 'owner', body: 'وحدة زايدة' }));
  assert.equal(r.status, 429);
  assert.match((await r.json()).message, /دزيت رسائل هواية/);
  assert.equal((await fetch(`${base}/api/staff/feedback`)).status, 401);
});
