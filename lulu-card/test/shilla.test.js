// شلّة لولو: الدعوة، السوالف الجاهزة، الكوب الكبير، التحدي، ونتلاقى بالمحل
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const { getDb, setSetting } = await setup(); const db = getDb();
const L = await import('../src/loyalty.js');
const G = await import('../src/kitchen.js');
const K = await import('../src/shared/kitchen.js');
const H = await import('../src/shared/shilla.js');
const { shilla: S } = await import('../src/shilla.js');
const { localParts } = await import('../src/time.js');
const { api } = await import('../src/routes/api.js');

const today = localParts().ymd; const week = K.weekStart(today);
const fresh = (c) => L.getCardById(c.id);
const card = (name, gender = 'm') => L.createCard(person({ name, gender }));
const group = (n, name = 'شلّة الاختبار') => { const l = Array.from({ length: n }, (_, i) => card(`صديق${i} حسن`, i % 2 ? 'f' : 'm')); const v = S.create(l[0], { name, emblem: 'luna' }); l.slice(1).forEach((c) => S.join(c, v.code)); return { l, code: v.code }; };
let seq = 0; const round = (c, score, stars, ymd = today, drink = 8) => db.prepare("INSERT INTO play_rounds (id_pub, card_id, drink, ymd, started_at, done_at, score, stars, result) VALUES (?,?,?,?,?,?,?,?,'{}')").run(`s${(seq += 1)}`, c.id, drink, ymd, `${ymd}T12:00:00.000Z`, `${ymd}T12:00:00.000Z`, score, stars);
const code = (fn) => { try { fn(); return 'ok'; } catch (e) { return e.code; } };
const buy = async (c) => L.addStamps(fresh(c), { force: true });
setSetting('points_values', { quiet: 0, streak: 0, welcome: 0, notify: 0, location: 0, birthday: 0, review: 0 }); setSetting('require_perms', false);

test('invite: create, preview, join by code, one group each, at most six', () => {
  const { l, code: inv } = group(3);
  const p = S.preview(inv.toLowerCase());
  assert.equal(p.name, 'شلّة الاختبار'); assert.equal(p.by, 'صديق0'); assert.equal(p.members.length, 3); assert.equal(p.full, false);
  assert.deepEqual(Object.keys(p.members[0]).sort(), ['char', 'gender', 'name', 'stage']); // بدون كنية ولا رقم
  assert.equal(S.preview('XXXXXX'), null); assert.equal(S.preview("' OR 1"), null);
  assert.equal(code(() => S.create(l[0], { name: 'ثانية' })), 'in_shilla');
  const other = group(2, 'غيرها'); assert.equal(code(() => S.join(l[1], other.code)), 'in_shilla');
  for (let i = 0; i < 3; i++) S.join(card(`زايد${i}`), inv);
  assert.equal(code(() => S.join(card('سابع'), inv)), 'full'); assert.equal(S.preview(inv).full, true);
  assert.equal(S.view(l[0]).members.length, 6);
});

test('names: no phone numbers or links, 2 to 24 letters', () => {
  assert.equal(H.cleanShillaName('  ربع   الجامعة '), 'ربع الجامعة'); assert.equal(H.cleanShillaName('07701234567'), null); assert.equal(H.cleanShillaName('ا'), null); assert.equal(H.cleanShillaName('123'), null);
  assert.equal(H.cleanShillaName('<b>هلا</b>').includes('<'), false); assert.ok([...H.cleanShillaName('ش'.repeat(60))].length <= 24);
});

test('friends see first name, character and score only', () => {
  const { l } = group(2); const v = S.view(l[0]); const text = JSON.stringify(v);
  for (const c of l) { const r = fresh(c); assert.ok(!text.includes(r.phone)); assert.ok(!text.includes(r.token)); assert.ok(!text.includes(r.code)); assert.ok(!text.includes(r.id)); assert.ok(!text.includes('حسن')); }
});

