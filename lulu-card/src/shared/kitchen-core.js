// محرك مطبخ لولو: نفس الكود يشتغل بالسيرفر (SQLite) وبالنسخة التجريبية (بيانات بالذاكرة)، حتى ما يختلفون.
// store: طبقة التخزين. شوف src/kitchen.js و demo/engine.js
import * as K from './kitchen.js';
import { characterTalk } from './talk.js';
import { seasonFor, examView } from './occasions.js';
import { ymdPlus, ymdDiff, tierInfo, genderize } from './program.js';
import { publicName } from './league.js';

const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || '';
const readLook = (card) => { try { return typeof card.look === 'string' ? JSON.parse(card.look) : card.look || null; } catch { return null; } };
const rankIndexOf = (card, s) => tierInfo(card.cards_done, card.stamps, Number(s.stamps_per_reward) || 10, s, card.gender).index;

export function createKitchen(store) {
  const today = () => store.lp().ymd;
  const err = (card, code, msg, status = 400) => store.error(card, code, msg, status);

  // نقاط الشلّة (الكوب الكبير ونتلاقى بالمحل) تدخل بنفس حد الشهر، والمعلقة منها تطلع ويا نقاط اللعب
  const extra = (id) => store.extra?.(id) || [];
  function openDrinks(cardId) { const card = store.card(cardId); const p = progress(card, { rounds: store.rounds(cardId), stickers: store.stickers(cardId), day: today() }); const daily = K.drinkOfDay(today(), K.gameSettings(store.settings())).id; return K.DRINKS.filter((x) => x.id === daily || p.stars >= K.starsNeeded(x.id)).map((x) => x.id); }

  function progress(card, { rounds, stickers, day }) {
    const p = K.progressOf({ rounds, stickers, missions: store.missions(card.id), champion: store.champions().filter((x) => x.card_id === card.id).length, today: day });
    const l = readLook(card); return { ...p, gift: K.STYLES.find((x) => x.key === l?.style)?.color || null, own: K.ownParts(l, card.gender), looks: K.keptLooks(l, card.gender).length };
  }
  const weekRows = (from) => store.weekRows(from, ymdPlus(from, 6));
  const bestDays = (from) => { const s = store.settings(); return s.league_enabled !== false && s.league_from && from >= s.league_from ? K.BEST_DAYS : 7; }; // القاعدة الجديدة تبدي ويا الدوري

  function petOf(card, rounds, day) {
    const last = card.last_visit_at ? ymdDiff(day, store.lp(new Date(card.last_visit_at)).ymd) : null;
    const pet = K.petState({ rounds, visits: card.visits, lastVisitDays: last, today: day, hour: store.lp().hour, care: readLook(card)?.care });
    return { ...pet, pets: pet.pets.map((x) => ({ ...x, line: genderize(x.line, card.gender) })) };
  }

  function lookOf(card, settings = store.settings()) {
    const p = progress(card, { rounds: store.rounds(card.id), stickers: store.stickers(card.id), day: today() });
    const rank = rankIndexOf(card, settings);
    return { ...K.cleanLook(readLook(card), p, rank), rank };
  }

  // كل شي تحتاجه صفحة اللعبة
  function state(cardIn, settings = store.settings()) {
    const card = store.card(cardIn.id); const g = K.gameSettings(settings); const day = today();
    const rounds = store.rounds(card.id); const points = store.points(card.id); const stickers = store.stickers(card.id);
    const p = progress(card, { rounds, stickers, day });
    const from = K.weekStart(day); const board = K.weekBoard(weekRows(from), bestDays(from));
    const mine = board.find((x) => x.cardId === card.id) || null;
    const { started, ...tries } = K.triesOf(rounds, day, g.tries);
    const best = K.dailyBest(rounds).get(day) || null;
    const more = extra(card.id); const pending = K.pendingOf([...points, ...more], day); const duels = store.duels?.(card.id) || [];
    const daily = K.drinkOfDay(day, g);
    const guest = K.guestOfDay(day, card.code, started);
    const mission = K.missionState({ rounds, visits: store.visitDays(card.id, from), today: day, week: mine?.total || 0 });
    if (mission.done && store.addMission(card.id, mission.week, mission.key)) { p.missions++; mission.fresh = true; }
    const top = board.slice(0, 5).map((x) => { const c = store.card(x.cardId); return { position: x.position, name: publicName(c), char: !c?.league_hide && /^char:/.test(c?.avatar || '') ? c.avatar.slice(5) : null, total: x.total, me: x.cardId === card.id }; });
    const last = store.champions()[0]; const lc = last && store.card(last.card_id);
    const st = new Map(stickers.map((x) => [x.drink, x]));
    const rank = rankIndexOf(card, settings);
    const lineOf = genderize(K.guestLine(guest, day, started), card.gender);
    return {
      enabled: g.enabled, today: day,
      tries, duels, // duels: التحديات اللي دورها عليه
      best: best ? { score: best.best, stars: best.stars, points: points.find((x) => x.ymd === day)?.points || 0 } : null,
      pointsFor: g.points, pendingDays: g.pendingDays,
      month: { used: K.monthUsed([...points, ...more], day), cap: g.monthCap },
      pending: { points: pending.reduce((a, x) => a + x.points, 0), until: pending[0]?.until || null, items: pending.map((x) => ({ points: x.points, until: x.until })), lastDay: pending.filter((x) => x.until === day).reduce((a, x) => a + x.points, 0) },
      daily: daily.id, guest: { key: guest, line: lineOf },
      next: { drink: K.drinkOfDay(ymdPlus(day, 1), g).id, hint: genderize(K.GUEST_HINT[K.guestOfDay(ymdPlus(day, 1), card.code, 0)] || '', card.gender) }, // شنو ينتظره باچر
      difficulty: K.difficulty(p.stars), stars: p.stars, streak: p.streakNow,
      drinks: K.DRINKS.map((x) => ({ id: x.id, stars: p.best.get(x.id) || 0, open: x.id === daily.id || p.stars >= K.starsNeeded(x.id), need: K.starsNeeded(x.id), sticker: st.get(x.id)?.n || 0 })),
      album: { have: stickers.length, total: K.DRINKS.length },
      mission: { ...mission, text: genderize(mission.text, card.gender) },
      week: { from, to: ymdPlus(from, 6), top, players: board.length, me: mine ? { position: mine.position, total: mine.total, gap: mine.position > 1 ? board[mine.position - 2].total - mine.total : 0 } : null, on: g.champion, staff: Boolean(card.is_staff), days: bestDays(from), buy: Boolean(store.settings().prize_with_purchase !== false && store.settings().league_from && from >= store.settings().league_from) }, // days: كم يوم ينحسب. buy: الكوب ينصرف ويا مشروب مدفوع
      champion: lc ? { name: publicName(lc), gender: lc.gender, score: last.score, week: last.week, me: last.card_id === card.id } : null,
      pet: petOf(card, rounds, day),
      wardrobe: { ...K.wardrobe(p, rank), today: K.lookOfDay(readLook(card), card.gender, day, card.code), looks: K.looksOf(card.gender).map((x) => ({ ...x, kept: K.keptLooks(readLook(card), card.gender).some((y) => y.key === x.key) })) }, look: { ...K.cleanLook(readLook(card), p, rank), rank },
    };
  }

  // ملخص خفيف لصفحة الكارت
  function brief(card, settings = store.settings()) {
    if (!K.gameSettings(settings).enabled) return { enabled: false };
    const s = state(card, settings);
    return { enabled: true, today: s.today, tries: s.tries, best: s.best, pending: { points: s.pending.points, until: s.pending.until, lastDay: s.pending.lastDay }, daily: s.daily, guest: s.guest, stars: s.stars, streak: s.streak, album: s.album, mission: s.mission, week: { me: s.week.me, players: s.week.players, to: s.week.to, on: s.week.on, days: s.week.days, buy: s.week.buy }, champion: s.champion, pet: s.pet, wardrobe: s.wardrobe, look: s.look };
  }

  // تبويب «المطبخ» بصفحة الدوري
  function weekView(card, settings = store.settings()) {
    if (!K.gameSettings(settings).enabled) return { enabled: false };
    const s = state(card, settings); const mine = store.rounds(card.id).filter((r) => r.done_at && !r.duel && r.ymd >= s.week.from); const days = [...K.dailyBest(mine).values()].map((x) => x.best).sort((a, b) => b - a);
    return { enabled: true, week: s.week, champion: s.champion, tries: s.tries.left, best: s.best?.score || 0, daily: s.daily, days };
  }

  // duel: رقم التحدي. إله دوره حتى لو خلصت المحاولات أو المشروب مقفول، وإذا انقطع يرجعله
  function start(card, drinkId, { duel = null } = {}) {
    const s = store.settings(); const g = K.gameSettings(s);
    if (!g.enabled) throw err(card, 'game_off', 'المطبخ مسكر هسه. [جرب|جربي] بعدين', 409);
    if (card.paused_at) throw err(card, 'paused', '[كارتك|كارتچ] موقوف مؤقتاً. [تواصل|تواصلي] ويا المحل', 423);
    const st = state(card, s);
    const turn = duel ? st.duels.find((x) => x.id === Number(duel)) : null;
    if (duel && !turn) throw err(card, 'duel_gone', 'هذا التحدي خلص، أو [لعبت|لعبتي] [دورك|دورچ] بيه', 409);
    const drink = K.drinkById(turn ? turn.drink : drinkId || st.daily);
    if (!drink) throw err(card, 'bad_drink', 'هذا الصنف مو موجود', 404);
    if (!turn && !st.drinks.find((x) => x.id === drink.id).open) throw err(card, 'locked', `هذا الصنف ينفتح من [توصل|توصلين] ${K.starsNeeded(drink.id)} نجمة`, 409);
    if (!turn && st.tries.left < 1) throw err(card, 'no_tries', '[خلصت|خلصتي] محاولات اليوم. [ارجع|ارجعي] باچر، والضيوف [ينتظرونك|ينتظرونچ]!', 409);
    const id = store.id();
    store.addRound({ id_pub: id, card_id: card.id, drink: drink.id, ymd: st.today, level: st.difficulty.level, duel: turn ? turn.id : null });
    return { round: id, drink: drink.id, difficulty: st.difficulty, triesLeft: st.tries.left - (turn ? 0 : 1), free: Boolean(turn) || st.tries.spare > 0, duel: turn, guest: st.guest };
  }

  // النتيجة تنحسب هنا من سجل الخطوات. الوقت لازم يكون منطقي، والجولة تنحسب مرة وحدة
  function finish(card, { round, log, ms } = {}) {
    const row = store.round(String(round || ''), card.id);
    if (!row) throw err(card, 'bad_round', 'ما لگينا هاي الجولة. [ابدأ|ابدئي] من جديد', 404);
    const settings = store.settings(); const g = K.gameSettings(settings);
    const drink = K.drinkById(row.drink); const win = K.levelRules(row.level).win;
    if (row.done_at) return { ...JSON.parse(row.result), again: true, state: state(card, settings) };
    // بدأ جولة ثانية بعدها: هاي انتركت، حتى ما أحد يفتح عشر جولات ويختار أحسنها
    if (!row.duel && store.rounds(card.id).filter((r) => !r.duel).at(-1)?.id_pub !== row.id_pub) throw err(card, 'round_old', '[بديت|بديتي] جولة ثانية بعد هاي، فما تنحسب', 409);
    const real = Date.now() - Date.parse(row.started_at);
    const time = Math.max(0, Math.round(Number(ms) || 0));
    if (time > real + 1500 || real > 15 * 60000) throw err(card, 'round_time', 'هاي الجولة خلص وقتها. [ابدأ|ابدئي] من جديد', 409);
    const res = K.scoreRound(drink, log || {}, time, win);
    if (res.complete && time < K.minMs(drink)) throw err(card, 'round_time', 'ما گدرنا نحسب هاي الجولة. [جرب|جربي] مرة ثانية', 409);
    const before = state(card, settings);
    const place = store.leagueMark?.(card.id) || null;
    store.saveRound(row, { ms: time, score: res.score, stars: res.stars });
    // نقاط اليوم: أحسن محاولة بس، وتبقى معلقة لحد ما يشتري
    const rounds = store.rounds(card.id); const points = store.points(card.id);
    const mine = points.find((x) => x.ymd === row.ymd);
    let gained = 0;
    if (!row.duel && row.ymd === before.today && !mine?.taken_at) {
      const want = K.dayPoints({ rounds, points, today: row.ymd, g: { ...g, monthCap: Math.max(0, g.monthCap - K.monthUsed(extra(card.id), row.ymd)) } });
      gained = Math.max(0, want - (mine?.points || 0));
      if (gained) store.putPoints({ card_id: card.id, ymd: row.ymd, points: want, until: ymdPlus(row.ymd, g.pendingDays - 1) });
    }
    const duel = store.afterRound?.(card.id, { drink: drink.id, score: res.score, duel: row.duel || null }) || null;
    const race = !row.duel && res.stars > 0 ? store.leagueAfter?.(card.id, place) || null : null; // مكانه بدوري لولو بعد هاي الجولة
    const now = state(card, settings);
    const opened = now.drinks.filter((x) => x.open && !before.drinks.find((y) => y.id === x.id).open).map((x) => x.id);
    const w0 = before.wardrobe; const w1 = now.wardrobe;
    const wear = [
      ...w1.colors.filter((x, i) => x.open && !w0.colors[i].open).map((x) => ({ kind: 'color', key: x.key, name: x.name, c: x.c })),
      ...w1.props.filter((x, i) => x.open && !w0.props[i].open).map((x) => ({ kind: 'prop', key: x.key, name: x.name })),
    ];
    const result = {
      ...res, drink: drink.id, ms: time, gained, opened, wear, duel, race, challenge: Boolean(row.duel),
      bestToday: !row.duel && res.score >= (now.best?.score || 0), newRecord: res.stars > before.drinks.find((x) => x.id === drink.id).stars,
      capped: !row.duel && gained === 0 && !before.best?.points && K.pointsForStars(res.stars, g) > 0 && now.month.used >= now.month.cap,
    };
    store.saveResult(row, JSON.stringify(result));
    return { ...result, state: now };
  }

  // أول ختم شراء يفعّل النقاط المعلقة. ترجع المجموع، والكارت يضيفها
  function takePending(cardId) {
    const list = K.pendingOf(store.points(cardId), today());
    list.forEach((x) => store.takePoints(x));
    return list.reduce((a, x) => a + x.points, 0);
  }
  // الكاشير اختار الصنف (اختياري): ملصق جديد بألبوم الزبون
  function giveSticker(cardId, drinkId) {
    const drink = K.drinkById(drinkId);
    if (!drink) return null;
    const fresh = store.addSticker(cardId, drink.id);
    return { id: drink.id, name: drink.name, fresh, have: store.stickers(cardId).length };
  }

  function setLook(card, look) {
    const old = readLook(card) || {}; const next = { ...old };
    if (look?.outfit === null || Number.isInteger(look?.outfit)) next.outfit = look.outfit;
    if (typeof look?.color === 'string') next.color = look.color;
    if (typeof look?.prop === 'string') next.prop = look.prop;
    if (typeof look?.pat === 'string') next.pat = look.pat;
    // ستايل اليوم: السيرفر هو اللي يعرف أي واحد اليوم، واللي ينلبس يبقى بالخزانة. wear: واحد من المحفوظات
    const kept = Array.isArray(old.kept) ? old.kept : []; next.kept = kept;
    const t = look?.today === true ? K.lookOfDay(old, card.gender, today(), card.code) : K.keptLooks(old, card.gender).find((x) => x.key === look?.wear);
    if (t) { Object.assign(next, { color: t.color, pat: t.pat, prop: t.prop }); if (look.today === true) { next.day = today(); next.dayKey = t.key; if (!kept.includes(t.key)) next.kept = [...kept, t.key]; } }
    // الستايل ينختار مرة: يفتح لونه هدية، ويصير أول شكل
    const st = !old.style && K.STYLES.find((x) => x.key === look?.style);
    if (st) Object.assign(next, { style: st.key, color: st.color, prop: st.prop });
    store.setLook(card.id, JSON.stringify(next));
    const { outfit, color, pat, prop, style } = lookOf(store.card(card.id));
    store.setLook(card.id, JSON.stringify({ outfit, color, pat, prop, style, care: old.care, kept: next.kept, day: next.day, dayKey: next.dayKey }));
    return store.card(card.id);
  }

  // مسحة اليوم للونا وبندق: تكبر الصداقة نقطة وحدة باليوم
  function carePets(card) {
    const old = readLook(card) || {}; const care = K.careFor(old.care, today(), card.visits);
    if (care !== old.care) store.setLook(card.id, JSON.stringify({ ...old, care }));
    return store.card(card.id);
  }

  // شنو تگول الشخصية هسه: أهم موقف ينطبق على الزبون، ويا أزرار الرد
  function talk(card, settings = store.settings(), b = null, friends = null) {
    const lp = store.lp(); const per = Number(settings.stamps_per_reward) || 10;
    return characterTalk({
      char: /^char:/.test(card.avatar || '') ? card.avatar.slice(5) : card.gender === 'f' ? 'lulu' : 'zain',
      name: firstName(card.name), gender: card.gender, rewards: card.rewards, left: per - card.stamps, stamps: card.stamps, seed: `${card.code}${lp.ymd}`,
      birthday: card.birthday === lp.md, hour: lp.hour, ymd: lp.ymd, student: card.occupation === 'student',
      daysAway: card.last_visit_at ? ymdDiff(lp.ymd, store.lp(new Date(card.last_visit_at)).ymd) : null,
      exams: examView(settings, lp.ymd).on, season: store.season ? store.season(card) : seasonFor(card, settings, lp.ymd), visits: card.visits,
      kitchen: b || brief(card, settings), shilla: friends,
    });
  }

  // بطل الأسبوع اللي خلص (يتوج السبت). يرجع null إذا ماكو لاعبين أو انتوج من قبل
  function pickChampion(now = new Date()) {
    const g = K.gameSettings(store.settings()); const week = ymdPlus(K.weekStart(store.lp(now).ymd), -7);
    if (!g.enabled || !g.champion || store.champions().some((x) => x.week === week)) return null;
    const top = K.weekBoard(weekRows(week), bestDays(week))[0];
    if (!top) return null;
    store.addChampion({ week, card_id: top.cardId, score: top.total });
    return { week, cardId: top.cardId, score: top.total };
  }

  // لوحة صاحب المحل
  function stats() {
    const day = today(); const from = K.weekStart(day); const since = ymdPlus(day, -29); const g = K.gameSettings(store.settings());
    const rounds = store.allRounds(since); const done = rounds.filter((r) => r.done_at); const pts = store.allPoints(since);
    const board = K.weekBoard(weekRows(from), bestDays(from));
    const uniq = (l) => new Set(l.map((r) => r.card_id)).size; const sum = (l) => l.reduce((a, x) => a + x.points, 0);
    // السؤال الأهم: اللي يلعبون يزورون أكثر؟ (زيارات آخر 30 يوم)
    const set = new Set(done.map((r) => r.card_id)); const visits = store.visitCounts(since);
    const avg = (l) => (l.length ? Math.round((l.reduce((a, x) => a + x.n, 0) / l.length) * 10) / 10 : 0);
    const P = visits.filter((x) => set.has(x.id)); const N = visits.filter((x) => !set.has(x.id));
    const count = new Map(); done.forEach((r) => count.set(r.drink, (count.get(r.drink) || 0) + 1));
    return {
      settings: g, daily: K.drinkOfDay(day, g).id,
      today: { rounds: done.filter((r) => r.ymd === day).length, players: uniq(rounds.filter((r) => r.ymd === day)) },
      week: { rounds: done.filter((r) => r.ymd >= from).length, players: board.length, to: ymdPlus(from, 6), top: board.slice(0, 5).map((x) => { const c = store.card(x.cardId); return { position: x.position, total: x.total, days: x.days, name: c?.name, code: c?.code }; }) },
      points: { pending: sum(pts.filter((x) => !x.taken_at && x.until >= day)), taken: sum(pts.filter((x) => x.taken_at)), lost: sum(pts.filter((x) => !x.taken_at && x.until < day)) },
      drinks: [...count].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([drink, n]) => ({ drink, n })),
      compare: { players: P.length, playersVisits: avg(P), others: N.length, othersVisits: avg(N) },
      champions: store.champions().slice(0, 6).map((x) => { const c = store.card(x.card_id); return { week: x.week, score: x.score, name: c?.name, code: c?.code }; }),
    };
  }
  return { state, brief, weekView, start, finish, takePending, giveSticker, setLook, carePets, lookOf, talk, pickChampion, stats, weekRows, openDrinks };
}
