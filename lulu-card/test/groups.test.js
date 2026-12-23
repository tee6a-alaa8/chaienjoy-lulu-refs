// واتساب المجموعات (للزبائن اللي حضورهم قل)، إشعار لمجموعة، وهدية الميلاد من شاشة الكاشير وإعدادات صاحب المحل
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const P = await import('../src/shared/program.js');
const { localParts } = await import('../src/time.js');
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const exec = (sql, ...a) => db.getDb().prepare(sql).run(...a);
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();
const json = (method, body, cookie) => ({
  method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined,
});
const login = async (pin) => ((await fetch(`${base}/api/staff/login`, json('POST', { pin }))).headers.get('set-cookie') || '').split(';')[0];

// زبائن يبتعدون: بنتين وولد، وبنت وقّفت الواتساب
const cooling = (o) => {
  const c = L.createCard(person(o));
  exec('UPDATE cards SET stamps = 3, visits = 2, last_visit_at = ?, created_at = ? WHERE id = ?', daysAgo(20), daysAgo(50), c.id);
  return c;
};
const g1 = cooling({ name: 'زهراء علي' });
const g2 = cooling({ name: 'تبارك' });
const b1 = cooling({ name: 'مصطفى', gender: 'm' });
const off = cooling({ name: 'ريم' });
exec('UPDATE cards SET wa_opt_out = 1 WHERE id = ?', off.id);

test('groups: each segment split into girls and boys, with the day\'s texts in their own words', () => {
  const groups = L.waGroups();
  assert.deepEqual(groups.map((g) => g.segment), P.GROUP_SEGMENTS);
  const c = groups.find((g) => g.segment === 'cooling');
  assert.equal(c.total, 4);
  assert.equal(c.f.count, 2); // اللي وقّفت الواتساب ما تنحسب
  assert.equal(c.m.count, 1);
  assert.ok(c.f.texts.length >= 2);
  assert.ok(c.f.texts.every((t) => /چ/.test(t) && !/\{/.test(t)), 'girls get the feminine form, no placeholders');
  assert.ok(c.m.texts.every((t) => !/چ/.test(t)));
  assert.equal(c.f.lastSent, null);
});

test('groups: contacts file and numbers, send log, and bad groups are refused', () => {
  const vcf = L.groupVcf('cooling', 'f');
  assert.equal((vcf.match(/BEGIN:VCARD/g) || []).length, 2);
  assert.match(vcf, /FN:زهراء علي/);
  assert.match(vcf, /TEL;TYPE=CELL:\+9647\d{9}/);
  assert.doesNotMatch(vcf, /ريم/);
  assert.equal(L.groupPhones('cooling', 'm').length, 1);
  const r = L.logGroupSend('cooling', 'f', 'اشتقنالچ 🥺');
  assert.equal(r.audience, 2);
  assert.ok(L.waGroups().find((g) => g.segment === 'cooling').f.lastSent);
  assert.throws(() => L.groupVcf('all', 'f'), (e) => e.code === 'bad_group');
  assert.throws(() => L.groupVcf('cooling', 'x'), (e) => e.code === 'bad_group');
});

test('one-by-one list and a push to the girls only, each by name', async () => {
  const list = L.whatsappList('cooling', '{name}، تعالي', 'f');
  assert.deepEqual(list.map((c) => c.name).sort(), ['تبارك', 'زهراء علي']);
  assert.match(decodeURIComponent(list.find((c) => c.name === 'تبارك').link), /تبارك، تعالي$/);
  const r = await L.broadcast('{name}، [تعال|تعالي] نشوفك', 'cooling', 'broadcast', { gender: 'f' });
  assert.equal(r.audience, 3); // الإشعار يوصل حتى للي وقّفت الواتساب
  assert.equal(L.getCardById(g2.id).offer_text, 'تبارك، تعالي نشوفك');
  assert.equal(L.getCardById(b1.id).offer_text, null);
});

test('owner API: groups, contacts and send log need the owner', async () => {
  const owner = await login('999999');
  const cashier = await login('111111');
  let r = await fetch(`${base}/api/admin/wa-groups`, { headers: { cookie: cashier } });
  assert.equal(r.status, 401); // الكاشير ما يفتح لوحة صاحب المحل
  r = await fetch(`${base}/api/admin/wa-groups`, { headers: { cookie: owner } });
  assert.equal((await r.json()).groups.length, P.GROUP_SEGMENTS.length);
  r = await fetch(`${base}/api/admin/wa-groups/cooling/m/contacts`, { headers: { cookie: owner } });
  const c = await r.json();
  assert.equal(c.phones.length, 1);
  assert.match(c.vcf, /FN:مصطفى/);
  r = await fetch(`${base}/api/admin/wa-groups/cooling/m/sent`, json('POST', { text: 'اشتقنالك' }, owner));
  assert.equal((await r.json()).audience, 1);
  r = await fetch(`${base}/api/admin/wa-groups/nope/m/contacts`, { headers: { cookie: owner } });
  assert.equal(r.status, 400);
});

test('owner settings: the birthday gift type must be one of the choices', async () => {
  const owner = await login('999999');
  let r = await fetch(`${base}/api/admin/settings`, json('PUT', { birthday_gift_type: 'car' }, owner));
  assert.equal(r.status, 400);
  assert.deepEqual((await r.json()).fields, ['birthday_gift_type']);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { birthday_gift_type: 'discount', birthday_discount: 30, birthday_gift_days: 5, birthday_texts_f: 'كل عام وانتِ بخير يا {name} 🎂\nسنة حلوة يا {name}' }, owner));
  const s = (await r.json()).settings;
  assert.equal(s.birthday_gift_type, 'discount');
  assert.equal(s.birthday_discount, 30);
  assert.equal(s.birthday_gift_days, 5);
  assert.deepEqual(s.birthday_texts_f, ['كل عام وانتِ بخير يا {name} 🎂', 'سنة حلوة يا {name}']);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { birthday_gift_days: 0 }, owner));
  assert.equal(r.status, 400);
  db.setSetting('birthday_gift_type', 'none');
});

