// الإصدار 1.5: حسابات الموظفين (رمز لكل واحد)، رقم الطلب، كوب الموظف، المراجعة، تعديل الحسابات، الاستبيان، وإشعارات الصوت
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person, ageLastStamp } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const ST = await import('../src/staff.js');
const { resetPushForTests, saveStaffSubscription } = await import('../src/push.js');
const { createApp } = await import('../src/server.js');
ST.seedStaff();
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const pushed = [];
resetPushForTests(async (sub, data) => { pushed.push({ endpoint: sub.endpoint, ...JSON.parse(data) }); });
const json = (method, body, cookie) => ({
  method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined,
});
const loginPin = async (pin) => {
  const r = await fetch(`${base}/api/staff/login`, json('POST', { pin }));
  return { status: r.status, cookie: (r.headers.get('set-cookie') || '').split(';')[0], body: await r.json() };
};
const owner = (await loginPin('999999')).cookie;
let order = 5000;
const nextOrder = () => String(order++);

test('the team is seeded with the manager and five staff, and the owner hands each a private PIN', async () => {
  let r = await fetch(`${base}/api/admin/staff`, json('GET', null, owner));
  let { staff, max } = await r.json();
  assert.equal(max, 7);
  assert.deepEqual(staff.map((m) => m.name), ['أرقم ميسر', 'علاء', 'عبدالرحمن', 'عبدالله', 'عبدالصمد', 'سارة']);
  assert.equal(staff[0].role, 'manager');
  assert.ok(staff.every((m) => !m.hasPin), 'no PIN until the owner sets one');

  // رمز مخصوص + رمز مكرر مرفوض + رمز يساوي رمز صاحب المحل مرفوض
  r = await fetch(`${base}/api/admin/staff/${staff[1].id}/pin`, json('POST', { pin: '246810' }, owner));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).pin, '246810');
  r = await fetch(`${base}/api/admin/staff/${staff[2].id}/pin`, json('POST', { pin: '246810' }, owner));
  assert.equal(r.status, 409);
  r = await fetch(`${base}/api/admin/staff/${staff[2].id}/pin`, json('POST', { pin: '999999' }, owner));
  assert.equal(r.status, 409);
  r = await fetch(`${base}/api/admin/staff/${staff[2].id}/pin`, json('POST', { pin: '12' }, owner));
  assert.equal(r.status, 400);

  // توليد رموز للكل: كل واحد رمز مختلف
  r = await fetch(`${base}/api/admin/staff/pins/generate`, json('POST', {}, owner));
  const { pins } = await r.json();
  assert.equal(new Set(pins.map((p) => p.pin)).size, pins.length);
  assert.ok(pins.every((p) => /^\d{6}$/.test(p.pin)));

  // الرمز ما ينخزن واضح
  const rows = db.getDb().prepare('SELECT pin_hash FROM staff').all();
  assert.ok(rows.every((x) => x.pin_hash && !pins.some((p) => x.pin_hash.includes(p.pin))));
});

