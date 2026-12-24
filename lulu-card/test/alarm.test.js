// منبّه الموبايل الصامت: نتصرف مثل تطبيق ntfy بالضبط، ونشوف شنو يوصله.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';

await setup();
const { createApp } = await import('../src/server.js');
const A = await import('../src/alarm.js');
const Q = await import('../src/orders.js');
const server = createApp().listen(0); server.on('upgrade', A.alarmUpgrade); const base = `http://127.0.0.1:${server.address().port}`; after(() => { A.closeAlarms(); server.close(); });
const call = async (method, path, body, cookie) => { const r = await fetch(`${base}/api${path}`, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, body: await r.json().catch(() => null), cookie: r.headers.get('set-cookie')?.split(';')[0] }; };
const cashier = (await call('POST', '/staff/login', { pin: '111111' })).cookie, owner = (await call('POST', '/staff/login', { pin: '999999' })).cookie;
let k = 0; const place = (ref) => call('POST', '/orders', { key: `key-0000000-${++k}`, ref, items: [{ id: 'matcha_latte', qty: 2 }, { id: 'london_cake', qty: 1 }], form: { type: 'pickup', name: 'نور', phone: '07701234567' } });
const id = async (ref) => (await call('GET', '/staff/orders', null, cashier)).body.open.find((o) => o.ref === ref).id;
const accept = async (ref) => call('POST', `/staff/orders/${await id(ref)}`, { action: 'accept' }, cashier);
const until = async (fn) => { for (let i = 0; i < 100; i++) { if (fn()) return true; await new Promise((r) => setTimeout(r, 10)); } return false; };
/** تطبيق ntfy بوضعه العادي: سطر JSON لكل رسالة */
async function phone(since = 'none') {
  const ac = new AbortController(), r = await fetch(`${base}/${A.topic()}/json?since=${since}`, { signal: ac.signal, headers: { 'user-agent': 'ntfy/1.22.2 (play; Android 15; SDK 35)' } }), got = [];
  (async () => { let buf = ''; const d = new TextDecoder(); try { for await (const c of r.body) { buf += d.decode(c, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { got.push(JSON.parse(buf.slice(0, i))); buf = buf.slice(i + 1); } } } catch { /* انسد */ } })();
  await until(() => got.length); return { status: r.status, type: r.headers.get('content-type'), got, real: () => got.filter((m) => !['open', 'keepalive'].includes(m.event)), close: () => ac.abort() };
}

test('only the secret address works, and only staff can see it', async () => {
  assert.equal((await call('GET', '/staff/orders/alarm')).status, 401);
  const { body } = await call('GET', '/staff/orders/alarm', null, cashier);
  assert.ok(body.link.startsWith(`intent://lulu.test/${A.topic()}?display=`)); assert.match(body.link, /scheme=ntfy;package=io\.heckel\.ntfy;/); assert.equal(body.used, false);
  assert.match(A.topic(), /^[-_A-Za-z0-9]{24,64}$/);
  assert.equal((await fetch(`${base}/cha_AAAAAAAAAAAAAAAAAAAAAAAA/json`)).status, 403);
  assert.equal((await fetch(`${base}/${A.topic()}/auth`)).status, 200);
});

test('an order rings the phone at top priority, without the customer name, and accepting it stops the sound', async () => {
  const p = await phone(); assert.equal(p.status, 200); assert.match(p.type, /ndjson/); assert.equal(p.got[0].event, 'open');
  assert.equal((await call('GET', '/staff/orders', null, cashier)).body.alarm.on, 1);
  await place('R1001'); await until(() => p.real().length); const [m] = p.real();
  for (const f of ['id', 'time', 'event', 'topic', 'title', 'message']) assert.ok(m[f], f);
  assert.equal(m.event, 'message'); assert.equal(m.priority, 5); assert.equal(m.topic, A.topic()); assert.match(m.title, /طلب جديد: استلام/); assert.match(m.message, /R1001 · 3 أصناف · /);
  assert.doesNotMatch(JSON.stringify(m), /نور|0770/); assert.equal(m.click, 'https://lulu.test/orders'); for (const f of ['id', 'action', 'label']) assert.ok(m.actions[0][f]);
  await Q.ringAgain(Date.now() + 31000); await until(() => p.real().length === 2); assert.equal(p.real()[1].sequence_id, m.sequence_id); assert.notEqual(p.real()[1].id, m.id);
  await accept('R1001'); await until(() => p.real().length === 3); assert.equal(p.real()[2].event, 'message_delete'); assert.equal(p.real()[2].sequence_id, m.sequence_id);
  p.close(); assert.ok(await until(() => A.alarmState().on === 0));
});

test('accepting one order rings again for the one still waiting', async () => {
  const p = await phone(); await place('R1002'); await place('R1003'); await until(() => p.real().length === 2);
  await accept('R1002'); await until(() => p.real().length === 4); const L = p.real();
  assert.deepEqual(L.slice(2).map((m) => m.event), ['message_delete', 'message']); assert.match(L[3].message, /R1003/); await accept('R1003'); p.close();
});

test('a phone that lost its connection gets what it missed, and nothing twice', async () => {
  const a = await phone(); await place('R1004'); await until(() => a.real().length); const last = a.real().at(-1).id; a.close();
  await new Promise((r) => setTimeout(r, 5)); await accept('R1004'); await place('R1005');
  const b = await phone(last); await until(() => b.real().length >= 2); assert.deepEqual(b.real().map((m) => m.event), ['message_delete', 'message']); assert.match(b.real()[1].message, /R1005/); const seen = b.real().at(-1).id; b.close();
  const c = await phone(seen); assert.equal(c.real().length, 0); c.close();
  const poll = (await (await fetch(`${base}/${A.topic()}/json?poll=1&since=all`)).text()).trim().split('\n'); assert.equal(poll.length, 1); await accept('R1005');
});

test('the same over WebSocket', async () => {
  const w = new WebSocket(`${base.replace('http', 'ws')}/${A.topic()}/ws?since=none`), got = []; w.onmessage = (e) => got.push(JSON.parse(e.data));
  await until(() => got.length); assert.equal(got[0].event, 'open'); await place('R1006'); await until(() => got.length > 1); assert.equal(got[1].priority, 5); assert.match(got[1].title, /طلب جديد/); await accept('R1006'); await until(() => got.length > 2); assert.equal(got[2].event, 'message_delete');
  const done = new Promise((r) => { w.onclose = r; }); w.close(); await done; assert.ok(await until(() => A.alarmState().on === 0));
  const bad = new WebSocket(`${base.replace('http', 'ws')}/cha_AAAAAAAAAAAAAAAAAAAAAAAA/ws`); await new Promise((r) => { bad.onerror = r; });
});

test('the test button rings then stops by itself, and a reset cuts off old phones', async () => {
  const p = await phone(); A.alarmTest(10, 40); await until(() => p.real().length === 2); assert.deepEqual(p.real().map((m) => m.event), ['message', 'message_delete']); assert.match(p.real()[0].title, /تجربة/);
  assert.equal((await call('POST', '/staff/orders/alarm/reset', {}, cashier)).status, 401);
  const old = A.topic(); assert.equal((await call('POST', '/staff/orders/alarm/reset', {}, owner)).status, 200); assert.notEqual(A.topic(), old); assert.ok(await until(() => A.alarmState().on === 0)); assert.equal((await fetch(`${base}/${old}/json`)).status, 403);
});
