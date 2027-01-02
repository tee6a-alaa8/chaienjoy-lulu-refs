// المواسم: الجمعة ودعاؤها، رمضان، المناسبات، الامتحانات. القاعدة الأهم: ما يوصل للزبون شي قبل موافقة صاحب المحل.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setup, person } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const SE = await import('../src/occasions.js');
const O = await import('../src/shared/occasions.js');
const P = await import('../src/shared/program.js');
const { runAutomations } = await import('../src/automations.js');
const push = await import('../src/push.js');
const bg = (ymd, hhmm) => new Date(`${ymd}T${hhmm}:00+03:00`);
const set = (o) => { for (const [k, v] of Object.entries(o)) db.setSetting(k, v); };
const msgs = (kind) => db.getDb().prepare('SELECT m.*, (SELECT COUNT(*) FROM card_messages c WHERE c.message_id = m.id) n FROM messages m WHERE kind = ? ORDER BY id').all(kind);
const notice = (c) => L.getCardById(c.id).notice_text;
const F = L.createCard(person({ name: 'هبة', gender: 'f' })); const M = L.createCard(person({ name: 'كرار', gender: 'm' }));
const ST = L.createCard(person({ name: 'نور الهدى', gender: 'f', occupation: 'student' })); const OFF = L.createCard(person({ name: 'سيف', gender: 'm' }));
db.getDb().prepare("UPDATE cards SET occupation = 'student' WHERE id = ?").run(ST.id); db.getDb().prepare('UPDATE cards SET greet_off = 1 WHERE id = ?').run(OFF.id);

