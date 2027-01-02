// النسخة التجريبية (demo/engine.js) لازم ترجّع نفس شكل البيانات اللي يرجعها السيرفر،
// حتى الصفحات تشتغل بالتجربة مثل ما تشتغل بالموقع الحقيقي.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const { BRAND } = await import('../src/config.js');
const { createEngine, stateFromSeed } = await import('../demo/engine.js');

// نفس طريقة scripts/build-demo.js: ناخذ البيانات من قاعدة السيرفر ونحولها لبيانات التجربة
function demoFromServer() {
  const d = db.getDb();
  const now = Date.now();
  const ago = (iso) => (iso ? Math.max(0, now - Date.parse(iso)) : null);
  const seed = {
    brand: BRAND,
    settings: {
      ...db.DEFAULT_SETTINGS,
      ...Object.fromEntries(d.prepare('SELECT key, value FROM settings').all().map(({ key, value }) => [key, JSON.parse(value)])),
    },
    cards: d.prepare('SELECT * FROM cards ORDER BY rowid').all().map((c) => {
      const { last_visit_at: lv, created_at: ca, offer_at: oa, notice_at: na, updated_ms: um, ...rest } = c;
      return { ...rest, last_visit_ago: ago(lv), created_ago: ago(ca), offer_ago: ago(oa), notice_text: null, notice_ago: null };
    }),
    events: d.prepare('SELECT card_id, type, amount, staff, at FROM events ORDER BY id').all()
      .map((e) => ({ card_id: e.card_id, type: e.type, amount: e.amount, staff: e.staff, ago: ago(e.at) })),
    messages: [],
    waMessages: [],
  };
  return createEngine(stateFromSeed(seed, now));
}

const keys = (o) => Object.keys(o).sort();
const missing = (want, got) => keys(want).filter((k) => !(k in got));

test('demo parity: the customer card and the cashier view have the same fields as the server', async () => {
  const c = L.createCard(person({ name: 'زينب حسن', gender: 'f' }));
  const engine = demoFromServer();

  const server = L.publicCard(L.getCardByToken(c.token));
  const [, demo] = await engine.handle('GET', `/api/card/${c.token}`, undefined, null);
  assert.deepEqual(missing(server, demo.card), [], 'fields the demo customer card is missing');
  assert.deepEqual(missing(demo.card, server), [], 'fields only the demo customer card has');

  const serverStaff = L.staffCard(L.getCardByToken(c.token));
  const [, demoStaff] = await engine.handle('GET', `/api/staff/card/${c.code}`, undefined, 'cashier');
  assert.deepEqual(missing(serverStaff, demoStaff.card), [], 'fields the demo cashier view is missing');
  assert.deepEqual(missing(demoStaff.card, serverStaff), [], 'fields only the demo cashier view has');
});

test('demo parity: a name request made in the demo shows on the card, and the owner can approve it', async () => {
  const c = L.createCard(person({ name: 'علي حسن', gender: 'm' }));
  const engine = demoFromServer();
  let [status, body] = await engine.handle('POST', `/api/card/${c.token}/name`, { name: 'علي حسين' }, null);
  assert.equal(status, 201);
  assert.equal(body.card.name, 'علي حسن');
  assert.equal(body.card.nameRequest?.name, 'علي حسين');
  [, body] = await engine.handle('GET', `/api/card/${c.token}`, undefined, null);
  assert.equal(body.card.nameRequest?.name, 'علي حسين');

  [, body] = await engine.handle('GET', '/api/admin/name-requests', undefined, 'owner');
  const req = body.requests.find((r) => r.code === c.code);
  assert.ok(req, 'the owner sees the request');
  [status] = await engine.handle('POST', `/api/admin/name-requests/${req.id}`, { approve: true }, 'owner');
  assert.equal(status, 200);
  [, body] = await engine.handle('GET', `/api/card/${c.token}`, undefined, null);
  assert.equal(body.card.name, 'علي حسين');
  assert.equal(body.card.nameRequest, null);
});

