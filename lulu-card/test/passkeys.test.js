// الدخول بالوجه أو البصمة: كل مفتاح لشخص واحد، وما ينربط إلا بعد الرمز، وينلغي إذا تغيّر الرمز أو انوقف الحساب
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { setup } from './helpers.js';

const db = await setup();
const ST = await import('../src/staff.js');
const PK = await import('../src/passkeys.js');
const { createApp } = await import('../src/server.js');
ST.seedStaff();
const server = createApp().listen(0);
after(() => server.close());

// ---------- متصفح صغير: يحفظ الكوكيز، ويفتح الموقع من العنوان الرسمي ----------
const HOST = 'lulu.test', ORIGIN = 'https://lulu.test', b64 = (b) => Buffer.from(b).toString('base64url');
class Browser {
  constructor({ host = HOST, ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)' } = {}) { Object.assign(this, { host, ua, jar: {} }); }
  call(method, path, body) {
    return new Promise((ok, no) => {
      const r = http.request({ port: server.address().port, method, path: `/api${path}`, headers: { host: this.host, 'user-agent': this.ua, 'content-type': 'application/json', cookie: Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join('; ') } }, (res) => {
        for (const c of res.headers['set-cookie'] || []) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(c); if (v) this.jar[k] = v; else delete this.jar[k]; if (k.startsWith('lc_') && v) assert.match(c, /HttpOnly; Secure/); }
        let s = ''; res.on('data', (d) => { s += d; }).on('end', () => ok({ status: res.statusCode, body: s ? JSON.parse(s) : null }));
      }); r.on('error', no); r.end(body ? JSON.stringify(body) : undefined);
    });
  }
  pin(pin) { return this.call('POST', '/staff/login', { pin }); }
  me() { return this.call('GET', '/staff/me').then((r) => r.body); }
}
// ---------- موبايل وهمي بيه وجه أو بصمة: يولّد مفتاح ويوقّع مثل الموبايل الحقيقي ----------
const cbor = (v) => {
  const head = (t, n) => (n < 24 ? Buffer.from([t << 5 | n]) : n < 256 ? Buffer.from([t << 5 | 24, n]) : Buffer.from([t << 5 | 25, n >> 8, n & 255]));
  if (typeof v === 'number') return v >= 0 ? head(0, v) : head(1, -1 - v); if (typeof v === 'string') return Buffer.concat([head(3, Buffer.byteLength(v)), Buffer.from(v)]);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]); return Buffer.concat([head(5, v.size), ...[...v].flatMap(([k, x]) => [cbor(k), cbor(x)])]);
};
const sha = (b) => crypto.createHash('sha256').update(b).digest();
class Phone {
  constructor() { this.id = crypto.randomBytes(16); this.n = 0; Object.assign(this, crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' })); }
  auth(flags, rp = HOST) { const c = Buffer.alloc(4); c.writeUInt32BE(this.n); return Buffer.concat([sha(rp), Buffer.from([flags]), c]); }
  client(type, challenge, origin) { return Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false })); }
  create(o, { origin = ORIGIN, flags = 0x45, rp } = {}) {
    const j = this.publicKey.export({ format: 'jwk' }); this.user = o.user.id; const len = Buffer.from([0, this.id.length]);
    const key = cbor(new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(j.x, 'base64url')], [-3, Buffer.from(j.y, 'base64url')]]));
    const authData = Buffer.concat([this.auth(flags, rp), Buffer.alloc(16), len, this.id, key]);
    return { id: b64(this.id), rawId: b64(this.id), type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: b64(this.client('webauthn.create', o.challenge, origin)), attestationObject: b64(cbor(new Map([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]))), transports: ['internal'] } };
  }
  get(o, { origin = ORIGIN, flags = 0x05, rp, user = this.user, count = true } = {}) {
    if (count) this.n++; const a = this.auth(flags, rp), c = this.client('webauthn.get', o.challenge, origin);
    return { id: b64(this.id), rawId: b64(this.id), type: 'public-key', clientExtensionResults: {}, response: { clientDataJSON: b64(c), authenticatorData: b64(a), signature: b64(crypto.sign('sha256', Buffer.concat([a, sha(c)]), this.privateKey)), userHandle: user } };
  }
}
const enroll = async (br, ph = new Phone(), how) => { const s = await br.call('POST', '/staff/passkeys/start'); if (s.status !== 200) return s; return { ph, ...(await br.call('POST', '/staff/passkeys', { response: ph.create(s.body.options, how) })) }; };
const enter = async (br, ph, how) => { const s = await br.call('POST', '/staff/passkey/start'); return br.call('POST', '/staff/passkey', { response: ph.get(s.body.options, how) }); };

