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

test('فتح الكود: ما يكمل التسجيل بدون موافقة، والرفض ما يمنع التسجيل بس الكود يبقى مقفول', () => {
  const join = read('public/js/join.js'); const card = read('public/js/card.js'); const box = read('public/js/unlock.js');
  assert.ok(join.includes('if (!agreed) { nudgeUnlock(); return; }'), 'لازم يوافق أول');
  assert.ok(box.includes('أوافق وأفتح كودي') && !/تخطي|بعدين/.test(box), 'موافقة وحدة، بلا خيار تخطي');
  assert.ok(card.includes('gateState(state.card).locked)) return; // الكود أول'), 'الجولة بعد الكود');
});
