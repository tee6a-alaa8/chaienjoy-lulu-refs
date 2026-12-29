// الجمل الجاهزة برسائل المالك: من القوائم المحفوظة، بصيغة الولد والبنت، وما تطلع جملة انرسلت قبل غيرها
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const T = await import('../src/shared/lines.js');
const { ideaTopics, pairText, IDEA_MAX } = await import('../src/shared/ideas.js');
const { resetPushForTests } = await import('../src/push.js');
const { createApp } = await import('../src/server.js');
const { createEngine, stateFromSeed } = await import('../demo/engine.js');
resetPushForTests(async () => {});
const server = createApp().listen(0); after(() => server.close());
const base = `http://127.0.0.1:${server.address().port}/api`;
const call = async (method, path, { body, cookie } = {}) => { const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(cookie && { cookie }) }, body: body && JSON.stringify(body) }); return { status: r.status, json: await r.json().catch(() => null), cookie: r.headers.get('set-cookie')?.split(';')[0] }; };
const cookie = (await call('POST', '/staff/login', { body: { pin: '999999' } })).cookie;
const topic = (list, key) => list.find((t) => t.key === key);
const as = (t, k) => t.replace(/\[([^\]|]*)\|([^\]]*)\]/g, `$${k}`).replace(/\s+/g, ' ').trim();

test('a boy line and a girl line become one text that reads right for both', () => {
  assert.equal(pairText('قربت كلش يا {name} 🔥', 'قربتي كلش يا {name} 🔥'), '[قربت|قربتي] كلش يا {name} 🔥');
  assert.equal(pairText('ننتظرك، تعال!', 'ننتظرچ، تعالي!'), '[ننتظرك، تعال|ننتظرچ، تعالي]!');
  assert.equal(pairText('نفس الكلام', 'نفس الكلام'), 'نفس الكلام');
  for (const [m, f] of [['بس للولد', 'جملة ثانية تماماً للبنت 💛'], ['أ ب ج', 'ب'], ['ب', 'أ ب ج'], ['كلمة [غريبة|هنا]', 'كلمة']]) {
    const t = pairText(m, f); assert.equal(as(t, 1), m.replace(/[[\]|]/g, ' ').replace(/\s+/g, ' ').trim()); assert.equal(as(t, 2), f);
  }
});

test('every topic has several lines, in both genders, short enough, with real words only', () => {
  const list = ideaTopics(db.getSettings()); assert.ok(list.length >= 10);
  for (const t of list) {
    assert.ok(t.texts.length >= 8, t.key); assert.equal(new Set(t.texts).size, t.texts.length);
    for (const x of t.texts) {
      assert.ok(x.length <= IDEA_MAX); assert.ok(as(x, 1).length <= 200 && as(x, 2).length <= 200, x);
      assert.deepEqual((x.match(/\{\w+\}/g) || []).filter((v) => !['{name}', '{left}', '{reward}', '{tier}', '{next}', '{points}'].includes(v)), []);
      assert.doesNotMatch(as(x, 1) + as(x, 2), /[[\]|]|مفتوح/); assert.doesNotMatch(as(x, 1).replaceAll('هيچ', ''), /چ(?=[\s،.!؟]|$)/, x); // «چ» بآخر الكلمة = كلام بنت
    }
    for (const seg of t.seg || []) assert.ok(L.SEGMENTS[seg], seg);
  }
  topic(list, 'near').texts.forEach((x, i) => { assert.equal(as(x, 1), T.NUDGE_TEXTS_M[i]); assert.equal(as(x, 2), T.NUDGE_TEXTS_F[i]); });
  assert.ok(topic(list, 'exam').texts.every((x) => /🤲/.test(x))); // كل جملة امتحان وياها دعاء
});

test('the owner sees the saved lists as they are now, and what was sent is marked', async () => {
  assert.equal((await call('GET', '/admin/ideas')).status, 401);
  db.setSetting('nudge_texts_m', ['{name}، جملتي أنا', 'ثانية للولد']); db.setSetting('nudge_texts_f', ['{name}، جملتي أنا', 'ثانية للبنت', 'ثالثة للبنت بس']);
  let near = topic((await call('GET', '/admin/ideas', { cookie })).json.topics, 'near');
  assert.deepEqual(near.texts.map((x) => x.t), ['{name}، جملتي أنا', 'ثانية [للولد|للبنت]', '[{name}، جملتي أنا|ثالثة للبنت بس]']);
  assert.equal(near.texts[0].f, 'سارة، جملتي أنا'); assert.equal(near.texts[1].m, 'ثانية للولد'); assert.equal(near.texts[0].sentAt, null);
  const c = L.createCard(person({ name: 'دعاء علي', gender: 'f' }));
  const r = await call('POST', '/admin/broadcast', { cookie, body: { text: near.texts[1].t, segment: 'all' } }); assert.equal(r.json.audience, 1);
  near = topic((await call('GET', '/admin/ideas', { cookie })).json.topics, 'near'); assert.ok(near.texts[1].sentAt); assert.equal(near.texts[0].sentAt, null);
  assert.equal(L.publicCard(L.getCardById(c.id)).offer.text, 'ثانية للبنت');
  for (const k of ['nudge_texts_m', 'nudge_texts_f']) db.setSetting(k, db.DEFAULT_SETTINGS[k]);
});

test('the demo offers the same topics and lines', async () => {
  const e = createEngine(stateFromSeed({ brand: { name: 'x' }, cards: [], events: [], messages: [], settings: { ...db.getSettings() } }, Date.now()), { baseUrl: 'https://demo.example/' });
  const [st, d] = await e.handle('GET', '/api/admin/ideas', null, 'owner'); assert.equal(st, 200);
  const [, stats] = await e.handle('GET', '/api/admin/stats', null, 'owner'); assert.deepEqual(stats.segmentNames, L.SEGMENTS); // نفس قائمة «منو يوصله»
  const mine = (await call('GET', '/admin/ideas', { cookie })).json.topics;
  assert.deepEqual(d.topics.map((t) => [t.key, t.label, t.seg, t.texts.map((x) => x.t)]), mine.map((t) => [t.key, t.label, t.seg, t.texts.map((x) => x.t)]));
});