test('chat: ready phrases and stickers only, right wording for boy and girl', () => {
  const { l } = group(3); const [m, f] = l; const pub = S.view(m).members.find((x) => x.name === 'صديق1').id;
  const v = S.post(m, { kind: 'say', key: 'praise', to: pub }); assert.equal(v.msgs.at(-1).text, 'عاشت إيدچ يا صديق1 👏');
  assert.equal(S.view(f).msgs.at(-1).toMe, true); assert.equal(S.view(f).unread >= 1, true);
  assert.equal(S.post(f, { kind: 'say', key: 'crave' }).msgs.at(-1).text, 'مشتهية بوبل هسه 🧋'); assert.equal(S.post(m, { kind: 'say', key: 'crave' }).msgs.at(-1).text, 'مشتهي بوبل هسه 🧋');
  assert.equal(code(() => S.post(m, { kind: 'say', key: 'نص حر' })), 'bad_say'); assert.equal(code(() => S.post(m, { kind: 'text', key: 'هلا' })), 'bad_kind'); assert.equal(code(() => S.post(m, { kind: 'sticker', key: '../x' })), 'bad_sticker');
  S.post(m, { kind: 'sticker', key: 'luna-joy' }); const id = S.view(f).msgs.at(-1).id; S.heart(f, id); assert.equal(S.view(m).msgs.at(-1).hearts, 1); S.heart(f, id); assert.equal(S.view(m).msgs.at(-1).hearts, 0);
  S.seen(f); assert.equal(S.view(f).unread, 0);
  assert.equal(code(() => { for (let i = 0; i < 8; i++) S.post(m, { kind: 'sticker', key: 'luna-joy' }); }), 'slow');
  assert.equal(code(() => S.heart(card('غريب'), id)), 'no_shilla');
});

test('every phrase and sticker is complete', () => {
  for (const x of H.SAY) for (const from of ['m', 'f']) for (const to of [null, { name: 'سارة', gender: 'f' }, { name: 'علي', gender: 'm' }]) assert.doesNotMatch(H.sayText(x.k, { from, to }), /[[\]|{}]/, x.k);
  assert.equal(new Set(H.STICKERS.map((x) => x.k)).size, H.STICKERS.length); assert.ok(!JSON.stringify([H.SAY, H.STICKERS, H.NAME_IDEAS]).includes('شاي'));
});

test('big cup: play and visits fill it, everyone who took part gets points once', async () => {
  const { l } = group(3); const [a, b, c] = l; const goal = H.cupGoal(3); assert.equal(S.view(a).cup.goal, goal);
  round(a, 90, 3); await buy(a); assert.equal(S.view(a).cup.have, 3 + H.DROPS.visit);
  for (let i = 1; i < 7; i++) if (K.weekStart(today) <= today) round(b, 90, 3, today, 8); // نفس اليوم: أحسن جولة بس
  assert.equal(S.view(a).cup.have, 3 + 5 + 3);
  db.prepare("INSERT INTO shilla_duels (shilla_id, drink, a, b, a_score, b_score, winner, day, at, done_at) SELECT shilla_id, 8, ?, ?, 90, 80, ?, ?, ?, ? FROM shilla_members WHERE card_id = ?").run(a.id, b.id, a.id, today, new Date().toISOString(), new Date().toISOString(), a.id);
  for (let i = 0; i < 5; i++) db.prepare("INSERT INTO shilla_duels (shilla_id, drink, a, b, a_score, b_score, winner, day, at, done_at) SELECT shilla_id, 8, ?, ?, 90, 80, ?, ?, ?, ? FROM shilla_members WHERE card_id = ?").run(a.id, b.id, a.id, today, new Date().toISOString(), new Date().toISOString(), a.id);
  S.onRound(b.id, { drink: 1, score: 50 }); const v = S.view(a); assert.equal(v.cup.full, true); assert.equal(v.msgs.at(-1).key, 'cupfull');
  const of = (x) => db.prepare("SELECT points, taken_at FROM shilla_points WHERE card_id = ? AND key LIKE 'cup:%'").all(x.id);
  assert.deepEqual(of(a).map((x) => x.points), [10]); assert.deepEqual(of(b).map((x) => x.points), [10]); assert.equal(of(c).length, 0); // ما شارك
  S.onRound(b.id, { drink: 1, score: 50 }); assert.equal(of(a).length, 1); assert.equal(of(a)[0].taken_at, null);
  assert.equal(G.kitchen.state(fresh(b)).pending.points >= 10, true); // تبين ويا نقاط اللعب المعلقة
  const before = fresh(b).points; const r = await buy(b); assert.ok(r); assert.equal(fresh(b).points, before + 10); assert.ok(of(b)[0].taken_at);
});

