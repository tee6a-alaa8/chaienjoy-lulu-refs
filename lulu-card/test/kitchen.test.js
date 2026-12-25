import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup, person } from './helpers.js';

const { getDb } = await setup(); const db = getDb();
const L = await import('../src/loyalty.js');
const G = await import('../src/kitchen.js');
const K = await import('../src/shared/kitchen.js');
const { characterTalk } = await import('../src/shared/talk.js');
const { setSetting } = await import('../src/db.js');
const { localParts } = await import('../src/time.js');
const { ymdPlus } = await import('../src/shared/program.js');

const today = localParts().ymd;
const perfect = (drink) => ({ picks: K.pickSteps(drink).length, wrong: 0, amounts: K.amountSteps(drink).map(() => 1), moves: K.moveSteps(drink).length });
const back = (round, secs) => db.prepare('UPDATE play_rounds SET started_at = ? WHERE id_pub = ?').run(new Date(Date.now() - secs * 1000).toISOString(), round);
const play = (card, { drink, ms = 12000, log } = {}) => {
  const r = G.startRound(card, drink); back(r.round, ms / 1000 + 4);
  return G.finishRound(card, { round: r.round, ms, log: log || perfect(K.drinkById(r.drink)) });
};
const insert = (card, ymd, score, stars, drink = 8, at = `${ymd}T12:00:00.000Z`) => db.prepare("INSERT INTO play_rounds (id_pub, card_id, drink, ymd, started_at, done_at, score, stars, result) VALUES (?,?,?,?,?,?,?,?,'{}')").run(`x${Math.random()}`, card.id, drink, ymd, at, at, score, stars);

test('40 drinks, each one a sequence that can be played to the end', () => {
  assert.equal(K.DRINKS.length, 40); assert.equal(new Set(K.DRINKS.map((d) => d.key)).size, 40);
  for (const d of K.DRINKS) {
    assert.deepEqual(d.lay.at(-1).slice(2), [1], d.key); d.lay.forEach((l, i) => { assert.ok(l[2] > l[1], d.key); if (i) assert.equal(l[1], d.lay[i - 1][2], d.key); });
    for (const s of K.pickSteps(d)) assert.ok(K.INGREDIENTS[s.pick], `${d.key} ${s.pick}`);
    for (const s of d.steps) assert.ok(s.tool === 'add' || s.tool === 'dump' || [...K.AMOUNT, ...K.MOVES, 'seal', 'serve', 'lid'].includes(s.tool), `${d.key} ${s.tool}`);
    assert.ok(['seal', 'serve', 'lid'].includes(d.close), d.key); assert.ok(K.CATEGORIES[d.cat], d.key);
    assert.ok(d.steps.length >= 4 && d.steps.length <= 9, `${d.key} ${d.steps.length}`); // قصيرة وسلسة
    assert.ok(K.amountSteps(d).length >= 1, d.key); assert.ok(K.parMs(d) < K.ROUND_MS && K.minMs(d) < K.parMs(d), d.key);
    assert.ok(fs.existsSync(new URL(`../public/img/kitchen/d-${d.id}.webp`, import.meta.url)), `d-${d.id}`);
  }
  const of = (id) => K.pickSteps(K.drinkById(id)).map((s) => s.pick);
  assert.deepEqual(of(10), ['strawberry', 'cocojelly', 'milk', 'matcha']);
  assert.deepEqual(of(14), ['strawberry', 'sago', 'milk', 'strawberry', 'ice']);
  assert.deepEqual(K.moveSteps(K.drinkById(10)).map((s) => s.tool), ['mash', 'ice']);
});

