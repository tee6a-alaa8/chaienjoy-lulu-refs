// أفلام الحركة الحقيقية: كل شخصية إلها ملفاتها كاملة، ومكان فمها مضبوط، ولا وحدة ثقيلة على موبايل الزبون
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LIPS, LIP_STEP, HEART } from '../public/js/lips.js';
import { VOICES } from '../public/js/voices.js';
import { CLOTH } from '../public/js/cloth.js';

const DIR = new URL('../public/clips/family/', import.meta.url);
const src = fs.readFileSync(new URL('../public/js/film.js', import.meta.url), 'utf8');
const FAMILY = [...src.match(/export const FAMILY = \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const MOVES = ['idle', 'wave', 'joy', 'talk'];
// زي الرتبة الثانية: مفتاحه باسم الشخصية وبعده 1، بلا مقطع حچي (تحچي بفمها وهي واگفة)، وأبو لولو يلوّح مكان القفزة
const RANK2 = FAMILY.map((k) => `${k}1`);
const movesOf = (k) => (k === 'dad1' ? ['idle', 'wave'] : k.endsWith('1') ? ['idle', 'wave', 'joy'] : MOVES);
const ALL = [...FAMILY, ...RANK2];
// مدة الفيديو بالثانية من رأس الملف (mvhd)
const seconds = (b) => { const i = b.indexOf('mvhd') + 4; return b.readUInt32BE(i + 16) / b.readUInt32BE(i + 12); };

test('كل شخصية تحچي إلها أفلامها الأربعة وصورتها الأولى، وما بيها ملف زايد', () => {
  assert.deepEqual([...FAMILY].sort(), Object.keys(VOICES).sort());
  const want = ALL.flatMap((k) => [`${k}.webp`, ...movesOf(k).map((m) => `${k}-${m}.mp4`)]).sort();
  assert.ok(src.includes("FILMS[`${k}1`] = k === 'dad' ? ['idle', 'wave'] : ['idle', 'wave', 'joy']"));
  assert.deepEqual(fs.readdirSync(DIR).sort(), want);
});

test('الأفلام خفيفة وتبدي بسرعة: معلوماتها بأولها، وكل شخصية أقل من ميگا ونص', () => {
  for (const k of ALL) {
    let all = 0;
    for (const m of movesOf(k)) {
      const b = fs.readFileSync(new URL(`${k}-${m}.mp4`, DIR)); all += b.length;
      assert.ok(b.indexOf('moov') < b.indexOf('mdat'), `${k}-${m}`);
      const s = seconds(b); assert.ok(s > 1.5 && s < 15, `${k}-${m} ${s}`);
    }
    assert.ok(all < 1.5e6, `${k} ${all}`);
  }
});

test('مكان الفم يغطي الفيلم كله ويبقى داخل الصورة، حتى الفم ما يطلع بمكان غلط', () => {
  for (const [k, films] of Object.entries(LIPS)) {
    assert.ok(ALL.includes(k), k);
    for (const [m, l] of Object.entries(films)) {
      const s = seconds(fs.readFileSync(new URL(`${k}-${m}.mp4`, DIR)));
      assert.ok(Math.abs((l.length - 2) * LIP_STEP / 24 - s) < .3, `${k}-${m} ${l.length} ${s}`);
      for (let i = 0; i < l.length; i++) {
        const [x, y, w, , , open] = l[i];
        assert.ok(x > 200 && x < 504 && y > 60 && y < 520 && w > 8 && w < 60 && open >= 0 && open < 30, `${k}-${m} ${i}: ${l[i]}`);
        if (i) assert.ok(Math.hypot(x - l[i - 1][0], y - l[i - 1][1]) < 30, `${k}-${m} قفز بلقطة ${i}`);
      }
    }
  }
  for (const [k, t] of Object.entries(HEART)) assert.ok(FAMILY.includes(k) && t >= 0 && t < 4, `${k} ${t}`);
});

test('الألوان والنقشات تنلبس على الفيلم نفسه: كل شخصية إلها قماش مقاس، وحركة الجذع تغطي كل مقطع بلا قفز', () => {
  for (const [k, c] of Object.entries(CLOTH)) {
    assert.ok(ALL.includes(k), k); assert.ok(c.b.length === 3 && c.b.every((v) => v >= 0 && v <= 1), `${k} لون`);
    assert.ok(c.c[0] > 250 && c.c[0] < 454 && c.c[1] > 120 && c.c[1] < 560 && c.w > 40 && c.w < 230, `${k} ${c.c} ${c.w}`);
    assert.deepEqual(Object.keys(c.m).sort(), [...movesOf(k)].sort(), k);
    for (const [m, l] of Object.entries(c.m)) {
      const s = seconds(fs.readFileSync(new URL(`${k}-${m}.mp4`, DIR))); assert.ok(Math.abs((l.length - 2) * LIP_STEP / 24 - s) < .3, `${k}-${m} ${l.length} ${s}`);
      l.forEach(([x, y], i) => { assert.ok(Math.abs(x) < 120 && Math.abs(y) < 160, `${k}-${m} ${i}`); if (i) assert.ok(Math.hypot(x - l[i - 1][0], y - l[i - 1][1]) < 60, `${k}-${m} قفز بلقطة ${i}`); });
    }
  }
  assert.deepEqual(Object.keys(CLOTH).sort(), [...FAMILY, ...RANK2].sort(), 'كل شخصية بالزيّين لازم تقبل الألوان');
});
