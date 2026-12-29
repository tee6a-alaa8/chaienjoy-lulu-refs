// طلبات المنيو: من موبايل الزبون لشاشة الكاشير، ورجوع.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup, person } from './helpers.js';

const db = await setup();
const { createApp } = await import('../src/server.js');
const { resetPushForTests } = await import('../src/push.js');
const Q = await import('../src/orders.js');
const L = await import('../src/loyalty.js');
const sent = []; resetPushForTests(async (sub, data) => { sent.push({ to: sub.endpoint, ...JSON.parse(data) }); });
const server = createApp().listen(0); const base = `http://127.0.0.1:${server.address().port}`; after(() => server.close());
const call = async (method, path, body, cookie) => { const r = await fetch(`${base}/api${path}`, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json(), cookie: (r.headers.get('set-cookie') || '').split(';')[0] }; };
const cashier = (await call('POST', '/staff/login', { pin: '111111' })).cookie, owner = (await call('POST', '/staff/login', { pin: '999999' })).cookie;
const sub = (n) => ({ endpoint: `https://push.test/${n}`, keys: { p256dh: 'a', auth: 'b' } });
const tick = () => new Promise((r) => setTimeout(r, 15));
let k = 0; const key = () => `key-0000000-${++k}`;
const items = [{ id: 'matcha_latte', qty: 2, extras: ['bobo'] }, { id: 'london_cake', qty: 1 }];
const place = (form, o = {}) => call('POST', '/orders', { key: key(), ref: 'V2019', items, form: { name: 'نور', phone: '0770 123 4567', ...form }, ...o });
const act = (id, action, data, who = cashier) => call('POST', `/staff/orders/${id}`, { action, data }, who);
const find = async (ref, who = cashier) => { const b = (await call('GET', '/staff/orders', null, who)).body; return [...b.open, ...b.closed].find((o) => o.ref === ref); };

test('the price comes from the menu, never from the phone, and a double tap is one order', async () => {
  const one = key(); const body = { key: one, ref: 'V2019', items: items.map((i) => ({ ...i, unit: 1, price: 1 })), sum: 5, form: { type: 'delivery', name: 'نور', phone: '07701234567', address: 'حي الزهور' } };
  const a = await call('POST', '/orders', body), b = await call('POST', '/orders', body);
  assert.deepEqual([a.status, b.status], [201, 200]); assert.equal(a.body.order.token, b.body.order.token); assert.equal(a.body.order.sum, 18000);
  assert.equal((await call('GET', '/staff/orders', null, cashier)).body.open.length, 1);
  assert.deepEqual((await place({ type: 'delivery', phone: '123' })).body.fields, ['phone', 'address']);
  assert.equal((await call('POST', '/orders', { items: [{ id: 'nope' }], form: {} })).status, 400);
  assert.equal((await call('GET', '/staff/orders')).status, 401);
});

test('the owner and the cashier both price the delivery before accepting, and the customer hears it once', async () => {
  for (const [who, lang, say] of [[owner, 'ar', /أجرة التوصيل 3,000 د\.ع، والكلي 21,000 د\.ع/], [cashier, 'en', /Delivery 3,000 IQD, total 21,000 IQD/]]) {
    const ref = lang === 'ar' ? 'F1001' : 'F1002', { body } = await place({ type: 'delivery', address: 'حي الزهور' }, { ref, lang }); await call('POST', `/orders/${body.order.token}/push`, { subscription: sub(ref) }); await tick();
    const o = await find(ref, who); sent.length = 0; const set = await act(o.id, 'fee', { amount: 3000 }, who); await tick();
    assert.equal(set.status, 200); assert.equal(set.body.order.status, 'new'); assert.equal(set.body.order.fee.amount, 3000); assert.equal(sent.filter((x) => x.to.endsWith(ref)).length, 0);
    assert.equal((await act(o.id, 'accept', {}, who)).body.order.status, 'making'); await tick(); const got = sent.filter((x) => x.to.endsWith(ref)); assert.equal(got.length, 1); assert.match(got[0].body, say);
    await act(o.id, 'ready', {}, who); await act(o.id, 'done', {}, who);
  }
});

