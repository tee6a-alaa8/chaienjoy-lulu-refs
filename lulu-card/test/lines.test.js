// جمل الإشعارات: عدد أكبر، بصيغة الولد والبنت، وما تتكرر على نفس الزبون قبل ما تخلص القائمة. وأدعية الامتحانات.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setup, person } from './helpers.js';

const db = await setup();
const T = await import('../src/shared/lines.js');
const M = await import('../src/shared/messages.js');
const O = await import('../src/shared/occasions.js');
const P = await import('../src/shared/program.js');
const L = await import('../src/loyalty.js');
const { runAutomations } = await import('../src/automations.js');
const SE = await import('../src/occasions.js');
const { PAST_DEFAULTS, RETIRED_LINES } = await import('../src/retired-lines.js');
const exec = (sql, ...a) => db.getDb().prepare(sql).run(...a);
const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();
const bg = (ymd, hm) => new Date(`${ymd}T${hm}:00+03:00`);
const LISTS = Object.keys(T).filter((k) => /_M$/.test(k));

test('every list has a boy and a girl version, no repeats, and clean wording', () => {
  assert.ok(LISTS.length >= 18);
  for (const k of LISTS) {
    const m = T[k]; const f = T[k.replace(/_M$/, '_F')];
    assert.equal(m.length, f.length, k); assert.equal(new Set(m).size, m.length, k); assert.equal(new Set(f).size, f.length, k); assert.ok(m.length <= 40, k);
    m.forEach((t, i) => {
      assert.doesNotMatch(t, /چ(?!ان|ي|ا|ر)|انتِ|أنتِ|تعالي|\bمري\b/, `${k}[${i}] ولد: ${t}`);
      assert.doesNotMatch(f[i], /(?:^|\s)(?:انت|أنت|تعال|مر|خذ|شوف)(?=\s)|(?:إل|وي|بي|عن|من|ل)ك(?=[\s،.!؟]|$)/, `${k}[${i}] بنت: ${f[i]}`);
      for (const x of [t, f[i]]) assert.doesNotMatch(x, /شاي|مفتوحين|🍵|🫖|茶|[[\]|]|\s{2}|undefined/, x);
    });
  }
});

test('the lists are much wider than before', () => {
  assert.ok(T.STAMP_PRAISE_M.length * T.STAMP_OPEN_M.length >= 150);
  for (const [k, n] of [['WINBACK_TEXTS_M', 30], ['NUDGE_TEXTS_M', 30], ['NEARBY_M', 30], ['PRIDE_TEXTS_M', 25], ['BIRTHDAY_TEXTS_M', 20], ['EXAM_MID_M', 35], ['EXAM_DUAS_M', 30], ['EXAM_START_M', 12], ['EXAM_END_M', 10]]) assert.ok(T[k].length >= n, k);
});

test('a customer goes through the whole list before a line comes back', async () => {
  for (const [list, id] of [[T.WINBACK_TEXTS_F, 'a'], [T.EXAM_MID_M, 'b'], [T.STAMP_PRAISE_M, 'c']]) {
    const seen = Array.from({ length: list.length }, (_, n) => T.turnPhrase(list, id, n)); assert.equal(new Set(seen).size, list.length);
    assert.equal(T.turnPhrase(list, id, list.length), seen[0]);
  }
  // بالسيرفر: 6 غيبات = 6 جمل مختلفة
  const c = L.createCard(person({ name: 'غدير' })); const got = [];
  for (let i = 0; i < 6; i++) {
    exec('UPDATE cards SET last_visit_at = ?, created_at = ? WHERE id = ?', daysAgo(20), daysAgo(90), c.id);
    exec('UPDATE card_messages SET at = ? WHERE card_id = ?', daysAgo(60), c.id);
    await runAutomations({ force: true }); got.push(L.getCardById(c.id).offer_text);
  }
  assert.equal(new Set(got).size, 6, got.join('\n'));
  // كل زيارة كلمة جديدة حتى بنفس عدد الأختام
  const stamps = Array.from({ length: 31 }, (_, turn) => M.stampMessage({ name: 'علي', gender: 'm', id: c.id, turn, left: 5, reward: 'كوب مجاني' })); assert.equal(new Set(stamps).size, 31);
});

