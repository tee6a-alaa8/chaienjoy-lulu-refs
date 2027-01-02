// الجرس الناطق: كل طلب يوصل للكاشير والمالك كإشعار، والشاشة تدگ وتگول نوعه وطاولته
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup } from './helpers.js';
import { AT } from '../../menu/js/say-at.js';
import { TABLES } from '../../menu/js/order.js';

await setup();
const { createApp } = await import('../src/server.js');
const { resetPushForTests } = await import('../src/push.js');
const sent = []; resetPushForTests(async (sub, data) => { if (sub.endpoint.endsWith('dead')) throw Object.assign(new Error('gone'), { statusCode: 410 }); sent.push({ to: sub.endpoint.split('/').pop(), ...JSON.parse(data) }); });
const server = createApp().listen(0); const base = `http://127.0.0.1:${server.address().port}`; after(() => server.close());
const call = async (method, path, body, cookie) => { const r = await fetch(`${base}/api${path}`, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null), cookie: r.headers.get('set-cookie')?.split(';')[0] }; };
const cashier = (await call('POST', '/staff/login', { pin: '111111' })).cookie, owner = (await call('POST', '/staff/login', { pin: '999999' })).cookie;
const sub = (n) => ({ endpoint: `https://push.test/${n}`, keys: { p256dh: 'a', auth: 'b' } });
let k = 0; const place = (ref, form) => call('POST', '/orders', { key: `say-00000-${++k}`, ref, items: [{ id: 'matcha_latte', qty: 1, extras: [] }], form: { name: 'نور', phone: '0770 123 4567', ...form } });

const file = fs.readFileSync(new URL('../../menu/snd/orders.mp3', import.meta.url));

test('ملف الجمل: كل جملة بمكانها، وكل الطاولات إلها جملة', () => {
  let end = 0; for (const [key, [a, b]] of Object.entries(AT)) { assert.equal(a, end, key); assert.ok(b - a > 12000, `${key} قصيرة`); assert.equal(file[a], 0xff, key); assert.equal(file[a + 1] & 0xe0, 0xe0, key); end = b; }
  assert.equal(end, file.length);
  for (const n of TABLES) assert.ok(AT[`t${n}`], `طاولة ${n}`);
  for (const key of ['delivery', 'pickup', 'hall', 'said']) assert.ok(AT[key], key);
});

test('الإشعار يوصل للكاشير والمالك سوية وبيه النوع والطاولة، وجهاز مقطوع ما يوقف الباقين', async () => {
  for (const [n, who] of [['dead', cashier], ['till', cashier], ['boss', owner]]) assert.ok((await call('POST', '/staff/push', { subscription: sub(n) }, who)).status < 300);
  const look = { D5001: [{ type: 'delivery', address: 'حي الزهور' }, /توصيل/], T5002: [{ type: 'table', table: 3 }, /داخل، طاولة 3/], T5003: [{ type: 'table', table: 12 }, /خارج، طاولة 12/], P5004: [{ type: 'pickup' }, /استلام من المحل/] };
  for (const [ref, [form, title]] of Object.entries(look)) {
    sent.length = 0; assert.equal((await place(ref, form)).status, 201, ref); await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(sent.map((x) => x.to).sort(), ['boss', 'till'], ref);
    for (const x of sent) { assert.match(x.title, title); assert.match(x.title, /طلب جديد/); assert.equal(x.sound, true); assert.equal(x.kind, 'staff-order'); }
  }
  for (const who of [cashier, owner]) {
    const { body } = await call('GET', '/staff/orders/count', null, who); assert.equal(body.count, 4);
    assert.deepEqual(body.list.map(({ id, ...o }) => { assert.ok(id); return o; }), [{ type: 'delivery' }, { type: 'table', table: 3 }, { type: 'table', table: 12 }, { type: 'pickup' }]); // بدون اسم ولا رقم
  }
  assert.equal((await call('GET', '/staff/orders/count')).status, 401);
});

// عنصر صوت وهمي: نمشّيه بإيدنا
class FakeAudio { constructor(src) { this.src = src; this.h = {}; this.log = FakeAudio.log; } addEventListener(n, f) { this.h[n] = f; } play() { if (FakeAudio.locked) return Promise.reject(new Error('locked')); this.log.push(this.src); return Promise.resolve(); } pause() {} }
const ring = async () => {
  let n = 0; FakeAudio.log = []; FakeAudio.locked = false; globalThis.Audio = FakeAudio; URL.createObjectURL = (b) => (b.type === 'audio/wav' ? 'tune' : `say-${b.size}-${++n}`);
  globalThis.LULU_ORDER_SND = 'orders.mp3'; const real = globalThis.fetch; globalThis.fetch = async (u, o) => (u === 'orders.mp3' ? new Response(file) : real(u, o));
  const { Bell } = await import('../../menu/js/bell.js'); const say = await import('../../menu/js/say.js'); await say.loadSay(); return { Bell, ...say };
};
const size = (key) => AT[key][1] - AT[key][0];

test('الشاشة تدگ وتحچي وترجع تدگ، وتوقف من ينقبل الطلب', async () => {
  const { Bell, talkative, sayKey } = await ring();
  assert.equal(sayKey({ type: 'table', table: 4 }), 't4'); assert.equal(sayKey({ type: 'table', table: 99 }), 'hall'); assert.equal(sayKey({ type: 'delivery', said: true }), 'said');
  let list = [{ type: 'delivery' }, { type: 'table', table: 11 }]; const bell = talkative(new Bell(), () => list); const end = () => bell.a.h.ended();
  bell.start(); await 0; assert.equal(bell.a.loop, false);
  for (let i = 0; i < 9; i++) end();
  const L = FakeAudio.log.map((x) => (x === 'tune' ? '🔔' : Number(x.split('-')[1])));
  assert.deepEqual(L, ['🔔', size('delivery'), '🔔', size('t11'), '🔔', size('delivery'), '🔔', '🔔', '🔔', size('t11')]); // أول مرتين، وبعدها كل ثلاث
  list = []; bell.stop(); const n = FakeAudio.log.length; end(); assert.equal(FakeAudio.log.length, n);
});

test('عند المالك: ثلاث دگات ويسكت وحده. وإذا المتصفح قافل الصوت يبلّغ', async () => {
  const { Bell, talkative } = await ring(); const bell = talkative(new Bell(), () => [{ type: 'pickup' }]); bell.rounds = 3; bell.start(); for (let i = 0; i < 12; i++) bell.a.h.ended();
  assert.equal(FakeAudio.log.filter((x) => x === 'tune').length, 3); assert.equal(FakeAudio.log.length, 6); assert.equal(bell.on, false);
  FakeAudio.locked = true; let told = 0; bell.blocked = () => { told++; }; bell.start(); await new Promise((r) => setTimeout(r, 5)); assert.equal(told, 1); assert.equal(bell.on, false);
});
