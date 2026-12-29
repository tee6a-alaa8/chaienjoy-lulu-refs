// الموقع على دومين رسمي جديد ويا الرابط القديم: ما أحد يضيع كارته، وكل زبون رسائله على رابطه. ويا النسخة الاحتياطية الكاملة.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setup, person, tinyPng } from './helpers.js';

process.env.OLD_URLS = 'https://old.test, not-a-url https://bad.test/path';
const db = await setup();
const { config } = await import('../src/config.js');
const L = await import('../src/loyalty.js');
const H = await import('../src/home.js');
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0);
const port = server.address().port;
after(() => server.close());
const NEW = new URL(config.baseUrl).host;

// fetch ما يسمح نغيّر Host، فنستعمل http مباشرة
function call(method, url, { host = NEW, body, cookie } = {}) {
  return new Promise((res, rej) => {
    const data = body ? JSON.stringify(body) : null;
    const r = http.request({ port, method, path: url, headers: { host, ...(data && { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) }), ...(cookie && { cookie }) } }, (m) => {
      const parts = []; m.on('data', (d) => parts.push(d)); m.on('end', () => { const buf = Buffer.concat(parts); let json = null; try { json = JSON.parse(buf); } catch { /* مو json */ } res({ status: m.statusCode, headers: m.headers, buf, json }); });
    });
    r.on('error', rej); r.end(data);
  });
}

test('only well-formed old addresses are accepted', () => {
  assert.deepEqual(config.oldUrls, ['https://old.test']);
});

test('the same card opens on both addresses with the same stamps', async () => {
  const c = L.createCard(person({ name: 'زينب', gender: 'f' }));
  db.getDb().prepare('UPDATE cards SET stamps = 7, points = 40 WHERE id = ?').run(c.id);
  const a = await call('GET', `/api/card/${c.token}`); const b = await call('GET', `/api/card/${c.token}`, { host: 'old.test' });
  assert.equal(a.status, 200); assert.equal(a.json.card.stamps, 7);
  assert.deepEqual([b.json.card.code, b.json.card.stamps, b.json.card.points], [a.json.card.code, 7, a.json.card.points]);
});

test('customers from before the move keep the old address, new ones get the new domain', async () => {
  const before = L.createCard(person({ name: 'علي', gender: 'm' })); // home فارغ، مثل كل الكروت اللي قبل
  assert.equal(H.cardUrl(before), `https://old.test/c/${before.token}`);
  // اللي ضيّع رابطه ينطوه الرابط بالدومين الرسمي، والقديم يبقى يشتغل
  assert.ok(decodeURIComponent(L.cardLinkMessage(before)).includes(`${config.baseUrl}/c/${before.token}`));

  const j = await call('POST', '/api/join', { body: person({ name: 'نور', gender: 'f' }) });
  assert.equal(j.status, 201);
  const fresh = L.getCardByToken(j.json.token);
  assert.equal(fresh.home, config.baseUrl);
  assert.equal(H.cardUrl(fresh), `${config.baseUrl}/c/${fresh.token}`);

  const k = await call('POST', '/api/join', { host: 'old.test', body: person({ name: 'سيف', gender: 'm' }) });
  assert.equal(L.getCardByToken(k.json.token).home, 'https://old.test');
  const x = await call('POST', '/api/join', { host: 'evil.example', body: person({ name: 'مريم', gender: 'f' }) });
  assert.equal(L.getCardByToken(x.json.token).home, config.baseUrl); // رابط غريب ما ينحفظ أبداً
  assert.equal(H.homeOf({ home: 'https://evil.example' }), 'https://old.test');
});