test('every line has a boy and a girl version, resolved brackets, and fits a notification', () => {
  const clean = (t) => assert.ok(!/\[|\||undefined|null/.test(t), t);
  const pairs = [['FRIDAY_GREETINGS', 11], ['FRIDAY_DUAS', 16], ['PRIDE_TEXTS', 10], ['RAMADAN_BEFORE', 10], ['RAMADAN_AFTER', 9]];
  for (const [k, n] of pairs) {
    const m = O[`${k}_M`]; const f = O[`${k}_F`]; assert.equal(m.length, f.length, k); assert.ok(m.length >= n, `${k} ${m.length}`);
    for (const t of [...m, ...f]) { clean(t); assert.ok(t.length <= 200, `${t.length}: ${t}`); }
    for (const t of m) assert.ok(!/چ(?=[\s،.!؟]|$)/.test(t), `girl wording in the boy list: ${t}`);
    assert.equal(new Set(m).size, m.length); assert.equal(new Set(f).size, f.length);
  }
  for (const o of O.OCCASIONS) {
    if (o.to !== 'f') assert.ok(o.texts.m.length, o.key); assert.ok(o.texts.f.length, o.key);
    for (const t of [...o.texts.m, ...o.texts.f]) { clean(t); assert.ok(t.length <= 220, `${o.key} ${t.length}`); }
  }
});

test('the shop is never described as a tea shop in the messages (rank names stay)', () => {
  const D = db.DEFAULT_SETTINGS; const lists = Object.entries(D).filter(([k, v]) => Array.isArray(v) && /texts|phrases|duas/.test(k)).flatMap(([, v]) => v);
  assert.ok(lists.length > 150); for (const t of lists) assert.ok(!/الشاي|شاي/.test(t), t);
  assert.equal(P.DEFAULT_TIERS[0].m, 'بذرة الشاي');
});

test('Friday: greeting and dua are new every week for a whole year', () => {
  const s = db.getSettings(); const seen = new Set(); let d = '2027-01-01'; let last = '';
  for (let i = 0; i < 52; i++, d = P.ymdPlus(d, 7)) { const t = O.fridayMessage(s, 'f', d); assert.ok(!seen.has(t), t); seen.add(t); assert.notEqual(t, last); last = t; assert.match(t, /\{name\}/); }
});

test('iftar in Mosul follows the sun, and the pasted imsakiya wins', () => {
  const s = db.getSettings(); const at = (y) => O.maghribMinutes(y, s.latitude, s.longitude, 0);
  assert.ok(Math.abs(at('2027-02-08') - (17 * 60 + 40)) <= 3); assert.ok(at('2027-06-21') > at('2027-02-08'));
  assert.deepEqual(O.parseTimes('5:44\n١٧:٤٥، 5:46 م'), [1064, 1065, 1066]);
  assert.equal(O.iftarMinutes({ ...s, ramadan_from: '2027-02-08', ramadan_times: [1070] }, '2027-02-08'), 1070);
  assert.throws(() => O.ramadanPatch({ ...s, ramadan_from: '2027-02-08' }, { times: Array(30).fill('8:10').join('\n') }, '2027-01-20'), /راجعوا/);
  assert.throws(() => O.ramadanPatch({ ...s, ramadan_from: '2027-02-08' }, { times: '5:44\n5:45' }, '2027-01-20'), /لازم سطر/);
});

test('Ramadan: nothing before approval, greeting on day one, then a message before iftar only, never while others eat', async () => {
  set({ winback_enabled: false, nudge_enabled: false, pride_enabled: false, birthday_enabled: false, emperor_monthly: false, last_owner_nudge: '2027-02-08' });
  let r = await SE.runSeasonal({ now: bg('2027-02-08', '10:30') }); assert.equal(r.ramadan, undefined);
  set({ ramadan_from: '2027-02-08' }); r = await SE.runSeasonal({ now: bg('2027-02-08', '10:30') }); assert.equal(r.ramadan, undefined, 'a date without approval sends nothing');
  set(O.ramadanPatch(db.getSettings(), { from: '2027-02-08', ok: true, every: 1, mode: 'before' }, '2027-01-30'));
  assert.equal((await SE.runSeasonal({ now: bg('2027-02-08', '08:00') })).ramadan, undefined);
  r = await SE.runSeasonal({ now: bg('2027-02-08', '10:30') }); assert.equal(r.ramadan.step, 'hello'); assert.equal(r.ramadan.audience, 3);
  assert.match(notice(F), /هبة/); assert.equal(notice(OFF), null, 'the customer who turned greetings off gets none');
  assert.equal((await SE.runSeasonal({ now: bg('2027-02-08', '10:40') })).ramadan, undefined, 'once');
  // اليوم الثاني: قبل الفطور بساعة
  assert.equal((await SE.runSeasonal({ now: bg('2027-02-09', '13:00') })).ramadan, undefined);
  r = await SE.runSeasonal({ now: bg('2027-02-09', '16:50') }); assert.equal(r.ramadan.step, 'before');
  assert.ok(!/\{/.test(notice(M)), notice(M)); assert.ok(!/مفتحين 24/.test(notice(M)));
  // بعد الأذان ما نكول «باقي على الفطور»
  assert.equal((await SE.runSeasonal({ now: bg('2027-02-10', '18:30') })).ramadan, undefined);
  set({ ramadan_mode: 'after' }); r = await SE.runSeasonal({ now: bg('2027-02-10', '19:20') }); assert.equal(r.ramadan.step, 'after');
  // بعد آخر يوم يوكف لوحده
  assert.equal((await SE.runSeasonal({ now: bg('2027-03-11', '19:20') })).ramadan, undefined);
});

test('Ramadan: evening reminders wait until after iftar', async () => {
  set({ send_hour: 17, last_auto_run: '' });
  assert.equal((await runAutomations({ now: bg('2027-02-13', '17:20') })).skipped, true);
  assert.equal((await runAutomations({ now: bg('2027-02-13', '18:40') })).skipped, false);
  assert.ok(P.nearbyList(db.getSettings(), 'm', bg('2027-02-13', '12:00').getTime()).every((t) => !/ريحة القهوة/.test(t)));
});

test('stopping Ramadan or changing its first day cancels the approval', () => {
  assert.equal(O.ramadanPatch(db.getSettings(), { ok: false }, '2027-02-10').ramadan_ok, false);
  const p = O.ramadanPatch(db.getSettings(), { from: '2027-02-09' }, '2027-02-01'); assert.equal(p.ramadan_ok, false); assert.equal(p.ramadan_from, '2027-02-09');
  set({ ramadan_ok: false });
});

test('an occasion is sent once, on its date, only after the owner approves it; changing the date asks again', async () => {
  const today = '2027-05-10'; const approve = (key, patch) => set({ occasions: O.applyOccasion(db.getSettings(), key, patch, today) });
  assert.equal((await SE.runSeasonal({ now: bg('2027-05-16', '11:00') })).occasion, undefined, 'not approved');
  assert.throws(() => approve('fitr', { date: '2026-01-01' }), /فات/);
  approve('adha', { date: '2027-05-16', ok: true }); approve('adha', { date: '2027-05-17' });
  assert.equal(db.getSettings().occasions.adha.ok, false, 'new date, new approval');
  approve('adha', { ok: true, texts_m: ['عيدك مبارك يا {name}'], texts_f: ['عيدچ مبارك يا {name}'] });
  assert.equal((await SE.runSeasonal({ now: bg('2027-05-16', '11:00') })).occasion, undefined);
  const r = await SE.runSeasonal({ now: bg('2027-05-17', '11:00') }); assert.equal(r.occasion.key, 'adha'); assert.equal(r.occasion.audience, 3);
  assert.equal(notice(F), 'عيدچ مبارك يا هبة'); assert.equal(notice(M), 'عيدك مبارك يا كرار');
  assert.equal((await SE.runSeasonal({ now: bg('2027-05-17', '12:00') })).occasion, undefined, 'once');
  const c = L.publicCard(L.getCardById(F.id)); assert.ok('season' in c); assert.equal(c.greetings, true);
});

test('women\'s day goes to women only; an occasion on a Friday does not cancel the Friday greeting, it comes three hours later', async () => {
  set({ occasions: O.applyOccasion(db.getSettings(), 'women', { date: '2027-06-11', ok: true }, '2027-06-01'), last_friday_run: '' });
  let r = await SE.runSeasonal({ now: bg('2027-06-11', '11:00') }); assert.equal(r.occasion.audience, 2); assert.equal(r.friday, undefined, 'not on top of each other');
  r = await SE.runSeasonal({ now: bg('2027-06-11', '14:10') }); assert.equal(r.friday.audience, 3); assert.equal(r.occasion, undefined);
  set({ occasions: O.applyOccasion(db.getSettings(), 'mawlid', { date: '2027-08-13', ok: true }, '2027-06-01') });
  r = await SE.runSeasonal({ now: bg('2027-08-13', '11:00') }); assert.ok(r.occasion); assert.equal(r.friday, undefined);
  assert.equal((await SE.runSeasonal({ now: bg('2027-08-13', '13:00') })).friday, undefined);
  r = await SE.runSeasonal({ now: bg('2027-08-13', '14:10') }); assert.equal(r.friday.audience, 3); assert.doesNotMatch(notice(M), /صباح/);
  assert.equal((await SE.runSeasonal({ now: bg('2027-08-13', '18:00') })).friday, undefined, 'once');
});

test('1 January 2027 was a Friday: both the New Year and the Friday greeting arrive', async () => {
  set({ occasions: O.applyOccasion(db.getSettings(), 'newyear', { date: '2027-01-01', ok: true }, '2026-12-28'), last_friday_run: '', last_greet_at: 0 });
  const got = []; for (let h = 9; h < 23; h++) for (const m of ['05', '35']) { const r = await SE.runSeasonal({ now: bg('2027-01-01', `${String(h).padStart(2, '0')}:${m}`) }); for (const k of ['occasion', 'friday']) if (r[k]) got.push(`${k}@${h}:${m}`); }
  assert.deepEqual(got, ['occasion@10:05', 'friday@13:05']);
});

test('the owner adds their own occasion, and must write the lines before approving', () => {
  const x = SE.addOccasion({ title: 'افتتاح الفرع الثاني', emoji: '🎊' });
  assert.throws(() => SE.saveOccasion(x.added, { date: P.ymdPlus(x.today, 3), ok: true }), /اكتبوا جملة/);
  const y = SE.saveOccasion(x.added, { date: P.ymdPlus(x.today, 3), texts_m: 'هلا {name}', texts_f: 'هلا {name}', ok: true });
  assert.equal(y.occasions.find((o) => o.key === x.added).approved, true);
  assert.ok(!SE.removeOccasion(x.added).occasions.some((o) => o.key === x.added));
});

test('exams: a prayer the evening before, encouragement during, congratulations after, for students only', async () => {
  set(O.examPatch(db.getSettings(), { from: '2027-01-17', to: '2027-02-02', every: 5, ok: true }, '2027-01-10')); set({ send_hour: 18, friday_enabled: false });
  assert.equal((await SE.runSeasonal({ now: bg('2027-01-15', '18:30') })).exam, undefined);
  let r = await SE.runSeasonal({ now: bg('2027-01-16', '18:30') }); assert.equal(r.exam.step, 'start'); assert.equal(r.exam.audience, 1); assert.match(notice(ST), /نور/);
  assert.equal((await SE.runSeasonal({ now: bg('2027-01-17', '18:30') })).exam, undefined);
  r = await SE.runSeasonal({ now: bg('2027-01-22', '18:30') }); assert.equal(r.exam.step, 'mid');
  r = await SE.runSeasonal({ now: bg('2027-02-03', '18:30') }); assert.equal(r.exam.step, 'end');
  assert.throws(() => O.examPatch(db.getSettings(), { from: '2027-03-10', to: '2027-03-01', ok: true }, '2027-01-10'), /بعد أول يوم/);
});

test('the owner is reminded about an occasion that waits for approval, and the test goes to the owner only', async () => {
  const sent = []; push.resetPushForTests((sub, data) => { sent.push(JSON.parse(data)); return Promise.resolve(); });
  push.saveStaffSubscription({ role: 'owner' }, { endpoint: 'https://push.example/owner', keys: { p256dh: 'x', auth: 'y' } });
  push.saveStaffSubscription({ role: 'cashier', staffId: 1 }, { endpoint: 'https://push.example/cashier', keys: { p256dh: 'x', auth: 'y' } });
  set({ last_owner_nudge: '', ramadan_ok: false, ramadan_from: '', occasions: {} });
  await SE.runSeasonal({ now: bg('2027-02-01', '13:00') }); // قبل رمضان المتوقع بأسبوع
  assert.equal(sent.length, 1); assert.match(sent[0].body, /رمضان/);
  const before = msgs('ramadan').length; const t = await SE.testSend({ kind: 'ramadan', key: 'before', gender: 'f' });
  assert.equal(t.devices, 1); assert.ok(!/\{|\[/.test(t.text), t.text); assert.equal(msgs('ramadan').length, before);
});

test('saved old lists are replaced by the new lines, while the owner\'s own words stay', async () => {
  const { RETIRED_LINES } = await import('../src/retired-lines.js'); const old = RETIRED_LINES.find((x) => /القعدة|الشاي ما صار/.test(x));
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-lines-')), 'a.db'); db.closeDb(); db.openDb(file);
  assert.ok(old); set({ winback_texts_m: [old, db.DEFAULT_SETTINGS.winback_texts_m[0]], winback_texts_f: ['كلام صاحب المحل', old] });
  db.closeDb(); db.openDb(file); const s = db.getSettings();
  assert.deepEqual(s.winback_texts_m, db.DEFAULT_SETTINGS.winback_texts_m); assert.deepEqual(s.winback_texts_f, ['كلام صاحب المحل']);
});