test('a new order rings every staff device, again and again, and stops on accept', async () => {
  await call('POST', '/staff/push', { subscription: sub('till') }, cashier); sent.length = 0;
  const { body } = await place({ type: 'pickup' }, { ref: 'P1001' }); await tick();
  assert.equal(sent.length, 1); assert.match(sent[0].title, /طلب جديد: استلام/); assert.match(sent[0].body, /P1001 · نور · 2× لاتيه ماتشا، 1× لندن كيك · 18,000/); assert.equal(sent[0].sound, true); assert.equal(sent[0].url, '/menu/cashier.html');
  const d = await find('V2019'); await act(d.id, 'accept'); sent.length = 0;
  assert.equal(await Q.ringAgain(Date.now() + 1000), 0); assert.equal(await Q.ringAgain(Date.now() + 31000), 1); assert.equal(sent.length, 1);
  const p = await find('P1001'); await call('POST', `/orders/${body.order.token}/push`, { subscription: sub('noor') }); sent.length = 0;
  const r = await act(p.id, 'accept'); assert.equal(r.body.order.status, 'making'); await tick();
  assert.equal(sent.length, 1); assert.match(sent[0].to, /noor/); assert.match(sent[0].title, /P1001/); assert.equal(sent[0].url, `/menu/?order=${body.order.token}`);
  assert.equal(await Q.ringAgain(Date.now() + 90000), 0);
  assert.equal((await act(p.id, 'accept')).status, 409);
});

test('delivery: the fee is set after the address is confirmed, or given as a gift, and only by who is allowed', async () => {
  const d = await find('V2019'); assert.equal(d.fee.mode, 'ask');
  assert.equal((await act(d.id, 'ready')).body.error, 'fee_first');
  assert.equal((await act(d.id, 'fee', { amount: '' })).status, 400); assert.equal((await act(d.id, 'fee', { amount: 900000 })).status, 400);
  assert.deepEqual((await act(d.id, 'fee', { amount: 3000 })).body.order.fee, { mode: 'fee', amount: 3000, by: 'كاشير' });
  assert.equal((await call('PUT', '/staff/orders/settings', { giftBy: 'owner' }, cashier)).status, 401);
  assert.equal((await call('PUT', '/staff/orders/settings', { giftBy: 'owner' }, owner)).body.settings.giftBy, 'owner');
  assert.equal((await act(d.id, 'fee', { gift: true })).status, 403); assert.equal((await call('GET', '/staff/orders', null, cashier)).body.mayGift, false);
  assert.equal((await act(d.id, 'fee', { gift: true }, owner)).body.order.fee.mode, 'gift');
  assert.match(L.auditList(5)[0].detail, /V2019/); assert.equal((await call('GET', '/staff/orders/summary', null, owner)).body.gifts[0].by, 'صاحب المحل');
  await call('PUT', '/staff/orders/settings', { giftBy: 'cashier' }, owner);
  const r = await act(d.id, 'ready'); assert.equal(r.body.order.how, 'road');
});

test('tables pay first, then collect it, or the staff brings it', async () => {
  const { body } = await place({ type: 'table', table: 4, phone: '' }, { ref: 'T4004' }); const o = await find('T4004'); assert.equal(o.table, 4);
  assert.equal((await act(o.id, 'accept')).body.order.status, 'pay'); assert.equal((await act(o.id, 'ready')).status, 409);
  await act(o.id, 'paid'); assert.equal((await act(o.id, 'ready', { how: 'bring' })).body.order.how, 'bring');
  const c = (await call('GET', `/orders/${body.order.token}`)).body.order; assert.equal(c.status, 'ready'); assert.equal(c.by, undefined); assert.equal(c.id, undefined);
  assert.equal((await act(o.id, 'done')).body.order.status, 'done');
});

test('outside tables 11 to 14 reach the cashier with their own number; numbers that do not exist are refused', async () => {
  await place({ type: 'table', table: 12, phone: '' }, { ref: 'T1212' }); const o = await find('T1212'); assert.equal(o.table, 12);
  for (const table of [6, 9, 10, 15]) { const r = await place({ type: 'table', table, phone: '' }, { ref: 'T6666' }); assert.equal(r.status, 400, String(table)); }
  await act(o.id, 'reject', { reason: 'صنف خلص اليوم' });
});

