// بصمة الوجه: التسجيل بخمس زوايا، والدخول من موبايلات المحل بس، وكل طبقات الأمان
import test, { before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';

let ctx, DB, engine, FC;
// محرّك تمثيل: كل صورة 200 بايت. أول بايت = رقم الشخص، وثاني بايت = الزاوية، وثالث بايت = شكد الصورة ضعيفة
const base = (n) => { let x = n * 7919 + 13; const v = Array.from({ length: 128 }, () => { x = (x * 48271) % 2147483647; return x / 2147483647 - .5; }); const h = Math.hypot(...v); return v.map((a) => a / h); };
const mix = (a, b, k) => { const v = a.map((x, i) => x + b[i] * k), h = Math.hypot(...v); return v.map((x) => x / h); };
const both = (v) => Float32Array.from([...v, ...v.map((x) => x * .7)]); // نص لكل موديل. الثاني يقيس بالمسافة
const fake = async (list) => list.map((b) => both(mix(base(b[0]), base(200 + b[1]), .1 + b[2] / 50)));
const shot = (who, angle = 0, weak = 0) => { const b = Buffer.alloc(200, 7); b[0] = who; b[1] = angle; b[2] = weak; return b; };
const pack = (list) => { const head = Buffer.alloc(1 + 4 * list.length); head[0] = list.length; list.forEach((b, i) => head.writeUInt32LE(b.length, 1 + 4 * i)); return Buffer.concat([head, ...list]); };
const shots = (who, n, { angle = 0, weak = 0, swap } = {}) => pack(Array.from({ length: n }, (_, i) => shot(swap && i >= 3 ? swap : who, i < 3 || n === LOOK ? angle : angle + i, weak)));
const LOOK = 4, SCAN = 11;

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
    // التسجيل كامل: مسحتين من زاويتين مختلفات، وبعدها تجربة الدخول
    async enroll(who, { add, ...o } = {}) { let s = await go('POST', '/staff/face/new/start', { add }), n = 0; if (s.status !== 200) return s; for (; n < 6; n++) { s = await go('POST', '/staff/face/new', s.data.steps[0] === 'circle' ? shots(who, SCAN, { angle: n * 20, ...o }) : shots(who, LOOK, o)); if (!s.data.again) break; } return s; },
    async look(who, o) { return go('POST', '/staff/face', shots(who, LOOK, o)); },
    // الدخول كامل: لحد 3 نظرات والكاميرا مفتوحة
    async face(who, o) { let s = await go('POST', '/staff/face/start', {}); if (s.status !== 200) return s; let n = 0; do { s = await this.look(who, o); n++; } while (s.data.again); return { ...s, looks: n }; } };
}
let boss, ali, sara;
const PIN = { ali: '246810', sara: '135791', boss: '112358' };
const hire = async (name, role, pin) => { const r = await ctx.owner('POST', '/api/admin/staff', { name, role, pin }); assert.ok(r.status < 300, JSON.stringify(r)); const m = (await ctx.owner('GET', '/api/admin/staff')).data.staff.find((x) => x.name === name), k = await ctx.owner('POST', `/api/admin/staff/${m.id}/pin`, { pin }); assert.ok(k.status < 300, JSON.stringify(k)); return m; };

before(async () => {
  ({ getDb: DB } = await setup()); const { createApp } = await import('../src/server.js'); const srv = createApp().listen(0); await new Promise((ok) => srv.once('listening', ok));
  ctx = { base: `http://127.0.0.1:${srv.address().port}`, ownerPin: '999999', staffPin: '111111', close: () => srv.close() };
  engine = await import('../src/face-engine.js'); FC = await import('../src/faces.js'); engine.useStub(fake); FC.useOthers([]);
  const o = phone(); const r = await o.login(ctx.ownerPin); assert.equal(r.data.role, 'owner'); ctx.owner = (m, p, b) => (m === 'GET' ? o.get(p.slice(4)) : m === 'DELETE' ? o.del(p.slice(4)) : o.post(p.slice(4), b));
  ali = await hire('علي فحص', 'cashier', PIN.ali); sara = await hire('سارة فحص', 'cashier', PIN.sara); boss = await hire('مسؤول فحص', 'manager', PIN.boss);
});
after(() => { engine.useStub(null); return ctx.close(); });
beforeEach(() => { DB().exec('DELETE FROM staff_faces; DELETE FROM shop_phones'); });
const shop = async () => { const p = phone(); await p.login(PIN.boss); assert.equal((await p.post('/staff/face/phone')).status, 200); await p.out(); return p; };
const signed = async (p, pin, who) => { await p.login(pin); const r = await p.enroll(who); assert.equal(r.status, 201, JSON.stringify(r.data)); await p.out(); };

