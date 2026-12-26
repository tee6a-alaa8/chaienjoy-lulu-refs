// طلبات المنيو بالنسخة التجريبية (demo/orders-demo.js) لازم ترجّع نفس اللي يرجعه السيرفر، خطوة خطوة.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const { BRAND } = await import('../src/config.js');
const { createApp } = await import('../src/server.js');
const { createEngine, stateFromSeed } = await import('../demo/engine.js');
const server = createApp().listen(0); const base = `http://127.0.0.1:${server.address().port}`; after(() => server.close());
const live = async (method, path, body, cookie) => { const r = await fetch(`${base}/api${path}`, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] }; };
const cashier = (await live('POST', '/staff/login', { pin: '111111' })).cookie, owner = (await live('POST', '/staff/login', { pin: '999999' })).cookie;

const card = L.createCard(person({ name: 'نور علي', gender: 'f' }));
function engineFor(opts, notes = []) {
  const { last_visit_at: a, created_at: b, offer_at: c, notice_at: d, updated_ms: e, ...row } = L.getCardByToken(card.token);
  return createEngine(stateFromSeed({ brand: BRAND, settings: { ...db.DEFAULT_SETTINGS }, cards: [row], events: [], messages: [], waMessages: [] }), { onNotify: (n) => notes.push(n), ...opts });
}
// الأوقات والأرقام السرية تختلف طبيعي: نقارن الباقي كله
// منبّه الموبايل الصامت (alarm) يحتاج سيرفر حقيقي، فالتجربة ما بيها والشاشة تخفي زره
const plain = (x) => JSON.parse(JSON.stringify(x, (k, v) => (['token', 'id', 'now', 'alarm'].includes(k) ? undefined : k === 'link' ? String(v).replace(/=.*/, '=') : k === 'at' ? Object.keys(v) : k === 'by' && v && typeof v === 'object' ? Object.keys(v) : k === 'by' ? 'x' : v)));
const items = [{ id: 'matcha_latte', qty: 2, extras: ['bobo'] }, { id: 'london_cake', qty: 1 }];
const order = (form, ref) => ({ key: `key-000000-${ref}`, ref, items, card: card.token, form: { name: 'نور', phone: '0770 123 4567', ...form } });

