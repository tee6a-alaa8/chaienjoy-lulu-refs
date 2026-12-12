import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setup, ageLastStamp } from './helpers.js';

const db = await setup({ apple: true });
const L = await import('../src/loyalty.js');
const { buildPass, passJson } = await import('../src/wallet/pass.js');
const { setApnsTransportForTests } = await import('../src/wallet/apns.js');
const { createApp } = await import('../src/server.js');

const pushed = [];
setApnsTransportForTests(async (token) => { pushed.push(token); return { status: 200, body: '' }; });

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

test('pass.json: colours, fields, barcode, web service, nearby location', () => {
  db.setSetting('latitude', '36.3556');
  db.setSetting('longitude', '43.1450');
  const c = L.createCard({ name: 'هبة' });
  const j = passJson(c);
  assert.equal(j.serialNumber, c.id);
  assert.equal(j.backgroundColor, 'rgb(164, 71, 27)');
  assert.equal(j.barcodes[0].message, c.code);
  assert.equal(j.webServiceURL, 'https://lulu.test/wallet');
  assert.equal(j.authenticationToken, c.token);
  assert.equal(j.locations[0].latitude, 36.3556);
  assert.ok(j.storeCard.backFields.find((f) => f.key === 'notice').changeMessage.includes('%@'));
});

test('builds a signed .pkpass with images, manifest and signature', () => {
  const c = L.createCard({ name: 'هبة' });
  const dir = unzip(buildPass(c));
  const files = fs.readdirSync(dir).sort();
  for (const f of ['pass.json', 'manifest.json', 'signature', 'icon.png', 'icon@2x.png', 'logo@2x.png', 'strip.png', 'strip@2x.png', 'strip@3x.png']) {
    assert.ok(files.includes(f), `missing ${f}`);
  }
  const pj = JSON.parse(fs.readFileSync(path.join(dir, 'pass.json'), 'utf8'));
  assert.equal(pj.storeCard.secondaryFields[0].value, '0 من 6');
  assert.equal(pj.passTypeIdentifier, PT);
  assert.ok(fs.statSync(path.join(dir, 'signature')).size > 500);
});

test('PassKit web service: register, list updates, download, 304, unregister', async () => {
  const c = L.createCard({ name: 'ريم' });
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
  assert.equal(pj.storeCard.secondaryFields[0].value, '1 من 6');
  assert.match(pj.storeCard.backFields[0].value, /باقي 5/);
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
  const c = L.createCard();
  await fetch(`${base}/wallet/v1/devices/d2/registrations/${PT}/${c.id}`, {
    method: 'POST', headers: { authorization: `ApplePass ${c.token}`, 'content-type': 'application/json' }, body: JSON.stringify({ pushToken: 'b'.repeat(64) }),
  });
  await L.addStamps(c, { count: 6 });
  const noticeBefore = L.getCardById(c.id).notice_text;
  pushed.length = 0;
  await L.redeem(L.getCardById(c.id));
  assert.equal(pushed.length, 1);
  assert.equal(L.getCardById(c.id).notice_text, noticeBefore);
});

test('download button endpoint serves the pass by card token', async () => {
  const c = L.createCard();
  const r = await fetch(`${base}/wallet/pass/${c.token}`);
  assert.equal(r.status, 200);
  assert.equal((await fetch(`${base}/wallet/pass/unknown-token`)).status, 404);
});
