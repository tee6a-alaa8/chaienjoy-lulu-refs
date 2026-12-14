// تفعيل المحافظ من لوحة صاحب المحل:
// Apple: السيرفر يولّد طلب الشهادة، "Apple" (هنا جهة اختبار) تصدر الشهادة، صاحب المحل يرفعها والكارت يتوقّع.
// Google: Issuer ID + مفتاح Service Account، ويتفعّل بس إذا نجح الفحص.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { setup, person } from './helpers.js';

await setup();
const L = await import('../src/loyalty.js');
const WS = await import('../src/wallet/setup.js');
const { config, appleConfigured, googleConfigured } = await import('../src/config.js');
const { setGoogleTransportForTests } = await import('../src/wallet/google.js');
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const json = (method, body, cookie) => ({
  method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined,
});
const login = async (pin) => ((await fetch(`${base}/api/staff/login`, json('POST', { pin }))).headers.get('set-cookie') || '').split(';')[0];
const owner = await login('999999');
const cashier = await login('111111');

// جهة إصدار تجريبية تلعب دور Apple WWDR
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-apple-'));
const run = (...a) => execFileSync('openssl', a, { cwd: dir, stdio: 'pipe' });
run('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'wwdr.key', '-out', 'wwdr.pem', '-days', '30', '-subj', '/CN=Test Worldwide Developer Relations/OU=G4/O=Test Apple/C=US');
run('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'other.key', '-out', 'other.pem', '-days', '30', '-subj', '/CN=Other CA');
const PASS_SUBJ = '/UID=pass.com.chaienjoy.card/CN=Pass Type ID: pass.com.chaienjoy.card/OU=ABCDE12345/O=CHA i ENJOY/C=US';
// "Apple" تصدر شهادة من الـ CSR (بصيغة DER مثل pass.cer)
function issue(csrPem, { subj = PASS_SUBJ, days = 365, name = 'pass' } = {}) {
  fs.writeFileSync(path.join(dir, `${name}.csr`), csrPem);
  run('x509', '-req', '-in', `${name}.csr`, '-CA', 'wwdr.pem', '-CAkey', 'wwdr.key', '-CAcreateserial', '-subj', subj, '-days', String(days), '-outform', 'DER', '-out', `${name}.cer`);
  return fs.readFileSync(path.join(dir, `${name}.cer`));
}
const b64 = (buf) => Buffer.from(buf).toString('base64');
const wwdrPem = fs.readFileSync(path.join(dir, 'wwdr.pem'));
const otherPem = fs.readFileSync(path.join(dir, 'other.pem'));

test('apple: only the owner can see or change the wallet setup', async () => {
  for (const [m, p] of [['GET', '/api/admin/wallet'], ['POST', '/api/admin/wallet/apple/csr'], ['POST', '/api/admin/wallet/apple/cert'], ['POST', '/api/admin/wallet/google'], ['DELETE', '/api/admin/wallet/apple']]) {
    assert.equal((await fetch(`${base}${p}`, json(m, m === 'GET' || m === 'DELETE' ? undefined : {}, cashier))).status, 401, `${m} ${p}`);
    assert.equal((await fetch(`${base}${p}`, json(m, m === 'GET' || m === 'DELETE' ? undefined : {}))).status, 401);
  }
});

test('apple: CSR from the dashboard, certificate upload, then real signed passes', async () => {
  let r = await fetch(`${base}/api/admin/wallet`, json('GET', undefined, owner));
  let st = await r.json();
  assert.equal(st.apple.enabled, false);
  assert.equal(st.apple.csrPending, false);

  r = await fetch(`${base}/api/admin/wallet/apple/csr`, json('POST', {}, owner));
  assert.equal(r.status, 200);
  const { csr, filename, status } = await r.json();
  assert.match(csr, /^-----BEGIN CERTIFICATE REQUEST-----/);
  assert.equal(filename, 'CHAiENJOY.certSigningRequest');
  assert.equal(status.apple.csrPending, true);
  const req = forgeCsrKey(csr);
  // نزّلوه مرة ثانية: نفس المفتاح (حتى ما تخرب شهادة سووها بالطلب الأول)
  const again = (await (await fetch(`${base}/api/admin/wallet/apple/csr`, json('POST', {}, owner))).json()).csr;
  assert.equal(forgeCsrKey(again), req);

  // WWDR: أول وحدة غلط والثانية صح (مثل G4 و G3)
  let fetched = 0;
  WS.setWwdrFetchForTests(async () => { fetched++; return [otherPem, wwdrPem]; });

  // شهادة مو Pass Type ID
  r = await fetch(`${base}/api/admin/wallet/apple/cert`, json('POST', { file: b64(issue(csr, { subj: '/CN=Apple Development: Someone/OU=ABCDE12345/C=US', name: 'dev' })) }, owner));
  assert.equal(r.status, 400);
  assert.equal((await r.json()).error, 'not_pass_cert');

  // شهادة من مفتاح ثاني (مو من طلبنا)
  const strangerCsr = execFileSync('openssl', ['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(dir, 'stranger.key'), '-subj', '/CN=x'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
  r = await fetch(`${base}/api/admin/wallet/apple/cert`, json('POST', { file: b64(issue(strangerCsr, { name: 'stranger' })) }, owner));
  assert.equal(r.status, 400);
  assert.equal((await r.json()).error, 'key_mismatch');

  // ملف مو شهادة
  r = await fetch(`${base}/api/admin/wallet/apple/cert`, json('POST', { file: b64(Buffer.from('hello world')) }, owner));
  assert.equal(r.status, 400);
  assert.equal((await r.json()).error, 'bad_file');
  assert.equal(appleConfigured(), false);

  // الشهادة الصحيحة (DER مثل pass.cer)
  r = await fetch(`${base}/api/admin/wallet/apple/cert`, json('POST', { file: b64(issue(csr)) }, owner));
  const body = await r.text();
  assert.equal(r.status, 200, body);
  assert.doesNotMatch(body, /PRIVATE KEY/);
  st = JSON.parse(body);
  assert.equal(st.apple.enabled, true);
  assert.equal(st.apple.source, 'dashboard');
  assert.equal(st.apple.passTypeId, 'pass.com.chaienjoy.card');
  assert.equal(st.apple.teamId, 'ABCDE12345');
  assert.ok(st.apple.daysLeft >= 363 && st.apple.daysLeft <= 365, String(st.apple.daysLeft));
  assert.equal(st.apple.csrPending, false); // المفتاح صار هو الشغّال
  assert.ok(fetched >= 1);
  assert.equal(config.apple.passTypeId, 'pass.com.chaienjoy.card');

  // الزبون يضيف الكارت: ملف .pkpass موقّع بالشهادة الجديدة
  const c = L.createCard(person({ name: 'زينب', gender: 'f' }));
  r = await fetch(`${base}/wallet/pass/${c.token}`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'application/vnd.apple.pkpass');
  const zip = Buffer.from(await r.arrayBuffer());
  assert.equal(zip.subarray(0, 2).toString(), 'PK');
  assert.ok(zip.includes(Buffer.from('signature')));
  assert.ok(zip.includes(Buffer.from('pass.json')));

  // الكارت يبين زر Apple Wallet
  const card = (await (await fetch(`${base}/api/card/${c.token}`)).json());
  assert.equal(card.channels.apple, true);

  // نفس الشهادة مرة ثانية: تنقبل (المفتاح الشغّال)
  r = await fetch(`${base}/api/admin/wallet/apple/cert`, json('POST', { file: b64(fs.readFileSync(path.join(dir, 'pass.cer'))) }, owner));
  assert.equal(r.status, 200);

  // بعد إعادة تشغيل السيرفر: يرجع مفعّل من قاعدة البيانات
  Object.assign(config.apple, { passTypeId: null, teamId: null, signerCert: null, signerKey: null, wwdr: null });
  assert.equal(appleConfigured(), false);
  assert.deepEqual(WS.initWallets(), { apple: 'dashboard', google: null });
  assert.equal(appleConfigured(), true);
  assert.equal((await fetch(`${base}/wallet/pass/${c.token}`)).status, 200);
});

test('apple: WWDR can be uploaded by hand when the download fails, and a .p12 from a Mac works', async () => {
  WS.setWwdrFetchForTests(async () => []);
  // نبدي من جديد: طلب جديد بمفتاح جديد
  const r0 = await fetch(`${base}/api/admin/wallet/apple/csr`, json('POST', { fresh: true }, owner));
  const { csr } = await r0.json();
  const cer = issue(csr, { name: 'renew', days: 200 });
  // المحفوظة تبقى صالحة (نفس الجهة)، فنمسحها حتى نجرب حالة "ما گدرنا ننزلها"
  WS.removeApple();
  const { getDb } = await import('../src/db.js');
  getDb().prepare("DELETE FROM wallet_secrets WHERE key = 'apple_wwdr'").run();
  let r = await fetch(`${base}/api/admin/wallet/apple/cert`, json('POST', { file: b64(cer) }, owner));
  assert.equal(r.status, 400);
  assert.equal((await r.json()).error, 'wwdr_needed');
  r = await fetch(`${base}/api/admin/wallet/apple/cert`, json('POST', { file: b64(cer), wwdr: b64(otherPem) }, owner));
  assert.equal((await r.json()).error, 'wwdr_mismatch');
  r = await fetch(`${base}/api/admin/wallet/apple/cert`, json('POST', { file: b64(cer), wwdr: b64(wwdrPem) }, owner));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).apple.daysLeft >= 198, true);

  // .p12 (شهادة ومفتاح من Keychain بالـ Mac)، بالصيغة القديمة والجديدة
  run('req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', 'mac.key', '-out', 'mac.csr', '-subj', '/CN=mac');
  run('x509', '-req', '-in', 'mac.csr', '-CA', 'wwdr.pem', '-CAkey', 'wwdr.key', '-CAcreateserial', '-subj', PASS_SUBJ.replace('ABCDE12345', 'MACTEAM123'), '-days', '100', '-out', 'mac.pem');
  for (const legacy of [true, false]) {
    run('pkcs12', '-export', ...(legacy ? ['-legacy'] : []), '-inkey', 'mac.key', '-in', 'mac.pem', '-passout', 'pass:sesame', '-out', 'mac.p12');
    const p12 = fs.readFileSync(path.join(dir, 'mac.p12'));
    r = await fetch(`${base}/api/admin/wallet/apple/cert`, json('POST', { file: b64(p12), password: 'wrong' }, owner));
    assert.equal(r.status, 400);
    assert.equal((await r.json()).error, 'p12_password', `legacy=${legacy}`);
    r = await fetch(`${base}/api/admin/wallet/apple/cert`, json('POST', { file: b64(p12), password: 'sesame' }, owner));
    const t = await r.text();
    assert.equal(r.status, 200, `legacy=${legacy} ${t}`);
    assert.equal(JSON.parse(t).apple.teamId, 'MACTEAM123');
  }

  // إيقاف
  r = await fetch(`${base}/api/admin/wallet/apple`, json('DELETE', undefined, owner));
  assert.equal((await r.json()).apple.enabled, false);
  assert.equal(appleConfigured(), false);
  const c = L.createCard(person());
  assert.equal((await fetch(`${base}/wallet/pass/${c.token}`)).status, 503);
});

test('google: issuer + service account key, active only after the check passes', async () => {
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  const key = (email = 'wallet@chaienjoy.iam.gserviceaccount.com') => JSON.stringify({ type: 'service_account', project_id: 'chaienjoy', client_email: email, private_key: privateKey });

  let r = await fetch(`${base}/api/admin/wallet/google`, json('POST', { issuerId: '12ab', keyJson: key() }, owner));
  assert.equal((await r.json()).error, 'bad_issuer');
  r = await fetch(`${base}/api/admin/wallet/google`, json('POST', { issuerId: '3388000000022123456', keyJson: '{"type":"x"}' }, owner));
  assert.equal((await r.json()).error, 'bad_json');
  r = await fetch(`${base}/api/admin/wallet/google`, json('POST', { issuerId: '3388000000022123456', keyJson: 'not json' }, owner));
  assert.equal((await r.json()).error, 'bad_json');

  // Service Account مو مضاف بحساب الـ Issuer: 403 → ما يتفعّل، ويبين السبب
  const calls = [];
  let mode = 'forbidden';
  setGoogleTransportForTests(async ({ method, url }) => {
    calls.push(`${method} ${url.replace(/^.*\/v1\//, '')}`);
    if (mode === 'forbidden') return { status: 403, json: { error: { message: 'The caller does not have permission' } } };
    if (method === 'GET') return { status: 404, json: {} };
    return { status: 200, json: {} };
  });
  r = await fetch(`${base}/api/admin/wallet/google`, json('POST', { issuerId: '3388 0000 0002 2123 456', keyJson: key() }, owner));
  let body = await r.text();
  assert.equal(r.status, 200);
  assert.doesNotMatch(body, /PRIVATE KEY/);
  let st = JSON.parse(body);
  assert.equal(st.google.enabled, false);
  assert.equal(st.google.pending.issuerId, '3388000000022123456');
  assert.equal(st.google.pending.lastTest.code, 'permission');
  assert.equal(googleConfigured(), false);

  // صلحوها بالـ Console وفحصوا مرة ثانية: الكلاس ينسوى ويتفعّل
  mode = 'ok';
  r = await fetch(`${base}/api/admin/wallet/google/test`, json('POST', undefined, owner));
  st = await r.json();
  assert.equal(st.google.enabled, true);
  assert.equal(st.google.source, 'dashboard');
  assert.equal(st.google.email, 'wallet@chaienjoy.iam.gserviceaccount.com');
  assert.equal(st.google.pending, null);
  assert.equal(st.google.lastTest.created, true);
  assert.deepEqual(calls.slice(-2), ['GET loyaltyClass/3388000000022123456.chaienjoy_loyalty', 'POST loyaltyClass']);

  const c = L.createCard(person({ name: 'علي', gender: 'm' }));
  r = await fetch(`${base}/wallet/google/${c.token}`, { redirect: 'manual' });
  assert.equal(r.status, 302);
  assert.match(r.headers.get('location'), /^https:\/\/pay\.google\.com\/gp\/v\/save\//);

  // ملف جديد غلط ما يطفي الشغّال
  mode = 'forbidden';
  r = await fetch(`${base}/api/admin/wallet/google`, json('POST', { issuerId: '3388000000022999999', keyJson: key('other@x.iam.gserviceaccount.com') }, owner));
  st = await r.json();
  assert.equal(st.google.enabled, true);
  assert.equal(st.google.issuerId, '3388000000022123456');
  assert.equal(st.google.pending.issuerId, '3388000000022999999');
  assert.equal(config.google.issuerId, '3388000000022123456');

  // بعد إعادة التشغيل يبقى الشغّال
  Object.assign(config.google, { issuerId: null, serviceAccountEmail: null, privateKey: null });
  WS.initWallets();
  assert.equal(googleConfigured(), true);
  assert.equal(config.google.issuerId, '3388000000022123456');

  r = await fetch(`${base}/api/admin/wallet/google`, json('DELETE', undefined, owner));
  st = await r.json();
  assert.equal(st.google.enabled, false);
  assert.equal(st.google.pending, null);
  assert.equal((await fetch(`${base}/wallet/google/${c.token}`, { redirect: 'manual' })).status, 503);
});

// المفتاح العام داخل الـ CSR (حتى نقارن)
function forgeCsrKey(pem) {
  return execFileSync('openssl', ['req', '-noout', '-pubkey'], { input: pem }).toString();
}