test('a staff PIN logs in as that person; switching needs the other person\'s own PIN; the 7th slot is the limit', async () => {
  const { staff } = await (await fetch(`${base}/api/admin/staff`, json('GET', null, owner))).json();
  const ala = staff.find((m) => m.name === 'علاء');
  const sara = staff.find((m) => m.name === 'سارة');
  await fetch(`${base}/api/admin/staff/${ala.id}/pin`, json('POST', { pin: '135791' }, owner));
  await fetch(`${base}/api/admin/staff/${sara.id}/pin`, json('POST', { pin: '864209' }, owner));

  const a = await loginPin('135791');
  assert.equal(a.status, 200);
  assert.deepEqual([a.body.role, a.body.name], ['cashier', 'علاء']);
  let me = await (await fetch(`${base}/api/staff/me`, json('GET', null, a.cookie))).json();
  assert.equal(me.name, 'علاء');
  assert.equal(me.orderRequired, true);
  assert.ok(me.team.some((m) => m.name === 'سارة'));

  // التبديل: رمز غلط، وبعدين رمز سارة الصحيح
  let r = await fetch(`${base}/api/staff/switch`, json('POST', { id: sara.id, pin: '135791' }, a.cookie));
  assert.equal(r.status, 401);
  r = await fetch(`${base}/api/staff/switch`, json('POST', { id: sara.id, pin: '864209' }, a.cookie));
  assert.equal(r.status, 200);
  const cookie2 = (r.headers.get('set-cookie') || '').split(';')[0];
  me = await (await fetch(`${base}/api/staff/me`, json('GET', null, cookie2))).json();
  assert.equal(me.name, 'سارة');
  // بدون جلسة ما يتبدل
  r = await fetch(`${base}/api/staff/switch`, json('POST', { id: sara.id, pin: '864209' }));
  assert.equal(r.status, 401);

  // موظف معطّل: جلسته تنتهي ورمزه ما يشتغل
  await fetch(`${base}/api/admin/staff/${ala.id}`, json('PATCH', { active: false }, owner));
  me = await (await fetch(`${base}/api/staff/me`, json('GET', null, a.cookie))).json();
  assert.equal(me.role, null);
  assert.equal((await loginPin('135791')).status, 401);
  await fetch(`${base}/api/admin/staff/${ala.id}`, json('PATCH', { active: true }, owner));

  // الحد 7: نضيف السابع، والثامن مرفوض
  r = await fetch(`${base}/api/admin/staff`, json('POST', { name: 'محمد', role: 'cashier' }, owner));
  assert.equal(r.status, 201);
  r = await fetch(`${base}/api/admin/staff`, json('POST', { name: 'ثامن', role: 'cashier' }, owner));
  assert.equal(r.status, 409);
  // الكاشير ما يدير الفريق
  r = await fetch(`${base}/api/admin/staff`, json('GET', null, a.cookie));
  assert.equal(r.status, 401);
});

test('stamps need an order number: it is saved with the time and the staff name, and a reused number is refused', async () => {
  const c = L.createCard(person({ name: 'ليلى', gender: 'f' }));
  const cash = (await loginPin('864209')).cookie; // سارة
  const stamp = (body) => fetch(`${base}/api/staff/card/${c.code}/stamp`, json('POST', body, cash));

  let r = await stamp({});
  assert.equal(r.status, 400);
  assert.equal((await r.json()).error, 'order_required');
  assert.equal(L.getCardById(c.id).stamps, 0, 'nothing was stamped without the number');

  const no = nextOrder();
  r = await stamp({ orderNo: no });
  assert.equal(r.status, 200);
  const ev = db.getDb().prepare("SELECT order_no, staff_id, staff, at FROM events WHERE card_id = ? AND type = 'stamp'").get(c.id);
  ageLastStamp(db, c.id);
  // نفس الرقم مرة ثانية: مرفوض حتى لو مرت 45 ثانية
  r = await stamp({ orderNo: no });
  assert.equal(r.status, 409);
  assert.equal((await r.json()).error, 'order_used');
  // أرقام عربية تنقلب لإنگليزية، ونفس الرقم بالعربي يعتبر مكرر
  r = await stamp({ orderNo: no.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]) });
  assert.equal(r.status, 409);

  assert.equal(ev.order_no, no);
  assert.ok(ev.staff_id > 0);
  assert.ok(Date.now() - Date.parse(ev.at) < 60000, 'the time is saved automatically');

  // الرقم ممكن يستخدم مرة وحدة لكل نوع عملية، والمالك يكدر يطفي الإلزام
  await fetch(`${base}/api/admin/settings`, json('PUT', { require_order_no: false }, owner));
  ageLastStamp(db, c.id);
  assert.equal((await stamp({})).status, 200);
  await fetch(`${base}/api/admin/settings`, json('PUT', { require_order_no: true }, owner));
});

