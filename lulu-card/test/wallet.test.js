import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setup, ageLastStamp, person, tinyPng } from './helpers.js';

// Google Wallet تجريبي: مفتاح RSA مؤقت
const gdir = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-google-'));
const { privateKey: gKey, publicKey: gPub } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
fs.writeFileSync(path.join(gdir, 'sa.pem'), gKey.export({ type: 'pkcs8', format: 'pem' }));
process.env.GOOGLE_WALLET_ISSUER_ID = '3388000000012345678';
process.env.GOOGLE_WALLET_SA_EMAIL = 'wallet@test-project.iam.gserviceaccount.com';
process.env.GOOGLE_WALLET_SA_KEY_PATH = path.join(gdir, 'sa.pem');

const db = await setup({ apple: true });
const L = await import('../src/loyalty.js');
const { buildPass, passJson } = await import('../src/wallet/pass.js');
const { stripPng, LAYOUT } = await import('../src/wallet/face.js');
const { heroPng, HERO } = await import('../src/wallet/face.js');
const { refreshSavedCards } = await import('../src/wallet/refresh.js');
const SCHEMA = JSON.parse(fs.readFileSync(new URL('./fixtures/google-wallet-v1.json', import.meta.url))).types;
const { setApnsTransportForTests } = await import('../src/wallet/apns.js');
const G = await import('../src/wallet/google.js');
const P = await import('../src/photos.js');
const { createApp } = await import('../src/server.js');
const { PNG } = (await import('pngjs')).default;

const pushed = [];
setApnsTransportForTests(async (token) => { pushed.push(token); return { status: 200, body: '' }; });
const gCalls = [];
let gReply = () => ({ status: 200, json: { hasUsers: true } }); // hasUsers: Google تگول الكارت بمحفظة واحد
G.setGoogleTransportForTests(async (req) => { gCalls.push(req); return gReply(req); });

const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const PT = 'pass.test.lulu';
const DEVICE = 'device-abc';
const TOKEN = 'a'.repeat(64);

function unzip(buf) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pkpass-'));
  fs.writeFileSync(path.join(dir, 'p.zip'), buf);
  execFileSync('python3', ['-I', '-c', 'import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', path.join(dir, 'p.zip'), dir]);
  return dir;
}
const field = (j, group, key) => j.storeCard[group].find((f) => f.key === key);

test('pass.json: Chinese lacquer colours, gendered fields, barcode, web service, nearby phrase', () => {
  const her = L.createCard(person({ name: 'هبة علي' }));
  const j = passJson(her);
  assert.equal(j.serialNumber, her.id);
  assert.equal(j.backgroundColor, 'rgb(110, 23, 16)');
  assert.equal(j.labelColor, 'rgb(233, 180, 76)');
  assert.equal(j.barcodes[0].message, her.code);
  assert.equal(j.webServiceURL, 'https://lulu.test/wallet');
  assert.equal(j.authenticationToken, her.token);
  // موقع CHA i ENJOY الافتراضي + عبارة القرب بصيغتها
  assert.equal(j.locations[0].latitude, 36.385262);
  assert.equal(j.locations[0].longitude, 43.152672);
  assert.doesNotMatch(j.locations[0].relevantText, /\[|\]|\{|\}/);
  assert.equal(j.maxDistance, 100); // الآيفون ما يميّز أقل من ~100 م بالخلفية: ما ننزل تحتها (الـ 50 م لكارت الويب)
  assert.equal(field(j, 'headerFields', 'tier').label, 'رتبتچ');
  assert.equal(field(j, 'headerFields', 'tier').value, '🌸 زهرة الشاي');
  assert.equal(field(j, 'secondaryFields', 'stamps').value, '0 من 10');
  assert.equal(field(j, 'secondaryFields', 'name').value, 'هبة');
  assert.equal(field(j, 'auxiliaryFields', 'left').value, 'باقي 10 أختام');
  assert.equal(field(j, 'auxiliaryFields', 'next').value, '🫧 لؤلؤة الشاي');
  assert.ok(field(j, 'backFields', 'notice').changeMessage.includes('%@'));
  assert.match(field(j, 'backFields', 'how').value, /اجمعي 10 أختام وبعدها الكوب المجاني.*تختارينه.*تدفعين/);
  assert.match(field(j, 'backFields', 'rank').value, /احتمالية الحصول على هدية في عيد ميلادچ/);
  const him = passJson(L.createCard(person({ name: 'عمر', gender: 'm' })));
  assert.equal(field(him, 'headerFields', 'tier').label, 'رتبتك');
  assert.match(field(him, 'backFields', 'how').value, /اجمع 10 أختام وبعدها الكوب المجاني.*تختاره.*تدفع،/);
  assert.match(field(him, 'backFields', 'rank').value, /احتمالية الحصول على هدية في عيد ميلادك/);
});