test('the game shows the order only: no real amount anywhere the customer can read', () => {
  const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const files = ['src/shared/kitchen.js', 'src/shared/talk.js', 'public/js/kitchen.js', 'public/js/kitchen-stage.js', 'docs/kitchen-game.md', 'src/release.js'];
  for (const f of files) assert.doesNotMatch(read(f), /[\d٠-٩][ \t]*(غرام|گرام|غم|مل|ملعقة|ملاعق|سكوب|شوت|درجة حرارة)(?![\u0600-\u06FF])|دبل شوت|\d+\s?(ml|gram|oz)\b/i, f);
  // رقم الميزان عشوائي، وما ينحسب من الصنف
  assert.match(read('public/js/kitchen.js'), /fake: 45 \+ Math\.floor\(Math\.random\(\)/); assert.doesNotMatch(read('public/js/kitchen.js'), /grams/);
});

test('the shop\'s own answers: corn milk is blended then heated, spring peach has Chinese tea, walnuts mean Protein Plus', () => {
  const seq = (id) => K.stepsOf(K.drinkById(id)).map((s) => s.pick || s.tool);
  assert.deepEqual(seq(7), ['corn', 'milk', 'blend', 'steam', 'art', 'serve']);
  assert.ok(K.stepsOf(K.drinkById(7)).filter((s) => s.pick).every((s) => s.into === 'blender'));
  assert.deepEqual(seq(26), ['peach', 'bobo', 'chinatea', 'shake', 'seal']);
  assert.ok(seq(22).includes('dragon')); assert.ok(seq(23).includes('milk')); assert.ok(seq(1).includes('water'));
  assert.equal(K.drinkById(24).top, 'nuts'); assert.match(K.callName(K.drinkById(24)), /بلس$/); assert.equal(K.callName(K.drinkById(25)), K.drinkById(25).name);
});

test('score: 40 order, 40 amount, 20 speed, 5 off for a wrong ingredient', () => {
  const d = K.drinkById(12);
  assert.deepEqual(K.scoreRound(d, perfect(d), 9000), { order: 40, amount: 40, speed: 20, score: 100, complete: true, stars: 3 });
  assert.equal(K.scoreRound(d, { ...perfect(d), wrong: 2 }, 9000).order, 30);
  assert.equal(K.scoreRound(d, { ...perfect(d), wrong: 40 }, 9000).order, 0);
  assert.equal(K.scoreRound(d, perfect(d), K.ROUND_MS).speed, 0);
  const half = K.scoreRound(d, { picks: 1, amounts: [1] }, K.ROUND_MS);
  assert.equal(half.complete, false); assert.equal(half.speed, 0); assert.ok(half.stars <= 1);
  assert.equal(K.accuracy(1.08), 1); assert.equal(K.accuracy(1.5), 0); assert.equal(K.accuracy('x'), 0);
  assert.equal(K.accuracy(1.08, 0.06) < 1, true);
});

test('three tries a day, the best one counts, points stay pending', () => {
  const c = L.createCard(person());
  const start = c.points;
  const a = play(c, { drink: 8, log: { ...perfect(K.drinkById(8)), amounts: [1.5, 0.5] }, ms: 25000 });
  assert.equal(a.stars, 1); assert.equal(a.gained, 1);
  const b = play(c, { drink: 8 });
  assert.equal(b.stars, 3); assert.equal(b.gained, 4); // 5 باليوم مو 6
  const x = play(c, { drink: 8, ms: 28000 });
  assert.equal(x.gained, 0);
  assert.equal(x.state.pending.points, 5);
  assert.equal(x.state.pending.until, ymdPlus(today, 6));
  assert.equal(x.state.tries.left, 0);
  assert.throws(() => G.startRound(c, 8), (e) => e.code === 'no_tries');
  assert.equal(L.getCardById(c.id).points, start); // ما انضافت بعد
});

test('an interrupted round does not use up a try, twice a day; only the last started round can be finished', () => {
  const c = L.createCard(person()); const left = () => G.kitchenState(c).tries.left;
  const a = G.startRound(c, 8); assert.equal(a.free, true); assert.equal(left(), 3);
  const b = G.startRound(c, 8); assert.equal(b.free, true); assert.equal(left(), 3);
  const d = G.startRound(c, 8); assert.equal(d.free, false); assert.equal(left(), 2); // الثالثة تنحسب
  back(a.round, 30); back(b.round, 30); back(d.round, 30);
  // ما يفتح كم جولة ويختار أحسنها
  for (const old of [a, b]) assert.throws(() => G.finishRound(c, { round: old.round, ms: 12000, log: perfect(K.drinkById(8)) }), (e) => e.code === 'round_old');
  const r = G.finishRound(c, { round: d.round, ms: 12000, log: perfect(K.drinkById(8)) }); assert.equal(r.stars, 3); assert.equal(r.state.tries.left, 2);
});

test('pending points join the card with the first purchase stamp, and only once', async () => {
  const c = L.createCard(person({ gender: 'f' }));
  const start = L.getCardById(c.id).points;
  play(c, { drink: 8 });
  const r = await L.addStamps(L.getCardById(c.id), { force: true, drink: 12 });
  assert.ok(r.points.some((p) => p.reason === 'play' && p.points === 5));
  assert.equal(L.getCardById(c.id).points, start + 5);
  assert.deepEqual([r.sticker.id, r.sticker.fresh, r.sticker.have], [12, true, 1]);
  const again = await L.addStamps(L.getCardById(c.id), { force: true, drink: 12 });
  assert.ok(!again.points.some((p) => p.reason === 'play'));
  assert.equal(again.sticker.fresh, false);
  const s = G.kitchenState(c);
  assert.equal(s.pending.points, 0); assert.equal(s.month.used, 5);
  // بعد ما تفعّلت، محاولة ثانية بنفس اليوم ما تضيف نقاط جديدة
  assert.equal(play(c, { drink: 8 }).gained, 0);
});

test('a stamp without a drink still works (choosing the drink is optional)', async () => {
  const c = L.createCard(person());
  const r = await L.addStamps(c, { force: true });
  assert.equal(r.sticker, null);
  assert.equal(G.kitchenState(c).album.have, 0);
});

test('points that ran out of time never join', async () => {
  const c = L.createCard(person());
  db.prepare('INSERT INTO play_points (card_id, ymd, points, until) VALUES (?, ?, 5, ?)').run(c.id, ymdPlus(today, -9), ymdPlus(today, -3));
  db.prepare('INSERT INTO play_points (card_id, ymd, points, until) VALUES (?, ?, 3, ?)').run(c.id, ymdPlus(today, -6), today);
  const s = G.kitchenState(c);
  assert.equal(s.pending.points, 3); assert.equal(s.pending.lastDay, 3);
  const r = await L.addStamps(c, { force: true });
  assert.equal(r.points.find((p) => p.reason === 'play').points, 3);
});

test('the monthly cap stops new points', () => {
  const g = K.gameSettings({ game_month_cap: 100 });
  const points = [{ ymd: '2026-12-01', points: 98, until: '2026-12-07', taken_at: 'x' }];
  const rounds = [{ ymd: '2026-12-20', score: 95, stars: 3, done_at: 'x', drink: 1 }];
  assert.equal(K.dayPoints({ rounds, points, today: '2026-12-20', g }), 2);
  assert.equal(K.dayPoints({ rounds: [{ ...rounds[0], ymd: '2027-01-02' }], points, today: '2027-01-02', g }), 5);
});

test('results cannot be faked: time, other cards, and repeats', () => {
  const c = L.createCard(person()); const other = L.createCard(person());
  const r = G.startRound(c, 8);
  const log = perfect(K.drinkById(8));
  assert.throws(() => G.finishRound(c, { round: r.round, ms: 12000, log }), (e) => e.code === 'round_time'); // خلصت قبل ما يمر الوقت
  assert.throws(() => G.finishRound(other, { round: r.round, ms: 100, log }), (e) => e.code === 'bad_round');
  assert.throws(() => G.finishRound(c, { round: r.round, ms: 100, log }), (e) => e.code === 'round_time'); // أسرع من الممكن
  back(r.round, 20);
  const one = G.finishRound(c, { round: r.round, ms: 12000, log });
  const two = G.finishRound(c, { round: r.round, ms: 5000, log });
  assert.equal(two.again, true); assert.equal(two.score, one.score);
  assert.equal(G.kitchenState(c).pending.points, 5);
});

test('drinks open with stars; the drink of the day is open for everybody', () => {
  const c = L.createCard(person());
  const s = G.kitchenState(c);
  assert.equal(s.drinks.filter((x) => x.open).length, K.FREE_DRINKS.includes(s.daily) ? 6 : 7);
  const shut = s.drinks.find((x) => !x.open);
  assert.throws(() => G.startRound(c, shut.id), (e) => e.code === 'locked');
  insert(c, ymdPlus(today, -2), 95, 3); 
  assert.equal(G.kitchenState(c).stars, 3);
  assert.ok(G.kitchenState(c).drinks.filter((x) => x.open).length >= 7);
  setSetting('game_drink', 'proteinoreo');
  assert.equal(G.kitchenState(c).daily, 25);
  setSetting('game_drink', '');
});

test('one champion a week: sum of the best score per day, ties go to whoever got there first', async () => {
  db.exec('DELETE FROM play_rounds; DELETE FROM play_champions');
  const [a, b, staff] = [L.createCard(person({ name: 'أول' })), L.createCard(person({ name: 'ثاني', gender: 'f' })), L.createCard(person())];
  L.setStaffFlag(staff, true);
  const sat = ymdPlus(K.weekStart(today), -7);
  insert(a, sat, 90, 3); insert(a, sat, 40, 1); insert(a, ymdPlus(sat, 3), 60, 1);
  insert(b, ymdPlus(sat, 1), 80, 2); insert(b, ymdPlus(sat, 2), 70, 2);
  insert(staff, sat, 100, 3); insert(staff, ymdPlus(sat, 1), 100, 3);
  const board = K.weekBoard(G.weekRows(sat));
  assert.deepEqual(board.map((x) => [x.cardId, x.total]), [[b.id, 150], [a.id, 150]]); // الموظف مو بالمسابقة
  const won = await G.crownChampion();
  assert.equal(won.cardId, b.id);
  const card = L.getCardById(b.id);
  assert.equal(card.rewards, 1);
  assert.equal(L.publicCard(card).giftCups[0].source, 'champion');
  assert.equal(await G.crownChampion(), null); // مرة وحدة
  assert.equal(L.getCardById(b.id).rewards, 1);
  assert.equal(G.kitchenState(card).champion.me, true);
});

test('week runs Saturday to Friday', () => {
  assert.equal(K.weekStart('2026-12-19'), '2026-12-19'); // سبت
  assert.equal(K.weekStart('2026-12-25'), '2026-12-19'); // جمعة
  assert.equal(K.weekEnd('2026-12-20'), '2026-12-25');
});

test('clothes: ranks open outfits, play opens colours, and locked picks fall back', () => {
  const c = L.createCard(person({ gender: 'f' }));
  let card = G.setLook(c, { color: 'gold', outfit: 4, prop: 'crown' });
  let look = L.publicCard(card).look;
  assert.deepEqual([look.color, look.outfit, look.prop], ['base', null, 'none']);
  card = G.setLook(card, { style: 'fun' });
  look = L.publicCard(card).look;
  assert.deepEqual([look.style, look.color, look.prop], ['fun', 'rose', 'cup']);
  card = G.setLook(card, { style: 'bold' }); // الستايل ينختار مرة وحدة
  assert.equal(L.publicCard(card).look.style, 'fun');
  card = G.setLook(card, { color: 'jade', outfit: 0 });
  assert.deepEqual([L.publicCard(card).look.color, L.publicCard(card).look.outfit], ['jade', 0]);
});

test('the character talks about the most important thing first, in the right gender', () => {
  const base = { char: 'mom', name: 'زينب', gender: 'f', rewards: 0, left: 5, stamps: 5, seed: 'a', ymd: '2026-12-22', hour: 14, daysAway: 1, kitchen: { enabled: true, tries: { left: 3 }, daily: 12, pending: { points: 0, lastDay: 0 }, week: {}, mission: null } };
  assert.equal(characterTalk({ ...base, rewards: 1 })[0].key, 'cup');
  assert.equal(characterTalk({ ...base, left: 1 })[0].key, 'one');
  assert.equal(characterTalk({ ...base, daysAway: 12 })[0].key, 'away');
  assert.equal(characterTalk({ ...base, rewards: 1, left: 1 })[1].key, 'one');
  for (const gender of ['m', 'f']) for (let day = 1; day < 28; day++) for (const char of ['lulu', 'noor', 'mom', 'teta', 'mimi', 'lin', 'omar', 'dad', 'leo', 'zain', 'jiddo', 'bao']) {
    const all = characterTalk({ ...base, char, gender, name: 'سما', rewards: 2, left: 1, birthday: true, daysAway: 12, hour: 2, student: true, exams: true, ymd: `2026-12-${String(day).padStart(2, '0')}`,
      kitchen: { enabled: true, tries: { left: 2 }, daily: 12, pending: { points: 8, lastDay: 5, until: '2026-12-29' }, week: { me: { position: 2, total: 40, gap: 9 } }, champion: { me: true }, mission: { text: '[العب|العبي] أربع أيام', have: 1, goal: 4 } } });
    const text = JSON.stringify(all);
    assert.ok(!/[[|\]]{1}[ء-ي]|\{\w+\}|undefined|null نقطة/.test(all.map((x) => x.text + x.replies.map((r) => r.label + r.answer).join()).join()), text);
    assert.ok(!/شاي/.test(text));
    if (gender === 'm') assert.ok(!/چ(?!ي|و|ا)/.test(all.map((x) => x.text).join().replace(/هيچ/g, '')), text);
  }
});

test('the cat has moods and never punishes', () => {
  const r = (ymd) => ({ ymd, done_at: 'x' });
  assert.equal(K.petState({ today: '2026-12-22' }).mood, 'calm');
  assert.equal(K.petState({ today: '2026-12-22', rounds: [r('2026-12-22')] }).mood, 'play');
  assert.equal(K.petState({ today: '2026-12-22', lastVisitDays: 0, visits: 1 }).mood, 'love');
  assert.equal(K.petState({ today: '2026-12-22', rounds: [r('2026-12-10')], lastVisitDays: 12, visits: 1 }).mood, 'wait');
  assert.equal(K.petState({ today: '2026-12-22', hour: 3 }).mood, 'sleep');
  // الصداقة: مسحة وحدة باليوم، والزيارات تنحسب من أول مسحة، والمستوى يعلّم حركة
  const c1 = K.careFor(null, '2026-12-22', 9); assert.deepEqual(c1, { d: '2026-12-22', n: 1, v: 9 }); assert.equal(K.careFor(c1, '2026-12-22', 10), c1);
  assert.equal(K.petState({ today: '2026-12-22', visits: 30 }).love, 0);
  const p = K.petState({ today: '2026-12-23', visits: 12, care: c1 }); assert.equal(p.love, 7); assert.equal(p.level, 1); assert.deepEqual(p.acts, ['wave', 'hop']); assert.equal(p.cared, false);
  assert.equal(K.petState({ today: '2026-12-22', care: c1 }).cared, true);
  // كل ملابس بندق الثلاثة تطلع، وكل وضعية إلها رسمة وجملة
  const seen = new Set(); for (let i = 1; i < 8; i++) for (const x of K.petState({ today: `2026-12-0${i}` }).pets) { seen.add(`${x.key}-${x.stage}`); assert.ok(x.line); }
  assert.deepEqual([...seen].sort(), ['bunduq-0', 'bunduq-1', 'bunduq-2', 'luna-0', 'luna-1']);
});

test('deleting a card removes its game data', () => {
  const c = L.createCard(person()); play(c, { drink: 8 });
  L.deleteCard(L.getCardById(c.id));
  for (const t of ['play_rounds', 'play_points', 'play_stickers', 'play_missions']) assert.equal(db.prepare(`SELECT COUNT(*) n FROM ${t} WHERE card_id = ?`).get(c.id).n, 0);
});

test('the owner can switch the game off and change its limits', () => {
  const c = L.createCard(person());
  setSetting('game_enabled', false);
  assert.throws(() => G.startRound(c, 8), (e) => e.code === 'game_off');
  assert.equal(L.publicCard(c).kitchen.enabled, false);
  setSetting('game_enabled', true); setSetting('game_tries', 1);
  play(c, { drink: 8 });
  assert.throws(() => G.startRound(c, 8), (e) => e.code === 'no_tries');
  setSetting('game_tries', 3);
  const s = G.kitchenStats();
  assert.ok(s.today.rounds >= 1 && s.compare.players >= 1);
});

test('عمر، أبو لولو: أول طلب كل سبت، ويظهر بالدور ويا باقي العائلة', () => {
  const sat = K.weekStart('2026-12-23'); assert.equal(new Date(`${sat}T12:00:00Z`).getUTCDay(), 6);
  for (const card of ['A1', 'B2', 'C3']) { assert.equal(K.guestOfDay(sat, card, 0), 'omar'); assert.ok(K.OMAR_OPENING.includes(K.guestLine('omar', sat, 0))); }
  // بعد أول محاولة، أو بغير يوم، يرجع الدور للكل، وكلامه ما يحچي عن بطولة جديدة
  const seen = new Set(); for (let d = 0; d < 6; d++) for (const card of ['A1', 'B2', 'C3', 'D4', 'E5', 'F6', 'G7', 'H8']) for (let t = 0; t < 3; t++) seen.add(K.guestOfDay(`2026-12-${20 + d}`, card, t));
  assert.equal(seen.size, K.GUESTS.length); assert.ok(!K.OMAR_OPENING.includes(K.guestLine('omar', '2026-12-22', 0)));
});
