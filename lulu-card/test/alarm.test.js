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
const until = async (fn, ms = 1000) => { for (let i = 0; i < ms / 10; i++) { if (fn()) return true; await new Promise((r) => setTimeout(r, 10)); } return false; };
/** تطبيق ntfy بوضعه العادي: سطر JSON لكل رسالة */
async function phone(since = 'none', version = '1.26.0') {
  const ac = new AbortController(), r = await fetch(`${base}/${A.topic()}/json?since=${since}`, { signal: ac.signal, headers: { 'user-agent': `ntfy/${version} (play; Android 15; SDK 35)` } }), got = [];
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
  assert.doesNotMatch(JSON.stringify(m), /نور|0770/); assert.equal(m.click, 'https://lulu.test/orders'); for (const f of ['id', 'action', 'label']) assert.ok(m.actions[0][f]); assert.equal((await call('GET', '/staff/orders', null, cashier)).body.alarm.old, 0);
  await Q.ringAgain(Date.now() + 31000); await until(() => p.real().length === 2); assert.equal(p.real()[1].sequence_id, m.sequence_id); assert.notEqual(p.real()[1].id, m.id);
  await accept('R1001'); await until(() => p.real().length === 3); assert.equal(p.real()[2].event, 'message_delete'); assert.equal(p.real()[2].sequence_id, m.sequence_id);
  p.close(); assert.ok(await until(() => A.alarmState().on === 0));
});

test('refusing it, or the customer cancelling it, stops the sound too', async () => {
  const p = await phone(); await place('R1101'); await until(() => p.real().length === 1);
  assert.equal((await call('POST', `/staff/orders/${await id('R1101')}`, { action: 'reject', data: { reason: 'خلص' } }, cashier)).status, 200); await until(() => p.real().length === 2); assert.equal(p.real()[1].event, 'message_delete');
  const o = (await place('R1102')).body.order; await until(() => p.real().length === 3); assert.equal((await call('POST', `/orders/${o.token}/cancel`, {})).status, 200); await until(() => p.real().length === 4); assert.equal(p.real()[3].event, 'message_delete'); p.close();
});

test('two orders ring: stopping one silences only that one, and the other keeps ringing until it is accepted', async () => {
  const p = await phone(); await place('R1301'); await place('R1302'); await until(() => p.real().length === 2); const [one, two] = p.real(), row = async (ref) => (await call('GET', '/staff/orders', null, cashier)).body.open.find((o) => o.ref === ref), tail = (n) => p.real().slice(n).map((m) => [m.event, m.sequence_id]);
  const press = (m) => { const h = m.actions.find((x) => x.id === 'hush'); return fetch(h.url.replace('https://lulu.test', base), { method: h.method }); };
  await press(one); await until(() => p.real().length === 4, 4000); assert.deepEqual(tail(2), [['message_delete', one.sequence_id], ['message', two.sequence_id]]); // يسكت الأول، والثاني يرجع يرن بعد لحظة
  assert.equal((await row('R1301')).hush, true); assert.equal((await row('R1302')).hush, undefined); assert.ok(p.real()[3].time >= p.real()[2].time + 2);
  assert.equal((await call('POST', '/staff/orders/hush', { id: await id('R1302') }, owner)).body.hushed, 1); await until(() => p.real().length === 5); assert.deepEqual(tail(4), [['message_delete', two.sequence_id]]); // المالك من الشاشة
  await place('R1303'); await until(() => p.real().length === 6); assert.match(p.real()[5].message, /R1303/); // الجديد يرن عادي
  assert.equal((await call('POST', `/staff/orders/${await id('R1303')}`, { action: 'accept' }, owner)).status, 200); await until(() => p.real().length === 7); assert.equal(p.real()[6].event, 'message_delete'); assert.equal(p.real()[6].sequence_id, p.real()[5].sequence_id); // صاحب المحل يوافق: يسكت
  assert.equal((await fetch(`${base}/${A.topic()}/hush?s=test-abc`, { method: 'POST' })).status, 200); await until(() => p.real().length === 8); assert.equal(p.real()[7].sequence_id, 'test-abc'); await new Promise((r) => setTimeout(r, 2700)); assert.equal(p.real().length, 8); // الموقوفين يبقون ساكتين
  for (const r of ['R1301', 'R1302']) await accept(r); p.close();
});