test('a demo order looks exactly like a server order at every step, for the customer and the cashier', async () => {
  const E = engineFor();
  const both = async (method, path, body, role, note) => {
    const s = await live(method, path.s ?? path, body, role === 'owner' ? owner : role ? cashier : undefined); const [status, d] = await E.handle(method, `/api${path.d ?? path}`, body, role);
    assert.equal(status, s.status, `${note}: status`); assert.deepEqual(plain(d), plain(s.body), note); return { s: s.body, d };
  };
  await both('GET', '/staff/orders', undefined, 'cashier', 'empty board'); await both('GET', '/staff/orders/count', undefined, 'cashier', 'count');
  const runs = [
    [{ type: 'pickup' }, 'V2019', [['accept'], ['eta', { minutes: 10 }], ['ready'], ['done']]],
    [{ type: 'table', table: '5' }, 'V2020', [['accept'], ['paid'], ['ready', { how: 'bring' }], ['done']]],
    [{ type: 'delivery', address: 'حي الزهور' }, 'V2021', [['accept'], ['ready'], ['fee', { amount: 3000 }], ['fee', { gift: true }], ['ready'], ['done']]],
    [{ type: 'delivery', address: 'حي الزهور', pay: 'transfer' }, 'V2022', [['accept'], ['paid'], ['fee', { amount: 0 }], ['paid'], ['reject', { reason: 'مغلق' }]]],
  ];
  for (const [form, ref, steps] of runs) {
    const { s, d } = await both('POST', '/orders', order(form, ref), null, `${ref} place`);
    const again = await both('POST', '/orders', order(form, ref), null, `${ref} double tap`); assert.equal(again.d.order.token, d.order.token);
    for (const [action, data] of steps) {
      const board = await both('GET', '/staff/orders', undefined, 'cashier', `${ref} board before ${action}`);
      const id = (b) => b.open.find((o) => o.ref === ref).id;
      await both('POST', { s: `/staff/orders/${id(board.s)}`, d: `/staff/orders/${id(board.d)}` }, { action, data }, 'cashier', `${ref} ${action}`);
      await both('GET', { s: `/orders/${s.order.token}`, d: `/orders/${d.order.token}` }, undefined, null, `${ref} customer after ${action}`);
    }
  }
  // صنف ناقص: يتوقف، ينقترح بديل، الزبون يختار، والكاشير يعدّل
  await both('PUT', '/staff/orders/stock', { keys: ['matcha_latte', 'butter_cookies:red'], off: true }, 'cashier', 'two items off'); await both('GET', '/orders/config', undefined, null, 'config').catch((e) => { if (!/vapid/.test(e.message)) throw e; });
  await both('PUT', '/staff/orders/stock', { keys: ['nope'], off: true }, 'cashier', 'unknown item'); await both('POST', '/orders', order({ type: 'pickup' }, 'V2050'), null, 'sold out'); await both('PUT', '/staff/orders/stock', { keys: ['matcha_latte'], off: false }, 'cashier', 'back on');
  const m = await both('POST', '/orders', order({ type: 'pickup' }, 'V2051'), null, 'swap me'), at = (b) => b.open.find((o) => o.ref === 'V2051'), see = (note) => both('GET', '/staff/orders', undefined, 'cashier', note), B = await see('before offer');
  const step = (action, data, note) => both('POST', { s: `/staff/orders/${at(B.s).id}`, d: `/staff/orders/${at(B.d).id}` }, { action, data }, 'cashier', note), reply = (body, note) => both('POST', { s: `/orders/${m.s.order.token}/answer`, d: `/orders/${m.d.order.token}/answer` }, body, null, note);
  await both('POST', '/orders', order({ type: 'pickup' }, 'V2052'), null, 'another one waiting'); // نوقف تنبيه واحد: الثاني يبقى يرن
  const h = [await live('POST', '/staff/orders/hush', { id: at(B.s).id }, cashier), await E.handle('POST', '/api/staff/orders/hush', { id: at(B.d).id }, 'cashier')]; assert.equal(h[0].body.hushed, 1); assert.equal(h[1][1].hushed, 1);
  const one = await see('one hushed'); assert.equal(at(one.s).hush, true); assert.equal(one.s.open.find((o) => o.ref === 'V2052').hush, undefined);
  await both('POST', '/staff/orders/hush', {}, 'cashier', 'hush'); await see('hushed');
  await step('offer', { u: 1, why: 'خلص', to: [{ id: 'hot_matcha_latte' }, { id: 'butter_cookies', pick: 'red' }] }, 'offer something off'); await step('offer', { u: 1, why: 'خلص', to: [{ id: 'spanish_latte' }, { id: 'chocolate_latte' }] }, 'offer'); await see('asking'); await step('accept', {}, 'accept while asking'); await both('GET', '/staff/orders/count', undefined, 'cashier', 'count while asking');
  await reply({ u: 1, pick: 7 }, 'bad pick'); await reply({ u: 1, pick: 0 }, 'picked'); const after = await see('answered');
  await step('edit', { v: at(after.s).v, lines: at(after.s).items.map((x, i) => ({ ...x, u: at(after.s).lines[i].u, qty: x.qty + 1 })) }, 'edit'); await step('edit', { v: 0, lines: [] }, 'stale edit'); await see('edited');
  const c = await both('POST', '/orders', order({ type: 'pickup' }, 'V2023'), null, 'to cancel');
  await both('POST', { s: `/orders/${c.s.order.token}/cancel`, d: `/orders/${c.d.order.token}/cancel` }, {}, null, 'customer cancels');
  await both('GET', '/staff/orders/summary', undefined, 'owner', 'owner summary');
  await both('PUT', '/staff/orders/settings', { giftBy: 'owner', transfer: { label: 'زين كاش', number: '0770 000 0000', name: 'المحل' } }, 'owner', 'owner settings');
  await both('PUT', '/staff/orders/settings', { open: false }, 'owner', 'close orders'); await both('POST', '/orders', order({ type: 'pickup' }, 'V2024'), null, 'closed');
  await both('GET', '/orders/nope', undefined, null, 'unknown order');
});

test('demo: the order reaches the card of its owner, and survives deleting the card', async () => {
  const notes = [], E = engineFor({}, notes); await E.handle('POST', '/api/orders', order({ type: 'pickup' }, 'V2030'), null);
  const o = (await E.handle('GET', '/api/staff/orders', undefined, 'cashier'))[1].open[0]; assert.equal(o.card.code, card.code);
  await E.handle('POST', `/api/staff/orders/${o.id}`, { action: 'accept' }, 'cashier'); assert.equal(notes.at(-1).kind, 'order'); assert.equal(notes.at(-1).token, card.token);
  assert.equal((await E.handle('DELETE', `/api/card/${card.token}`, undefined, null))[0], 200);
  assert.equal((await E.handle('GET', '/api/staff/orders', undefined, 'cashier'))[1].open[0].card, undefined);
});

test('demo without a cashier: the order moves on by itself, and never skips a step', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  for (const form of [{ type: 'pickup' }, { type: 'table', table: '3' }, { type: 'delivery', address: 'الزهور' }, { type: 'delivery', address: 'الزهور', pay: 'transfer' }]) {
    const E = engineFor({ autoOrders: true }); const tk = (await E.handle('POST', '/api/orders', order(form, 'V2040'), null))[1].order.token; const seen = [];
    for (let s = 0; s < 80; s += 5) { t.mock.timers.tick(5000); const st = (await E.handle('GET', `/api/orders/${tk}`, undefined, null))[1].order.status; if (seen.at(-1) !== st) seen.push(st); }
    assert.deepEqual(seen, ['new', ...(form.type === 'table' || form.pay ? ['pay'] : []), 'making', 'ready', 'done'].slice(seen[0] === 'new' ? 0 : 1), JSON.stringify(form));
  }
});