test('مسحتين وتجربة دخول، وبعدها يدخل لحسابه هو من أول نظرة', async () => {
  const p = await shop(); await p.login(PIN.ali);
  assert.deepEqual((await p.post('/staff/face/new/start')).data.steps, ['circle']);
  const one = await p.post('/staff/face/new', shots(1, SCAN)); assert.deepEqual([one.status, one.data.again, one.data.steps], [200, true, ['circle']]); assert.equal((await p.get('/staff/face/mine')).data.face, null, 'مسحة وحدة ما تكفي');
  const two = await p.post('/staff/face/new', shots(1, SCAN, { angle: 30 })); assert.equal(two.data.again, true); assert.ok(['right', 'left'].includes(two.data.steps[0]), 'التجربة');
  const done = await p.post('/staff/face/new', shots(1, LOOK)); assert.equal(done.status, 201); assert.deepEqual([done.data.face.power, done.data.face.scans, done.data.face.old], [2, 2, false]);
  await p.out(); await signed(p, PIN.sara, 2);
  assert.deepEqual((await p.get('/staff/me')).data.face, { here: true, any: true });
  const a = await p.face(1); assert.deepEqual([a.data.name, a.looks], ['علي فحص', 1]); assert.equal((await p.get('/staff/me')).data.name, 'علي فحص'); await p.out();
  assert.equal((await p.face(2)).data.name, 'سارة فحص');
  const st = await p.post('/staff/face/start'); assert.equal(st.data.steps.length, 1); assert.ok(['right', 'left'].includes(st.data.steps[0]));
});
test('مسحة زيادة تقوّي البصمة، والبصمة القديمة تبقى ويا وياها', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); await p.login(PIN.ali); const r = await p.enroll(1, { add: true, angle: 90 }); assert.equal(r.status, 201, JSON.stringify(r.data)); assert.deepEqual([r.data.face.power, r.data.face.scans], [3, 3]);
  assert.equal((await p.enroll(9, { add: true })).data.error, 'moved', 'وجه ثاني ما ينضاف على البصمة'); assert.equal((await p.get('/staff/face/mine')).data.face.scans, 3);
  for (let i = 0; i < 3; i++) await p.enroll(1, { add: true, angle: 100 + i * 9 }); assert.equal((await p.get('/staff/face/mine')).data.face.scans, 4, 'أربع مسحات بالكثير');
});
test('وجه مو واضح: نظرة ثانية والكاميرا مفتوحة، واللفّة للجهة الثانية، والأدلة تنجمع', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); const s = await p.post('/staff/face/start'), first = await p.look(1, { weak: 46, angle: 80 }); assert.deepEqual([first.status, first.data.again], [200, true]); assert.notEqual(first.data.steps[0], s.data.steps[0]); assert.equal((await p.get('/staff/me')).data.role, null);
  assert.equal((await p.look(1, { weak: 46, angle: 80 })).data.name, 'علي فحص', 'نظرتين متوسطات يكفّن');
});
test('وجه غريب ما يدخل، وبعد 5 محاولات ترتاح البصمة لحد ما ينكتب رمز صحيح', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1);
  for (let i = 0; i < 5; i++) { const r = await p.face(9); assert.equal(r.status, 401); assert.equal(r.data.error, 'unknown'); assert.equal(r.looks, 3); }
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
  await p.post('/staff/face/start'); const flow = p.jar.get('lc_face_in'); assert.equal((await p.post('/staff/face', shots(1, LOOK))).status, 200); await p.out();
  p.jar.set('lc_face_in', flow); assert.equal((await p.post('/staff/face', shots(1, LOOK))).data.error, 'expired');
  await p.post('/staff/face/start'); q.jar.set('lc_face_in', p.jar.get('lc_face_in')); assert.equal((await q.post('/staff/face', shots(1, LOOK))).data.error, 'expired');
  await p.login(PIN.ali); await p.post('/staff/face/new/start'); p.jar.set('lc_face_in', p.jar.get('lc_face_new')); assert.equal((await p.post('/staff/face', shots(1, LOOK))).data.error, 'expired');
  await p.post('/staff/face/start'); assert.equal((await p.post('/staff/face', shots(1, 2))).data.error, 'bad_shots');
  for (const bad of [Buffer.from([4]), Buffer.concat([shots(1, LOOK), Buffer.from('x')]), shots(1, LOOK).subarray(0, 300), pack([shot(1), shot(1), shot(1), Buffer.alloc(70000)])]) { await p.post('/staff/face/start'); assert.equal((await p.post('/staff/face', bad)).data.error, 'bad_shots'); }
});
test('شخص ثاني بنص المحاولة ينرفض: بالدخول وبالتسجيل', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); assert.equal((await p.face(1, { swap: 9 })).data.error, 'unknown'); assert.equal((await p.get('/staff/me')).data.role, null);
  await p.login(PIN.sara); assert.equal((await p.enroll(2, { swap: 1 })).data.error, 'moved'); assert.equal((await p.get('/staff/face/mine')).data.face, null);
});
test('وجه مسجّل بحساب ما ينسجّل بحساب ثاني', async () => { const p = await shop(); await signed(p, PIN.ali, 1); await p.login(PIN.sara); assert.equal((await p.enroll(1)).data.error, 'taken'); });
test('وجهين متشابهين كلش: ما نخمّن، يدخل برمزه', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); await signed(p, PIN.sara, 8);
  engine.useStub(async (list) => list.map(() => both(mix(base(1), base(8), 1))));
  try { assert.equal((await p.face(1)).data.error, 'unsure'); } finally { engine.useStub(fake); }
});
test('المالك يحتاج تشابه أعلى من الموظف', async () => {
  const p = await shop(); await p.login(ctx.ownerPin); assert.equal((await p.enroll(7)).status, 201); await p.out(); await signed(p, PIN.ali, 1);
  assert.equal((await p.face(7)).data.role, 'owner'); await p.out();
  const between = (n) => async (list) => list.map(() => both(mix(base(n), base(99), 1.05))); // تشابه بين الحدّين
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
  for (const v of await fake([shot(1), shot(1, 3)])) assert.equal(data.includes(Buffer.from(v.buffer).subarray(0, 64)), false);
  assert.deepEqual(Object.keys(row).filter((k) => /photo|image|shot/.test(k)), []);
  await signed(p, PIN.sara, 2); DB().prepare('UPDATE staff_faces SET data = ? WHERE account = ?').run(row.data, `s${sara.id}`); DB().prepare('DELETE FROM staff_faces WHERE account = ?').run(row.account);
  assert.equal((await p.face(1)).data.error, 'none');
});
const size = () => (DB().prepare('SELECT data FROM staff_faces').get().data.length - 28) / 1024;
test('يتعلم من الدخول الواضح بس، والمسحات الأساسية تبقى', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); const n = size(); assert.ok(n === 2 || n === 3);
  for (let i = 0; i < 12; i++) { assert.equal((await p.face(1, { angle: 5 + i * 6, weak: 22 })).status, 200); await p.out(); } assert.equal(size(), 2 + 8, 'آخر 8 مرات بس');
  DB().exec('DELETE FROM staff_faces'); await signed(p, PIN.ali, 1); const m = size(); engine.useStub(async (list) => list.map(() => both(mix(base(1), base(99), 1.05))));
  try { assert.equal((await p.face(1)).status, 200); assert.equal(size(), m, 'دخول ضعيف ما نتعلم منه'); } finally { engine.useStub(fake); }
});
test('ما عرفنا وجهه وكتب رمزه: نتعلم شكله، والمرة الجاية يدخل. ورمز شخص ثاني ما يعلّمنا', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); await signed(p, PIN.sara, 2); const o = { weak: 59, angle: 80 }; // تشابه تحت الحد بشوية
  assert.equal((await p.face(1, o)).status, 401); assert.equal((await p.login(PIN.sara)).data.taught, undefined); await p.out(); assert.equal((await p.face(1, o)).status, 401);
  assert.equal((await p.login(PIN.ali)).data.taught, true); await p.out(); assert.equal((await p.face(1, o)).data.name, 'علي فحص');
  await p.out(); assert.equal((await p.face(9)).status, 401); assert.equal((await p.login(PIN.ali)).data.taught, undefined, 'وجه غريب ما نتعلمه حتى ويا رمز صحيح');
});
test('الغريب القريب من وجه خيالي بنفس الدرجة ما يدخل', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); const near = both(mix(base(1), base(99), .9)); engine.useStub(async (list) => list.map(() => near));
  try { assert.equal((await p.face(1)).status, 200); await p.out(); FC.useOthers([both(mix(base(99), base(1), .9))]); assert.equal((await p.face(1)).status, 401); } finally { engine.useStub(fake); FC.useOthers([]); }
});
test('البصمة القديمة (موديل واحد) تبقى تشتغل لحد ما يجددها', async () => {
  const p = await shop(); await signed(p, PIN.ali, 1); await signed(p, PIN.sara, 2); const { default: crypto } = await import('node:crypto'), { hmac } = await import('../src/auth.js');
  const account = `s${ali.id}`, iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', hmac('face-measures-v1'), iv); c.setAAD(Buffer.from(account));
  const old = Array.from({ length: 11 }, (_, i) => Buffer.from(Float32Array.from(mix(base(1), base(200 + i), .1)).buffer)), body = Buffer.concat([c.update(Buffer.concat(old)), c.final()]);
  DB().prepare('UPDATE staff_faces SET data = ?, base = NULL, power = NULL WHERE account = ?').run(Buffer.concat([iv, c.getAuthTag(), body]), account);
  assert.equal((await p.face(1)).data.name, 'علي فحص'); assert.equal((await p.get('/staff/face/mine')).data.face.old, true); await p.out(); assert.equal((await p.face(2)).data.name, 'سارة فحص'); await p.out(); assert.equal((await p.face(9)).status, 401);
  await signed(p, PIN.ali, 1); await p.login(PIN.ali); assert.equal((await p.get('/staff/face/mine')).data.face.old, false);
});
test('المحرّك الحقيقي: نفس الصورة تعطي نفس الأرقام، والصورة الخربانة تنرفض', async () => {
  const { default: jpeg } = await import('jpeg-js'); const pic = (f) => { const data = Buffer.alloc(262 * 150 * 4, 255); for (let i = 0; i < 262 * 150; i++) for (let k = 0; k < 3; k++) data[i * 4 + k] = f(i % 262, Math.floor(i / 262), k); return Buffer.from(jpeg.encode({ data, width: 262, height: 150 }, 92).data); };
  engine.useStub(null); try {
    const x = pic((a, b, k) => (a * 3 + b * 2 + k * 40) % 255), y = pic((a, b) => (Math.hypot(a - 75, b - 70) < 45 ? 210 : 60)), [a, c] = await engine.embed([x, y]), [d] = await engine.embed([x]);
    assert.equal(a.length, 256); assert.ok(Math.abs(Math.hypot(...a.slice(0, 128)) - 1) < 1e-4); assert.ok(FC.alike(a, d) > .999); assert.ok(FC.alike(a, c) < .8);
    await assert.rejects(engine.embed([Buffer.alloc(500, 1)])); const small = Buffer.from(jpeg.encode({ data: Buffer.alloc(100 * 100 * 4, 90), width: 100, height: 100 }, 90).data); await assert.rejects(engine.embed([small]), /bad_shot/);
    const p = await shop(); await p.login(PIN.ali); await p.post('/staff/face/new/start'); assert.equal((await p.post('/staff/face/new', pack(Array.from({ length: SCAN }, () => Buffer.alloc(500, 1))))).data.error, 'bad_shots');
  } finally { engine.useStub(fake); }
});