test('free cup redeem needs an order number too, and the review list shows who, which order and when', async () => {
  const c = L.createCard(person({ name: 'ريم', gender: 'f' }));
  const cash = (await loginPin('864209')).cookie;
  await L.addStamps(L.getCardById(c.id), { count: 10, force: true });
  let r = await fetch(`${base}/api/staff/card/${c.code}/redeem`, json('POST', {}, cash));
  assert.equal(r.status, 400);
  const no = nextOrder();
  r = await fetch(`${base}/api/staff/card/${c.code}/redeem`, json('POST', { orderNo: no }, cash));
  assert.equal(r.status, 200);

  r = await fetch(`${base}/api/admin/review?type=redeem&q=${no}`, json('GET', null, owner));
  const { list, team } = await r.json();
  assert.equal(list.length, 1);
  assert.deepEqual([list[0].orderNo, list[0].by, list[0].code, list[0].typeName], [no, 'سارة', c.code, 'كوب مجاني']);
  assert.ok(team.find((t) => t.name === 'سارة').today.redeem >= 1);
  // المراجعة لصاحب المحل ولمسؤول المحل بس، مو للكاشير
  assert.equal((await fetch(`${base}/api/admin/review`, json('GET', null, cash))).status, 401);
  assert.equal((await fetch(`${base}/api/staff/team-review`, json('GET', null, cash))).status, 401);
});

test('manager reviews the team (read only) while the cashier cannot', async () => {
  const { staff } = await (await fetch(`${base}/api/admin/staff`, json('GET', null, owner))).json();
  const mgr = staff.find((m) => m.role === 'manager');
  const r0 = await fetch(`${base}/api/admin/staff/${mgr.id}/pin`, json('POST', { pin: '112358' }, owner));
  assert.equal(r0.status, 200);
  const m = await loginPin('112358');
  assert.deepEqual([m.body.role, m.body.name], ['manager', 'أرقم ميسر']);
  const r = await fetch(`${base}/api/staff/team-review`, json('GET', null, m.cookie));
  assert.equal(r.status, 200);
  assert.ok(Array.isArray((await r.json()).team));
  // المدير يختم مثل الكاشير لكن ما يدخل لوحة صاحب المحل
  assert.equal((await fetch(`${base}/api/admin/staff`, json('GET', null, m.cookie))).status, 401);
});

test('staff cup: only for staff cards, one per day at 50%, with the receipt number', async () => {
  const c = L.createCard(person({ name: 'علي الموظف', gender: 'm' }));
  const cash = (await loginPin('864209')).cookie;
  const cup = (body) => fetch(`${base}/api/staff/card/${c.code}/staff-cup`, json('POST', body, cash));
  let r = await cup({ orderNo: nextOrder() });
  assert.equal(r.status, 403); // مو موظف

  r = await fetch(`${base}/api/admin/card/${c.code}`, json('PATCH', { isStaff: true }, owner));
  assert.equal((await r.json()).card.isStaff, true);
  r = await cup({});
  assert.equal(r.status, 400); // لازم رقم الوصل
  const no = nextOrder();
  r = await cup({ orderNo: no });
  assert.equal(r.status, 200);
  const done = await r.json();
  assert.equal(done.discount, 50);
  assert.equal(done.receipt, no);
  assert.ok(done.at);
  assert.equal(done.card.staffCup.available, false);
  r = await cup({ orderNo: nextOrder() });
  assert.equal(r.status, 409); // سحب كوبه اليوم
  assert.equal((await r.json()).error, 'staff_cup_used');

  // صاحب المحل يغير الخصم وعدد الأكواب
  await fetch(`${base}/api/admin/settings`, json('PUT', { staff_cup_discount: 40, staff_cup_per_day: 2 }, owner));
  r = await cup({ orderNo: nextOrder() });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).discount, 40);

  // الكوب ما يأثر على الأختام، ويطلع بالمراجعة
  assert.equal(L.getCardById(c.id).stamps, 0);
  const rev = await (await fetch(`${base}/api/admin/review?type=staff_cup`, json('GET', null, owner))).json();
  assert.ok(rev.list.length >= 2 && rev.staffCustomers.some((x) => x.code === c.code));
  // إلغاء صفة الموظف
  await fetch(`${base}/api/admin/card/${c.code}`, json('PATCH', { isStaff: false }, owner));
  assert.equal((await cup({ orderNo: nextOrder() })).status, 403);
});

