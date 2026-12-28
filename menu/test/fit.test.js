import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { SHOTS, FIT_TXT } from '../js/fit.js';
import { byId, extrasOf, extraPrice, extraName, inCat } from '../js/data.js';
import { KIND, hasPiece } from '../js/scene.js';
import { TEAM } from '../js/squad.js';
import { TXT as T } from '../js/i18n.js';

const img = (f) => new URL(`../img/${f}`, import.meta.url);

test('قسم الأبطال: كل لقطة إلها فيديو خفيف وصورة ثابتة', () => {
  for (const s of SHOTS) {
    assert.ok(existsSync(img(`p/${s}.webp`)), s); const kb = statSync(img(`p/${s}.mp4`)).size / 1024;
    assert.ok(kb > 100 && kb < 900, `${s}: ${kb} KB`);
  }
});
test('قسم الأبطال: كلام لكل لقطة بالعربي والإنكليزي، وبدون حرف گ', () => {
  for (const [l, t] of Object.entries(FIT_TXT)) { assert.equal(t.s.length, SHOTS.length, l); assert.ok(t.s.flat().every(Boolean)); assert.deepEqual(Object.keys(t).sort(), Object.keys(FIT_TXT.ar).sort()); }
  assert.ok(!/[گ]/.test(JSON.stringify(FIT_TXT.ar)));
  assert.ok(!/\d+\s*(غم|غرام|g\b|سعرة)/.test(JSON.stringify(FIT_TXT)), 'ما نذكر غرامات أو سعرات ما عدنا مصدرها');
});
test('قسم الأبطال: الوعد مطابق للمنيو (بروتين بلس ويا الجوز بدون زيادة)', () => {
  assert.deepEqual(inCat('protein').map((d) => d.id).sort(), ['oreo_protein', 'strawberry_protein']);
  for (const d of inCat('protein')) { const e = extrasOf(d).find((x) => x.id === 'protein'); assert.equal(extraPrice(e, d), 0); assert.match(extraName(e, d, 'ar'), /جوز/); }
});
test('المكونات الطايرة: كل مكوّن بكل صنف إله صورة حقيقية موجودة', () => {
  const files = { BALL: (k) => `i/${k}`, RIB: (k) => `l/${KIND.RIB[k]}`, DUST: (k) => `i/${KIND.DUST[k]}`, BITS: () => 'i/bits', FRUIT: (k) => `i/f/${k}` };
  for (const d of Object.values(byId)) for (const p of d.parts ?? []) {
    assert.ok(hasPiece(p), `${d.id}: ${p}`);
    for (const [k, f] of Object.entries(files)) if (Array.isArray(KIND[k]) ? KIND[k].includes(p) : p in KIND[k]) assert.ok(existsSync(img(`${f(p)}.webp`)), `${d.id}: ${f(p)}`);
  }
});
test('عمر وياسمين يم الكوب: ويا مشاريب البروتين بس، وملفاتهم موجودة وخفيفة', () => {
  assert.deepEqual(Object.values(byId).filter(TEAM).map((d) => d.id).sort(), ['oreo_protein', 'strawberry_protein']);
  for (const [f, max] of [['squad.mp4', 1000], ['squad.webp', 120], ['omar.webp', 80], ['yasmin.webp', 80], ['o2_s.webp', 20], ['y2_s.webp', 20]]) { const kb = statSync(img(`p/${f}`)).size / 1024; assert.ok(kb > 2 && kb < max, `${f}: ${kb} KB`); }
});
test('شريط البروتين: سطرين قصار بكل لغة، بدون گ وبدون غرامات', () => {
  for (const l of ['ar', 'en']) for (const [a, b] of T[l].gymB) { assert.ok(a && b); assert.ok(a.length <= 34 && b.length <= 40, `${l}: ${a} / ${b}`); }
  assert.ok(!/گ/.test(JSON.stringify([T.ar.gymB, T.ar.prot, T.ar.gym]))); assert.ok(!/\d+\s*(غم|غرام|g\b|سعرة)/.test(JSON.stringify([T.ar.gymB, T.en.gymB])));
});
test('كلام المحل: «مفتحين 24 ساعة» دائماً', () => {
  for (const f of ['fit', 'i18n', 'voice', 'slogans', 'order', 'flow', 'app']) assert.doesNotMatch(readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8'), /مفتوح(ين)? (24|٢٤)/, f);
});