test('turning notifications on from the new domain moves that customer to it', async () => {
  const c = L.createCard(person({ name: 'حسن', gender: 'm' }));
  const r = await call('POST', `/api/card/${c.token}/push`, { body: { subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' } } } });
  assert.equal(r.status, 201);
  assert.equal(L.getCardById(c.id).home, config.baseUrl);
});

test('the new domain tells the sign-up page where old cards are kept, the old one does not', async () => {
  assert.equal((await call('GET', '/api/brand')).json.oldHome, 'https://old.test');
  assert.equal((await call('GET', '/api/brand', { host: 'old.test' })).json.oldHome, null);
});

test('the old address tells its pages where the new domain is, the new domain does not', async () => {
  const id = (await call('GET', '/api/site')).json.id;
  assert.match(id, /^[0-9a-f]{18}$/);
  const site = await call('GET', '/api/site', { host: 'old.test' });
  assert.equal(site.json.id, id); assert.equal(site.headers['access-control-allow-origin'], '*');
  for (const url of ['/', '/card.html?t=abc']) {
    const old = (await call('GET', url, { host: 'old.test' })).buf.toString();
    assert.ok(old.includes(`<head>\n<script>window.LULU_MOVE={"to":"${config.baseUrl}","id":"${id}"}</script>`), url);
    assert.ok(!(await call('GET', url)).buf.toString().includes('window.LULU_MOVE='), url);
    assert.ok(!(await call('GET', url, { host: 'evil.example' })).buf.toString().includes('window.LULU_MOVE='), url);
  }
});

test('clean addresses: the domain itself opens the loyalty card, /card opens it too, and a card has no .html', async () => {
  const c = L.createCard(person({ name: 'هبة', gender: 'f' })); const page = async (url, host) => { const r = await call('GET', url, host && { host }); return [r.status, r.headers.location || (r.buf.toString().includes('id="join"') ? 'sign-up' : r.buf.toString().includes('/js/card.js') ? 'card' : '?')]; };
  assert.deepEqual(await page('/'), [200, 'sign-up']); assert.deepEqual(await page('/card'), [200, 'sign-up']);
  assert.deepEqual(await page(`/card?t=${c.token}`), [200, 'card']);
  assert.deepEqual(await page(`/card.html?t=${c.token}&new=1`), [302, `/card?t=${c.token}&new=1`]);
  assert.deepEqual(await page('/card/?ref=AB'), [302, '/card?ref=AB']);
  assert.deepEqual(await page(`/c/${c.token}`), [302, `/card?t=${c.token}`]);
  // الرابط القديم يبقى مثل ما هو: الأيقونات والإشعارات المحفوظة عند الزبائن تفتح نفس الصفحة
  assert.deepEqual(await page(`/card.html?t=${c.token}`, 'old.test'), [200, 'card']);
  assert.deepEqual(await page(`/c/${c.token}`, 'old.test'), [302, `/card.html?t=${c.token}`]);
  assert.deepEqual(await page('/', 'old.test'), [200, 'sign-up']);
  const start = async (host) => (await call('GET', `/api/card/${c.token}/manifest.webmanifest`, host && { host })).json.start_url;
  assert.deepEqual([await start(), await start('old.test')], [`/card?t=${c.token}`, `/card.html?t=${c.token}`]);
});

test('card. and menu. are shortcuts to the main domain, and nothing outside it is ever followed', async () => {
  const to = async (host, url = '/', method = 'GET') => (await call(method, url, { host: host.replace('*', NEW) })).headers.location || null; const B = config.baseUrl;
  assert.equal(await to('card.*'), `${B}/card`); assert.equal(await to('menu.*'), `${B}/menu`); assert.equal(await to('www.*'), `${B}/`);
  assert.equal(await to('MENU.*', '/?utm=story'), `${B}/menu?utm=story`); assert.equal(await to('card.*', '/c/abc?n=1'), `${B}/c/abc?n=1`);
  assert.equal(await to('card.*', '//evil.example/x'), `${B}//evil.example/x`); // يبقى جوّه الدومين
  assert.equal(await to('card.*', '/api/brand'), null); assert.equal(await to('card.*', '/healthz'), null);
  assert.equal(await to('a.b.*'), null); assert.equal(await to('card.evil.example'), null); assert.equal(await to('*'), null); assert.equal(await to('old.test'), null);
});

test('the menu opens on the address the customer is using, so the order stays linked to the card', async () => {
  const c = L.createCard(person({ name: 'ياسر', gender: 'm' })); const { BRAND } = await import('../src/config.js'); const own = BRAND.menuUrl.startsWith(config.baseUrl);
  const url = async (path, host) => (await call('GET', path, host && { host })).json; const want = (base) => (own ? `${base}/menu/` : BRAND.menuUrl);
  assert.equal((await url('/api/brand')).menuUrl, want(config.baseUrl)); assert.equal((await url('/api/brand', 'old.test')).menuUrl, want('https://old.test'));
  assert.equal((await url(`/api/card/${c.token}`)).brand.menuUrl, want(config.baseUrl)); assert.equal((await url(`/api/card/${c.token}`, 'old.test')).brand.menuUrl, want('https://old.test'));
  assert.equal((await url('/api/brand', 'evil.example')).menuUrl, want(config.baseUrl));
});

test('a customer who moves gets messages on the new domain, unless notifications still run on the old one', async () => {
  const c = L.createCard(person({ name: 'رنا', gender: 'f' })); const home = () => L.getCardById(c.id).home;
  assert.equal((await call('POST', `/api/card/${c.token}/home`)).status, 204); assert.equal(home(), config.baseUrl);
  await call('POST', `/api/card/${c.token}/push`, { host: 'old.test', body: { subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/old1', keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' } } } });
  assert.equal(home(), 'https://old.test');
  await call('POST', `/api/card/${c.token}/home`); assert.equal(home(), 'https://old.test');
  assert.equal((await call('POST', '/api/card/nope/home')).status, 404);
});

test('full backup: owner only, needs the PIN again, link works once, and the file really restores', async () => {
  const P = await import('../src/photos.js');
  const c = L.createCard(person({ name: 'صورة', gender: 'f' })); P.savePhoto(c, await tinyPng(320, 320));
  const login = async (pin) => (await call('POST', '/api/staff/login', { body: { pin } })).headers['set-cookie']?.[0].split(';')[0];
  const { pins } = await import('../src/auth.js');
  const owner = await login(pins().owner); const cashier = await login(pins().cashier);
  assert.equal((await call('POST', '/api/admin/backup', { body: { pin: pins().owner } })).status, 401);
  assert.equal((await call('POST', '/api/admin/backup', { body: { pin: pins().owner }, cookie: cashier })).status, 401);
  assert.equal((await call('POST', '/api/admin/backup', { body: { pin: '000' }, cookie: owner })).status, 403);
  assert.equal((await call('POST', '/api/admin/backup', { body: { pin: pins().cashier }, cookie: owner })).status, 403);
  const { json } = await call('POST', '/api/admin/backup', { body: { pin: pins().owner }, cookie: owner });
  assert.equal((await call('GET', json.url)).status, 401);
  const f = await call('GET', json.url, { cookie: owner });
  assert.equal(f.status, 200); assert.match(f.headers['content-disposition'], /cha-i-enjoy-backup-\d{4}-\d\d-\d\d\.zip/);
  assert.equal((await call('GET', json.url, { cookie: owner })).status, 410);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-restore-')); fs.writeFileSync(path.join(dir, 'b.zip'), f.buf);
  const list = execFileSync('python3', ['-I', '-c', 'import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; z.extractall(sys.argv[2]); print("\\n".join(z.namelist()))', path.join(dir, 'b.zip'), dir]).toString();
  assert.match(list, /README\.txt/); assert.match(list, /customers\.csv/); assert.match(list, /photos\/.+/);
  const copy = new DatabaseSync(path.join(dir, 'lulu-card.db'));
  assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.equal(copy.prepare('SELECT COUNT(*) n FROM cards').get().n, db.getDb().prepare('SELECT COUNT(*) n FROM cards').get().n);
  assert.equal(copy.prepare('SELECT name FROM cards WHERE id = ?').get(c.id).name, 'صورة'); copy.close();
});
