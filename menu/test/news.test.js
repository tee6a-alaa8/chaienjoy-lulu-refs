import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { NEWS_TXT, opinion } from '../js/news.js';
import { byKey } from '../js/data.js';

test('opinion text: an answer or a few words is enough, nothing at all sends nothing', () => {
  assert.equal(opinion('', ''), ''); assert.equal(opinion(null, ' ا '), '');
  assert.equal(opinion('yes', ''), 'رأي بالمنيو الجديد\n😍 حبيته');
  assert.equal(opinion('no', 'أريد\n مانجو   بالجبن'), 'رأي بالمنيو الجديد\n🤔 مو كلش\nيقترح: أريد مانجو بالجبن');
  assert.ok(opinion('yes', 'ا'.repeat(900)).length <= 500, 'السيرفر يقبل لحد 500 حرف');
});
test('news window: both languages complete, real items and pictures, shop wording rules', () => {
  assert.deepEqual(Object.keys(NEWS_TXT.ar).sort(), Object.keys(NEWS_TXT.en).sort()); assert.equal(NEWS_TXT.ar.items.length, NEWS_TXT.en.items.length);
  for (const [img, , , id] of [...NEWS_TXT.ar.items, ...NEWS_TXT.en.items]) { assert.ok(byKey[id], id); assert.ok(existsSync(new URL(`../img/${img}.webp`, import.meta.url)), img); }
  assert.ok(!/[گ]|مفتوح|مينيو|بحث/.test(JSON.stringify(NEWS_TXT.ar)));
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); assert.match(html, /<dialog class="sheet news" id="news"/);
});