test('strip image: avatar in the moon gate, cups fill right to left, gift cup last', async () => {
  const c = L.createCard(person());
  const s1 = PNG.sync.read(stripPng(1, 10, c));
  assert.equal(s1.width, LAYOUT.width); assert.equal(s1.height, LAYOUT.height);
  const s3 = PNG.sync.read(stripPng(3, 10, c));
  assert.equal(s3.width, LAYOUT.width * 3);
  // ختمين: الصورة تتغير (كوبين مختومين)
  const before = stripPng(2, 10, c);
  await L.addStamps(c, { count: 2 });
  const after = stripPng(2, 10, L.getCardById(c.id));
  assert.notDeepEqual(before, after);
  // صورته الشخصية بمكان الشخصية
  const withPhoto = P.savePhoto(L.getCardById(c.id), await tinyPng(200, 200));
  assert.notDeepEqual(stripPng(2, 10, withPhoto), after);
  // 6 أكواب = صف واحد، 12 = صفين: الاثنين يرسمون بدون أخطاء
  assert.ok(stripPng(1, 6, c).length > 1000);
  assert.ok(stripPng(1, 12, c).length > 1000);
});

test('builds a signed .pkpass with images, manifest and signature', () => {
  const c = L.createCard(person());
  const dir = unzip(buildPass(c));
  const files = fs.readdirSync(dir).sort();
  for (const f of ['pass.json', 'manifest.json', 'signature', 'icon.png', 'icon@2x.png', 'logo@2x.png', 'strip.png', 'strip@2x.png', 'strip@3x.png']) {
    assert.ok(files.includes(f), `missing ${f}`);
  }
  const pj = JSON.parse(fs.readFileSync(path.join(dir, 'pass.json'), 'utf8'));
  assert.equal(field(pj, 'secondaryFields', 'stamps').value, '0 من 10');
  assert.equal(pj.passTypeIdentifier, PT);
  assert.ok(fs.statSync(path.join(dir, 'signature')).size > 500);
});

test('PassKit web service: register, list updates, download, 304, unregister', async () => {
  const c = L.createCard(person({ name: 'ريم' }));
  const url = `${base}/wallet/v1/devices/${DEVICE}/registrations/${PT}/${c.id}`;
  const auth = { authorization: `ApplePass ${c.token}`, 'content-type': 'application/json' };

  assert.equal((await fetch(url, { method: 'POST', headers: { ...auth, authorization: 'ApplePass wrong' }, body: JSON.stringify({ pushToken: TOKEN }) })).status, 401);
  assert.equal((await fetch(url, { method: 'POST', headers: auth, body: JSON.stringify({ pushToken: TOKEN }) })).status, 201);
  assert.equal((await fetch(url, { method: 'POST', headers: auth, body: JSON.stringify({ pushToken: TOKEN }) })).status, 200);

  // ختم جديد → Apple يتنبّه ويا توكن الجهاز
  pushed.length = 0;
  await L.addStamps(L.getCardById(c.id));
  assert.deepEqual(pushed, [TOKEN]);

  const list = await fetch(`${base}/wallet/v1/devices/${DEVICE}/registrations/${PT}?passesUpdatedSince=0`);
  assert.equal(list.status, 200);
  const body = await list.json();
  assert.deepEqual(body.serialNumbers, [c.id]);
  const none = await fetch(`${base}/wallet/v1/devices/${DEVICE}/registrations/${PT}?passesUpdatedSince=${body.lastUpdated}`);
  assert.equal(none.status, 204);

  const passUrl = `${base}/wallet/v1/passes/${PT}/${c.id}`;
  const dl = await fetch(passUrl, { headers: auth });
  assert.equal(dl.status, 200);
  assert.equal(dl.headers.get('content-type'), 'application/vnd.apple.pkpass');
  const pj = JSON.parse(fs.readFileSync(path.join(unzip(Buffer.from(await dl.arrayBuffer())), 'pass.json'), 'utf8'));
  assert.equal(field(pj, 'secondaryFields', 'stamps').value, '1 من 10');
  assert.match(field(pj, 'backFields', 'notice').value, /باقي 9 أختام/);
  const nm = await fetch(passUrl, { headers: { ...auth, 'if-modified-since': dl.headers.get('last-modified') } });
  assert.equal(nm.status, 304);
  assert.equal((await fetch(passUrl, { headers: { authorization: 'ApplePass nope' } })).status, 401);

  assert.equal((await fetch(url, { method: 'DELETE', headers: auth })).status, 200);
  pushed.length = 0;
  ageLastStamp(db, c.id);
  await L.addStamps(L.getCardById(c.id));
  assert.equal(pushed.length, 0);
});

