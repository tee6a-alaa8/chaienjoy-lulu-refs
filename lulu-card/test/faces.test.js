// بصمة الوجه: التسجيل بخمس زوايا، والدخول من موبايلات المحل بس، وكل طبقات الأمان
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';

let ctx, DB, engine, FC;
// محرّك تمثيل: أول بايت = رقم الشخص، وثاني بايت = الزاوية، وثالث بايت = شكد الصورة ضعيفة
const SHOT = 112 * 112 * 3, base = (n) => { let x = n * 7919 + 13; const v = Array.from({ length: 128 }, () => { x = (x * 48271) % 2147483647; return x / 2147483647 - .5; }); const h = Math.hypot(...v); return v.map((a) => a / h); };
const mix = (a, b, k) => { const v = a.map((x, i) => x + b[i] * k), h = Math.hypot(...v); return Float32Array.from(v, (x) => x / h); };
const fake = async (buf) => Array.from({ length: buf.length / SHOT }, (_, i) => mix(base(buf[i * SHOT]), base(200 + buf[i * SHOT + 1]), .1 + buf[i * SHOT + 2] / 50));
const shots = (who, n, { angle = 0, weak = 0, swap } = {}) => { const b = Buffer.alloc(SHOT * n); for (let i = 0; i < n; i++) { b[i * SHOT] = swap && i >= 3 ? swap : who; b[i * SHOT + 1] = i < 3 ? angle : angle + i; b[i * SHOT + 2] = weak; } return b; };
const ENTER = 4, NEW = 11;

// متصفح صغير: يحفظ الكوكيز مثل الموبايل، وكل موبايل بعنوان نت مختلف
let net = 0;
function phone(ua = 'Mozilla/5.0 (Linux; Android 14; SM-A155F) Chrome/130 Mobile') {
  const jar = new Map(), ip = `10.9.0.${++net}`;
  const go = async (method, path, body) => {
    const raw = Buffer.isBuffer(body);
    const r = await fetch(`${ctx.base}/api${path}`, { method, headers: { 'x-forwarded-for': ip, 'user-agent': ua, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...(body && { 'content-type': raw ? 'application/octet-stream' : 'application/json' }) }, body: body ? (raw ? body : JSON.stringify(body)) : undefined });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'), i = kv.indexOf('='), v = kv.slice(i + 1); if (v && !/expires=Thu, 01 Jan 1970/i.test(c)) jar.set(kv.slice(0, i), v); else jar.delete(kv.slice(0, i)); }
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };
  return { jar, get: (p) => go('GET', p), post: (p, b = {}) => go('POST', p, b), del: (p) => go('DELETE', p),
    login: (pin) => go('POST', '/staff/login', { pin }), out: () => go('POST', '/staff/logout', {}),
    async enroll(who, o) { const s = await go('POST', '/staff/face/new/start', {}); return s.status === 200 ? go('POST', '/staff/face/new', shots(who, NEW, o)) : s; },
    async face(who, o) { const s = await go('POST', '/staff/face/start', {}); return s.status === 200 ? go('POST', '/staff/face', shots(who, ENTER, o)) : s; } };
}
let boss, ali, sara;
const PIN = { ali: '246810', sara: '135791', boss: '112358' };
const hire = async (name, role, pin) => { const r = await ctx.owner('POST', '/api/admin/staff', { name, role, pin }); assert.ok(r.status < 300, JSON.stringify(r)); const m = (await ctx.owner('GET', '/api/admin/staff')).data.staff.find((x) => x.name === name), k = await ctx.owner('POST', `/api/admin/staff/${m.id}/pin`, { pin }); assert.ok(k.status < 300, JSON.stringify(k)); return m; };

before(async () => {
  ({ getDb: DB } = await setup()); const { createApp } = await import('../src/server.js'); const srv = createApp().listen(0); await new Promise((ok) => srv.once('listening', ok));
  ctx = { base: `http://127.0.0.1:${srv.address().port}`, ownerPin: '999999', staffPin: '111111', close: () => srv.close() };
  engine = await import('../src/face-engine.js'); FC = await import('../src/faces.js'); engine.useStub(fake);
  const o = phone(); const r = await o.login(ctx.ownerPin); assert.equal(r.data.role, 'owner'); ctx.owner = (m, p, b) => (m === 'GET' ? o.get(p.slice(4)) : m === 'DELETE' ? o.del(p.slice(4)) : o.post(p.slice(4), b));
  ali = await hire('علي فحص', 'cashier', PIN.ali); sara = await hire('سارة فحص', 'cashier', PIN.sara); boss = await hire('مسؤول فحص', 'manager', PIN.boss);
});
after(() => { engine.useStub(null); return ctx.close(); });
beforeEach(() => { DB().exec('DELETE FROM staff_faces; DELETE FROM shop_phones'); });
const shop = async () => { const p = phone(); await p.login(PIN.boss); assert.equal((await p.post('/staff/face/phone')).status, 200); await p.out(); return p; };
const signed = async (p, pin, who) => { await p.login(pin); const r = await p.enroll(who); assert.equal(r.status, 201, JSON.stringify(r.data)); await p.out(); };