test('owner: rename, remove photo, gift stamps (no order number), message one customer, delete with confirmation, audit log', async () => {
  const c = L.createCard(person({ name: 'اسم غلط', gender: 'f' }));
  let r = await fetch(`${base}/api/admin/card/${c.code}`, json('PATCH', { name: 'اسم صحيح' }, owner));
  assert.equal((await r.json()).card.name, 'اسم صحيح');
  r = await fetch(`${base}/api/admin/card/${c.code}`, json('PATCH', { name: 'x' }, owner));
  assert.equal(r.status, 400);

  r = await fetch(`${base}/api/admin/card/${c.code}/stamps`, json('POST', { count: 3, note: 'تعويض' }, owner));
  assert.equal(r.status, 200);
  assert.equal(L.getCardById(c.id).stamps, 3);
  const g = db.getDb().prepare("SELECT order_no, note FROM events WHERE card_id = ? AND type = 'bonus'").get(c.id);
  assert.equal(g.order_no, null);
  assert.match(g.note, /تعويض/);
  r = await fetch(`${base}/api/admin/card/${c.code}/stamps`, json('POST', { count: 99 }, owner));
  assert.equal(r.status, 400);

  r = await fetch(`${base}/api/admin/card/${c.code}/notify`, json('POST', { text: 'اشتقنالك {name}!' }, owner));
  assert.equal(r.status, 200);
  assert.match(L.getCardById(c.id).notice_text, /اشتقنالك اسم/);
  r = await fetch(`${base}/api/admin/card/${c.code}/notify`, json('POST', { text: '  ' }, owner));
  assert.equal(r.status, 400);

  // حذف: لازم يكتب الكود
  r = await fetch(`${base}/api/admin/card/${c.code}`, json('DELETE', { confirm: 'WRONG' }, owner));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/admin/card/${c.code}`, json('DELETE', { confirm: c.code, reason: 'مخالفة' }, owner));
  assert.equal(r.status, 200);
  assert.equal(L.getCardByCode(c.code), null);
  const log = (await (await fetch(`${base}/api/admin/review`, json('GET', null, owner))).json()).audit;
  assert.deepEqual(['delete', 'direct_message', 'gift_stamps', 'rename'].filter((a) => log.some((l) => l.action === a && l.code === c.code)), ['delete', 'direct_message', 'gift_stamps', 'rename']);
  // الكاشير ما يكدر
  const cash = (await loginPin('864209')).cookie;
  const c2 = L.createCard(person({ name: 'زبون', gender: 'm' }));
  assert.equal((await fetch(`${base}/api/admin/card/${c2.code}`, json('DELETE', { confirm: c2.code }, cash))).status, 401);
  assert.equal((await fetch(`${base}/api/admin/card/${c2.code}`, json('PATCH', { name: 'غيره' }, cash))).status, 401);
});

test('profile: occupation + optional Instagram, students segment, story points once every 3 days, old cards get the completion note', async () => {
  const old = L.createCard(person({ name: 'قديم', gender: 'm' }));
  const pc = L.publicCard(L.getCardById(old.id));
  assert.deepEqual(pc.profileMissing, ['occupation', 'birthday']);

  let r = await fetch(`${base}/api/join`, json('POST', { ...person({ name: 'طالبة جديدة' }), occupation: 'student', instagram: '@Sara.Mosul' }));
  assert.equal(r.status, 201);
  const { token, code } = await r.json();
  let card = L.getCardByToken(token);
  assert.deepEqual([card.occupation, card.instagram], ['student', 'sara.mosul']);
  r = await fetch(`${base}/api/join`, json('POST', { ...person(), instagram: 'bad name!' }));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/join`, json('POST', { ...person(), occupation: 'astronaut' }));
  assert.equal(r.status, 400);

  // القديم يكمل معلوماته
  r = await fetch(`${base}/api/card/${old.token}`, json('PATCH', { occupation: 'employee', instagram: 'https://instagram.com/old.one/' }));
  const upd = (await r.json()).card;
  assert.deepEqual([upd.occupation, upd.instagram, upd.profileMissing], ['employee', 'old.one', ['birthday']]);

  // تصنيف الطلاب
  assert.deepEqual(L.segmentCards('students').map((x) => x.code), [code]);
  assert.ok(L.listCustomers({ q: code })[0].instagram === 'sara.mosul');

  // نقاط الستوري
  const owner2 = owner;
  r = await fetch(`${base}/api/admin/card/${code}/story`, json('POST', {}, owner2));
  assert.equal(r.status, 200);
  assert.ok(L.getCardById(card.id).points >= 15);
  r = await fetch(`${base}/api/admin/card/${code}/story`, json('POST', {}, owner2));
  assert.equal(r.status, 409);
  const noIg = L.createCard(person({ name: 'بلا انستا' }));
  r = await fetch(`${base}/api/admin/card/${noIg.code}/story`, json('POST', {}, owner2));
  assert.equal(r.status, 400);
});

