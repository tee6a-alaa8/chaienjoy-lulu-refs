// العبارات اللي تدور: قصيرة، ما تنعاد، وما تذكر مكوّن مو موجود بالصنف
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, facesOf, partsOf, pic } from '../js/data.js';
import { SLOGAN } from '../js/slogans.js';
import { MORE, GYM, CHAMP, HOOK, EMPTY, linesOf, Spin } from '../js/lines.js';
import { HELLO, BYE } from '../js/voice.js';

const shown = [...ITEMS, ...ITEMS.flatMap(facesOf)], ids = [...new Set(shown.map(pic))];
const mem = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, x) => { m[k] = x; } }; };

test('كل صنف إله 4 جمل عربي و3 إنكليزي، قصيرة وما تنعاد بكل المنيو', () => {
  assert.deepEqual(Object.keys(MORE).sort(), [...ids].sort());
  for (const [l, n] of [['ar', 4], ['en', 3]]) {
    const all = ids.flatMap((id) => { const L = linesOf(id, l); assert.equal(L.length, n, id); return L; });
    all.forEach((x) => assert.ok(x && x.length <= 42, `${x.length}: ${x}`)); const dup = all.filter((x, i) => all.indexOf(x) !== i); assert.deepEqual(dup, []);
  }
});
test('الجملة ما تذكر مكوّن مو موجود بالصنف', () => {
  const word = { فستق: ['pistachio', 'pistachioSauce', 'pistachioNut'], فراولة: ['strawberry'], مانجو: ['mango'], كراميل: ['caramel', 'saltedCaramel', 'caramelTop'], زنجبيل: ['ginger'], نعناع: ['mint'], ليمون: ['lemon'], ياسمين: ['jasmine'], خوخ: ['peach'], مشمش: ['apricot'], 'جوز هند': ['coconut'], بوبل: ['bubble'], البوبو: ['bobo'], تفرقع: ['bobo'], ساغو: ['sago'], لوتس: ['lotusSauce', 'lotusCrumbs'], نوتيلا: ['nutella'], بندق: ['hazelnut', 'hazelnutSauce'], لوز: ['almond'], أوريو: ['oreo'], ماتشا: ['matcha'], رمان: ['pomegranate'], ذرة: ['corn'], موز: ['banana'], دراكون: ['dragon'], بروتين: ['protein'], دجاج: ['chickenFill'], لحم: ['beefFill'], بلوبيري: ['blueberry'], 'أبيض بلجيكي': ['whiteBelgian'], دارك: ['darkSauce', 'darkBelgian'], إسبريسو: ['espresso'], لبن: ['yogurt'] };
  for (const d of shown) for (const x of linesOf(pic(d), 'ar')) for (const [w, p] of Object.entries(word)) {
    if (x.includes(w)) assert.ok(p.some((q) => partsOf(d).includes(q)), `${pic(d)}: «${x}» تذكر ${w}`);
  }
});
test('بدون حرف گ، وبدون غرامات، و«مفتحين» دائماً', () => {
  const ar = JSON.stringify([MORE, GYM.ar, CHAMP.ar, HOOK.ar, EMPTY.ar, HELLO, BYE]); assert.ok(!/گ/.test(ar)); assert.ok(!/مفتوح(ين)? (24|٢٤)/.test(ar)); assert.ok(!/\d+\s*(غم|غرام|g\b|سعرة)/.test(ar + JSON.stringify([GYM.en, CHAMP.en])));
});
test('شريط البروتين: عبارات كثيرة، وكل وحدة تكفي مكانها', () => {
  assert.ok(GYM.ar.length >= 15 && GYM.en.length >= 10);
  for (const l of ['ar', 'en']) { for (const [a, b] of GYM[l]) assert.ok(a && b && a.length <= (l === 'en' ? 30 : 34) && b.length <= (l === 'en' ? 34 : 40), `${a} / ${b}`); assert.equal(new Set(GYM[l].map((x) => x[0])).size, GYM[l].length); for (const [h, p] of CHAMP[l]) assert.ok(h.length <= 30 && p.length <= 112, h); }
});
test('كل زيارة جملة ثانية، وكل رجعة لنفس الكوب جملة ثانية', () => {
  const m = mem(), seen = {}; let gym = '', hook = '';
  const first = Array.from({ length: 15 }, () => m).map((x) => new Spin(x).gym('ar')[0][0]); assert.equal(new Set(first).size, 15);
  for (let n = 0; n < 4; n++) {
    const s = new Spin(m); for (const id of ids) (seen[id] ??= []).push(s.slogan(id, 'ar'));
    const g = s.gym('ar').map((x) => x[0]), h = s.hook('ar', 'night'); assert.equal(new Set(g).size, 5); assert.notEqual(g.join(), gym); assert.notEqual(h, hook); gym = g.join(); hook = h;
  }
  for (const id of ids) assert.equal(new Set(seen[id]).size, 4, id);
  const s = new Spin(mem()), id = 'strawberry_matcha'; assert.equal(s.slogan(id, 'ar'), SLOGAN[id][0]); s.front(id); assert.equal(s.slogan(id, 'ar'), SLOGAN[id][0]); s.front('americano'); s.front(id); assert.equal(s.slogan(id, 'ar'), MORE[id][0][0]);
  assert.ok(new Spin({ getItem() { throw new Error('x'); } }).slogan(id, 'ar')); // تصفح خاص
  for (const l of ['ar', 'en', 'ku']) { assert.ok(s.hook(l, 'morning')); assert.ok(s.gym(l).length >= 3); assert.ok(s.empty(l)); assert.equal(s.champ(l).length, 2); }
});