test('the stop button, on the page or in the notification, silences every phone and reminds after five minutes', async () => {
  const a = await phone(), b = await phone(); await place('R1201'); await until(() => b.real().length === 1);
  const h = b.real()[0].actions.find((x) => x.id === 'hush'); assert.equal(h.action, 'http'); assert.equal(h.clear, true); assert.equal((await fetch(h.url.replace('https://lulu.test', base), { method: h.method })).status, 200);
  await until(() => a.real().length === 2 && b.real().length === 2); assert.equal(a.real()[1].event, 'message_delete'); assert.equal(b.real()[1].event, 'message_delete');
  const row = async () => (await call('GET', '/staff/orders', null, cashier)).body.open.find((o) => o.ref === 'R1201'); assert.equal((await row()).status, 'new'); assert.equal((await row()).hush, true);
  await Q.ringAgain(Date.now() + 4 * 60000); await place('R1202'); await until(() => a.real().length === 3); assert.match(a.real()[2].message, /R1202/); assert.equal((await row()).hush, true); // الجديد يرن، والموقوف يبقى ساكت
  await accept('R1202'); await until(() => a.real().length === 4); await new Promise((r) => setTimeout(r, 30)); assert.equal(a.real().length, 4); assert.equal(a.real()[3].event, 'message_delete');
  await Q.ringAgain(Date.now() + 5 * 60000 + 1000); await until(() => a.real().length === 5); assert.match(a.real()[4].message, /R1201/); assert.equal((await row()).hush, undefined);
  assert.equal((await call('POST', '/staff/orders/hush', {})).status, 401); assert.equal((await call('POST', '/staff/orders/hush', {}, cashier)).body.hushed, 1); await until(() => a.real().length === 6); await accept('R1201');
  assert.equal((await call('POST', '/staff/orders/hush', {}, cashier)).body.hushed, 0); await until(() => a.real().some((m) => m.sequence_id === 'all')); assert.equal((await fetch(`${base}/cha_AAAAAAAAAAAAAAAAAAAAAAAA/hush`, { method: 'POST' })).status, 403); a.close(); b.close();
});

test('an old ntfy keeps looping its sound, so it always has something to tap that opens its page and silences it', async () => {
  const p = await phone('none', '1.25.2'); assert.equal((await call('GET', '/staff/orders', null, cashier)).body.alarm.old, 1);
  const { silence } = (await call('GET', '/staff/orders/alarm', null, cashier)).body; assert.ok(silence.startsWith(`intent://127.0.0.1:${server.address().port}/${A.topic()}?`));
  await place('R1401'); const rings = () => p.real().filter((m) => m.event === 'message' && m.priority === 5); await until(() => rings().length === 1); const [m] = rings();
  assert.equal(m.click, undefined); assert.match(m.message, /اضغطوا هنا حتى يسكت/); assert.equal(m.actions[0].url, `ntfy://127.0.0.1:${server.address().port}/${A.topic()}`); assert.equal(m.actions[1].clear, false);
  await accept('R1401'); await until(() => p.real().at(-1).sequence_id === 'quiet' && p.real().at(-1).event === 'message'); const [gone, quiet] = p.real().slice(-2);
  assert.equal(gone.event, 'message_delete'); assert.equal(gone.sequence_id, m.sequence_id); assert.equal(quiet.priority, 2); assert.equal(quiet.click, undefined); assert.ok(quiet.actions[0].url.startsWith('ntfy://'));
  assert.equal(new Set(p.real().map((x) => x.id)).size, p.real().length); p.close();
  await call('POST', `/staff/orders/${await id('R1401')}`, { action: 'ready' }, cashier); const again = await phone(quiet.id, '1.25.2'); assert.equal(again.real().length, 0); again.close(); // تحديث ثاني على الطلب ما يرجع الإشعار
});

test('accepting one order rings again for the one still waiting', async () => {
  const p = await phone(); await place('R1002'); await place('R1003'); await until(() => p.real().length === 2);
  await accept('R1002'); await until(() => p.real().length === 4, 4000); const L = p.real();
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