test('satisfaction survey: due after a few visits, reaches the owner only, then waits 30 days', async () => {
  const c = L.createCard(person({ name: 'رند', gender: 'f' }));
  assert.equal(L.publicCard(L.getCardById(c.id)).surveyDue, false); // جديدة
  await L.addStamps(L.getCardById(c.id), { count: 3, force: true });
  assert.equal(L.publicCard(L.getCardById(c.id)).surveyDue, true);

  let r = await fetch(`${base}/api/card/${c.token}/survey`, json('POST', { rating: 9 }));
  assert.equal(r.status, 400);
  assert.match((await r.json()).message, /اختاري/);
  r = await fetch(`${base}/api/card/${c.token}/survey`, json('POST', { rating: 5, liked: 'الشاي', suggestion: 'حليب شوفان' }));
  assert.equal(r.status, 201);
  assert.equal((await r.json()).card.surveyDue, false);

  // يوصل لصاحب المحل فقط (الكاشير ما يشوفها)
  const cash = (await loginPin('864209')).cookie;
  const cashList = await (await fetch(`${base}/api/staff/feedback`, json('GET', null, cash))).json();
  assert.equal(cashList.items.filter((i) => i.code === c.code).length, 0);
  const ownList = await (await fetch(`${base}/api/staff/feedback`, json('GET', null, owner))).json();
  const mine = ownList.items.filter((i) => i.code === c.code);
  assert.equal(mine.length, 1);
  assert.match(mine[0].body, /5\/5.*الشاي.*حليب شوفان/s);
  assert.equal(L.surveyStats().count >= 1, true);

  // «بعدين» يأجّل السؤال
  db.getDb().prepare('UPDATE cards SET survey_at = ? WHERE id = ?').run(new Date(Date.now() - 40 * 86400000).toISOString(), c.id);
  assert.equal(L.publicCard(L.getCardById(c.id)).surveyDue, true);
  r = await fetch(`${base}/api/card/${c.token}/survey/skip`, json('POST', {}));
  assert.equal((await r.json()).card.surveyDue, false);
});

test('a new customer message pushes a sound alert to the owner and the cashier; a private one reaches the owner only', async () => {
  const cash = await loginPin('864209');
  const sub = (id) => ({ endpoint: `https://push.example/${id}`, keys: { p256dh: 'x', auth: 'y' } });
  assert.equal((await fetch(`${base}/api/staff/push`, json('POST', { subscription: sub('cash') }, cash.cookie))).status, 201);
  assert.equal((await fetch(`${base}/api/staff/push`, json('POST', { subscription: sub('own') }, owner))).status, 201);
  assert.equal((await fetch(`${base}/api/staff/push`, json('POST', { subscription: { endpoint: 'http://bad' } }, owner))).status, 400);
  assert.equal((await fetch(`${base}/api/staff/push`, json('POST', { subscription: sub('x') }))).status, 401);

  const c = L.createCard(person({ name: 'منى', gender: 'f' }));
  pushed.length = 0;
  let r = await fetch(`${base}/api/card/${c.token}/feedback`, json('POST', { kind: 'opinion', audience: 'all', body: 'الخدمة ممتازة' }));
  assert.equal(r.status, 201);
  await new Promise((res) => setTimeout(res, 50));
  assert.deepEqual(pushed.map((p) => p.endpoint).sort(), ['https://push.example/cash', 'https://push.example/own']);
  assert.ok(pushed.every((p) => p.sound === true && /رأي/.test(p.title)));

  pushed.length = 0;
  r = await fetch(`${base}/api/card/${c.token}/feedback`, json('POST', { kind: 'request', audience: 'owner', body: 'طلب خاص جداً' }));
  assert.equal(r.status, 201);
  await new Promise((res) => setTimeout(res, 50));
  assert.deepEqual(pushed.map((p) => p.endpoint), ['https://push.example/own'], 'cashier device gets nothing for a private message');
  assert.ok(pushed[0].sound);
});