test('delivery by transfer: only the owner writes the account, and the customer sees it when it is time to pay', async () => {
  const set = (transfer, who) => call('PUT', '/staff/orders/settings', { transfer }, who); assert.notEqual((await set({ number: '07700000000' }, cashier)).status, 200);
  assert.equal((await set({ number: '12' }, owner)).status, 400); assert.deepEqual((await set({ label: ' زين  كاش ', number: '0770 000 0000', name: 'المحل', junk: 1 }, owner)).body.settings.transfer, { label: 'زين كاش', number: '0770 000 0000', name: 'المحل' });
  assert.match(L.auditList(3)[0].detail, /0770 000 0000/); assert.equal((await call('GET', '/orders/config')).body.transfer, undefined);
  const { token } = (await place({ type: 'delivery', address: 'حي الزهور', pay: 'transfer' }, { ref: 'X1001' })).body.order, me = async () => (await call('GET', `/orders/${token}`)).body.order, id = (await find('X1001')).id;
  await call('POST', `/orders/${token}/push`, { subscription: sub('payer') }); assert.equal((await act(id, 'accept')).body.order.status, 'pay'); assert.equal((await me()).transfer, undefined); assert.equal((await act(id, 'paid')).body.error, 'fee_first');
  await tick(); sent.length = 0; await act(id, 'fee', { amount: 3000 }); await tick(); assert.match(sent[0].body, /21,000 د\.ع، افتح الطلب وشوف رقم الحساب/); assert.equal((await me()).transfer.number, '0770 000 0000');
  assert.equal((await act(id, 'paid')).body.order.status, 'making'); assert.equal((await me()).transfer, undefined); await act(id, 'ready'); await act(id, 'done');
  assert.equal((await set({ number: '' }, owner)).body.settings.transfer, null);
});

test('the customer can cancel only before it is accepted; staff can refuse with a reason', async () => {
  const a = (await place({ type: 'pickup' }, { ref: 'C1001' })).body.order; assert.equal((await call('POST', `/orders/${a.token}/cancel`, {})).body.order.status, 'cancelled');
  const b = (await place({ type: 'pickup' }, { ref: 'C1002' })).body.order; await act((await find('C1002')).id, 'accept'); assert.equal((await call('POST', `/orders/${b.token}/cancel`, {})).status, 409);
  await act((await find('C1002')).id, 'reject', { reason: 'صنف خلص اليوم' }); assert.equal((await call('GET', `/orders/${b.token}`)).body.order.reason, 'صنف خلص اليوم');
  assert.equal((await call('GET', '/orders/nope')).status, 404);
});

test('a loyalty card is recognised on the order, and deleting the card keeps the order', async () => {
  const card = L.createCard(person({ name: 'سارة' })); await place({ type: 'pickup' }, { ref: 'L1001', card: card.token });
  const o = await find('L1001'); assert.equal(o.card.code, card.code); assert.equal(o.card.per, 10);
  L.deleteCard(card); assert.equal((await find('L1001')).card, undefined);
});

test('an item is paused from the orders page: the menu is told, an order for it is refused, and it comes back', async () => {
  const stock = (keys, off, who = cashier) => call('PUT', '/staff/orders/stock', { keys, off }, who), cfg = async () => (await call('GET', '/orders/config')).body.off;
  assert.deepEqual(await cfg(), []); assert.equal((await stock(['london_cake'], true, '')).status, 401); assert.equal((await stock(['nope'], true)).status, 400); assert.equal((await stock([], true)).status, 400);
  const r = await stock(['london_cake', 'butter_cookies:red'], true); assert.equal(r.status, 200); assert.equal(r.body.stock.london_cake.by, 'كاشير'); assert.deepEqual((await cfg()).sort(), ['butter_cookies:red', 'london_cake']); assert.match(L.auditList(1)[0].detail, /لندن كيك، كوكيز ريد ڤيلڤيت/);
  const no = await place({ type: 'pickup' }, { ref: 'S1001' }); assert.equal(no.status, 409); assert.equal(no.body.error, 'sold_out'); assert.deepEqual(no.body.off.sort(), ['butter_cookies:red', 'london_cake']); assert.match(no.body.message, /لندن كيك صار غير متوفر/);
  assert.equal((await call('GET', '/staff/orders', null, owner)).body.stock.london_cake.by, 'كاشير'); assert.deepEqual((await stock(['london_cake', 'butter_cookies:red'], false, owner)).body.stock, {}); assert.deepEqual(await cfg(), []); assert.equal((await place({ type: 'pickup' }, { ref: 'S1002' })).status, 201); await act((await find('S1002')).id, 'reject', {});
});

