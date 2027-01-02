// التفعيل السريع: الخطوات حسب نوع الموبايل، وكل الكلام بصيغة الولد والبنت
import test from 'node:test';
import assert from 'node:assert/strict';
import { setupSteps, stepText, setupSay, tapsLeft } from '../src/shared/setup.js';

const all = { needN: true, needL: true, offer: true, wa: true };
test('الأندرويد: الإشعارات والموقع بضغطة وحدة، بعدها الأيقونة، وآخر شي الواتساب', () => {
  const s = setupSteps({ ...all, push: true });
  assert.deepEqual(s, ['notify', 'location', 'icon', 'wa']);
  assert.equal(tapsLeft(s), 3);
});
test('الآيفون من Safari: الأيقونة أول، وبعدها يفتحها (Apple ما تسمح بالإشعارات إلا منها)', () => {
  assert.deepEqual(setupSteps({ ...all, ios: true }), ['icon', 'open']);
  assert.deepEqual(setupSteps({ ...all, ios: true, offer: false }), ['open']);
  assert.equal(tapsLeft(['icon', 'open']), 1);
});
test('الآيفون من الأيقونة: ضغطة وحدة تكمل الباقي', () => {
  assert.deepEqual(setupSteps({ ios: true, icon: true, push: true, needN: true, needL: true }), ['notify', 'location']);
  assert.equal(tapsLeft(['notify', 'location']), 1);
});
test('داخل متصفح الانستا: أول شي نطلعه لمتصفح حقيقي', () => {
  for (const ios of [true, false]) assert.deepEqual(setupSteps({ ...all, ios, inApp: true }), ['browser']);
});
test('كل شي مفعّل: ما تبقى أي خطوة، واللي ناقصه شي واحد يشوف خطوة وحدة', () => {
  assert.deepEqual(setupSteps({}), []);
  assert.deepEqual(setupSteps({ needL: true }), ['location']);
  assert.deepEqual(setupSteps({ ios: true, needL: true }), ['location'], 'آيفون إشعاراته شغّالة: ما يحتاج الأيقونة');
});
test('كل الكلام موجود بالصيغتين، بلا فراغات ولا رموز باقية', () => {
  for (const gender of ['m', 'f']) {
    for (const k of ['browser', 'icon', 'notify', 'location', 'wa']) { const t = stepText(k, gender, 'Chrome'); for (const v of Object.values(t)) assert.ok(v && !/[{}]|undefined/.test(v), `${k} ${v}`); }
    for (const st of ['start', 'ask', 'denied', 'geo', 'icon', 'icon1', 'open', 'wa', 'browser', 'done']) for (const asleep of [false, true]) { const v = setupSay(st, { gender, name: 'زينب', taps: 2, asleep }); assert.ok(v && !/[{}]|undefined/.test(v), v); assert.ok(gender === 'f' || !/چ|إلچ/.test(v), v); }
  }
});
