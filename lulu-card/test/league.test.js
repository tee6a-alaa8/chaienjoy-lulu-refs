// دوري لولو: النجوم، المجموعات، السبت، الجوائز ويا الشراء، السقف، زبون الشهر، وختم البداية
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { setup, person } from './helpers.js';

const { getDb, setSetting, getSettings } = await setup(); const db = getDb();
const L = await import('../src/loyalty.js');
const R = await import('../src/shared/league.js');
const K = await import('../src/shared/kitchen.js');
const G = await import('../src/kitchen.js');
const { league, ensureLeagueStart } = await import('../src/league.js');
const { ymdPlus } = await import('../src/shared/program.js');
const { localParts } = await import('../src/time.js');

// الاثنين 11/1/2027 الساعة 1 الظهر بغداد: الأسبوع بدأ السبت 9/1
mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-11T13:00:00+03:00') });
const at = (s) => mock.timers.setTime(Date.parse(`${s}:00+03:00`));
const fresh = (c) => L.getCardById(c.id); const card = (name, gender = 'm') => L.createCard(person({ name, gender }));
const buy = (c, count = 1) => L.addStamps(fresh(c), { count, force: true });
const code = async (fn) => { try { await fn(); return 'ok'; } catch (e) { return e.code; } };
let seq = 0; const round = (c, stars, ymd = localParts().ymd, ms = 20000, score = 60) => db.prepare("INSERT INTO play_rounds (id_pub, card_id, drink, ymd, started_at, done_at, score, stars, ms, result) VALUES (?,?,8,?,?,?,?,?,?,'{}')").run(`l${seq++}`, c.id, ymd, `${ymd}T09:00:00.000Z`, `${ymd}T09:01:00.000Z`, score, stars, ms);
const wipe = () => { for (const t of ['league_groups', 'league_members', 'league_results', 'league_months', 'prizes', 'start_stamps', 'events', 'play_rounds', 'cards', 'card_messages', 'messages', 'push_subs', 'gift_cups', 'play_champions']) db.exec(`DELETE FROM ${t}`); setSetting('league_from', '2027-01-09'); setSetting('league_once', ''); setSetting('quiet_from', 14); setSetting('quiet_to', 17); };
const msgs = (c, kind = 'league') => db.prepare('SELECT m.body FROM card_messages x JOIN messages m ON m.id = x.message_id WHERE x.card_id = ? AND x.kind = ? ORDER BY m.id').all(c.id, kind).map((r) => r.body);

test('stars: visit 10, up to three cups a day, best round of the day, quiet hours double, corrections taken back', () => {
  const g = { quietDouble: true, quiet: { from: 14, to: 17 } }; const s = (n, hour = 20, ymd = 'd1', id = 'a') => ({ card_id: id, ymd, hour, n, at: `${ymd}${hour}` });
  const of = (st, ro = []) => R.starsOf(st, ro, g).get('a')?.stars || 0;
  assert.equal(of([s(1)]), 20); assert.equal(of([s(3)]), 40); assert.equal(of([s(10)]), 40); assert.equal(of([s(1), s(1)]), 30);
  assert.equal(of([s(1, 15)]), 40); assert.equal(of([s(2, 14)]), 60); assert.equal(of([s(1, 17)]), 20); // الـ 5 برّة الساعات
  assert.equal(of([s(1), s(-1)]), 0); assert.equal(of([s(2, 15), s(-1, 20)]), 40);
  assert.equal(of([s(1), s(1, 20, 'd2')], [{ card_id: 'a', ymd: 'd1', stars: 3, at: 'x' }, { card_id: 'a', ymd: 'd2', stars: 2, at: 'y' }]), 45);
  assert.ok(!R.inQuiet({ from: 22, to: 2 }, 12) && R.inQuiet({ from: 22, to: 2 }, 1) && R.inQuiet({ from: 22, to: 2 }, 23));
});