test('meeting at the shop: the third friend to buy today pays all three', async () => {
  const { l } = group(4); await buy(l[0]); await buy(l[1]); assert.equal(fresh(l[0]).points, 0); assert.equal(S.view(l[0]).meet.here, 2);
  await buy(l[2]); await new Promise((r) => { setTimeout(r, 30); });
  assert.deepEqual(l.map((c) => fresh(c).points), [10, 10, 10, 0]);
  await buy(l[2]); assert.equal(fresh(l[2]).points, 10); await buy(l[3]); assert.equal(fresh(l[3]).points, 10); assert.equal(fresh(l[0]).points, 10); // الرابع ياخذ، والباقي ما تتكرر
  assert.ok(db.prepare("SELECT staff FROM events WHERE card_id = ? AND type = 'points'").all(l[0].id).length >= 1);
});

test('group points stay inside the monthly cap', async () => {
  const { l } = group(3); db.prepare('INSERT INTO play_points (card_id, ymd, points, until, taken_at) VALUES (?,?,?,?,?)').run(l[0].id, `${today.slice(0, 7)}-01`, 95, today, 'x');
  for (const c of l) await buy(c); await new Promise((r) => { setTimeout(r, 30); });
  assert.equal(fresh(l[0]).points, 5); assert.equal(fresh(l[1]).points, 10);
  assert.equal(G.kitchen.state(fresh(l[0])).month.used, 100);
});

test('challenge: opens the drink, both play once, winner is right', () => {
  const { l } = group(2); const [a, b] = l; const pub = S.view(a).members.find((x) => !x.me).id; const drink = S.view(a).drinks[0];
  assert.equal(code(() => S.duel(a, { to: pub, drink: 9999 })), 'locked'); assert.equal(code(() => S.duel(a, { to: S.view(a).me, drink })), 'self');
  const v = S.duel(a, { to: pub, drink }); assert.equal(v.duels.length, 1); assert.equal(v.duels[0].turn, true); assert.equal(code(() => S.duel(b, { to: S.view(a).me, drink })), 'duel_open');
  const duel = v.duelId; assert.deepEqual(G.kitchen.state(fresh(b)).duels.map((x) => [x.id, x.drink, x.name, x.score]), [[duel, drink, 'صديق0', null]]);
  assert.equal(S.onRound(a.id, { drink, score: 12 }), null); assert.equal(S.view(a).duels[0].turn, true); // جولة عادية بنفس المشروب ما تحرق التحدي
  const r1 = S.onRound(a.id, { drink, score: 77, duel }); assert.deepEqual([r1.mine, r1.theirs], [77, null]); assert.equal(S.view(a).duels[0].turn, false);
  S.onRound(a.id, { drink, score: 99, duel }); assert.equal(S.view(a).duels[0].a.score, 77); // أول نتيجة بس
  const r2 = S.onRound(b.id, { drink, score: 88, duel }); assert.deepEqual([r2.mine, r2.theirs], [88, 77]);
  const end = S.view(b).msgs.at(-1); assert.equal(end.kind, 'duelend'); assert.equal(end.duel.b.win, true); assert.equal(S.view(b).duels.length, 0);
  assert.equal(S.view(b).cup.have, H.DROPS.duelWin + H.DROPS.duel);
});

