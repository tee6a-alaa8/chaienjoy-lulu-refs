// تصحيح الاسم: الزبون يطلب من كارته، والاسم ما يتغير إلا بعد موافقة صاحب المحل (ويوصله إشعار بالحالتين)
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

test('name fix: the customer asks, the name stays until the owner approves, then it changes and they are notified', async () => {
  const c = L.createCard(person({ name: 'زينب علئ', gender: 'f' }));
  saveSubscription(c.id, { endpoint: `https://push.example/${c.id}`, keys: { p256dh: 'x', auth: 'y' } });
  // الطلب من الكارت
  let r = await fetch(`${base}/api/card/${c.token}/name`, json('POST', { name: '  زينب علي  ' }));
  assert.equal(r.status, 201);
  let card = (await r.json()).card;
  assert.equal(card.name, 'زينب علئ'); // ما تغيّر بعد
  assert.deepEqual([card.nameRequest.name, card.nameRequest.oldName], ['زينب علي', 'زينب علئ']);
  // نفس الاسم، أو اسم قصير: مرفوض
  r = await fetch(`${base}/api/card/${c.token}/name`, json('POST', { name: 'زينب علئ' }));
  assert.equal((await r.json()).error, 'same_name');
  r = await fetch(`${base}/api/card/${c.token}/name`, json('POST', { name: 'ز' }));
  assert.match((await r.json()).message, /اكتبي الاسم الصحيح/);
  // الطريق القديم (PATCH) ما يغيّر الاسم مباشرة، يحدّث الطلب بس
  r = await fetch(`${base}/api/card/${c.token}`, json('PATCH', { name: 'زينب علي حسن' }));
  card = (await r.json()).card;
  assert.equal(card.name, 'زينب علئ');
  assert.equal(card.nameRequest.name, 'زينب علي حسن');
  assert.equal(L.nameRequests().length, 1); // طلب واحد ينتظر، مو اثنين

  // صاحب المحل يشوف الطلب، والكاشير ما يگدر
  const cashier = await login('111111');
  assert.ok([401, 403].includes((await fetch(`${base}/api/admin/name-requests`, json('GET', null, cashier))).status));
  const owner = await login('999999');
  const list = (await (await fetch(`${base}/api/admin/name-requests`, json('GET', null, owner))).json()).requests;
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].oldName, list[0].newName, list[0].code], ['زينب علئ', 'زينب علي حسن', c.code]);
  assert.equal((await (await fetch(`${base}/api/admin/stats`, json('GET', null, owner))).json()).stats.nameRequests, 1);

  sent.length = 0;
  r = await fetch(`${base}/api/admin/name-requests/${list[0].id}`, json('POST', { approve: true }, owner));
  const out = await r.json();
  assert.equal(out.approved, true);
  assert.equal(out.card.name, 'زينب علي حسن');
  assert.equal(out.requests.length, 0);
  assert.equal(L.getCardById(c.id).name, 'زينب علي حسن');
  assert.equal(sent.length, 1);
  assert.match(sent[0].body, /تصحّح اسمچ على الكارت وصار «زينب علي حسن»/);
  card = (await (await fetch(`${base}/api/card/${c.token}`)).json()).card;
  assert.equal(card.nameRequest, null);
  assert.equal(card.history[0].type, 'name');
  // ما ينحسم مرتين
  r = await fetch(`${base}/api/admin/name-requests/${list[0].id}`, json('POST', { approve: false }, owner));
  assert.equal(r.status, 409);
});

test('name fix: rejected keeps the old name and tells him; he can cancel his own request; 3 requests a month at most', async () => {
  const c = L.createCard(person({ name: 'علي', gender: 'm' }));
  saveSubscription(c.id, { endpoint: `https://push.example/${c.id}`, keys: { p256dh: 'x', auth: 'y' } });
  L.requestNameChange(c, 'علي حسين');
  const id = L.nameRequests().find((x) => x.code === c.code).id;
  sent.length = 0;
  const r = await L.decideNameRequest(id, { approve: false });
  assert.equal(r.approved, false);
  assert.equal(L.getCardById(c.id).name, 'علي');
  assert.match(sent[0].body, /ما انقبل تغيير الاسم إلى «علي حسين»\. إذا اسمك على الكارت بيه غلط، كلّم الكاشير/);
  // الإلغاء من الزبون
  L.requestNameChange(c, 'علي حسين');
  let card = (await (await fetch(`${base}/api/card/${c.token}/name`, json('DELETE'))).json()).card;
  assert.equal(card.nameRequest, null);
  assert.equal(card.name, 'علي');
  // الطلب الثالث هالشهر يمشي، الرابع لا
  L.requestNameChange(c, 'علي حسين');
  L.cancelNameRequest(c);
  assert.throws(() => L.requestNameChange(c, 'علي حسين'), (e) => e.code === 'too_many_requests' && e.status === 429);
  // حذف الكارت يمسح طلباته
  L.deleteCard(c);
  assert.equal(L.nameRequests().some((x) => x.code === c.code), false);
});
