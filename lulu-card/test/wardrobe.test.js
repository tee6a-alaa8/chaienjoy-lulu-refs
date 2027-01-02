// الخزانة: ستايل اليوم عادة يومية، واللي ينلبس يبقى، وما ينفتح شي مقفول من برّا
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as K from '../src/shared/kitchen.js';
import { createKitchen } from '../src/shared/kitchen-core.js';
import { characterTalk } from '../src/shared/talk.js';

const day = (i) => new Date(Date.parse('2027-01-02T12:00:00Z') + i * 864e5).toISOString().slice(0, 10);
const has = (list, k) => list.some((x) => x.key === k);

test('كل ستايل مبني من لون ونقشة وإكسسوار موجودين، وبلا أسماء مكررة', () => {
  for (const g of ['f', 'm']) {
    const l = K.LOOKS[g]; assert.equal(l.length, 14);
    assert.equal(new Set(l.map((x) => x.key)).size, 14); assert.equal(new Set(l.map((x) => x.name)).size, 14); assert.equal(new Set(l.map((x) => x.color + x.pat + x.prop)).size, 14);
    for (const x of l) { assert.ok(has(K.COLORS, x.color) && has(K.PATTERNS, x.pat) && has(K.PROPS, x.prop), x.key); assert.ok(['none', 'cup'].includes(x.prop), 'ستايل اليوم لون ونقشة ومشروب بس، حتى الحركة تبقى حقيقية'); }
  }
  const free = (l) => l.filter((x) => x.free).length; assert.ok(free(K.COLORS) >= 6 && free(K.PATTERNS) >= 4);
  for (const x of [...K.COLORS, ...K.PATTERNS, ...K.PROPS]) assert.ok(x.free || (x.need && x.why), x.key);
});

test('ستايل اليوم ثابت طول اليوم، ويختلف بين الزبائن، وبـ14 يوم تكمل الخزانة', () => {
  for (const g of ['f', 'm']) {
    let look = {}; const got = [];
    for (let i = 0; i < 14; i++) { const t = K.lookOfDay(look, g, day(i), 'AB12'); assert.deepEqual(K.lookOfDay(look, g, day(i), 'AB12'), t); assert.equal(t.worn, false); got.push(t.key); look = { kept: [...got], day: day(i), dayKey: t.key }; const w = K.lookOfDay(look, g, day(i), 'AB12'); assert.ok(w.worn && w.key === t.key); }
    assert.equal(new Set(got).size, 14); assert.equal(K.lookOfDay(look, g, day(14), 'AB12').worn, false); // بعد ما تكمل ترجع تدور
  }
  assert.ok(new Set(['AA11', 'BB22', 'CC33', 'DD44', 'EE55', 'FF66'].map((c) => K.lookOfDay(null, 'f', day(0), c).key)).size > 2);
});

test('قطع الستايل المحفوظ تنفتح، والباقي يبقى مقفول', () => {
  const p = { rounds: 0, stars: 0, best: 0, perfect: 0, stickers: 0, missions: 0, streak: 0 };
  assert.equal(K.cleanLook({ color: 'wine', pat: 'check', prop: 'scarf' }, p, 0).color, 'base');
  const look = { kept: ['warm'] }; const own = K.ownParts(look, 'f'); const l = K.cleanLook({ ...look, color: 'wine', pat: 'check', prop: 'scarf' }, { ...p, own }, 0);
  assert.deepEqual([l.color, l.pat, l.prop], ['wine', 'plain', 'none']);
  assert.deepEqual(K.keptLooks({ kept: ['warm', 'هكر', 3] }, 'f').map((x) => x.key), ['warm']);
});

// مخزن بالذاكرة بدل قاعدة البيانات
function shop(gender) {
  let now = day(0); const card = { id: 1, code: 'ZZ77', gender, name: 'سارة', visits: 2, look: null };
  const store = new Proxy({ settings: () => ({}), card: () => ({ ...card }), setLook: (_, j) => { card.look = j; }, rounds: () => [], points: () => [], stickers: () => [], visitDays: () => [], lp: () => ({ ymd: now, hour: 14 }) }, { get: (t, k) => t[k] ?? (() => []) });
  return { G: createKitchen(store), card, go: (i) => { now = day(i); }, raw: () => JSON.parse(card.look) };
}
test('السيرفر يحفظ ستايل اليوم بس، مرة باليوم، وما يصدّگ اسم ستايل من المتصفح', () => {
  const s = shop('f'); const wear = (b) => s.G.setLook({ ...s.card }, b);
  wear({ today: true }); const first = s.raw(); assert.equal(first.kept.length, 1); assert.equal(first.day, day(0));
  const t = K.looksOf('f').find((x) => x.key === first.kept[0]); assert.deepEqual([first.color, first.pat, first.prop], [t.color, t.pat, t.prop]);
  wear({ today: true }); assert.equal(s.raw().kept.length, 1);
  const other = K.looksOf('f').find((x) => x.key !== t.key); wear({ wear: other.key, kept: K.looksOf('f').map((x) => x.key) }); assert.deepEqual(s.raw().kept, [t.key]); assert.equal(s.raw().color, t.color);
  wear({ color: 'sky', pat: 'dots' }); assert.deepEqual([s.raw().color, s.raw().pat, s.raw().kept.length], ['sky', 'dots', 1]);
  wear({ wear: t.key }); assert.equal(s.raw().color, t.color);
  s.go(1); wear({ today: true }); assert.equal(s.raw().kept.length, 2);
  const keep = s.raw().kept; s.G.carePets({ ...s.card }); assert.deepEqual(s.raw().kept, keep);
});

test('الشخصية تطلب الستايل بالاسم وبصيغة صحيحة، وبعد ما ينلبس ما ترجع تطلب', () => {
  for (const [gender, char] of [['f', 'noor'], ['m', 'zain']]) {
    const x = (worn) => ({ char, name: 'سما', gender, rewards: 0, left: 5, stamps: 5, seed: 'a', ymd: day(0), hour: 14, daysAway: 1, kitchen: { enabled: true, tries: { left: 3 }, daily: 12, pending: { points: 0 }, week: {}, wardrobe: { today: { ...K.looksOf(gender)[0], worn } } } });
    const ask = characterTalk(x(false)).find((y) => y.key === 'style'); assert.ok(ask?.text.includes(`«${K.looksOf(gender)[0].name}»`)); assert.ok(!/[[\]{}|]/.test(JSON.stringify([ask.text, ask.replies.map((r) => r.label + r.answer)]).slice(1, -1).replace(/[",[\]]/g, '')));
    assert.ok(ask.replies.some((r) => r.go === 'looktoday')); const done = characterTalk(x(true)).map((y) => y.key); assert.ok(!done.includes('style') && done.includes('styled'));
  }
});

test('كل نقشة إلها رسمة، والصورة اللي تتشارك ما بيها أرقام ولا معلومات خاصة', () => {
  const fabric = fs.readFileSync(new URL('../public/js/fabric.js', import.meta.url), 'utf8'); for (const x of K.PATTERNS) if (x.key !== 'plain') assert.ok(new RegExp(`\\n  ${x.key}: \\(\\) =>`).test(fabric), x.key);
  const story = fs.readFileSync(new URL('../public/js/look-story.js', import.meta.url), 'utf8'); assert.ok(!/phone|token|card\.code|birth/.test(story));
});