// الغلط اللي طلع بتسجيل صاحب المحل: «دورك، العب» يفتح «خلصت محاولات اليوم»
test('a challenge has its own turn: no tries needed, no try used, no points, and it survives leaving', () => {
  const { l } = group(3); const [a, b, c] = l; const pub = (x) => S.view(a).members.find((y) => y.name === x).id; const drink = S.view(a).drinks[0];
  const perfect = (d) => ({ picks: K.pickSteps(d).length, wrong: 0, amounts: K.amountSteps(d).map(() => 1), moves: K.moveSteps(d).length });
  const back = (id) => db.prepare('UPDATE play_rounds SET started_at = ? WHERE id_pub = ?').run(new Date(Date.now() - 40000).toISOString(), id);
  const end = (x, r) => { back(r.round); return G.finishRound(fresh(x), { round: r.round, ms: 14000, log: perfect(K.drinkById(r.drink)) }); };
  const d1 = S.duel(a, { to: pub('صديق1'), drink }).duelId; const d2 = S.duel(a, { to: pub('صديق2'), drink }).duelId; // تحديين بنفس المشروب
  for (let i = 0; i < 3; i++) end(a, G.startRound(fresh(a), drink)); const before = G.kitchenState(fresh(a)); assert.equal(before.tries.left, 0); assert.equal(before.duels.length, 2);
  assert.equal(code(() => G.startRound(fresh(a), drink)), 'no_tries'); assert.equal(code(() => G.startRound(fresh(a), drink, { duel: 999999 })), 'duel_gone');
  G.startRound(fresh(a), null, { duel: d2 }); // انقطعت بالنص
  const r = G.startRound(fresh(a), null, { duel: d2 }); assert.equal(r.drink, drink); assert.equal(r.duel.name, 'صديق2'); const res = end(a, r);
  assert.equal(res.challenge, true); assert.equal(res.gained, 0); assert.equal(res.duel.name, 'صديق2'); assert.deepEqual(res.state.duels.map((x) => x.id), [d1]); // الثاني بقى
  assert.equal(res.state.pending.points, before.pending.points); assert.deepEqual(res.state.tries, before.tries); assert.deepEqual(res.state.week.me, before.week.me);
  assert.equal(code(() => G.startRound(fresh(a), null, { duel: d2 })), 'duel_gone');
  const lock = K.DRINKS.find((x) => !G.kitchenState(fresh(c)).drinks.find((y) => y.id === x.id).open); // مشروب مقفول عند صديقه: ينفتح للتحدي بس
  db.prepare('UPDATE shilla_duels SET drink = ? WHERE id = ?').run(lock.id, d2); assert.equal(code(() => G.startRound(fresh(c), lock.id)), 'locked'); assert.equal(G.startRound(fresh(c), null, { duel: d2 }).drink, lock.id); assert.equal(G.kitchenState(fresh(c)).tries.left, 3);
});

test('meet invite, leaving, removing, renaming, muting and reporting', () => {
  const { l, code: inv } = group(3); const [a, b, c] = l; const pub = (x) => S.view(a).members.find((y) => y.name === x).id;
  S.post(a, { kind: 'meet', key: 'today8' }); const id = S.view(b).msgs.at(-1).id; S.rsvp(b, id, true); assert.deepEqual(S.view(a).msgs.at(-1).meet.yes, ['صديق0', 'صديق1']); S.rsvp(b, id, false); assert.equal(S.view(b).msgs.at(-1).meet.my, 'no');
  assert.equal(code(() => S.edit(b, { name: 'اسم ثاني' })), 'not_owner'); assert.equal(S.edit(a, { name: 'اسم جديد', emblem: 'star' }).name, 'اسم جديد'); assert.equal(code(() => S.edit(a, { name: '9' })), 'bad_name');
  assert.equal(S.mute(b, true).muted, true); assert.equal(code(() => S.report(b, { reason: 'zz' })), 'bad_reason'); S.report(b, { reason: 'annoy', about: pub('صديق2') });
  const ad = S.admin(); assert.equal(ad.reports.length, 1); assert.equal(ad.reports[0].about, 'صديق2 حسن'); S.adminReportDone(ad.reports[0].id); assert.equal(S.admin().reports.length, 0);
  S.remove(a, pub('صديق2')); assert.equal(S.view(c).joined, false); assert.equal(code(() => S.join(c, inv)), 'bad_code'); // المحذوف ما يرجع بنفس الرمز
  S.leave(a); assert.equal(S.view(b).owner, true); S.leave(b); assert.equal(S.view(b).joined, false);
});

