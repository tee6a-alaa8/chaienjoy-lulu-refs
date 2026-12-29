// ملف الزبون بلوحة المالك: رابط كارته إذا ضاع، تعديل معلوماته، التصحيح، الإيقاف المؤقت، ورسائله
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const { config } = await import('../src/config.js');
const { resetPushForTests } = await import('../src/push.js');
const { createApp } = await import('../src/server.js');
const { linkMessage, historyRows } = await import('../src/shared/customer-file.js');
const { createEngine, stateFromSeed } = await import('../demo/engine.js');
resetPushForTests(async () => {});
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const call = async (method, path, { body, cookie } = {}) => {
  const r = await fetch(`${base}/api${path}`, { method, redirect: 'manual', headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch { /* مو JSON */ }
  return { status: r.status, json: j, text: t, headers: r.headers };
};
const login = async (pin) => (await call('POST', '/staff/login', { body: { pin } })).headers.get('set-cookie').split(';')[0];
const owner = await login('999999');
const cashier = await login(process.env.STAFF_PIN || '1234').catch(() => null);
const of = (c) => `/admin/card/${c.code}`;
const audits = (c) => db.getDb().prepare('SELECT action, detail FROM audit WHERE card_code = ? ORDER BY id').all(c.code);
const open = (c) => { db.getDb().prepare('UPDATE cards SET notify_ok = 1, location_ok = 1 WHERE id = ?').run(c.id); return L.getCardById(c.id); };

test('lost card: the owner gets the link on the official domain, a WhatsApp message to that customer, and a QR', async () => {
  const c = L.createCard(person({ name: 'زينب علي', gender: 'f' }));
  const r = await call('GET', of(c), { cookie: owner });
  assert.equal(r.status, 200);
  assert.equal(r.json.link, `${config.baseUrl}/c/${c.token}`);
  assert.match(r.headers.get('cache-control'), /no-store/);
  assert.ok(r.json.whatsappLink.startsWith(`https://wa.me/${c.phone.slice(1)}?text=`));
  assert.ok(decodeURIComponent(r.json.whatsappLink).includes(r.json.link));
  // الرابط يفتح نفس الكارت بكل اللي بيه
  const go = await fetch(`${base}/c/${c.token}`, { redirect: 'manual' });
  assert.ok(go.status >= 300 && go.status < 400 && go.headers.get('location').includes(c.token));
  const qr = await call('GET', `${of(c)}/link.svg`, { cookie: owner });
  assert.equal(qr.status, 200); assert.match(qr.text, /<svg/); assert.ok(!qr.text.includes(c.token));
  for (const how of ['copy', 'whatsapp', 'qr', 'x']) assert.equal((await call('POST', `${of(c)}/link`, { cookie: owner, body: { how } })).status, 204);
  assert.deepEqual(audits(c).map((a) => [a.action, a.detail]), [['card_link', 'نسخ'], ['card_link', 'واتساب'], ['card_link', 'كود QR']]);
  assert.match(linkMessage({ name: 'زينب', gender: 'f' }, 'L'), /كارتچ[^]*افتحيه/); assert.match(linkMessage({ name: 'علي', gender: 'm' }, 'L'), /كارتك[^]*افتحه/);
});

test('the card link and every control are for the owner only', async () => {
  const c = L.createCard(person({ name: 'سيف', gender: 'm' }));
  for (const cookie of [undefined, cashier].filter((x, i) => i === 0 || x)) {
    for (const [m, p, body] of [['GET', ''], ['PATCH', '', { name: 'غيره' }], ['GET', '/link.svg'], ['POST', '/link', { how: 'copy' }], ['POST', '/fix', { what: 'stamps', count: 1, why: 'تجربة' }], ['POST', '/pause', { on: true, why: 'تجربة' }]]) {
      const r = await call(m, of(c) + p, { cookie, body }); assert.ok([401, 403].includes(r.status), `${m} ${p} ${r.status}`); assert.ok(!r.text.includes(c.token));
    }
  }
  assert.equal(L.getCardById(c.id).name, 'سيف');
});

test('the owner edits every detail; a number that belongs to someone else is refused; each change is logged', async () => {
  const c = L.createCard(person({ name: 'نور', gender: 'm' })); const other = L.createCard(person({ name: 'رند', gender: 'f' }));
  let r = await call('PATCH', of(c), { cookie: owner, body: { phone: '07705550001', gender: 'f', birthday: '2001-04-09', name: 'نور حسن', occupation: 'student', instagram: '@noor.h', isStaff: false } });
  assert.equal(r.status, 200);
  const n = L.getCardById(c.id);
  assert.deepEqual([n.phone, n.gender, n.birthday, n.birth_year, n.name, n.occupation, n.instagram], ['+9647705550001', 'f', '04-09', 2001, 'نور حسن', 'student', 'noor.h']);
  r = await call('PATCH', of(c), { cookie: owner, body: { birthday: '2002-05-10' } }); // الميلاد مقفول على الزبون، والمالك يصلحه
  assert.deepEqual([r.json.birthday, r.json.birthYear], ['05-10', 2002]);
  r = await call('PATCH', of(c), { cookie: owner, body: { phone: `0${other.phone.slice(4)}` } });
  assert.equal(r.status, 409); assert.equal(L.getCardById(c.id).phone, '+9647705550001');
  for (const bad of [{ birthday: '2001-13-40' }, { gender: 'x' }, { phone: '12' }]) assert.equal((await call('PATCH', of(c), { cookie: owner, body: bad })).status, 400);
  const before = audits(c).length;
  await call('PATCH', of(c), { cookie: owner, body: { phone: '0770 555 0001', gender: 'f', birthday: '2002-05-10', name: 'نور حسن' } });
  assert.equal(audits(c).length, before, 'nothing changed, nothing logged');
  assert.ok(!audits(c).some((a) => a.detail.includes('7705550001')));
});

test('a mistake is taken back with a reason, never below zero, and the customer hears about it only if asked', async () => {
  const c = open(L.createCard(person({ name: 'حيدر', gender: 'm' })));
  db.getDb().prepare('UPDATE cards SET stamps = 4, total_stamps = 14, points = 30, total_points = 30 WHERE id = ?').run(c.id);
  const fix = (body) => call('POST', `${of(c)}/fix`, { cookie: owner, body });
  for (const bad of [{ what: 'stamps', count: 5, why: 'أكثر من الموجود' }, { what: 'stamps', count: 0, why: 'صفر' }, { what: 'stamps', count: 1, why: ' ' }, { what: 'x', count: 1, why: 'غلط' }, { what: 'cup', count: 1, why: 'ماكو كوب' }]) assert.equal((await fix(bad)).status, 400);
  assert.equal((await fix({ what: 'stamps', count: 3, why: 'انحط على كارت غلط' })).json.card.stamps, 1);
  assert.equal(L.getCardById(c.id).total_stamps, 11); assert.equal(L.getCardById(c.id).notice_text, null);
  const r = await fix({ what: 'points', count: 30, why: 'مكررة', tell: true });
  assert.equal(r.json.card.points.points, 0); assert.match(L.getCardById(c.id).notice_text, /انسحبت 30 نقطة[^]*مكررة/);
  assert.ok(r.json.history.some((h) => /تصحيح: انسحب 3 أختام/.test(h.text) && h.note === 'انحط على كارت غلط'));
});

test('taking back a gift cup also cancels its expiry, so the count stays right', async () => {
  const c = open(L.createCard(person({ name: 'مريم', gender: 'f' })));
  await call('POST', `${of(c)}/gift`, { cookie: owner, body: {} }); await call('POST', `${of(c)}/gift`, { cookie: owner, body: {} });
  assert.equal(L.getCardById(c.id).rewards, 2);
  await call('POST', `${of(c)}/fix`, { cookie: owner, body: { what: 'cup', count: 1, why: 'انضاف مرتين' } });
  assert.equal(L.getCardById(c.id).rewards, 1);
  L.expireGiftCups({ cardId: c.id, today: '2099-01-01' });
  assert.equal(L.getCardById(c.id).rewards, 0);
});

test('a paused card takes no stamps, gifts or cups, hides its code, and comes back exactly as it was', async () => {
  const c = open(L.createCard(person({ name: 'كرار', gender: 'm' })));
  db.getDb().prepare('UPDATE cards SET stamps = 6, rewards = 1 WHERE id = ?').run(c.id);
  assert.equal((await call('POST', `${of(c)}/pause`, { cookie: owner, body: { on: true, why: '' } })).status, 400);
  const p = await call('POST', `${of(c)}/pause`, { cookie: owner, body: { on: true, why: 'استخدام غلط' } });
  assert.equal(p.json.paused.why, 'استخدام غلط'); assert.equal(p.json.card.paused, true);
  const k = L.getCardById(c.id);
  for (const f of [() => L.addStamps(k, { count: 1, force: true }), () => L.redeem(k), () => L.giftPoints(k, { points: 5 })]) await assert.rejects(async () => f(), (e) => e.code === 'paused' && e.status === 423);
  const mine = await call('GET', `/card/${c.token}`);
  assert.equal(mine.json.card.paused, true); assert.ok(!mine.text.includes('استخدام غلط'), 'the reason stays with the owner');
  await call('POST', `${of(c)}/pause`, { cookie: owner, body: { on: false } });
  const b = L.getCardById(c.id); assert.deepEqual([b.stamps, b.rewards, b.paused_at], [6, 1, null]);
  assert.equal((await L.addStamps(b, { count: 1, force: true })).card.stamps, 7);
});

test('the owner opens one account without the notifications condition, and cannot undo a customer\'s own "stop"', async () => {
  db.setSetting('require_perms', true);
  const c = L.createCard(person({ name: 'دعاء', gender: 'f' }));
  assert.ok(L.staffCard(c).permsMissing.length);
  let r = await call('PATCH', of(c), { cookie: owner, body: { permsFree: true } });
  assert.equal(r.json.permsFree, true); assert.deepEqual(r.json.card.permsMissing, []);
  r = await call('PATCH', of(c), { cookie: owner, body: { greetings: false, whatsapp: false } });
  assert.deepEqual(r.json.mute, { greetings: 2, whatsapp: 2 });
  r = await call('PATCH', of(c), { cookie: owner, body: { greetings: true, whatsapp: true } });
  assert.deepEqual(r.json.mute, { greetings: 0, whatsapp: 0 });
  db.getDb().prepare('UPDATE cards SET wa_opt_out = 1 WHERE id = ?').run(c.id);
  assert.equal((await call('PATCH', of(c), { cookie: owner, body: { whatsapp: true } })).status, 409);
  assert.equal(L.getCardById(c.id).wa_opt_out, 1);
});

test('the owner finds a customer by Arabic digits, an international number or Instagram', async () => {
  const c = L.createCard(person({ name: 'ياسر', gender: 'm', phone: '07712345678' })); L.setExtras(c, { instagram: 'yaser_mosul' });
  for (const q of ['٠٧٧١٢٣٤', '+964 771 234', '00964771234', '@yaser_mo', '0771 2345']) assert.ok((await call('GET', `/admin/customers?q=${encodeURIComponent(q)}`, { cookie: owner })).json.customers.some((x) => x.code === c.code), q);
});

test('history reads clearly: who did it, the order number, and the messages received', () => {
  const rows = historyRows([{ type: 'stamp', amount: 2, staff: 'cashier', staff_name: 'علاء', order_no: '77', at: '2026-12-01T10:00:00Z' }, { type: 'points', amount: 10, staff: 'streak', at: '2026-12-01T11:00:00Z' }, { type: 'x', at: '2026-12-01T12:00:00Z' }], [{ kind: 'exam', at: '2026-12-01T13:00:00Z', body: 'بالتوفيق يا {name}، [قلبنا وياك|قلبنا وياچ]' }], { name: 'زينب علي', gender: 'f' });
  assert.equal(rows[0].note, 'بالتوفيق يا زينب، قلبنا وياچ');
  assert.deepEqual(rows.map((r) => r.text), ['دعاء الامتحانات', 'انضافت 10 نقاط: زيارات الأسبوع', 'ختمين']);
  assert.equal(rows[2].by, 'علاء'); assert.equal(rows[2].orderNo, '77');
});

test('the demo answers the same customer file as the server', async () => {
  const seed = { brand: { name: 'x' }, settings: { ...db.DEFAULT_SETTINGS, latitude: '36.3', longitude: '43.1' }, cards: db.getDb().prepare('SELECT * FROM cards ORDER BY rowid').all().map(({ last_visit_at, created_at, offer_at, notice_at, updated_ms, ...x }) => ({ ...x, last_visit_ago: null, created_ago: 1000, offer_ago: null, notice_ago: null })), events: [], messages: [], waMessages: [], tokens: {} };
  const e = createEngine(stateFromSeed(seed, Date.now()), { baseUrl: 'https://demo.example/' });
  const c = db.getDb().prepare("SELECT * FROM cards WHERE name = 'ياسر'").get();
  const [st, d] = await e.handle('GET', `/api${of(c)}`, null, 'owner'); const s = (await call('GET', of(c), { cookie: owner })).json;
  assert.equal(st, 200); assert.deepEqual(Object.keys(d).sort(), Object.keys(s).sort());
  assert.deepEqual([Object.keys(d.reach).sort(), Object.keys(d.mute).sort()], [Object.keys(s.reach).sort(), Object.keys(s.mute).sort()]);
  assert.equal(d.link, `https://demo.example/card.html?t=${c.token}`);
  const run = async (m, p, b) => e.handle(m, `/api${of(c)}${p}`, b, 'owner');
  assert.equal((await run('POST', '/stamps', { count: 3 }))[0], 200);
  assert.equal((await run('POST', '/fix', { what: 'stamps', count: 2, why: 'غلط' }))[1].card.stamps, 1);
  assert.equal((await run('POST', '/fix', { what: 'stamps', count: 9, why: 'غلط' }))[0], 400);
  assert.equal((await run('POST', '/pause', { on: true, why: 'تجربة' }))[1].card.paused, true);
  assert.equal((await run('POST', '/stamps', { count: 1 }))[0], 423);
  assert.equal((await run('PATCH', '', { name: 'ياسر علي', permsFree: true }))[1].card.name, 'ياسر علي');
});