test('fair in small groups: who goes up, who goes down, how many prizes', () => {
  assert.deepEqual([1, 4, 8, 20].map((n) => R.upCount(n, 0)), [1, 1, 2, 5]); assert.equal(R.upCount(20, 2), 0); assert.equal(R.downCount(9, 1), 0); assert.equal(R.downCount(20, 1), 3); assert.equal(R.downCount(20, 0), 0);
  assert.deepEqual([2, 3, 6, 9].map(R.prizeCount), [0, 1, 2, 3]);
  const g = R.leagueSettings({}); assert.deepEqual(R.prizeOf(1, 20, g), { kind: 'addon', amount: 1 }); assert.deepEqual(R.prizeOf(2, 20, g), { kind: 'points', amount: 20 }); assert.equal(R.prizeOf(4, 20, g), null); assert.equal(R.prizeOf(1, 20, g, false), null);
  assert.equal(R.prizeCost({ kind: 'points', amount: 20 }, g), 32); assert.equal(R.groupCost(g), 300 + 32 + 16);
});

test('one clear next step, and it is always possible', () => {
  const t = (o) => R.nextStep(o).text;
  assert.match(t({ need: 2, roundLeft: 3 }), /جولة/); assert.match(t({ need: 4, roundLeft: 3 }), /كوب واحد من المحل/); assert.match(t({ need: 35, double: true, quiet: { from: 14, to: 17 }, hour: 12 }), /دبل/);
  assert.match(t({ need: 35, double: true, quiet: { from: 14, to: 17 }, hour: 18 }), /زيارتين/); assert.match(t({ need: 8, visited: true, cupsLeft: 1 }), /كوب ثاني/); assert.match(t({ need: 15, visited: true, cupsLeft: 1 }), /باچر/);
  assert.doesNotMatch(t({ need: 15, visited: true, cupsLeft: 0, lastDay: true }), /باچر/);
});

test('every text is complete for boys and girls', () => {
  for (const [k, l] of Object.entries(R.PUSH)) for (let turn = 0; turn < l.length; turn++) for (const gender of ['m', 'f']) for (const whoGender of ['m', 'f']) {
    const t = R.pushText(k, { name: 'سارة', who: 'علي', pos: 'الثاني', gap: '3 نجوم', step: 'كوب واحد من المحل يكفي', level: 'الفضي', prize: 'x' }, { gender, turn, whoGender });
    assert.doesNotMatch(t, /[[\]{}|]|undefined/, `${k} ${turn}`); assert.ok(t.length < 130, t); if (gender === 'f') assert.doesNotMatch(t, /سبقك|گدامك|مكانك|إلك(?!چ)/, t);
  }
  assert.match(R.pushText('passed', { who: 'نور', gap: '3 نجوم', step: 'x', name: 'علي' }, { gender: 'm', whoGender: 'f' }), /نور سبقتك/); assert.match(R.pushText('passed', { who: 'علي', gap: '3 نجوم', step: 'x', name: 'نور' }, { gender: 'f', whoGender: 'm' }), /علي سبقچ/);
});

test('joins with the first star, sees names and characters only, staff stay out', async () => {
  wipe(); const [a, b, s] = [card('علي حسن'), card('سارة كريم', 'f'), card('علاء موظف')]; db.prepare('UPDATE cards SET is_staff = 1 WHERE id = ?').run(s.id);
  assert.equal(league.brief(fresh(a)).in, false);
  await buy(a); await buy(b, 2); await buy(s, 3);
  const v = league.view(fresh(a)); assert.equal(v.in, true); assert.equal(v.n, 2); assert.equal(v.me.pos, 2); assert.equal(v.me.stars, 20); assert.equal(v.next.name, 'سارة'); assert.equal(v.next.need, 11);
  const text = JSON.stringify(v); for (const c of [a, b]) { const r = fresh(c); for (const x of [r.phone, r.token, r.code, r.id, 'كريم', 'حسن']) assert.ok(!text.includes(x), x); }
  assert.equal(league.brief(fresh(s)), null);
  league.prefs(fresh(b), { hide: true }); assert.equal(league.view(fresh(a)).top[0].name, 'ضيف لولو'); assert.equal(league.view(fresh(a)).top[0].char, null);
  league.prefs(fresh(b), { hide: false, nick: 'matcha' }); assert.equal(league.view(fresh(a)).top[0].name, 'ملكة الماتشا'); league.prefs(fresh(b), { nick: 'كلام حر' }); assert.equal(fresh(b).league_nick, null);
});