test('a missing item: the ring stops, the customer gets the suggestion, answers, and the order rings again with the new total', async () => {
  for (const x of (await call('GET', '/staff/orders', null, cashier)).body.open.filter((x) => x.status === 'new')) await act(x.id, 'reject', {});
  const { token } = (await place({ type: 'pickup' }, { ref: 'W1001' })).body.order, id = (await find('W1001')).id, me = async () => (await call('GET', `/orders/${token}`)).body.order, answer = (b, t = token) => call('POST', `/orders/${t}/answer`, b);
  await call('POST', `/orders/${token}/push`, { subscription: sub('picker') }); await tick(); sent.length = 0;
  assert.equal((await act(id, 'offer', { u: 2, why: '', to: [{ id: 'matilda_cake' }] })).status, 400);
  const o = (await act(id, 'offer', { u: 2, why: 'خلص، وننتظر دفعة جديدة', to: [{ id: 'matilda_cake' }, { id: 'san_sebastian' }] })).body.order; await tick();
  assert.equal(o.status, 'new'); assert.equal(o.link, `/menu/?order=${token}`); assert.equal(o.token, undefined); assert.equal(sent.length, 1); assert.match(sent[0].to, /picker/); assert.match(sent[0].title, /نحتاج رأيك بصنف · W1001/);
  sent.length = 0; assert.equal(await Q.ringAgain(Date.now() + 31000), 0); assert.equal((await call('GET', '/staff/orders/count', null, cashier)).body.count, 0); assert.equal((await act(id, 'accept')).body.error, 'asking');
  const l = (await me()).lines[1]; assert.equal(l.ask.by, undefined); assert.equal(l.ask.opts.length, 2); assert.equal((await answer({ u: 2, at: l.ask.at, pick: 9 })).status, 400); assert.equal((await answer({ u: 2, at: 1, pick: 0 })).status, 409); assert.equal((await answer({ u: 2, pick: 0 }, 'nope')).status, 404);
  const a = (await answer({ u: 2, at: l.ask.at, pick: 0 })).body.order; await tick(); assert.equal(a.sum, 13000 + 4000); assert.equal(a.said, undefined);
  assert.ok(sent.length >= 1); assert.match(sent[0].title, /الزبون جاوب: استلام/); assert.match(sent[0].body, /وافق على ماتيلدا كيك بدل لندن كيك/); assert.equal(sent[0].sound, true); sent.length = 0; assert.equal(await Q.ringAgain(Date.now() + 31000), 1);
  const f = await find('W1001'); assert.match(f.said.ar, /وافق على ماتيلدا/); assert.equal((await act(id, 'accept')).body.order.said, undefined);
  // بعد ما بدا التحضير: السؤال نفسه، والجواب يوصل إشعار مرة وحدة وما يرن
  await act(id, 'offer', { u: 1, why: 'خلص', to: [{ id: 'spanish_latte' }] }); await tick(); sent.length = 0; await answer({ u: 1, pick: 'drop' }); await tick(); assert.ok(sent.length >= 1); assert.match(sent[0].title, /الزبون جاوب · W1001/); assert.equal(await Q.ringAgain(Date.now() + 90000), 0); assert.equal((await me()).sum, 4000);
});

test('the customer says no by phone: the cashier removes only that item, the customer is told, and the order is finished', async () => {
  const { token } = (await place({ type: 'pickup' }, { ref: 'W1002' })).body.order, o = await find('W1002'), was = o.sum; await call('POST', `/orders/${token}/push`, { subscription: sub('declined') });
  const ask = (await act(o.id, 'offer', { u: 2, why: 'خلص', to: [{ id: 'matilda_cake' }] })).body.order; await tick(); sent.length = 0;
  const r = await act(o.id, 'answer', { u: 2, at: ask.lines[1].ask.at, pick: 'drop' }); await tick(); assert.equal(r.status, 200); assert.equal(r.body.order.status, 'new'); assert.equal(r.body.order.lines.length, 1); assert.equal(r.body.order.sum, was - 5000);
  assert.equal(sent.length, 1); assert.match(sent[0].to, /declined/); assert.match(sent[0].title, /عدّلنا طلبك · W1002/); assert.match(L.auditList(1)[0].detail, /^W1002 · /);
  const c = (await call('GET', `/orders/${token}`)).body.order; assert.deepEqual(c.edit.diff.map((d) => [d.k, d.id]), [['out', 'london_cake']]); for (const a of ['accept', 'ready', 'done']) assert.equal((await act(o.id, a)).status, 200);
});

