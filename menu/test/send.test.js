// الطلب ما يضيع: السيرفر أول، والنت الضعيف ينعاد بنفس المفتاح
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connect, mayRetry, staffShop, ShopError } from '../js/shop.js';
import * as F from '../js/flow.js';
import * as O from '../js/order.js';

const reply = (status, body, type = 'application/json') => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': type } });
const net = (fn) => { globalThis.fetch = async (u, o) => fn(u, o); };

test('انقطاع أو إعادة تشغيل السيرفر ما يحوّل المنيو لواتساب بس', async () => {
  net(() => { throw new TypeError('Load failed'); }); assert.equal(await connect(), staffShop);
  net(() => reply(502, '<html>Application failed to respond</html>', 'text/html')); assert.equal(await connect(), staffShop);
  net(() => reply(500, { error: 'server' })); assert.equal(await connect(), staffShop);
  net(() => reply(200, { open: true, off: ['latte'], vapid: 'x' })); assert.equal(await connect(), staffShop); assert.deepEqual(staffShop.off, ['latte']);
  net(() => reply(200, { open: false, off: [], vapid: 'x' })); await connect(); assert.equal(staffShop.open, false); staffShop.open = true;
  net(() => reply(404, '<html>Not found</html>', 'text/html')); assert.equal(await connect(), null); // استضافة بدون سيرفر أصلاً
});
test('نعيد المحاولة ويا غلط الاتصال بس', () => {
  for (const [s, b] of [[0, { error: 'offline' }], [502, { error: 'no_server' }], [500, { error: 'server' }], [429, {}]]) assert.ok(mayRetry(new ShopError(s, b)), `${s}`);
  for (const [s, b] of [[503, { error: 'closed' }], [409, { error: 'sold_out' }], [400, { error: 'bad_form' }]]) assert.ok(!mayRetry(new ShopError(s, b)), `${s}`);
});
test('الطلب المتأخر ينسجل بوقته الصحيح، والرسالة تبيّن حالته', () => {
  const items = [O.cleanLine({ id: 'matcha_latte' })], form = { type: 'pickup', name: 'نور', phone: '07701234567' }, now = 1e12, mk = (late) => now - F.create({ items, form, late }, { now }).at.new;
  assert.deepEqual([undefined, 0, -5, 'x', 90000, 9e9].map(mk), [0, 0, 0, 0, 90000, 45 * 60000]);
  const txt = (x) => O.waText(items, form, { ref: 'A1201', now: new Date(now), ...x }); assert.ok(txt().startsWith('*CHA i ENJOY')); assert.match(txt({ trial: true }), /^🧪 \*تجربة/); assert.match(txt({ lost: true }), /^📌 \*للكاشير/); assert.ok(txt({ lost: true }).endsWith(txt()));
});