test('groups hold twenty, and the last places are never shown', async () => {
  wipe(); const l = Array.from({ length: 23 }, (_, i) => card(`زبون${i}`)); for (const [i, c] of l.entries()) await buy(c, 1 + ((22 - i) % 3));
  const groups = db.prepare('SELECT grp, COUNT(*) n FROM league_members GROUP BY grp').all(); assert.deepEqual(groups.map((g) => g.n).sort((a, b) => b - a), [20, 3]);
  const first = groups.find((g) => g.n === 20).grp; const ids = db.prepare('SELECT card_id FROM league_members WHERE grp = ?').all(first).map((r) => r.card_id);
  const rows = league.standings('2027-01-09', first); const mid = L.getCardById(rows[10].cardId); const v = league.view(mid); assert.deepEqual(v.near.map((x) => x.pos), [9, 10, 11, 12, 13]); assert.equal(ids.length, 20);
  const last = L.getCardById(rows[19].cardId); const w = league.view(last); assert.ok(w.near.every((x) => x.pos <= 20)); assert.equal(w.near.at(-1).me, true); const almost = league.view(L.getCardById(rows[18].cardId)); assert.ok(almost.near.every((x) => x.pos <= 19));
});

test('passing someone tells them once a day, in the right wording, never at night, and they can mute it', async () => {
  wipe(); const [a, b] = [card('علي'), card('نور', 'f')]; await buy(a); await buy(b, 2);
  assert.equal(msgs(a).length, 1); assert.match(msgs(a)[0], /نور/); assert.match(msgs(a)[0], /سبقتك|أخذت مكانك|صارت گدامك/);
  const r = await buy(a, 2); assert.equal(r.card.id, a.id); assert.equal(msgs(b).length, 1); await buy(b, 1); await buy(a, 1); assert.equal(msgs(a).length, 1);
  assert.ok(db.prepare("SELECT m.body FROM messages m JOIN card_messages x ON x.message_id = m.id WHERE x.card_id = ? AND x.kind = 'stamp' ORDER BY m.id DESC").all(b.id).some((x) => /دوري لولو|المركز/.test(x.body)));
  wipe(); at('2027-01-11T22:30'); const [c, d, e] = [card('حسن'), card('عمار'), card('ليث')]; await buy(c); await buy(d, 2); assert.equal(msgs(c).length, 0);
  at('2027-01-12T13:00'); league.prefs(fresh(d), { mute: true }); await buy(e, 1); await buy(e, 1); await buy(e, 1); assert.equal(msgs(d).length, 0); at('2027-01-11T13:00');
});

async function weekWith(n, cups = (i) => (i === 0 ? 3 : i === 1 ? 2 : 1)) { const l = Array.from({ length: n }, (_, i) => card(`لاعب${i} علي`, i % 2 ? 'f' : 'm')); for (const [i, c] of l.entries()) await buy(c, cups(i)); return l; }

test('Saturday: results, moves and prizes, once; the message goes at 10', async () => {
  wipe(); at('2027-01-11T13:00'); const l = await weekWith(9); at('2027-01-16T09:30'); league.timed();
  assert.equal(db.prepare('SELECT COUNT(*) n FROM league_results').get().n, 9); assert.equal(msgs(l[0]).filter((x) => /مبروك|تصفگلك/.test(x)).length, 0);
  at('2027-01-16T10:05'); league.timed(); league.timed(); assert.equal(msgs(l[0]).filter((x) => /الأول/.test(x)).length, 1); assert.match(msgs(l[0]).at(-1), /إضافة مجانية ويا مشروبك/); assert.ok(msgs(l[1]).some((x) => /20 نقطة/.test(x)));
  const p = league.activePrizes(l[0].id); assert.equal(p.length, 1); assert.equal(p[0].kind, 'addon'); assert.equal(p[0].until, '2027-01-22');
  const b = league.brief(fresh(l[0])); assert.equal(b.result.pos, 1); assert.equal(b.result.move, 1); assert.equal(b.result.next.key, 'silver'); assert.equal(b.in, false); assert.equal(b.level.key, 'silver');
  league.seen(fresh(l[0])); assert.equal(league.brief(fresh(l[0])).result, null); await buy(l[0]); assert.equal(league.view(fresh(l[0])).level.key, 'silver'); await buy(l[8]); assert.equal(league.view(fresh(l[8])).level.key, 'bronze');
});