test('the cashier edits an order, the customer is told once with the new total, and it is logged', async () => {
  const { token } = (await place({ type: 'delivery', address: 'حي الزهور' }, { ref: 'E1001' })).body.order, o = await find('E1001'); await call('POST', `/orders/${token}/push`, { subscription: sub('edited') }); await act(o.id, 'accept'); await tick(); sent.length = 0;
  const lines = [{ u: 1, ...o.items[0], qty: 5 }], r = await act(o.id, 'edit', { v: 0, lines }); await tick(); assert.equal(r.status, 200); assert.equal(r.body.order.sum, 32500); assert.equal(r.body.order.fee.mode, 'free'); assert.equal(r.body.order.edit.by, 'كاشير');
  assert.equal(sent.length, 1); assert.match(sent[0].title, /عدّلنا طلبك · E1001/); assert.match(sent[0].body, /32,500/); assert.match(L.auditList(1)[0].detail, /E1001 · 18,000 ← 32,500/);
  assert.equal((await act(o.id, 'edit', { v: 0, lines })).body.error, 'stale'); const c = (await call('GET', `/orders/${token}`)).body.order; assert.equal(c.edit.by, undefined); assert.deepEqual(c.edit.diff.map((d) => d.k), ['qty', 'out']); await act(o.id, 'ready'); await act(o.id, 'done');
});

test('when ordering is paused the menu is told so, and the menu and table codes are served', async () => {
  await call('PUT', '/staff/orders/settings', { open: false }, owner); assert.equal((await call('GET', '/orders/config')).body.open, false); assert.equal((await place({ type: 'pickup' })).status, 503);
  await call('PUT', '/staff/orders/settings', { open: true }, owner);
  for (const [u, to] of [['/m', '/menu/'], ['/cashier', '/staff.html'], ['/staff', '/staff.html'], ['/orders', '/menu/cashier.html']]) assert.equal((await fetch(base + u, { redirect: 'manual' })).headers.get('location'), to);
  assert.equal((await fetch(`${base}/menu/`)).status, 200); assert.match(await (await fetch(`${base}/menu/`)).text(), /og:image" content="http[^"]+\/menu\/img\/share\.jpg\?v=\w+"/); assert.equal((await fetch(`${base}/menu`, { redirect: 'manual' })).headers.get('location'), '/menu/'); assert.equal((await fetch(`${base}/menu/test/order.test.js`)).status, 404); assert.equal((await fetch(`${base}/orders`, { redirect: 'manual' })).headers.get('location'), '/menu/cashier.html');
  // كل صورة برقم نسختها: التعديل يوصل للموبايل فوراً، والقديمة ما تبقى عالقة
  const html = await (await fetch(`${base}/menu/`)).text(), rev = /data-img="(\w{10})" data-app="\w{10}"/.exec(html)?.[1]; assert.ok(rev); assert.ok(!/img\/[\w/-]+\.webp["' )]/.test(html), 'صورة بدون رقم نسخة');
  // آخر المنيو: رقم إصداره ووقت نزوله، وتوقيع المصمم نفسه بالكارت
  const [, ver, built] = /data-ver="(\d+\.\d+\.\d+)" data-built="([^"]+)"/.exec(html) ?? []; assert.equal(ver, JSON.parse(fs.readFileSync(new URL('../../menu/package.json', import.meta.url))).version); assert.ok(Date.now() - new Date(built) < 6e5 && Date.now() >= new Date(built));
  assert.deepEqual((await import('../../menu/js/data.js')).MAKER, (await import('../src/shared/program.js')).MAKER);
  const cc = async (u) => (await fetch(base + u)).headers.get('cache-control');
  assert.match(await cc(`/menu/img/t/london_cake.webp?v=${rev}`), /immutable/); for (const u of ['/menu/', '/menu/cashier.html', '/menu/css/menu.css', '/menu/js/app.js', '/menu/img/t/london_cake.webp']) assert.equal(await cc(u), 'no-cache', u);
  assert.ok((await (await fetch(`${base}/menu/css/menu.css`)).text()).includes(`img/i/th.webp?v=${rev}`));
  assert.match(await (await fetch(`${base}/api/qr/table/3.svg`)).text(), /<svg/); assert.match(await (await fetch(`${base}/api/qr/table/12.svg`)).text(), /<svg/); for (const n of [0, 6, 9, 10, 15]) assert.equal((await fetch(`${base}/api/qr/table/${n}.svg`)).status, 404, String(n));
  assert.ok(db.getSetting('orders_open'));
});
