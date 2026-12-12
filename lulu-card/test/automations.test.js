import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const { runAutomations } = await import('../src/automations.js');
const { localParts } = await import('../src/time.js');

const exec = (sql, ...a) => db.getDb().prepare(sql).run(...a);
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();

test('waits for the send hour and runs once a day', async () => {
  db.setSetting('send_hour', 23);
  const early = new Date('2026-12-12T08:00:00Z'); // 11:00 بغداد
  assert.equal((await runAutomations({ now: early })).skipped, true);
  db.setSetting('send_hour', 10);
  assert.equal((await runAutomations({ now: early })).skipped, false);
  assert.equal((await runAutomations({ now: early })).skipped, true);
});

test('birthday: message + free drink once a year', async () => {
  const { md } = localParts();
  const c = L.createCard({ name: 'مريم', birthday: `2000-${md}` });
  const r = await runAutomations({ force: true });
  assert.equal(r.birthday.audience, 1);
  const after = L.getCardById(c.id);
  assert.equal(after.rewards, 1);
  assert.match(after.offer_text, /كل عام/);
  const again = await runAutomations({ force: true });
  assert.equal(again.birthday.audience, 0);
  assert.equal(L.getCardById(c.id).rewards, 1);
});

test('win-back: one message per absence, again only after a new visit', async () => {
  const c = L.createCard({ name: 'غايب' });
  exec('UPDATE cards SET last_visit_at = ?, created_at = ? WHERE id = ?', daysAgo(20), daysAgo(40), c.id);
  const fresh = L.createCard({ name: 'جديد' });
  let r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 1);
  assert.match(L.getCardById(c.id).offer_text, /اشتقنالك/);
  assert.notEqual(L.getCardById(fresh.id).offer_text, L.getCardById(c.id).offer_text);
  r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 0);
  // رجع زارنا، وبعدين غاب مرة ثانية
  exec('UPDATE cards SET last_visit_at = ? WHERE id = ?', daysAgo(15), c.id);
  exec("UPDATE card_messages SET at = ? WHERE card_id = ? AND kind = 'winback'", daysAgo(30), c.id);
  r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 1);
});

test('turning an automation off stops it', async () => {
  db.setSetting('winback_enabled', false);
  const c = L.createCard();
  exec('UPDATE cards SET created_at = ? WHERE id = ?', daysAgo(60), c.id);
  const r = await runAutomations({ force: true });
  assert.equal(r.winback.audience, 0);
});
