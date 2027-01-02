import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('أيقونة الشاشة: خطوة وحدة بعد التسجيل، بصيغة البنت والولد، وبدون الزر القديم', () => {
  const card = read('public/js/card.js'); const icon = read('public/js/home-icon.js');
  assert.ok(card.includes("k: 'icon'") && card.includes('show: iconOffer()'), 'الخطوة موجودة بقائمة التفعيل');
  assert.ok(!card.includes('installEvent'), 'ما بقى مستمع ثاني لنفس السؤال');
  for (const pair of [['ضيفها', 'ضيفيها']]) assert.ok(pair.every((w) => card.includes(w)));
  assert.ok(icon.includes("'اضغط', 'اضغطي'") && icon.includes("'اختار', 'اختاري'"));
  assert.ok(/outcome === 'accepted'/.test(icon), 'ما تتأشّر مضافة إلا إذا الزبون وافق');
});

test('فتح الكود: التسجيل سهل وما يوقف، والكود يبقى مقفول لحد ما تشتغل الإشعارات والموقع', () => {
  const join = read('public/js/join.js'); const card = read('public/js/card.js'); const setup = read('public/js/setup.js');
  assert.ok(!/requestPermission|getCurrentPosition/.test(join), 'استمارة التسجيل ما تطلب أذونات، شاشة التفعيل تطلبها وحدة ورا الثانية');
  assert.ok(/import \{ openSetup \} from '\.\/setup\.js'/.test(card) && card.includes('gateState(card).locked ?'), 'الكارت يفتح شاشة التفعيل، والكود وراها');
  assert.ok(setup.includes('data-su="go"') && !/تخطي/.test(setup), 'زر واحد ينقله خطوة ورا خطوة');
  assert.ok(card.includes('gateState(state.card).locked)) return; // الكود أول'), 'الجولة بعد الكود');
});