const team = ST.listStaff(), ali = team.find((m) => m.name === 'علاء'), sara = team.find((m) => m.name === 'سارة'), boss = team.find((m) => m.role === 'manager');
ST.setStaffPin(ali.id, '246810'); ST.setStaffPin(sara.id, '135791'); ST.setStaffPin(boss.id, '112358');

test('after the password a person links a phone, and the phone alone then says who it is', async () => {
  const a = new Browser(); await a.pin('246810'); const r = await enroll(a);
  assert.equal(r.status, 201); assert.equal(r.body.devices.length, 1); assert.equal(r.body.device.device, 'آيفون');
  const s = new Browser({ ua: 'Mozilla/5.0 (Linux; Android 16) Mobile' }); await s.pin('135791'); const rs = await enroll(s); assert.equal(rs.body.device.device, 'موبايل أندرويد');
  const b = new Browser(); assert.equal((await b.me()).role, null); assert.equal((await b.me()).bio, true);
  const one = await enter(b, r.ph); assert.equal(one.status, 200); assert.deepEqual(one.body, { role: 'cashier', id: ali.id, name: 'علاء' });
  assert.equal((await b.me()).name, 'علاء'); assert.ok(ST.listStaff().find((m) => m.id === ali.id).lastLoginAt);
  await enter(b, rs.ph); assert.equal((await b.me()).name, 'سارة'); // نفس الجهاز، شخص ثاني
});
test('the owner and the manager keep their own rights', async () => {
  for (const [pin, role] of [['999999', 'owner'], ['112358', 'manager']]) {
    const a = new Browser(); await a.pin(pin); const { ph } = await enroll(a); const b = new Browser(); assert.equal((await enter(b, ph)).body.role, role);
    assert.equal((await b.call('GET', '/admin/staff')).status, role === 'owner' ? 200 : 401);
  }
});
test('nobody can link a phone without the password, or with someone else’s', async () => {
  const out = new Browser(); assert.equal((await out.call('POST', '/staff/passkeys/start')).status, 401);
  const a = new Browser(); await a.pin('246810'); delete a.jar.lc_fresh; // الشاشة بقت مفتوحة ومر وقت
  assert.equal((await enroll(a)).body.error, 'need_pin');
  assert.equal((await a.call('POST', '/staff/passkeys/confirm', { pin: '135791' })).status, 403); assert.equal((await enroll(a)).body.error, 'need_pin');
  assert.equal((await a.call('POST', '/staff/passkeys/confirm', { pin: '246810' })).status, 200); assert.equal((await enroll(a)).status, 201);
  const s = new Browser(); await s.pin('135791'); const keep = s.jar.lc_fresh; await s.pin('246810'); s.jar.lc_fresh = keep; assert.equal((await enroll(s)).body.error, 'need_pin'); // إذن شخص ثاني ما ينفع
  // دخل بالبصمة بس: ربط جهاز ثاني يحتاج الرمز
  const ph = new Phone(), x = new Browser(); await x.pin('135791'); await enroll(x, ph); const y = new Browser(); await enter(y, ph); assert.equal((await enroll(y)).body.error, 'need_pin');
});
test('the old shared password has no name, so it cannot hold a face or fingerprint', async () => {
  const a = new Browser(); assert.equal((await a.pin('111111')).body.id, 0); assert.equal((await enroll(a)).body.error, 'shared'); assert.equal((await a.call('GET', '/staff/passkeys')).body.can, false);
});
test('a wrong site, a missing face check, a reused or foreign answer is refused', async () => {
  const a = new Browser(); await a.pin('246810');
  for (const how of [{ origin: 'https://evil.test' }, { rp: 'evil.test' }, { flags: 0x41 }]) assert.equal((await enroll(a, new Phone(), how)).status, 400, JSON.stringify(how));
  const { ph } = await enroll(a);
  for (const how of [{ origin: 'https://evil.test' }, { rp: 'evil.test' }, { flags: 0x01 }, { user: b64('someone else') }]) { const b = new Browser(); assert.equal((await enter(b, ph, how)).status, 401, JSON.stringify(how)); assert.equal((await b.me()).role, null); }
  const b = new Browser(), s = await b.call('POST', '/staff/passkey/start'), answer = ph.get(s.body.options), jar = { ...b.jar };
  const thief = new Browser(); assert.equal((await thief.call('POST', '/staff/passkey', { response: answer })).status, 409); // جواب بمتصفح ثاني
  assert.equal((await b.call('POST', '/staff/passkey', { response: answer })).status, 200); b.jar = jar; assert.equal((await b.call('POST', '/staff/passkey', { response: answer })).status, 409); // ونفس الجواب مرتين
  const copy = new Browser(); assert.equal((await enter(copy, ph, { count: false })).status, 401); // عدّاد ما زاد = نسخة من المفتاح
  const fake = new Phone(); fake.id = ph.id; fake.user = ph.user; fake.n = 99; assert.equal((await enter(new Browser(), fake)).status, 401); // نفس الرقم بمفتاح ثاني
  assert.equal((await enter(new Browser(), new Phone())).body.error, 'unknown');
});
test('a new password, a stopped account or the owner’s button ends the old phone at once', async () => {
  const a = new Browser(); await a.pin('246810'); const { ph } = await enroll(a);
  ST.setStaffPin(ali.id, '864200'); assert.equal((await a.me()).role, null); assert.equal((await enter(new Browser(), ph)).body.error, 'unknown'); // تغيّر الرمز: الجلسة والبصمة سوا
  const c = new Browser(); await c.pin('864200'); assert.equal((await c.call('GET', '/staff/passkeys')).body.devices.length, 0); const two = await enroll(c);
  ST.updateStaff(ali.id, { active: false }); assert.equal((await enter(new Browser(), two.ph)).body.error, 'stopped'); assert.equal((await c.me()).role, null);
  ST.updateStaff(ali.id, { active: true }); assert.equal((await enter(new Browser(), two.ph)).status, 200);
  const o = new Browser(); await o.pin('999999'); const row = (await o.call('GET', '/admin/staff')).body.staff.find((m) => m.id === ali.id); assert.equal(row.devices, 1);
  const s = new Browser(); await s.pin('135791'); assert.equal((await s.call('DELETE', `/admin/staff/${ali.id}/passkeys`)).status, 401);
  assert.equal((await o.call('DELETE', `/admin/staff/${ali.id}/passkeys`)).status, 200); assert.equal((await enter(new Browser(), two.ph)).body.error, 'unknown');
});
test('each person removes only their own phones, up to a limit', async () => {
  const s = new Browser(); await s.pin('135791'); const have = (await s.call('GET', '/staff/passkeys')).body.devices.length;
  for (let i = have; i < PK.MAX_DEVICES; i++) assert.equal((await enroll(s)).status, 201); assert.equal((await enroll(s)).body.error, 'too_many');
  const id = (await s.call('GET', '/staff/passkeys')).body.devices[0].id;
  const m = new Browser(); await m.pin('112358'); await m.call('DELETE', `/staff/passkeys/${id}`); assert.equal((await s.call('GET', '/staff/passkeys')).body.devices.length, PK.MAX_DEVICES);
  assert.equal((await s.call('DELETE', `/staff/passkeys/${id}`)).body.devices.length, PK.MAX_DEVICES - 1);
});
test('the old address keeps the password only, and says where to go', async () => {
  const a = new Browser({ host: 'old.example' }); assert.equal((await a.me()).bio, 'https://lulu.test'); assert.equal((await a.pin('135791')).status, 200);
  assert.equal((await a.call('POST', '/staff/passkeys/start')).body.error, 'address'); assert.equal((await a.call('POST', '/staff/passkey/start')).body.error, 'address');
});
test('sessions from before this update still work, and a tampered one does not', async () => {
  const v = `cashier.${sara.id}.${Date.now() + 60000}`, sign = (s) => crypto.createHmac('sha256', 'test-secret').update(s).digest('base64url');
  const a = new Browser(); a.jar.lc_session = `${v}.${sign(v)}`; assert.equal((await a.me()).name, 'سارة');
  const w = `owner.0.${Date.now() + 60000}`; a.jar.lc_session = `${w}.${sign(v)}`; assert.equal((await a.me()).role, null);
  const x = `owner.0.${Date.now() + 60000}.AAAAAAAAAAAAAAAA`; a.jar.lc_session = `${x}.${sign(x)}`; assert.equal((await a.me()).role, null);
  assert.equal(db.getDb().prepare("SELECT COUNT(*) n FROM audit WHERE action = 'passkey_on'").get().n > 5, true);
});
