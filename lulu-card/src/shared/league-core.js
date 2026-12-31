// محرك دوري لولو: نفس الكود بالسيرفر (SQLite) وبالتجربة (الذاكرة). store: طبقة التخزين. شوف src/league.js و demo/league-demo.js
import * as R from './league.js';
import { ymdPlus, ymdDiff, dayLabel, genderize } from './program.js';
import { weekStart } from './kitchen.js';

const first = (n) => String(n || '').trim().split(/\s+/)[0] || '';
const monthOf = (ymd) => ymd.slice(0, 7);
const nextMonth = (m) => { const [y, n] = m.split('-').map(Number); return n === 12 ? `${y + 1}-01` : `${y}-${String(n + 1).padStart(2, '0')}`; };

export function createLeague(store) {
  const today = () => store.lp().ymd;
  const cfg = () => R.leagueSettings(store.settings());
  const started = (g, day) => Boolean(g.from) && day >= g.from;
  const plays = (c) => Boolean(c) && !c.is_staff && !c.paused_at;
  // اسم الزبون گدام غيره: لقب جاهز، أو الاسم الأول، أو مخفي. وصورته الشخصية ما تطلع أبداً، بس الشخصية
  const shown = (c) => ({ name: R.publicName(c), gender: c?.gender || 'm', ...(c && !c.league_hide ? store.face(c) : { char: null }) });

  const starsMap = (ids, from, to, g) => R.starsOf(store.stampRows(ids, from, to), store.roundRows(ids, from, to), g);
  function standings(week, grp, g = cfg()) {
    const seats = store.members(week, grp); const m = starsMap(seats.map((x) => x.card_id), week, ymdPlus(week, 6), g);
    return R.order(seats.map((s) => ({ cardId: s.card_id, stars: 0, visits: 0, cups: 0, game: 0, double: 0, at: s.joined_at, ...(m.get(s.card_id) || {}), seat: s.id })));
  }

  // ---------- الميزانية: كلفة الجوائز بالشهر ما تعبر السقف ----------
  const live = (p, day) => p.used_at || p.until >= day; // اللي ما انصرفت وخلص وقتها ما كلفت شي
  function spent(month, g = cfg()) {
    const day = today();
    const given = store.prizes().filter((p) => monthOf(p.day) === month && live(p, day)).reduce((a, p) => a + R.prizeCost(p, g), 0);
    const held = store.groups().filter((x) => !x.closed_at && x.prizes && monthOf(ymdPlus(x.week, 7)) === month).length * R.groupCost(g);
    return given + held;
  }

  // ---------- الدخول: وحده ويا أول نجمة بالأسبوع ----------
  function levelNow(id) { const r = store.results(id)[0]; return r ? r.next : 0; }
  function join(id) {
    const g = cfg(); const day = today(); const c = store.card(id);
    if (!g.enabled || !started(g, day) || !plays(c)) return null;
    const week = weekStart(day); const have = store.member(week, id); if (have) return have;
    const level = levelNow(id); const n = store.visitCount(id, ymdPlus(day, -28)); const band = n >= 4 ? 2 : n >= 2 ? 1 : 0;
    const open = store.groups(week).filter((x) => x.level === level).map((x) => ({ ...x, n: store.members(week, x.grp).length })).filter((x) => x.n < R.GROUP_MAX);
    let to = open.find((x) => x.band === band) || open.find((x) => x.n < R.GROUP_MIX);
    if (!to) {
      const month = monthOf(ymdPlus(week, 7)); // الجائزة تنعطى يوم السبت الجاي، فتنحسب على شهره
      to = { week, grp: 1 + Math.max(0, ...store.groups(week).map((x) => x.grp)), level, band, prizes: g.prizes && spent(month, g) + R.groupCost(g) <= g.cap ? 1 : 0 };
      store.addGroup(to);
    }
    store.addMember({ week, grp: to.grp, level, card_id: id });
    return store.member(week, id);
  }

  // قبل وبعد أي نجمة: حتى نعرف صعد لوين ومنو عبر
  function mark(id) { const w = weekStart(today()); const m = store.member(w, id); if (!m) return null; const l = standings(w, m.grp); return { pos: l.find((x) => x.cardId === id).pos, above: l.filter((x) => x.pos < l.find((y) => y.cardId === id).pos).map((x) => x.cardId), n: l.length }; }
  const gapOf = (l, me) => { const up = l[me.pos - 2]; return up ? up.stars - me.stars + 1 : 0; }; // التعادل للي وصل أول، فلازم نجمة زيادة
  function stepOf(c, need, g = cfg()) {
    const lp = store.lp(); const done = store.roundRows([c.id], lp.ymd, lp.ymd)[0]?.stars || 0; const k = store.settings().game_enabled !== false; const cups = store.stampRows([c.id], lp.ymd, lp.ymd).reduce((a, x) => a + x.n, 0);
    return R.nextStep({ need, roundLeft: k ? 3 - Math.min(3, done) : 0, quiet: g.quiet, hour: lp.hour, double: g.quietDouble, visited: cups > 0, cupsLeft: R.STAR.stampsDay - cups, lastDay: lp.ymd === ymdPlus(weekStart(lp.ymd), 6) });
  }
  // إشعارات المنافسة: وحدة باليوم، وثلاثة بالأسبوع، وماكو شي بالليل، وكل زبون يگدر يطفيها
  function canPush(c, { cap = true } = {}) {
    const g = cfg(); const lp = store.lp(); if (!g.push || !plays(c) || c.league_mute || lp.hour >= 22 || lp.hour < 9) return false;
    if (!cap) return true; const s = store.sent(c.id); return s.today < 1 && s.week < 3;
  }
  // بعد ختم أو جولة: يدخل الدوري، ويرجع السطر اللي ينضاف لإشعاره، واللي انعبر يوصله إشعار
  function onStars(id, before) {
    const m = join(id); if (!m) return null; const g = cfg(); const l = standings(m.week, m.grp, g); const me = l.find((x) => x.cardId === id); const c = store.card(id); if (!me.stars) return null;
    const passed = before ? before.above.filter((x) => l.find((y) => y.cardId === x)?.pos > me.pos) : l.filter((x) => x.pos > me.pos && x.stars > 0).map((x) => x.cardId); // أول نجمة بالأسبوع يگدر يدخل بيها فوق غيره
    const victim = passed.map((x) => l.find((y) => y.cardId === x)).sort((a, b) => a.pos - b.pos)[0];
    if (victim) {
      const v = store.card(victim.cardId);
      if (canPush(v)) { const need = gapOf(l, victim); store.notify(v, R.pushText('passed', { name: first(v.name), who: shown(c).name, gap: R.starsN(need), step: genderize(stepOf(v, need, g).text, v.gender) }, { gender: v.gender, turn: store.sent(v.id).all, whoGender: c.gender })); }
    }
    const need = gapOf(l, me); const moved = !before || me.pos < before.pos;
    const line = !moved || l.length < 2 ? '' : R.pushText(me.pos === 1 ? 'first' : 'up', { pos: R.posName(me.pos, me.pos === 1 ? c.gender : 'm'), gap: R.starsN(need) }, { gender: c.gender, turn: me.stars });
    return { pos: me.pos, stars: me.stars, moved, line };
  }

  // ---------- السبت: نقفل الأسبوع اللي خلص مرة وحدة ----------
  function settle() {
    const g = cfg(); const day = today(); const week = weekStart(day); const out = [];
    for (const x of store.groups().filter((y) => !y.closed_at && y.week < week)) {
      const l = standings(x.week, x.grp, g).filter((y) => y.stars > 0); const n = l.length; const until = ymdPlus(ymdPlus(x.week, 7), g.days - 1);
      for (const y of l) {
        const move = R.moveOf(y.pos, n, x.level); const p = R.prizeOf(y.pos, n, g, Boolean(x.prizes)); let prize = null;
        if (p && until >= day && plays(store.card(y.cardId))) prize = store.addPrize({ card_id: y.cardId, source: 'league', kind: p.kind, amount: p.amount, day: ymdPlus(x.week, 7), until });
        store.addResult({ week: x.week, card_id: y.cardId, grp: x.grp, level: x.level, pos: y.pos, n, stars: y.stars, move, next: Math.max(0, Math.min(R.LEVELS.length - 1, x.level + move)), prize_id: prize });
        out.push({ week: x.week, cardId: y.cardId, pos: y.pos, move });
      }
      store.closeGroup(x);
    }
    // زبون الشهر: أكثر نجوم بالشهر اللي خلص
    const prev = monthOf(ymdPlus(`${monthOf(day)}-01`, -1));
    if (g.enabled && g.month && g.from && `${prev}-01` >= firstMonth(g) && !store.months().some((x) => x.month === prev)) {
      const top = monthBoard(prev, g)[0];
      if (top) {
        const until = ymdPlus(`${monthOf(day)}-01`, g.cupDays - 1);
        const prize = until >= day ? store.addPrize({ card_id: top.cardId, source: 'month', kind: 'cup', amount: 1, day: `${monthOf(day)}-01`, until }) : null;
        store.addMonth({ month: prev, card_id: top.cardId, stars: top.stars, prize_id: prize }); out.push({ month: prev, cardId: top.cardId });
      } else store.addMonth({ month: prev, card_id: '', stars: 0, prize_id: null });
    }
    return out;
  }
  // أول شهر ينحسب: الشهر اللي بدأ بيه الدوري (من يوم البداية)
  const firstMonth = (g) => `${monthOf(g.from)}-01`;
  function monthBoard(month, g = cfg()) {
    const from = `${month}-01` < g.from ? g.from : `${month}-01`; const to = ymdPlus(`${nextMonth(month)}-01`, -1);
    return R.order([...starsMap(null, from, to, g).values()].filter((x) => x.stars > 0 && plays(store.card(x.cardId))));
  }

  // ---------- الجوائز ----------
  const activePrizes = (id) => store.prizes(id).filter((p) => !p.used_at && p.until >= today());
  const prizeView = (p, c) => ({ id: p.id, source: p.source, label: R.PRIZE_SOURCE[p.source], kind: p.kind, amount: p.amount, text: R.prizeText(p), until: p.until, untilLabel: dayLabel(p.until), daysLeft: ymdDiff(p.until, today()), lastDay: p.until === today(), addons: p.kind === 'addon' ? R.ADDONS : null });
  // نقاط الدوري تنضاف بأول شراء
  function takePoints(id) { const l = activePrizes(id).filter((p) => p.kind === 'points'); l.forEach((p) => store.usePrize(p, { cups: store.lastBuy(id)?.n || 0 })); return l.reduce((a, p) => a + p.amount, 0); }
  // الكاشير ينطي الإضافة أو الكوب: لازم الشراء مسجل بنفس الزيارة
  function checkPrize(c, prizeId) {
    const p = activePrizes(c.id).find((x) => x.id === Number(prizeId) && x.kind !== 'points');
    if (!p) throw store.fail('no_prize', 'هاي الجائزة انصرفت أو خلص وقتها', 404);
    const buy = store.lastBuy(c.id); const g = cfg();
    if (g.withPurchase && !(buy && Date.now() - Date.parse(buy.at) < 45 * 60000)) throw store.fail('buy_first', `هاي الجائزة ويا شراء. ضيفوا ختم المشروب اللي ${c.gender === 'f' ? 'اشترته' : 'اشتراه'} أول، وبعدها انطوا الجائزة`, 409);
    return { p, buy };
  }
  function handOver(c, prizeId, by = {}) {
    const { p, buy } = checkPrize(c, prizeId);
    store.usePrize(p, { ...by, cups: buy?.n || 0 });
    return prizeView(p, c);
  }

  // ---------- اللي يشوفه الزبون ----------
  const row = (x, id) => ({ pos: x.pos, stars: x.stars, me: x.cardId === id, ...shown(store.card(x.cardId)) });
  function result(c, seenToo = false) {
    const r = store.results(c.id)[0]; if (!r || (r.seen_at && !seenToo) || ymdDiff(today(), r.week) > 20) return null;
    const p = r.prize_id ? store.prizes(c.id).find((x) => x.id === r.prize_id) : null; const l = store.weekResults(r.week, r.grp).sort((a, b) => a.pos - b.pos);
    return { week: r.week, pos: r.pos, of: r.n, stars: r.stars, move: r.move, level: R.levelOf(r.level), next: R.levelOf(r.next), prize: p ? prizeView(p, c) : null, top: l.slice(0, 3).map((x) => ({ pos: x.pos, stars: x.stars, me: x.card_id === c.id, ...shown(store.card(x.card_id)) })) };
  }
  function soonOf(g) { return { enabled: true, soon: true, from: g.from, fromLabel: dayLabel(g.from), level: R.levelOf(0) }; }
  // مختصر الواجهة
  function brief(c) {
    const g = cfg(); if (!g.enabled || !g.from || c.is_staff) return null; settle(); const day = today(); const prizes = activePrizes(c.id).map((p) => prizeView(p, c));
    if (!started(g, day)) return { ...soonOf(g), prizes };
    const week = weekStart(day); const m = store.member(week, c.id); const base = { enabled: true, week, to: ymdPlus(week, 6), endsAt: R.endsAt(ymdPlus(week, 6)), prizes, result: result(c) };
    if (!m) return { ...base, in: false, level: R.levelOf(levelNow(c.id)), prize: g.prizes ? R.prizeText({ kind: 'addon' }) : null };
    const l = standings(week, m.grp, g); const me = l.find((x) => x.cardId === c.id); const need = gapOf(l, me); const up = l[me.pos - 2];
    return {
      ...base, in: true, level: R.levelOf(m.level), n: l.length, me: { pos: me.pos, stars: me.stars }, top: l.slice(0, 3).map((x) => row(x, c.id)),
      next: up ? { need, name: shown(store.card(up.cardId)).name, pos: up.pos, ...(({ way, text }) => ({ way, step: genderize(text, c.gender) }))(stepOf(c, need, g)) } : null,
      zone: R.moveOf(me.pos, l.length, m.level),
    };
  }
  // صفحة الدوري
  function view(c) {
    const g = cfg(); const b = brief(c); if (!b) return { enabled: false };
    const prefs = { nick: c.league_nick || null, hide: Boolean(c.league_hide), mute: Boolean(c.league_mute), shown: shown({ ...c, league_hide: 0 }).name };
    const lp = store.lp(); const base = { ...b, prefs, gender: c.gender, quiet: g.quietDouble && g.quiet ? { ...g.quiet, label: R.quietLabel(g.quiet), now: R.inQuiet(g.quiet, lp.hour) } : null, days: g.days, withPurchase: g.withPurchase, last: b.soon ? null : result(c, true) };
    if (b.soon) return base;
    const month = monthOf(lp.ymd); const mb = g.month ? monthBoard(month, g) : []; const mm = mb.find((x) => x.cardId === c.id); const last = store.months().find((x) => x.card_id);
    base.month = g.month ? { month, to: ymdPlus(`${nextMonth(month)}-01`, -1), top: mb.slice(0, 3).map((x) => row(x, c.id)), me: mm ? { pos: mm.pos, stars: mm.stars, need: mm.pos > 1 ? gapOf(mb, mm) : 0 } : null, last: last ? { month: last.month, stars: last.stars, me: last.card_id === c.id, ...shown(store.card(last.card_id)) } : null } : null;
    base.today = { visit: store.stampRows([c.id], lp.ymd, lp.ymd).some((x) => x.n > 0), round: Math.min(3, store.roundRows([c.id], lp.ymd, lp.ymd)[0]?.stars || 0) };
    if (!b.in) return base;
    const m = store.member(b.week, c.id); const grp = store.groups(b.week).find((x) => x.grp === m.grp); const l = standings(b.week, m.grp, g); const me = l.find((x) => x.cardId === c.id); const n = l.length;
    // أول ثلاثة على المنصة، وبعدهم الجيران. آخر القائمة ما ينعرض لأي أحد
    const near = l.filter((x) => x.pos > 3 && Math.abs(x.pos - me.pos) <= 2 && (x.pos <= me.pos || x.pos < n)); const parts = { visits: me.visits, cups: me.cups, game: me.game, double: me.double };
    return { ...base, near: near.map((x) => row(x, c.id)), up: R.upCount(n, m.level), down: R.downCount(n, m.level), mine: parts, rewards: [1, 2, 3].map((pos) => ({ pos, prize: R.prizeText(R.prizeOf(pos, n, g, Boolean(grp?.prizes))) })), upTo: m.level < R.LEVELS.length - 1 ? R.levelOf(m.level + 1) : null };
  }
  function prefs(c, body = {}) {
    const x = {}; if ('nick' in body) x.league_nick = R.NICKS.some((n) => n.key === body.nick) ? body.nick : null;
    if ('hide' in body) x.league_hide = body.hide ? 1 : 0; if ('mute' in body) x.league_mute = body.mute ? 1 : 0;
    store.setCard(c.id, x); return view(store.card(c.id));
  }
  const seen = (c) => { store.seenResults(c.id); return view(store.card(c.id)); };

  // ---------- الرسائل اللي إلها وقت ----------
  // السبت الساعة 10: الفايزين واللي صعدوا (رسالة خاصة لكل واحد). الجمعة 6 المسا: آخر ساعات
  function timed() {
    const g = cfg(); const lp = store.lp(); const day = lp.ymd; const out = { results: 0, last: 0 }; if (!g.enabled || !started(g, day)) return out;
    settle(); const week = weekStart(day);
    if (lp.hour >= 10 && lp.hour < 22) {
      const prev = ymdPlus(week, -7);
      for (const r of store.weekResults(prev).filter((x) => !x.told_at)) {
        store.tellResult(r); const c = store.card(r.card_id); const p = r.prize_id ? store.prizes(c.id).find((x) => x.id === r.prize_id) : null;
        if (!(r.pos <= 3 || r.move > 0) || ymdDiff(day, week) > 1 || !canPush(c, { cap: false })) continue;
        const t = r.pos <= 3 && r.n >= 3 ? R.pushText('win', { name: first(c.name), pos: R.posName(r.pos, c.gender), prize: genderize(R.winPrize(p, dayLabel(p?.until || day)), c.gender) }, { gender: c.gender, turn: r.stars }) : r.move > 0 ? R.pushText('rise', { name: first(c.name), level: R.levelOf(r.next).name }, { gender: c.gender, turn: r.stars }) : null;
        if (t) { store.notify(c, t, { big: true }); out.results++; }
      }
      for (const x of store.months().filter((y) => y.card_id && !y.told_at)) {
        store.tellMonth(x); const c = store.card(x.card_id); if (!c || !plays(c)) continue; const p = x.prize_id ? store.prizes(c.id).find((y) => y.id === x.prize_id) : null;
        store.notify(c, R.pushText('month', { name: first(c.name), gap: R.starsN(x.stars), prize: genderize(R.winPrize(p, dayLabel(p?.until || day)), c.gender) }, { gender: c.gender }), { big: true }); out.results++;
      }
    }
    if (day === ymdPlus(week, 6) && lp.hour >= 18 && lp.hour < 22 && store.once(`league_last_${week}`)) {
      for (const x of store.groups(week)) {
        const l = standings(week, x.grp, g); if (l.length < 3) continue;
        for (const y of l) {
          const c = store.card(y.cardId); const need = gapOf(l, y); if (!canPush(c) || (y.pos > 1 && need > 40)) continue;
          store.notify(c, R.pushText(y.pos === 1 ? 'hold' : 'last', { name: first(c.name), pos: R.posName(y.pos, y.pos === 1 ? c.gender : 'm'), gap: R.starsN(need), step: genderize(stepOf(c, need, g).text, c.gender) }, { gender: c.gender, turn: y.stars })); out.last++;
        }
      }
    }
    return out;
  }

  // ---------- لوحة المالك: كل جائزة إلها حساب ----------
  function admin() {
    settle(); const g = cfg(); const day = today(); const week = weekStart(day); const month = monthOf(day); const all = store.prizes(); const since = ymdPlus(day, -29);
    const ledger = Object.keys(R.PRIZE_SOURCE).flatMap((source) => ['addon', 'cup', 'points'].map((kind) => {
      const l = all.filter((p) => p.source === source && p.kind === kind && p.day >= since); if (!l.length) return null; const used = l.filter((p) => p.used_at); const cups = used.reduce((a, p) => a + (p.cups || 0), 0);
      const cost = used.reduce((a, p) => a + R.prizeCost(p, g), 0); return { source, kind, label: R.PRIZE_SOURCE[source], text: kind === 'points' ? 'نقاط' : R.prizeText({ kind }), given: l.length, used: used.length, waiting: l.filter((p) => !p.used_at && p.until >= day).length, expired: l.filter((p) => !p.used_at && p.until < day).length, cups, cost, sales: cups * g.priceCup };
    })).filter(Boolean);
    const st = store.starts(); const usedS = st.filter((x) => x.used_at);
    if (st.length) ledger.push({ source: 'start', kind: 'stamp', label: '🌱 ختم البداية', text: 'ختم هدية', given: st.length, used: usedS.length, waiting: st.filter((x) => !x.used_at && x.until >= day).length, expired: st.filter((x) => !x.used_at && x.until < day).length, cups: usedS.reduce((a, x) => a + (x.cups || 0), 0), cost: Math.round(usedS.length * g.costCup / (Number(store.settings().stamps_per_reward) || 10)), sales: usedS.reduce((a, x) => a + (x.cups || 0), 0) * g.priceCup });
    const on = started(g, day); const groups = on ? store.groups(week).map((x) => { const l = standings(week, x.grp, g); return { grp: x.grp, level: R.levelOf(x.level).name, n: l.length, prizes: Boolean(x.prizes), top: l.slice(0, 3).map((y) => { const c = store.card(y.cardId); return { name: c?.name, code: c?.code, stars: y.stars }; }) }; }) : [];
    const mb = on && g.month ? monthBoard(month, g).slice(0, 5).map((x) => { const c = store.card(x.cardId); return { pos: x.pos, name: c?.name, code: c?.code, stars: x.stars }; }) : [];
    return { settings: g, on, fromLabel: g.from ? dayLabel(g.from) : '', week: { from: week, to: ymdPlus(week, 6), players: groups.reduce((a, x) => a + x.n, 0), groups }, month: { month, top: mb }, budget: { spent: spent(month, g), cap: g.cap }, ledger, start: startPreview() };
  }

  // ---------- ختم البداية: للي سجل وما اشترى بعد. المالك يرسله بإيده، مرة وحدة لكل زبون ----------
  function startList() { const had = new Set(store.starts().map((x) => x.card_id)); const edge = Date.now() - 86400000; return store.allCards().filter((c) => plays(c) && !c.visits && !c.total_stamps && !had.has(c.id) && Date.parse(c.created_at) <= edge); }
  function startPreview() { const l = startList(); const g = cfg(); return { n: l.length, notify: l.filter((c) => store.reachable(c)).length, days: g.days, maxCost: Math.round(l.length * g.costCup / (Number(store.settings().stamps_per_reward) || 10)) }; }
  const startText = (c, until) => genderize(`{name}، [ختمك|ختمچ] الأول هدية من عائلة لولو 🌱 [اشتر|اشتري] أول مشروب لحد ${dayLabel(until)} و[خذ|خذي] ختمين بدل واحد ☕`, c.gender).replace('{name}', first(c.name) || 'صديق لولو');
  function sendStart() { const g = cfg(); const until = ymdPlus(today(), g.days - 1); const l = startList(); for (const c of l) { store.addStart({ card_id: c.id, until }); store.notify(c, startText(c, until), { big: true, kind: 'start' }); } return { sent: l.length, until }; }
  const startOf = (id) => { const x = store.starts().find((y) => y.card_id === id); return x && !x.used_at && x.until >= today() ? { until: x.until, untilLabel: dayLabel(x.until) } : null; };
  function takeStart(id, cups) { const x = store.starts().find((y) => y.card_id === id); if (!x || x.used_at || x.until < today()) return false; store.useStart(x, { cups }); return true; }

  // جائزة من برّة الدوري (بطل المطبخ): نفس الدفتر ونفس الشرط
  const givePrize = (p) => store.addPrize(p);

  return { cfg, givePrize, join, mark, onStars, settle, standings, brief, view, prefs, seen, takePoints, checkPrize, handOver, activePrizes, prizeView, timed, admin, sendStart, startPreview, startOf, takeStart, startText, spent, monthBoard, started: () => started(cfg(), today()) };
}