test('exam messages: a caring line with the name, always with a prayer, short enough for a phone', () => {
  const s = db.getSettings();
  for (const gender of ['m', 'f']) for (const step of ['start', 'mid', 'end']) for (let n = 0; n < 80; n++) {
    const t = P.renderText(O.examMessage(s, step, { id: 'x1', gender }, n), { name: 'نور', gender });
    assert.match(t, /نور/); assert.match(t, /🤲$/); assert.match(t, /الله|رب|توفيق|الله/); assert.ok(t.length <= 150, `${t.length}: ${t}`); assert.doesNotMatch(t, /[{}[\]|]/);
  }
  const all = new Set(Array.from({ length: 36 * 31 }, (_, n) => O.examMessage(s, 'mid', { id: 'x1', gender: 'f' }, n))); assert.equal(all.size, 36 * 31); // كلمة × دعاء
});

test('students get a different exam message each time, nobody else does, and nothing without approval', async () => {
  const st = L.createCard(person({ name: 'سارة' })); L.setExtras(st, { occupation: 'student' }); L.createCard(person({ name: 'موظف', gender: 'm' }));
  db.setSetting('friday_enabled', false); db.setSetting('send_hour', 18);
  assert.equal((await SE.runSeasonal({ now: bg('2027-01-16', '18:30') })).exam, undefined);
  for (const [k, v] of Object.entries(O.examPatch(db.getSettings(), { from: '2027-01-17', to: '2027-02-10', every: 2, ok: true }, '2027-01-10'))) db.setSetting(k, v);
  const got = [];
  for (let d = '2027-01-16'; d <= '2027-02-11'; d = P.ymdPlus(d, 1)) {
    const r = await SE.runSeasonal({ now: bg(d, '18:30') }); if (!r.exam) continue;
    assert.equal(r.exam.audience, 1); got.push(L.getCardById(st.id).notice_text);
  }
  assert.equal(got.length, 14); assert.equal(new Set(got).size, 14, got.join('\n'));
  db.setSetting('exam_ok', false); db.setSetting('friday_enabled', true);
});

test('the owner can write their own exam lines and prayers', () => {
  const patch = O.examPatch(db.getSettings(), { mid_f: ['شدي حيلچ يا {name}', '  '], duas_f: 'ربي يوفقچ\n\n' }, '2027-01-10');
  assert.deepEqual(patch.exam_mid_f, ['شدي حيلچ يا {name}']); assert.deepEqual(patch.exam_duas_f, ['ربي يوفقچ']); assert.equal(patch.exam_mid_m, undefined);
  assert.equal(O.examMessage({ ...db.getSettings(), ...patch }, 'mid', { id: 'z', gender: 'f' }, 3), 'شدي حيلچ يا {name}. ربي يوفقچ 🤲');
  const a = O.seasonsAdmin(db.getSettings(), '2027-01-10').exam.texts; assert.deepEqual(Object.keys(a), ['start', 'mid', 'duas', 'end', 'end_duas']); assert.equal(a.duas.f.length, T.EXAM_DUAS_F.length);
});

test('saved copies of our old lists move to the new lines; the owner\'s own or shortened list stays', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lulu-new-')), 'a.db'); db.closeDb(); db.openDb(file);
  const oldPride = T.PRIDE_TEXTS_M.slice(0, 10); assert.ok(PAST_DEFAULTS.has(db.listPrint('pride_texts_m', oldPride))); // القائمة القديمة كلها بعدها موجودة بالجديدة
  const oldNudge = T.NUDGE_TEXTS_M.slice(0, 10); assert.ok(PAST_DEFAULTS.has(db.listPrint('nudge_texts_m', oldNudge)));
  const trimmed = T.NUDGE_TEXTS_F.slice(0, 7); const retired = RETIRED_LINES.find((x) => /القعدة/.test(x));
  db.setSetting('pride_texts_m', oldPride); db.setSetting('nudge_texts_m', oldNudge); db.setSetting('nudge_texts_f', trimmed);
  db.setSetting('winback_texts_f', [retired, T.WINBACK_TEXTS_F[0]]); db.setSetting('birthday_texts_f', ['كلامي {name}', retired]);
  for (let i = 0; i < 2; i++) { // ثاني تشغيل ما يغيّر شي
    db.closeDb(); db.openDb(file); const s = db.getSettings();
    assert.deepEqual(s.pride_texts_m, T.PRIDE_TEXTS_M); assert.deepEqual(s.nudge_texts_m, T.NUDGE_TEXTS_M); assert.deepEqual(s.winback_texts_f, T.WINBACK_TEXTS_F);
    assert.deepEqual(s.nudge_texts_f, trimmed); assert.deepEqual(s.birthday_texts_f, ['كلامي {name}']);
  }
});
