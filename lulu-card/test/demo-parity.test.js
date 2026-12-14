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