test('a prize is handed over only with a purchase, once; points land with the next purchase', async () => {
  wipe(); at('2027-01-11T13:00'); const l = await weekWith(9); at('2027-01-16T12:00'); league.settle();
  const [a, b] = l; const id = league.activePrizes(a.id)[0].id; assert.equal(await code(() => L.usePrize(fresh(a), id, { staff: 'cashier' })), 'buy_first');
  await buy(a); const act = (orderNo) => L.withActor({ id: 0, orderNo, strict: true }, () => L.usePrize(fresh(a), id, { staff: 'cashier' })); assert.equal(await code(() => act('')), 'order_required'); assert.equal(await code(() => act('551')), 'ok'); assert.equal(await code(() => act('552')), 'no_prize');
  const row = db.prepare('SELECT * FROM prizes WHERE id = ?').get(id); assert.equal(row.cups, 1); assert.equal(row.order_no, '551');
  const before = fresh(b).total_points; await buy(b); assert.equal(fresh(b).total_points - before, 20); await buy(b); assert.equal(fresh(b).total_points - before, 20);
  at('2027-01-23T12:00'); assert.equal(league.activePrizes(l[2].id).length, 0); const t = fresh(l[2]).total_points; await buy(l[2]); assert.equal(fresh(l[2]).total_points, t);
});

test('the monthly cap stops new prizes, but a promised prize is never taken back', async () => {
  wipe(); at('2027-01-11T13:00'); setSetting('prize_cap', 400); const l = await weekWith(23);
  assert.deepEqual(db.prepare('SELECT prizes FROM league_groups ORDER BY grp').all().map((x) => x.prizes), [1, 0]); setSetting('prize_cap', 0);
  at('2027-01-16T12:00'); league.settle(); assert.equal(db.prepare('SELECT COUNT(*) n FROM prizes').get().n, 3); const a = league.admin(); assert.equal(a.budget.cap, 0); assert.equal(a.budget.spent, 348); setSetting('prize_cap', 25000);
  await buy(l[0]); await L.usePrize(fresh(l[0]), league.activePrizes(l[0].id)[0].id, { staff: 'owner' }); const x = league.admin().ledger.find((y) => y.kind === 'addon'); assert.deepEqual([x.given, x.used, x.cups, x.cost, x.sales], [1, 1, 1, 300, 5300]);
  at('2027-02-02T12:00'); league.settle(); assert.equal(league.spent('2027-01'), 300); // اللي ما انصرفت ما كلفت شي
});

test('customer of the month: one winner, a cup with a paid drink, counted from the first league day', async () => {
  wipe(); at('2027-01-11T13:00'); const [a, b] = [card('هدى', 'f'), card('مصطفى')]; await buy(a, 3); await buy(b); at('2027-01-20T13:00'); await buy(a, 1);
  assert.equal(league.view(fresh(b)).month.me.pos, 2); at('2027-02-01T11:00'); league.timed(); league.timed();
  const m = db.prepare('SELECT * FROM league_months').all(); assert.equal(m.length, 1); assert.equal(m[0].card_id, a.id); assert.match(msgs(a).at(-1), /زبونة الشهر.*كوب مجاني ويا مشروب مدفوع/); const p = league.activePrizes(a.id).find((x) => x.source === 'month'); assert.equal(p.until, '2027-02-14');
  assert.equal(league.view(fresh(b)).month.last.name, 'هدى');
});