test('redeem refreshes the Wallet card silently (no new notice text)', async () => {
  const c = L.createCard(person());
  await fetch(`${base}/wallet/v1/devices/d2/registrations/${PT}/${c.id}`, {
    method: 'POST', headers: { authorization: `ApplePass ${c.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ pushToken: 'b'.repeat(64) }),
  });
  await L.addStamps(c, { count: 10 });
  const noticeBefore = L.getCardById(c.id).notice_text;
  pushed.length = 0;
  await L.redeem(L.getCardById(c.id));
  assert.equal(pushed.length, 1);
  assert.equal(L.getCardById(c.id).notice_text, noticeBefore);
});

test('download button endpoint serves the pass by card token', async () => {
  const c = L.createCard(person());
  const r = await fetch(`${base}/wallet/pass/${c.token}`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-disposition'), `attachment; filename="cha-i-enjoy-${c.code}.pkpass"`);
  assert.equal((await fetch(`${base}/wallet/pass/unknown-token`)).status, 404);
});

test('Google Wallet: the card is created at Google first, and the save link stays short', async () => {
  const c = L.createCard(person({ name: 'سجى' }));
  gCalls.length = 0;
  const r = await fetch(`${base}/wallet/google/${c.token}`, { redirect: 'manual' });
  assert.equal(r.status, 302);
  const loc = r.headers.get('location');
  assert.match(loc, /^https:\/\/pay\.google\.com\/gp\/v\/save\//);
  const jwt = loc.split('/save/')[1];
  const [h, p, sig] = jwt.split('.');
  assert.ok(crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), gPub, Buffer.from(sig, 'base64url')));
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
  assert.equal(payload.aud, 'google');
  assert.equal(payload.typ, 'savetowallet');
  assert.equal(payload.iss, 'wallet@test-project.iam.gserviceaccount.com');
  // الحد الآمن عند Google 1800 حرف: الرابط يحمل رقم الكارت بس
  assert.ok(jwt.length < G.SAFE_JWT, `jwt ${jwt.length}`);
  assert.deepEqual(payload.payload, { loyaltyObjects: [{ id: G.objectId(c), classId: '3388000000012345678.chaienjoy_loyalty' }] });
  // Google أكّدت إن الكارت بمحفظة الزبون: نقاط الهدية انضافت مرة وحدة، والبطاقة تحدثت بيها
  assert.deepEqual(gCalls.map((x) => x.method), ['POST', 'PATCH']);
  const gift = () => db.getDb().prepare("SELECT amount FROM events WHERE card_id = ? AND type = 'points' AND staff = 'wallet'").all(c.id).map((e) => e.amount);
  assert.deepEqual(gift(), [15]);
  assert.equal(L.walletGiftPoints(c.id), null, 'ما تتكرر');
  assert.deepEqual(gift(), [15]);
  assert.equal(gCalls[0].method, 'POST');
  assert.ok(gCalls[0].url.endsWith('/loyaltyObject'));
  const obj = gCalls[0].body;
  assert.equal(obj.classId, '3388000000012345678.chaienjoy_loyalty');
  assert.equal(obj.barcode.value, c.code);
  assert.equal(obj.loyaltyPoints.balance.string, '0 من 10');
  assert.equal(obj.textModulesData.find((m) => m.id === 'tier').header, 'رتبتچ: 🌸 زهرة الشاي');
  assert.equal(obj.linksModuleData.uris[0].description, 'افتحي كارتچ');
  assert.ok(obj.textModulesData.length <= 2 && obj.linksModuleData.uris.length <= 4, 'حدود Google: فقرتين و4 روابط');
  assert.equal(obj.merchantLocations[0].latitude, 36.385262);
  assert.equal(obj.merchantLocations[0].longitude, 43.152672);
  assert.equal(obj.locations, undefined);
  assert.equal((await fetch(`${base}/wallet/google/nope`, { redirect: 'manual' })).status, 404);

  // صورة الكارت لـ Google: رابط موقّع
  const hero = new URL(obj.heroImage.sourceUri.uri);
  const img = await fetch(`${base}${hero.pathname}`);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
  assert.equal((await fetch(`${base}/wallet/img/${c.id}/wrongsig/hero.png`)).status, 404);
});

test('Google Wallet: every stamp updates the card and sends the message as a notification', async () => {
  const c = L.createCard(person({ name: 'زهراء' }));
  await G.saveUrl(c);
  gCalls.length = 0;
  await L.addStamps(L.getCardById(c.id), { count: 9 });
  assert.equal(gCalls.length, 2);
  assert.equal(gCalls[0].method, 'PATCH');
  assert.ok(gCalls[0].url.endsWith(encodeURIComponent(G.objectId(c))));
  assert.equal(gCalls[0].body.loyaltyPoints.balance.string, '9 من 10');
  assert.equal(gCalls[1].method, 'POST');
  assert.ok(gCalls[1].url.endsWith('/addMessage'));
  assert.equal(gCalls[1].body.message.messageType, 'TEXT_AND_NOTIFY');
  assert.match(gCalls[1].body.message.body, /باقي ختم واحد[^]*اختيارچ/);
  // كارت ما انحفظ بـ Google: ولا طلب
  const other = L.createCard(person());
  gCalls.length = 0;
  await L.addStamps(other);
  assert.equal(gCalls.length, 0);
});

test('Google Wallet: pressing the button is not the same as saving; only a real save counts', async () => {
  const keep = gReply; const c = L.createCard(person({ name: 'نبأ' })); const before = G.googleSaves();
  const state = async () => (await (await fetch(`${base}/api/card/${c.token}`)).json()).channels.googleSaved;
  const check = async () => (await (await fetch(`${base}/api/card/${c.token}/google-check`, { method: 'POST' })).json()).saved;
  try {
    assert.equal(await check(), false); // ما ضغط الزر أصلاً
    gReply = () => ({ status: 200, json: { hasUsers: false } });
    await G.saveUrl(c);
    assert.equal(G.googleSaves().tried, before.tried + 1);
    assert.equal(G.googleSaves().saved, before.saved);
    assert.equal(await state(), false);
    // الختم يحدّث الكارت عند Google، بس ما ينحسب «وصل» وما تنرسل رسالة
    gCalls.length = 0;
    assert.equal(await G.pushGoogleUpdate(L.getCardById(c.id), 'هلا'), 0);
    assert.deepEqual(gCalls.map((x) => x.method), ['PATCH']);
    // رجع من Google والكارت انحفظ
    gReply = () => ({ status: 200, json: { hasUsers: true } });
    assert.equal(await check(), true);
    assert.equal(await state(), true);
    assert.equal(G.googleSaves().saved, before.saved + 1);
    assert.equal(await G.pushGoogleUpdate(L.getCardById(c.id), 'هلا'), 1);
    // مسحه من المحفظة
    gReply = () => ({ status: 200, json: { hasUsers: false } });
    assert.equal(await G.pushGoogleUpdate(L.getCardById(c.id), 'هلا'), 0);
    assert.equal(await state(), false);
  } finally { gReply = keep; }
});

test('Google Wallet: existing card is updated, a missing class is created, and a refusal is kept for the owner', async () => {
  const keep = gReply; const c = L.createCard(person({ name: 'رسل' }));
  try {
    gReply = (r) => (r.method === 'POST' ? { status: 409, json: {} } : { status: 200, json: {} });
    gCalls.length = 0; await G.saveUrl(c);
    assert.deepEqual(gCalls.map((x) => x.method), ['POST', 'PATCH']);
    let made = false;
    gReply = (r) => { if (r.url.endsWith('/loyaltyClass')) { made = true; return { status: 200, json: {} }; } return made ? { status: 200, json: {} } : { status: 404, json: { error: { message: 'Class not found' } } }; };
    gCalls.length = 0; await G.saveUrl(c);
    assert.deepEqual(gCalls.map((x) => x.url.split('/').at(-1)), ['loyaltyObject', 'loyaltyClass', 'loyaltyObject']);
    assert.equal(G.googleSaves().last.ok, true);
    gReply = () => ({ status: 403, json: { error: { message: 'Permission denied' } } });
    const u = await G.saveUrl(c);
    assert.match(u, /^https:\/\/pay\.google\.com\/gp\/v\/save\//);
    assert.equal(G.googleSaves().last.ok, false);
    assert.equal(G.googleSaves().last.status, 403);
    assert.equal(G.googleSaves().last.detail, 'Permission denied');
    gReply = () => { throw new Error('network down'); };
    await G.saveUrl(c);
    assert.equal(G.googleSaves().last.detail, 'network down');
  } finally { gReply = keep; }
});

// أي حقل مو بتعريف Google الرسمي يخلي Google ترفض الطلب كله، وهذا صار قبل
function unknownFields(value, type, at = type) {
  const known = SCHEMA[type]; if (!known) return [];
  return Object.entries(value).flatMap(([k, v]) => {
    if (!(k in known)) return [`${at}.${k}`];
    if (!known[k]) return [];
    return (Array.isArray(v) ? v : [v]).flatMap((x) => unknownFields(x, known[k], `${at}.${k}`));
  });
}
test('Google Wallet: every field we send exists in the official schema', () => {
  assert.deepEqual(unknownFields({ hexBackgroundColor: 'x', loyaltyPoints: { balance: { nope: 1 } } }, 'LoyaltyObject'), ['LoyaltyObject.hexBackgroundColor', 'LoyaltyObject.loyaltyPoints.balance.nope']);
  const c = L.createCard(person({ name: 'زينب', gender: 'f' }));
  assert.deepEqual(unknownFields(G.loyaltyObject(c), 'LoyaltyObject'), []);
  assert.deepEqual(unknownFields(G.loyaltyClass(), 'LoyaltyClass'), []);
  assert.equal(G.loyaltyClass().reviewStatus, 'UNDER_REVIEW');
});

test('Google hero: the whole customer card, official size, transparent corners, changes with every stamp', () => {
  const c = L.createCard(person({ name: 'Abdulrahman-Muhammad-Abdullah', gender: 'm' }));
  const a = PNG.sync.read(heroPng(c));
  assert.deepEqual([a.width, a.height], [HERO.width, HERO.height]);
  assert.deepEqual([a.width, a.height], [1032, 812]);
  assert.equal(a.data[3], 0); // الزاوية شفافة، يعني لون البطاقة بالمحفظة يبين وراها
  assert.equal(a.data[(406 * 1032 + 516) * 4 + 3], 255);
  const b = heroPng({ ...c, stamps: 1 }); assert.notDeepEqual(b, heroPng(c));
  assert.notDeepEqual(heroPng({ ...c, name: 'ڕێبوار' }), heroPng(c));
  assert.ok(heroPng({ ...c, name: '', rewards: 3, stamps: 10 }).length > 100000);
});

test('Google logos are the sizes Google asks for', () => {
  for (const [f, w, h] of [['wallet-logo', 840, 840], ['wallet-wide', 1280, 400]]) {
    const p = PNG.sync.read(fs.readFileSync(new URL(`../public/icons/${f}.png`, import.meta.url)));
    assert.deepEqual([p.width, p.height], [w, h]);
  }
});

test('a new card design reaches cards already saved in wallets, once', async () => {
  const c = L.createCard(person({ name: 'سارة', gender: 'f' }));
  gReply = () => ({ status: 200, json: { hasUsers: true } });
  await G.saveUrl(c);
  db.getDb().prepare("DELETE FROM wallet_secrets WHERE key IN ('google_class', 'google_face', 'apple_face')").run();
  gCalls.length = 0;
  const r = await refreshSavedCards({ gapMs: 0 });
  assert.ok(gCalls[0].method === 'PATCH' && gCalls[0].url.includes('/loyaltyClass/'));
  assert.ok(r.google >= 1);
  assert.ok(gCalls.some((x) => x.method === 'PATCH' && x.url.endsWith(encodeURIComponent(G.objectId(c)))));
  assert.ok(!gCalls.some((x) => x.url.endsWith('/addMessage'))); // تحديث صامت
  gCalls.length = 0;
  assert.deepEqual(await refreshSavedCards({ gapMs: 0 }), { google: 0, apple: 0 });
  assert.equal(gCalls.length, 0);
});

test('if Google rejects the design we try again next time instead of marking it done', async () => {
  db.getDb().prepare("DELETE FROM wallet_secrets WHERE key IN ('google_class', 'google_face')").run();
  gReply = () => ({ status: 400, json: { error: { message: 'bad' } } });
  await assert.rejects(refreshSavedCards({ gapMs: 0 }), /google class 400 bad/);
  gReply = () => ({ status: 200, json: { hasUsers: true } });
  assert.ok((await refreshSavedCards({ gapMs: 0 })).google >= 1);
});