test('owner can delete a group and switch the feature off; deleting an account leaves the group', () => {
  const { l } = group(2, 'للحذف'); const id = S.admin().shillas.find((x) => x.name === 'للحذف').id; assert.equal(S.adminDelete(id), true); assert.equal(S.view(l[0]).joined, false); assert.equal(S.adminDelete(id), false);
  const g2 = group(2, 'حساب'); L.deleteCard(fresh(g2.l[0])); assert.equal(S.view(g2.l[1]).members.length, 1); assert.equal(S.view(g2.l[1]).owner, true);
  setSetting('shilla_enabled', false); assert.equal(S.view(g2.l[1]).enabled, false); assert.equal(code(() => S.create(l[0], { name: 'هلا بيكم' })), 'shilla_off'); assert.equal(L.publicCard(fresh(l[0])).shilla.enabled, false); setSetting('shilla_enabled', true);
  assert.ok(api);
});

test('quick replies fit the last message, and the card shows the newest unread line', () => {
  const { l } = group(3, 'ردود سريعة'); const [a, b] = l;
  // كل مفتاح بالردود السريعة موجود فعلاً، وبصيغة صاحبه
  for (const s of H.SAY) for (const from of ['m', 'f']) {
    const q = H.quickReplies({ kind: 'say', key: s.k, from: { id: 'x', name: 'زينب', gender: 'f' } }, { from }); assert.equal(q.length, 3, s.k);
    for (const x of q) { assert.ok(x.text && !/[[\]|{}]/.test(x.text), `${s.k}: ${x.text}`); assert.ok(x.sticker ? H.stickerByKey(x.sticker) : H.sayByKey(x.say)); assert.ok(x.sticker || !x.to || H.sayByKey(x.say).one); }
  }
  for (const x of [null, { kind: 'sys', key: 'made' }, { kind: 'sys', key: 'joined' }, { kind: 'sys', key: 'cupfull' }, { kind: 'sys', key: 'met' }, { kind: 'sys', key: 'renamed' }, { kind: 'sticker', key: 'luna-joy' }, { kind: 'duelend' }]) assert.equal(H.quickReplies(x).length, 3);
  for (const x of [{ kind: 'sys', key: 'left' }, { kind: 'sys', key: 'joined', mine: true }]) assert.equal(H.quickReplies(x)[0].say, 'morning'); // خبر ما يستاهل «هههه»
  assert.deepEqual(H.quickReplies({ kind: 'say', key: 'praise', mine: true }), []); assert.deepEqual(H.quickReplies({ kind: 'meet', key: 'now' }), []);
  // آخر سالفة تبين بالصفحة الرئيسية لحد ما تنفتح الشلّة
  assert.equal(S.brief(a).last, null); S.post(b, { kind: 'say', key: 'way' });
  const last = S.brief(a).last; assert.equal(last.text, H.sayText('way')); assert.ok(last.name); assert.equal(S.brief(b).last, null);
  S.post(b, { kind: 'sticker', key: 'bunduq-run' }); assert.equal(S.brief(a).last.text, 'ملصق «جاييكم!»'); S.post(b, { kind: 'meet', key: 'today8' }); assert.match(S.brief(a).last.text, /اليوم الساعة 8/);
  S.seen(a); assert.equal(S.brief(a).last, null);
});

test('السوالف ما ترمش: الرسالة الجديدة بس تدخل بحركة، والقديمة تبقى ثابتة من تتحدث القائمة', async () => {
  const { readFileSync } = await import('node:fs'); const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const css = read('../public/css/shilla.css'), js = read('../public/js/shilla.js');
  assert.doesNotMatch(/^\.ms\{[^}]*\}/m.exec(css)[0], /animation/); assert.match(css, /\.ms\.in\{animation:msin/);
  assert.match(js, /x\.id > drawn \? ' in' : ''/);
});