test('kitchen champion: best four days, ties to the faster, cup with a paid drink; the running week keeps the old rule', async () => {
  const d = (n) => ymdPlus('2027-01-09', n); const day = (c, n, best, ms = 1) => ({ card_id: c, ymd: d(n), best, ms, at: `${d(n)}T0${ms % 9}` });
  const rows = [0, 1, 2, 3, 4, 5].map((n) => day('all', n, 60)).concat([0, 1, 2, 3].map((n) => day('four', n, 70)));
  assert.equal(K.weekBoard(rows)[0].cardId, 'all'); assert.equal(K.weekBoard(rows, K.BEST_DAYS)[0].cardId, 'four'); assert.equal(K.weekBoard([day('slow', 0, 50, 9000), day('fast', 0, 50, 8000)], 4)[0].cardId, 'fast');
  wipe(); at('2027-01-11T13:00'); const c = card('نور', 'f'); round(c, 2, '2027-01-11'); at('2027-01-16T12:00'); const won = await G.crownChampion(); assert.equal(won.cardId, c.id); assert.equal(fresh(c).rewards, 0); assert.equal(league.activePrizes(c.id)[0].source, 'champion'); assert.match(msgs(c, 'champion')[0], /ويا مشروب مدفوع/);
  wipe(); setSetting('league_from', '2027-01-16'); const o = card('سيف'); round(o, 2, '2027-01-12'); await G.crownChampion(); assert.equal(fresh(o).rewards, 1); assert.equal(league.activePrizes(o.id).length, 0);
});

test('last hours on Friday evening: only close races, once', async () => {
  wipe(); at('2027-01-11T13:00'); const l = await weekWith(4); at('2027-01-15T17:00'); assert.equal(league.timed().last, 0); at('2027-01-15T18:10'); const n = league.timed().last; assert.ok(n >= 3); assert.equal(league.timed().last, 0); assert.match(msgs(l[0]).at(-1), /الليلة 12/); assert.match(msgs(l[3]).at(-1), /12|آخر ساعات/);
});

test('start stamp: only those who never bought, one time, two stamps with the first purchase', async () => {
  wipe(); at('2027-01-08T13:00'); const [a, b] = [card('آية', 'f'), card('زيد')]; await buy(b); at('2027-01-11T13:00'); const c = card('اليوم');
  assert.equal(league.startPreview().n, 1); const r = league.sendStart(); assert.equal(r.sent, 1); assert.equal(league.sendStart().sent, 0); assert.match(msgs(a, 'start')[0], /ختمچ الأول هدية.*اشتري.*خذي ختمين/); assert.equal(L.publicCard(fresh(a)).startStamp.until, '2027-01-17');
  await buy(a); assert.equal(fresh(a).stamps, 2); await buy(a); assert.equal(fresh(a).stamps, 3); await buy(c); assert.equal(fresh(c).stamps, 1); assert.equal(L.publicCard(fresh(a)).startStamp, null);
});

test('off until its first Saturday, and the owner can switch it off', async () => {
  wipe(); setSetting('league_from', ''); at('2027-01-12T13:00'); assert.equal(ensureLeagueStart(), '2027-01-16'); assert.equal(ensureLeagueStart(new Date('2027-03-01')), '2027-01-16');
  const a = card('علي'); await buy(a); const b = league.brief(fresh(a)); assert.equal(b.soon, true); assert.equal(db.prepare('SELECT COUNT(*) n FROM league_members').get().n, 0); assert.ok(L.publicCard(fresh(a)).leaderboard.length);
  setSetting('league_enabled', false); at('2027-01-17T13:00'); await buy(a); assert.equal(league.brief(fresh(a)), null); assert.equal(league.view(fresh(a)).enabled, false); setSetting('league_enabled', true); assert.equal(getSettings().league_enabled, true);
});

test('deleting an account removes its league rows', async () => {
  wipe(); at('2027-01-11T13:00'); const l = await weekWith(9); at('2027-01-16T12:00'); league.settle(); L.deleteCard(fresh(l[0])); for (const t of ['league_members', 'league_results', 'prizes']) assert.equal(db.prepare(`SELECT COUNT(*) n FROM ${t} WHERE card_id = ?`).get(l[0].id).n, 0, t);
  assert.ok(league.brief(fresh(l[1])).result.top.length >= 1);
});