test('Friday message: a different phrase each Friday, once a day, in the customer\'s gender, editable by the owner', async () => {
  const { runAutomations } = await import('../src/automations.js');
  const f = L.createCard(person({ name: 'هبة', gender: 'f' }));
  const m = L.createCard(person({ name: 'كرار', gender: 'm' }));
  const fri1 = new Date('2026-12-25T09:00:00Z'); // جمعة
  assert.equal(fri1.getUTCDay(), 5);
  db.setSetting('send_hour', 0);
  // مو جمعة: ما ينرسل شي
  let r = await runAutomations({ force: true, now: new Date('2026-12-24T09:00:00Z') });
  assert.equal(r.friday, undefined);
  r = await runAutomations({ force: true, now: fri1 });
  assert.ok(r.friday.audience >= 2);
  const tf = L.getCardById(f.id).notice_text; const tm = L.getCardById(m.id).notice_text;
  assert.ok(tf && tm);
  assert.ok(!/\{name\}|\[|\|/.test(tf + tm), 'placeholders and gender brackets are resolved');
  assert.match(tf, /هبة/); assert.match(tm, /كرار/);
  // مرة وحدة باليوم
  r = await runAutomations({ force: true, now: fri1 });
  assert.equal(r.friday, undefined);
  // الجمعة الجاية جملة غير (غالباً) وصاحب المحل يكدر يكتب جمله
  await fetch(`${base}/api/admin/settings`, json('PUT', { friday_texts_m: ['جملتي {name}'], friday_texts_f: ['جملتي {name} يا بنت'], friday_dua: false }, owner));
  r = await runAutomations({ force: true, now: new Date('2027-01-01T09:00:00Z') });
  assert.equal(L.getCardById(m.id).notice_text, 'جملتي كرار');
  assert.equal(L.getCardById(f.id).notice_text, 'جملتي هبة يا بنت');
  // ويا الدعاء: التهنئة ودعاء الأسبوع بجملة وحدة
  await fetch(`${base}/api/admin/settings`, json('PUT', { friday_dua: true, friday_duas_m: ['الله يحفظك'], friday_duas_f: ['الله يحفظچ'], winback_enabled: false }, owner));
  r = await runAutomations({ force: true, now: new Date('2027-01-15T09:00:00Z') });
  assert.equal(L.getCardById(f.id).notice_text, 'جملتي هبة يا بنت. الله يحفظچ 🤲');
  await fetch(`${base}/api/admin/settings`, json('PUT', { friday_enabled: false }, owner));
  r = await runAutomations({ force: true, now: new Date('2027-01-22T09:00:00Z') });
  assert.equal(r.friday, undefined);
});

test('release announcement: existing customers are told on the first deploy, one notification per new version, and the version feed carries «what is new»', async () => {
  const { announceRelease, WHATS_NEW } = await import('../src/release.js');
  db.setSetting('announce_version', null);
  // قبل وقت الكشف: ينتظر، وما ينرسل ولا ينحفظ شي (حتى لو السيرفر عاد التشغيل)
  const early = await announceRelease({ now: Date.parse('2026-12-25T01:00:00+03:00'), at: '2026-12-25T20:30:00+03:00' });
  assert.equal(early.reason, 'waiting'); assert.equal(early.wait, 19.5 * 3600 * 1000); assert.equal(early.sent, false);
  assert.ok(!db.getSettings().announce_version);
  const due = { now: Date.parse('2026-12-25T20:30:00+03:00'), at: '2026-12-25T20:30:00+03:00' };
  let r = await announceRelease(due);
  assert.equal(r.sent, true); // فيه زبائن ولا إصدار مسجل: نعلمهم
  assert.equal(db.getSettings().announce_version, WHATS_NEW.version);
  r = await announceRelease(due);
  assert.equal(r.reason, 'same');

  const c = L.createCard(person({ name: 'ميس', gender: 'f' }));
  db.setSetting('announce_version', '1.0.0');
  r = await announceRelease(due);
  assert.equal(r.sent, true);
  assert.match(L.getCardById(c.id).notice_text, /ميس.*دوري لولو.*شوفي مجموعتچ/); // بصيغة البنت
  assert.ok(db.getDb().prepare("SELECT 1 FROM messages WHERE kind = 'update'").get());
  r = await announceRelease(due);
  assert.equal(r.sent, false); // ما يتكرر

  const v = await (await fetch(`${base}/api/version`)).json();
  assert.equal(v.version, '2.4.1');
  assert.equal(v.whatsNew.version, WHATS_NEW.version);
  assert.ok(v.whatsNew.items.length >= 3);
  assert.ok(Date.parse(v.whatsNew.since) > 0, 'وقت النسخة حتى نعرف منو الزبون القديم ونحتفل وياه');
});

test('menu announcement: every card holder once, at its hour only, and a tap opens the menu instead of the card', async () => {
  const { announceMenu, MENU_NEWS } = await import('../src/menu-news.js');
  const { saveSubscription, resetPushForTests } = await import('../src/push.js');
  const got = []; resetPushForTests(async (sub, data) => { got.push({ to: sub.endpoint, ...JSON.parse(data) }); });
  const c = L.createCard(person({ name: 'رؤى أحمد', gender: 'f' })); saveSubscription(c.id, { endpoint: 'https://push.test/ruaa', keys: { p256dh: 'a', auth: 'b' } });
  const at = Date.parse(MENU_NEWS.at), told = () => db.getDb().prepare("SELECT COUNT(*) n FROM messages WHERE kind = 'update' AND body = ?").get(MENU_NEWS.body).n;
  db.setSetting('announce_menu', null);
  assert.deepEqual(await announceMenu({ now: at - 60000 }), { sent: false, reason: 'waiting', wait: 60000 }); assert.ok(!db.getSettings().announce_menu);
  assert.equal((await announceMenu({ now: Date.parse(MENU_NEWS.until) + 1 })).reason, 'late'); // ما يوصل إشعار متأخر بالليل
  db.setSetting('announce_updates', false); assert.equal((await announceMenu({ now: at })).reason, 'off'); db.setSetting('announce_updates', true);
  assert.equal(got.length, 0); assert.equal(told(), 0);
  const r = await announceMenu({ now: at }); assert.equal(r.sent, true); assert.ok(r.audience >= 1); assert.equal(r.whatsapp, 0);
  const mine = got.filter((x) => x.to.endsWith('/ruaa')); assert.equal(mine.length, 1);
  assert.equal(mine[0].title, MENU_NEWS.title); assert.equal(mine[0].url, '/menu/?new'); assert.match(mine[0].body, /^هلا رؤى! تحديث رهيب/); assert.ok(!/[{}\[\]|گ]/.test(mine[0].body));
  assert.equal((await announceMenu({ now: at + 1000 })).reason, 'same'); assert.equal(told(), 1); assert.equal(got.filter((x) => x.to.endsWith('/ruaa')).length, 1); // ما يتكرر
  assert.ok(MENU_NEWS.body.length <= 300);
  // أي إشعار ثاني يبقى يفتح كارت الزبون مثل قبل
  await L.sendToCard(L.getCardById(c.id), 'broadcast', 'عرض'); assert.match(got.at(-1).url, /^\/card\.html\?t=/); assert.notEqual(got.at(-1).title, MENU_NEWS.title);
  // ورأيه من المنيو يوصل لصاحب المحل بس
  const f = await fetch(`${base}/api/card/${c.token}/feedback`, json('POST', { kind: 'opinion', audience: 'owner', body: 'رأي بالمنيو الجديد\n😍 حبيته' })); assert.equal(f.status, 201);
  assert.ok(L.feedbackList({ role: 'owner' }).some((x) => /حبيته/.test(x.body))); assert.ok(!L.feedbackList({ role: 'cashier' }).some((x) => /حبيته/.test(x.body)));
  resetPushForTests();
});