test('demo parity: feedback works the same as the server (cashier sees «all» only, owner replies)', async () => {
  const c = L.createCard(person({ name: 'نور علي', gender: 'f' }));
  const engine = demoFromServer();
  let [status, body] = await engine.handle('POST', `/api/card/${c.token}/feedback`, { kind: 'opinion', audience: 'all', body: 'المكان حلو' }, null);
  assert.equal(status, 201);
  assert.equal(body.card.feedback[0].status, 'new');
  [status] = await engine.handle('POST', `/api/card/${c.token}/feedback`, { kind: 'request', audience: 'owner', body: 'مشروب بدون سكر' }, null);
  assert.equal(status, 201);

  // نفس الحقول اللي يرجعها السيرفر
  const s = L.createCard(person({ name: 'سارة', gender: 'f' }));
  L.sendFeedback(L.getCardByToken(s.token), { kind: 'opinion', audience: 'all', body: 'تجربة الحقول' });
  const serverItem = L.feedbackList({ role: 'owner' })[0];
  [, body] = await engine.handle('GET', '/api/staff/feedback', undefined, 'cashier');
  assert.deepEqual(missing(serverItem, body.items[0]), [], 'fields the demo feedback item is missing');
  assert.deepEqual(missing(body.items[0], serverItem), [], 'fields only the demo feedback item has');
  assert.equal(body.items.length, 1, 'the cashier sees only the message sent to everyone');
  assert.equal(body.count, 1);

  [, body] = await engine.handle('GET', '/api/staff/feedback', undefined, 'owner');
  assert.equal(body.items.length, 2);
  const ownerOnly = body.items.find((f) => f.audience === 'owner');
  [status] = await engine.handle('POST', `/api/staff/feedback/${ownerOnly.id}`, {}, 'cashier');
  assert.equal(status, 403);
  [status, body] = await engine.handle('POST', `/api/staff/feedback/${ownerOnly.id}`, { reply: 'أكيد، قريباً' }, 'owner');
  assert.equal(status, 200);
  assert.equal(body.item.reply, 'أكيد، قريباً');
  [, body] = await engine.handle('GET', `/api/card/${c.token}`, undefined, null);
  assert.equal(body.card.feedback.find((f) => f.audience === 'owner').reply, 'أكيد، قريباً');
  [, body] = await engine.handle('GET', '/api/admin/stats', undefined, 'owner');
  assert.equal(body.stats.feedbackNew, 1);
});

test('demo parity: a game round, the pending points and the album sticker work the same in the demo', async () => {
  const K = await import('../src/shared/kitchen.js');
  const c = L.createCard(person({ name: 'نور علي', gender: 'f' }));
  const engine = demoFromServer();
  const call = (...a) => engine.handle(...a);
  const api = `/api/card/${c.token}`;
  const [, st] = await call('GET', `${api}/kitchen`, undefined, null);
  const { kitchen } = await import('../src/kitchen.js');
  assert.deepEqual(keys(st), keys(kitchen.state(L.getCardByToken(c.token))));
  const had = st.pending.points; // لعب العرض التجريبي ممكن يحط نقاط معلقة قبل التجربة
  const [code, r] = await call('POST', `${api}/kitchen/start`, { drink: 8 }, null);
  assert.equal(code, 201);
  engine.state?.play.rounds.forEach((x) => { x.started_at = new Date(Date.now() - 20000).toISOString(); });
  const d = K.drinkById(8);
  const [, done] = await call('POST', `${api}/kitchen/finish`, { round: r.round, ms: 12000, log: { picks: K.pickSteps(d).length, wrong: 0, amounts: K.amountSteps(d).map(() => 1), moves: K.moveSteps(d).length } }, null);
  assert.equal(done.stars, 3); assert.equal(done.state.pending.points, had + 5); assert.equal(d.name, 'بوبل كراميل بالحليب');
  const got = new Set((engine.state?.play.stickers || []).map((x) => x.drink)); const fresh = K.DRINKS.find((x) => !got.has(x.id)).id; // ألبوم العرض بيه ملصقات من قبل
  const [, s] = await call('POST', `/api/staff/card/${c.code}/stamp`, { drink: fresh, force: true }, 'cashier');
  assert.equal(s.points.find((p) => p.reason === 'play').points, had + 5);
  assert.equal(s.sticker.fresh, true);
  const [, look] = await call('PUT', `${api}/look`, { style: 'fun' }, null);
  assert.equal(look.card.look.color, 'rose');
  const [, stats] = await call('GET', '/api/admin/kitchen', undefined, 'owner');
  assert.equal(stats.today.rounds, 1);
});

test('demo parity: a sleeping card stops, says the same words, and wakes up the same way', async () => {
  db.setSetting('require_perms', true); db.setSetting('latitude', 36.37); db.setSetting('longitude', 43.15);
  const c = L.createCard(person({ name: 'زينب علي', gender: 'f' })); await L.grantPermission(c, 'notify'); await L.grantPermission(L.getCardById(c.id), 'location');
  const engine = demoFromServer(); const api = `/api/card/${c.token}`;
  let [status, body] = await engine.handle('POST', `${api}/perm/off`, { kind: 'location' }, null);
  const real = L.publicCard(L.permissionOff(L.getCardById(c.id), 'location'));
  assert.equal(status, 200); assert.deepEqual(body.card.perms, real.perms); assert.deepEqual(missing(real, body.card), []);
  [status, body] = await engine.handle('POST', `/api/staff/card/${c.code}/stamp`, { orderNo: 'Z1', force: true }, 'cashier'); assert.equal(status, 409);
  await assert.rejects(L.addStamps(L.getCardById(c.id), { force: true }), (e) => e.message === body.message);
  [status] = await engine.handle('POST', `${api}/perm`, { kind: 'location' }, null); assert.equal(status, 200);
  [status] = await engine.handle('POST', `/api/staff/card/${c.code}/stamp`, { orderNo: 'Z2', force: true }, 'cashier'); assert.equal(status, 200);
});