test('cashier API: sees the birthday gift with its last day and marks it used once', async () => {
  const { ymd } = localParts();
  const c = L.createCard(person({ name: 'هاجر' }));
  exec('UPDATE cards SET bday_gift = ?, bday_gift_until = ? WHERE id = ?', 'خصم 20% على الطلب', P.ymdPlus(ymd, 4), c.id);
  const cashier = await login('111111');
  let r = await fetch(`${base}/api/staff/card/${c.code}`, { headers: { cookie: cashier } });
  const gift = (await r.json()).card.birthdayGift;
  assert.equal(gift.text, 'خصم 20% على الطلب');
  assert.equal(gift.left, 'باقي 5 أيام');
  r = await fetch(`${base}/api/staff/card/${c.code}/birthday-gift`, json('POST', { orderNo: '3001' }, cashier));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).card.birthdayGift, null);
  r = await fetch(`${base}/api/staff/card/${c.code}/birthday-gift`, json('POST', { orderNo: '3002' }, cashier));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/card/${L.getCardById(c.id).token}`);
  assert.equal((await r.json()).card.birthdayGift, null);
});

test('shop contact card for the customer: name, number, address', () => {
  const v = P.shopVcard({ name: 'CHA i ENJOY', chinese: '茶乙己', phoneIntl: '+9647775997700', address: 'الموصل – سايدين الصديق، مقابل باب طب الأسنان', instagramUrl: 'https://www.instagram.com/chaienjoy_mosul/', hours: 'مفتحين 24 ساعة', menuUrl: 'https://chaienjoymosul.specter-iq.com' });
  assert.match(v, /FN:CHA i ENJOY 茶乙己/);
  assert.match(v, /TEL;TYPE=CELL:\+9647775997700/);
  assert.match(v, /ADR;TYPE=WORK:;;الموصل – سايدين الصديق، مقابل باب طب الأسنان;;;;/);
});

test('owner settings: moving the shop or changing nearby lines refreshes wallet cards right away', async () => {
  const owner = await login('999999');
  const s0 = db.getSettings();
  // نفس القيم: ما يتحدث شي
  let r = await fetch(`${base}/api/admin/settings`, json('PUT', { latitude: s0.latitude, longitude: s0.longitude }, owner));
  assert.equal((await r.json()).walletRefresh, false);
  // موقع جديد: يتحدث، وجملة القرب للبنات هم
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { latitude: '36.3901', longitude: '43.1502' }, owner));
  let j = await r.json();
  assert.equal(j.walletRefresh, true);
  assert.equal(String(j.settings.latitude), '36.3901');
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { nearby_phrases_f: 'قريبة يا {name}؟ 🏮 تعالي' }, owner));
  assert.equal((await r.json()).walletRefresh, true);
  // تغيير ما يخص المحفظة: ما يتحدث
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { winback_days: 15 }, owner));
  assert.equal((await r.json()).walletRefresh, false);
  // رجّع الأصل
  db.setSetting('latitude', s0.latitude); db.setSetting('longitude', s0.longitude); db.setSetting('nearby_phrases_f', s0.nearby_phrases_f); db.setSetting('winback_days', s0.winback_days);
});

test('refreshAllWallets: touches every card that is in a wallet, and only those', async () => {
  const { refreshAllWallets } = await import('../src/automations.js');
  const inWallet = L.createCard(person({ name: 'ورد' }));
  const notInWallet = L.createCard(person({ name: 'سما' }));
  exec('INSERT INTO google_objects (card_id, created_at, saved_at) VALUES (?, ?, ?) ON CONFLICT(card_id) DO NOTHING', inWallet.id, new Date().toISOString(), new Date().toISOString());
  exec('UPDATE cards SET updated_ms = 1 WHERE id IN (?, ?)', inWallet.id, notInWallet.id);
  await refreshAllWallets();
  const ms = (id) => db.getDb().prepare('SELECT updated_ms FROM cards WHERE id = ?').get(id).updated_ms;
  assert.ok(ms(inWallet.id) > 1);
  assert.equal(ms(notInWallet.id), 1);
});