test('يسجّل وجهه بخمس زوايا، وبعدها يدخل لحسابه هو', async () => {
  const p = await shop(); await p.login(PIN.ali);
  assert.deepEqual((await p.post('/staff/face/new/start')).data.steps, ['right', 'left', 'up', 'down']);
  await signed(p, PIN.ali, 1); await signed(p, PIN.sara, 2);
  assert.deepEqual((await p.get('/staff/me')).data.face, { here: true, any: true });
  const a = await p.face(1); assert.equal(a.data.name, 'علي فحص'); assert.equal((await p.get('/staff/me')).data.name, 'علي فحص'); await p.out();
  assert.equal((await p.face(2)).data.name, 'سارة فحص');
  const st = await p.post('/staff/face/start'); assert.equal(st.data.steps.length, 1); assert.ok(['right', 'left'].includes(st.data.steps[0]));
});
test('وجه غريب ما يدخل، وبعد 5 محاولات ترتاح البصمة لحد ما ينكتب رمز صحيح', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1);
  for (let i = 0; i < 5; i++) { const r = await p.face(9); assert.equal(r.status, 401); assert.equal(r.data.error, 'unknown'); }
  assert.equal((await p.face(1)).data.error, 'resting'); assert.equal((await p.get('/staff/me')).data.role, null);
  await p.login(PIN.ali); await p.out(); assert.equal((await p.face(1)).data.name, 'علي فحص');
});
test('ما تشتغل إلا على موبايل محل مسموح، والمالك يقدر يشيله', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1);
  const other = phone(); assert.equal((await other.post('/staff/face/start')).data.error, 'phone'); assert.deepEqual((await other.get('/staff/me')).data.face, { here: false, any: false });
  other.jar.set('lc_shop', `${p.jar.get('lc_shop').split('.')[0]}.AAAA`); assert.equal((await other.post('/staff/face/start')).status, 403);
  await other.login(PIN.ali); assert.equal((await other.post('/staff/face/phone')).status, 403); assert.equal((await other.post('/staff/face/phone', { pin: PIN.sara })).status, 403, 'رمز كاشير ما يسمح لموبايل');
  assert.equal((await other.enroll(1)).data.error, 'phone'); assert.equal((await other.post('/staff/face/phone', { pin: PIN.boss })).data.here, true);
  const list = (await ctx.owner('GET', '/api/admin/staff')).data.phones; assert.equal(list.length, 2);
  await p.login(PIN.boss); const here = (await p.get('/staff/face/mine')).data.phones.find((x) => x.here); assert.equal((await p.del(`/staff/face/phones/${here.id}`)).status, 200); await p.out();
  assert.equal((await p.post('/staff/face/start')).data.error, 'phone');
});
test('خمس موبايلات بالكثير', async () => { for (let i = 0; i < 5; i++) await shop(); const p = phone(); await p.login(PIN.boss); assert.equal((await p.post('/staff/face/phone')).data.error, 'too_many'); });
test('التسجيل يحتاج رمز نفس الشخص، والرمز المشترك ما يسجّل', async () => {
  const p = await shop(); await p.login(PIN.ali); p.jar.delete([...p.jar.keys()].find((k) => /fresh/.test(k)));
  assert.equal((await p.enroll(1)).data.error, 'need_pin'); assert.equal((await p.post('/staff/face/confirm', { pin: PIN.sara })).status, 403); assert.equal((await p.post('/staff/face/confirm', { pin: PIN.ali })).status, 200); assert.equal((await p.enroll(1)).status, 201);
  await p.out(); assert.equal((await p.post('/staff/face/new/start')).status, 401);
  await p.login(ctx.staffPin); const m = (await p.get('/staff/face/mine')).data; assert.equal(m.can, false); assert.equal((await p.enroll(5)).status, 403);
});
test('كل طلب يشتغل مرة وحدة، وعلى نفس الموبايل', async () => {
  const p = await shop(), q = await shop(); await signed(p, PIN.ali, 1);
  await p.post('/staff/face/start'); const flow = p.jar.get('lc_face_in'); assert.equal((await p.post('/staff/face', shots(1, ENTER))).status, 200); await p.out();
  p.jar.set('lc_face_in', flow); assert.equal((await p.post('/staff/face', shots(1, ENTER))).data.error, 'expired');
  await p.post('/staff/face/start'); q.jar.set('lc_face_in', p.jar.get('lc_face_in')); assert.equal((await q.post('/staff/face', shots(1, ENTER))).data.error, 'expired');
  await p.login(PIN.ali); await p.post('/staff/face/new/start'); p.jar.set('lc_face_in', p.jar.get('lc_face_new')); assert.equal((await p.post('/staff/face', shots(1, ENTER))).data.error, 'expired');
  await p.post('/staff/face/start'); assert.equal((await p.post('/staff/face', shots(1, 2))).data.error, 'bad_shots');
});
test('شخص ثاني بنص المحاولة ينرفض: بالدخول وبالتسجيل', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); assert.equal((await p.face(1, { swap: 9 })).data.error, 'moved');
  await p.login(PIN.sara); assert.equal((await p.enroll(2, { swap: 1 })).data.error, 'moved'); assert.equal((await p.get('/staff/face/mine')).data.face, null);
});
test('وجه مسجّل بحساب ما ينسجّل بحساب ثاني', async () => { const p = await shop(); await signed(p, PIN.ali, 1); await p.login(PIN.sara); assert.equal((await p.enroll(1)).data.error, 'taken'); });
test('وجهين متشابهين كلش: ما نخمّن، يدخل برمزه', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); await signed(p, PIN.sara, 2);
  engine.useStub(async (b) => { const a = base(1), c = base(2); return Array.from({ length: b.length / SHOT }, () => mix(a, c, 1)); });
  try { assert.equal((await p.face(1)).data.error, 'unsure'); } finally { engine.useStub(fake); }
});
test('المالك يحتاج تشابه أعلى من الموظف', async () => {
  const p = await shop(); await p.login(ctx.ownerPin); assert.equal((await p.enroll(7)).status, 201); await p.out(); await signed(p, PIN.ali, 1);
  assert.equal((await p.face(7)).data.role, 'owner'); await p.out();
  const between = (n) => async (b) => { const me = base(n), v = mix(me, base(99), 1.42); return Array.from({ length: b.length / SHOT }, () => v); }; // تشابه بين الحدّين
  try { engine.useStub(between(1)); assert.equal((await p.face(1)).data.name, 'علي فحص'); await p.out(); engine.useStub(between(7)); assert.equal((await p.face(7)).data.error, 'unknown'); } finally { engine.useStub(fake); }
});
test('تغيير الرمز أو إيقاف الحساب أو الحذف يلغي بصمة الوجه', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); await signed(p, PIN.sara, 2);
  await ctx.owner('POST', `/api/admin/staff/${ali.id}/pin`, { pin: '864209' }); assert.equal((await p.face(1)).data.error, 'unknown'); await ctx.owner('POST', `/api/admin/staff/${ali.id}/pin`, { pin: PIN.ali });
  assert.equal((await p.face(1)).data.error, 'unknown', 'حتى إذا رجع نفس الرقم'); await signed(p, PIN.ali, 1); assert.equal((await p.face(1)).status, 200);
  assert.equal((await p.del('/staff/face/mine')).data.face, null); await p.out(); assert.equal((await p.face(1)).data.error, 'unknown');
  assert.equal((await ctx.owner('DELETE', `/api/admin/staff/${sara.id}/face`)).data.removed, true); assert.equal(DB().prepare('SELECT COUNT(*) n FROM staff_faces').get().n, 0); assert.equal((await p.face(2)).data.error, 'none');
  await p.login(PIN.ali); assert.equal((await p.del(`/admin/staff/${sara.id}/face`)).status, 401);
});
test('القياسات مشفّرة، وما تنفع إذا انتقلت لحساب ثاني', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); const row = DB().prepare('SELECT * FROM staff_faces').get(), data = Buffer.from(row.data);
  for (const v of await fake(shots(1, NEW))) assert.equal(data.includes(Buffer.from(v.buffer)), false);
  assert.deepEqual(Object.keys(row).filter((k) => /photo|image|shot/.test(k)), []);
  await signed(p, PIN.sara, 2); DB().prepare('UPDATE staff_faces SET data = ? WHERE account = ?').run(row.data, `s${sara.id}`); DB().prepare('DELETE FROM staff_faces WHERE account = ?').run(row.account);
  assert.equal((await p.face(1)).data.error, 'none');
});
test('يتعلم من الدخول الواضح بس، وصور التسجيل تبقى الأساس', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); const size = () => (DB().prepare('SELECT data FROM staff_faces').get().data.length - 28) / 512; assert.equal(size(), NEW);
  await p.face(1, { angle: 5 }); assert.equal(size(), NEW + 1); for (let i = 0; i < 9; i++) await p.face(1, { angle: 6 + i }); assert.equal(size(), NEW + 6);
  DB().exec('DELETE FROM staff_faces'); await signed(p, PIN.ali, 1); engine.useStub(async (b) => { const v = mix(base(1), base(99), 1.42); return Array.from({ length: b.length / SHOT }, () => v); });
  try { assert.equal((await p.face(1)).status, 200); assert.equal(size(), NEW, 'دخول ضعيف ما نتعلم منه'); } finally { engine.useStub(fake); }
});
test('المحرّك الحقيقي: نفس الصورة تعطي نفس الأرقام، وطولها مضبوط', async () => {
  engine.useStub(null); try {
    const b = Buffer.alloc(SHOT * 2, 120); for (let i = 0; i < SHOT; i++) b[i] = (i * 31) % 255; const [a, c] = await engine.embed(b), [d] = await engine.embed(b.subarray(0, SHOT));
    assert.equal(a.length, 128); assert.ok(Math.abs(Math.hypot(...a) - 1) < 1e-4); const dot = (x, y) => x.reduce((s, v, i) => s + v * y[i], 0); assert.ok(dot(a, d) > .9999); assert.ok(dot(a, c) < .9);
  } finally { engine.useStub(fake); }
});
