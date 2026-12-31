// محرك شلّة لولو: نفس الكود بالسيرفر (SQLite) وبالنسخة التجريبية (بالذاكرة). store: طبقة التخزين
import * as H from './shilla.js';
import { DRINKS, drinkById, weekStart, weekEnd, monthUsed, gameSettings, pendingOf, dailyBest } from './kitchen.js';
import { ymdPlus } from './program.js';

const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || 'صديق لولو';
const HOUR = 3600000;
const PING_GAP = 3 * HOUR; // السوالف العادية: إشعار واحد كل 3 ساعات لكل شخص حتى ما نزعجه

export function createShilla(store, kitchen) {
  const today = () => store.lp().ymd;
  const cfg = () => H.shillaSettings(store.settings());
  const err = (card, code, msg, status = 400) => store.error(card, code, msg, status);
  const charOf = (c) => (/^char:/.test(c?.avatar || '') ? c.avatar.slice(5) : null);
  const person = (m) => { const c = store.card(m.card_id); return { id: m.pub, name: firstName(c?.name), gender: c?.gender || 'm', char: charOf(c), stage: c && kitchen.outfit ? kitchen.outfit(c) : 0 }; };
  const on = (card) => { if (!cfg().enabled) throw err(card, 'shilla_off', 'الشلّة مسكرة هسه. [جرب|جربي] بعدين', 409); };
  // شلّة الزبون، أو غلط واضح إذا ما عنده
  function mine(card) {
    on(card); const me = store.memberOf(card.id); const s = me && store.shilla(me.shilla_id);
    if (!s) throw err(card, 'no_shilla', '[إنت|إنتِ] مو بشلّة هسه', 409);
    return { me, s, members: store.members(s.id) };
  }
  const peer = (card, members, pub) => { const m = members.find((x) => x.pub === String(pub || '')); if (!m) throw err(card, 'no_member', 'هذا الشخص مو بالشلّة', 404); return m; };
  const sys = (s, key, card, data = {}) => store.addMsg({ shilla_id: s.id, card_id: card?.id || null, kind: 'sys', key, data });

  // إشعار لباقي الشلّة. soft: السوالف العادية ما تزعج أكثر من مرة كل 3 ساعات
  function ping(s, except, textOf, { soft = false, only = null } = {}) {
    for (const m of store.members(s.id)) {
      if (m.card_id === except || m.muted || (only && m.card_id !== only)) continue;
      if (soft && m.pinged_at && Date.now() - Date.parse(m.pinged_at) < PING_GAP) continue;
      const c = store.card(m.card_id); if (!c) continue; store.setMember(m, { pinged_at: store.now() }); store.notify(c, textOf(c.gender === 'f', c));
    }
  }

  // ---------- الكوب الكبير ----------
  const fromFor = (m, week) => { const j = store.lp(new Date(m.joined_at)).ymd; return j > week ? j : week; };
  function dropsOf(m, week, duels) {
    const from = fromFor(m, week); const to = weekEnd(week); let stars = 0;
    for (const [ymd, b] of dailyBest(store.rounds(m.card_id))) if (ymd >= from && ymd <= to) stars += b.stars;
    const visits = new Set(store.visitDays(m.card_id, from).filter((y) => y <= to)).size;
    const d = duels.filter((x) => x.done_at && x.day >= week && x.day <= to && (x.a === m.card_id || x.b === m.card_id));
    const duel = d.reduce((n, x) => n + (x.winner === m.card_id ? H.DROPS.duelWin : H.DROPS.duel), 0);
    return { stars, visits, drops: stars + visits * H.DROPS.visit + duel };
  }
  function cupOf(s, members = store.members(s.id), week = weekStart(today())) {
    const duels = store.duels(s.id); const list = members.map((m) => ({ m, ...dropsOf(m, week, duels) })); const have = list.reduce((n, x) => n + x.drops, 0); const goal = H.cupGoal(members.length);
    return { week, list, have, goal, full: members.length > 1 && have >= goal, avg: members.length ? have / members.length : 0 };
  }
  // نقاط الشلّة: ضمن نفس حد الشهر مال اللعب
  function award(cardId, key, want, { now = false } = {}) {
    const day = today(); const g = gameSettings(store.settings()); const all = [...store.points(cardId), ...store.extra(cardId)];
    if (store.extra(cardId).some((x) => x.key === key)) return 0;
    const n = Math.min(want, Math.max(0, g.monthCap - monthUsed(all, day)));
    store.addExtra({ card_id: cardId, key, ymd: day, points: n, until: ymdPlus(day, g.pendingDays - 1), taken_at: now ? store.now() : null });
    return n;
  }
  // امتلى الكوب؟ كل واحد شارك بقطرة وحدة على الأقل ياخذ نقاطه (معلقة لحد ما يشتري)
  function checkCup(s) {
    const cup = cupOf(s); if (!cup.full || !store.addCup({ shilla_id: s.id, week: cup.week, drops: cup.have })) return false;
    const g = cfg(); sys(s, 'cupfull', null, { points: g.cupPoints });
    for (const x of cup.list) {
      const got = x.drops > 0 ? award(x.m.card_id, `cup:${s.id}:${cup.week}`, g.cupPoints) : 0; const c = store.card(x.m.card_id); if (!c || x.m.muted) continue; const f = c.gender === 'f';
      store.notify(c, got ? `🧋 امتلى كوب «${s.name}»! ${f ? 'إلچ' : 'إلك'} ${got} نقاط، تنضاف بأول مشروب ${f ? 'تشترينه' : 'تشتريه'}` : `🧋 امتلى كوب «${s.name}»! ${f ? 'العبي وياهم' : 'العب وياهم'} الأسبوع الجاي حتى ${f ? 'تاخذين' : 'تاخذ'} النقاط هم`, { big: true });
    }
    return true;
  }

  // ---------- أحداث من برّا: ختم شراء، وجولة لعب ----------
  // ختم شراء: 3 من الشلّة اشتروا بنفس اليوم؟ كل واحد منهم ياخذ نقاطه هسه
  function onStamp(cardId) {
    const me = store.memberOf(cardId); const g = cfg(); if (!me || !g.enabled) return 0; const s = store.shilla(me.shilla_id); if (!s) return 0;
    const day = today(); const here = store.members(s.id).filter((m) => store.visitDays(m.card_id, day).includes(day)); let own = 0;
    if (here.length >= g.meetNeed && g.meetPoints) {
      const fresh = []; const key = `meet:${s.id}:${day}`;
      for (const m of here) { if (store.extra(m.card_id).some((x) => x.key === key)) continue; const n = award(m.card_id, key, g.meetPoints, { now: true }); fresh.push(m); if (!n) continue; if (m.card_id === cardId) own = n; else store.give(m.card_id, n, 'shilla_meet'); }
      if (fresh.length > 1) sys(s, 'met', null, { names: here.map((m) => person(m).name), points: g.meetPoints });
    }
    checkCup(s); return own;
  }
  const openDuels = (sid) => store.duels(sid).filter((d) => !d.done_at && Date.parse(d.at) + H.DUEL_HOURS * HOUR > Date.now());
  // التحديات اللي دورها على هذا الزبون: كل وحدة برقمها وصاحبها، حتى اللعبة تفتح التحدي اللي ضغط عليه بالضبط
  const duelTurns = (cardId) => {
    const me = cfg().enabled && store.memberOf(cardId); if (!me) return [];
    return openDuels(me.shilla_id).filter((d) => (d.a === cardId && d.a_score == null) || (d.b === cardId && d.b_score == null)).map((d) => {
      const mine = d.a === cardId; const o = store.card(mine ? d.b : d.a);
      return { id: d.id, drink: d.drink, name: firstName(o?.name), gender: o?.gender || 'm', char: charOf(o), score: mine ? d.b_score : d.a_score, hours: Math.max(1, Math.ceil((Date.parse(d.at) + H.DUEL_HOURS * HOUR - Date.now()) / HOUR)) };
    });
  };
  // duel: رقم التحدي اللي انلعبت الجولة علموده. الجولات العادية ما تأثر على أي تحدي
  function onRound(cardId, { drink, score, duel = null }) {
    const me = store.memberOf(cardId); if (!me || !cfg().enabled) return null; const s = store.shilla(me.shilla_id); if (!s) return null; let out = null;
    for (const d of openDuels(s.id).filter((x) => x.id === duel && x.drink === drink)) {
      const side = d.a === cardId && d.a_score == null ? 'a' : d.b === cardId && d.b_score == null ? 'b' : null; if (!side) continue;
      store.setDuel(d, { [`${side}_score`]: score }); const other = side === 'a' ? d.b : d.a; const os = side === 'a' ? d.b_score : d.a_score; const oc = store.card(other); const mc = store.card(cardId); const of = oc?.gender === 'f';
      out = { name: firstName(oc?.name), gender: oc?.gender || 'm', mine: score, theirs: os };
      if (os == null) { ping(s, cardId, (f) => `🎯 ${firstName(mc.name)} ${mc.gender === 'f' ? 'جابت' : 'جاب'} ${score} بـ${drinkById(drink).name}. ${f ? 'دورچ تكسريها!' : 'دورك تكسرها!'}`, { only: other }); continue; }
      const winner = score === os ? null : score > os ? cardId : other; store.setDuel(d, { done_at: store.now(), day: today(), winner });
      store.addMsg({ shilla_id: s.id, card_id: null, kind: 'duelend', key: String(d.id), data: { duel: d.id } });
      ping(s, cardId, () => (winner == null ? `🤝 تعادلتوا ${score} و${os} بـ${drinkById(drink).name}!` : winner === other ? `👑 ${of ? 'فزتي' : 'فزت'} بالتحدي على ${firstName(mc.name)}: ${os} مقابل ${score}` : `😅 ${firstName(mc.name)} ${mc.gender === 'f' ? 'كسرت' : 'كسر'} ${of ? 'نتيجتچ' : 'نتيجتك'}: ${score} مقابل ${os}. ${of ? 'ردّيها!' : 'ردّها!'}`), { only: other });
    }
    checkCup(s); return out;
  }
  // النقاط المعلقة (الكوب الكبير) تتفعل ويا أول شراء
  function takePending(cardId) { const l = pendingOf(store.extra(cardId), today()); l.forEach((x) => store.takeExtra(x)); return l.reduce((a, x) => a + x.points, 0); }

  // ---------- شلّة الأسبوع: بمعدل القطرات للشخص، حتى الشلّة الصغيرة عدها فرصة ----------
  function board(week = weekStart(today())) {
    return store.all().map((s) => { const m = store.members(s.id); const c = m.length > 1 ? cupOf(s, m, week) : null; return c && c.have > 0 ? { id: s.id, name: s.name, emblem: s.emblem, avg: Math.round(c.avg * 10) / 10, members: m.length } : null; })
      .filter(Boolean).sort((a, b) => b.avg - a.avg || a.id - b.id).map((x, i) => ({ ...x, position: i + 1 }));
  }
  // تبويب «الشلّة» بصفحة الدوري: أول ثلاث شلل، ومكان شلّته
  function weekTop(card) {
    if (!cfg().enabled) return { enabled: false }; const t = board(); const me = store.memberOf(card.id); const s = me && store.shilla(me.shilla_id); const v = (x) => ({ position: x.position, name: x.name, emblem: x.emblem, avg: x.avg, members: x.members, me: x.id === s?.id });
    const mine = s ? t.find((x) => x.id === s.id) : null; const up = mine && t[mine.position - 2];
    return { enabled: true, joined: Boolean(s), alone: Boolean(s) && store.members(s.id).length < 2, name: s?.name || null, emblem: s?.emblem || null, of: t.length, top: t.slice(0, 3).map(v), me: mine ? v(mine) : null, need: up ? Math.round((up.avg - mine.avg) * 10) / 10 : 0 };
  }
  const lastWinner = () => { const b = board(ymdPlus(weekStart(today()), -7))[0]; return b || null; };

  // ---------- العرض ----------
  function msgView(x, meId, P, duels) {
    const who = x.card_id && P.get(x.card_id); const d = x.data || {}; const hearts = d.hearts || [];
    const o = { id: x.id, kind: x.kind, key: x.key, at: x.at, mine: x.card_id === meId, from: who || (x.card_id ? { name: d.name || firstName(store.card(x.card_id)?.name), gender: store.card(x.card_id)?.gender || 'm', char: charOf(store.card(x.card_id)), gone: true } : null), hearts: hearts.length, loved: hearts.includes(meId) };
    if (x.kind === 'say') { const t = d.to && P.get(d.to); o.text = H.sayText(x.key, { from: o.from?.gender, to: t || null }); if (t) o.toMe = d.to === meId; }
    if (x.kind === 'duel' || x.kind === 'duelend') { const z = duels.find((y) => y.id === d.duel); if (z) o.duel = duelView(z, meId, P); }
    if (x.kind === 'meet') { const yes = d.yes || [], no = d.no || []; o.meet = { when: H.meetByKey(x.key)?.t || '', yes: yes.map((id) => P.get(id)?.name).filter(Boolean), no: no.map((id) => P.get(id)?.name).filter(Boolean), my: yes.includes(meId) ? 'yes' : no.includes(meId) ? 'no' : null }; }
    if (x.kind === 'sys') Object.assign(o, { points: d.points, names: d.names, name: d.name || o.from?.name });
    return o;
  }
  const nameOf = (id, P) => P.get(id) || { name: firstName(store.card(id)?.name), gender: store.card(id)?.gender || 'm', char: charOf(store.card(id)) };
  function duelView(d, meId, P) {
    const side = d.a === meId ? 'a' : d.b === meId ? 'b' : null; const left = Date.parse(d.at) + H.DUEL_HOURS * HOUR - Date.now();
    return { id: d.id, drink: d.drink, drinkName: drinkById(d.drink)?.name, a: { ...nameOf(d.a, P), score: d.a_score, win: d.winner === d.a }, b: { ...nameOf(d.b, P), score: d.b_score, win: d.winner === d.b }, done: Boolean(d.done_at), late: !d.done_at && left <= 0, hours: Math.max(0, Math.ceil(left / HOUR)), my: side, turn: Boolean(side && !d.done_at && left > 0 && d[`${side}_score`] == null) };
  }
  const unreadOf = (s, me) => store.msgs(s.id, 60).filter((x) => x.id > (me.seen_id || 0) && x.card_id !== me.card_id).length;

  function view(card) {
    const g = cfg(); const base = { enabled: g.enabled, settings: g, max: H.SHILLA_MAX }; if (!g.enabled) return base;
    const me = store.memberOf(card.id); const s = me && store.shilla(me.shilla_id);
    if (!s) return { ...base, joined: false };
    const members = store.members(s.id); const duels = store.duels(s.id); const cup = cupOf(s, members); const day = today();
    const P = new Map(members.map((m) => [m.card_id, person(m)])); const table = board(); const pos = table.find((x) => x.id === s.id); const won = lastWinner();
    const done = store.cups(s.id).some((x) => x.week === cup.week); const minOpen = kitchen.openDrinks(card.id);
    return {
      ...base, joined: true, name: s.name, emblem: s.emblem, code: s.code, owner: s.owner_id === card.id, muted: Boolean(me.muted), me: me.pub,
      members: cup.list.map((x) => { const best = dailyBest(store.rounds(x.m.card_id)).get(day); return { ...P.get(x.m.card_id), me: x.m.card_id === card.id, owner: x.m.card_id === s.owner_id, drops: x.drops, today: best ? best.best : null, here: store.visitDays(x.m.card_id, day).includes(day) }; }).sort((a, b) => b.me - a.me || b.drops - a.drops),
      cup: { have: Math.min(cup.have, cup.goal), goal: cup.goal, left: Math.max(0, cup.goal - cup.have), pct: Math.min(100, Math.round((cup.have / cup.goal) * 100)), full: done || cup.full, mine: cup.list.find((x) => x.m.card_id === card.id)?.drops || 0, to: weekEnd(cup.week), points: g.cupPoints, drink: 1 + (Math.floor(Date.parse(`${cup.week}T12:00:00Z`) / 604800000) % 6) },
      meet: { need: g.meetNeed, points: g.meetPoints, here: members.filter((m) => store.visitDays(m.card_id, day).includes(day)).length },
      week: { position: pos?.position || null, of: table.length, avg: pos?.avg || 0, top: table.slice(0, 3).map((x) => ({ position: x.position, name: x.name, emblem: x.emblem, avg: x.avg, me: x.id === s.id })), crown: Boolean(won && won.id === s.id) },
      duels: openDuels(s.id).map((d) => duelView(d, card.id, P)), drinks: minOpen,
      msgs: store.msgs(s.id, 60).map((x) => msgView(x, card.id, P, duels)), unread: unreadOf(s, me), seen: me.seen_id || 0,
    };
  }
  // خفيف لصفحة الكارت
  function brief(card) {
    const g = cfg(); if (!g.enabled) return { enabled: false }; const me = store.memberOf(card.id); const s = me && store.shilla(me.shilla_id); if (!s) return { enabled: true, joined: false, cupPoints: g.cupPoints };
    const members = store.members(s.id); const cup = cupOf(s, members); const P = new Map(members.map((m) => [m.card_id, person(m)]));
    const unread = unreadOf(s, me); const lm = unread ? store.msgs(s.id, 60).filter((x) => x.card_id && x.card_id !== card.id && x.kind !== 'sys' && P.has(x.card_id)).at(-1) : null;
    const last = lm ? { name: P.get(lm.card_id).name, text: H.shortText(msgView(lm, card.id, P, store.duels(s.id))) } : null; // آخر سالفة ما انشافت
    return { enabled: true, joined: true, last, name: s.name, emblem: s.emblem, members: members.map((m) => ({ ...P.get(m.card_id), me: m.card_id === card.id })), pct: Math.min(100, Math.round((cup.have / cup.goal) * 100)), left: Math.max(0, cup.goal - cup.have), full: cup.full, unread, turn: openDuels(s.id).map((d) => duelView(d, card.id, P)).find((d) => d.turn) || null };
  }
  // بطاقة الدعوة: تنشاف قبل الدخول
  function preview(code) {
    const s = cfg().enabled ? store.byInvite(H.cleanInvite(code)) : null; if (!s) return null; const m = store.members(s.id); const owner = store.card(s.owner_id);
    return { name: s.name, emblem: s.emblem, members: m.map(person).map(({ name, char, gender, stage }) => ({ name, char, gender, stage })), by: firstName(owner?.name), full: m.length >= H.SHILLA_MAX };
  }

  // ---------- الأوامر ----------
  const checkName = (card, name) => { const n = H.cleanShillaName(name); if (!n) throw err(card, 'bad_name', '[اكتب|اكتبي] اسم للشلّة من حرفين لـ 24 حرف، بدون أرقام هواتف'); return n; };
  function create(card, { name, emblem } = {}) {
    on(card); if (store.memberOf(card.id)) throw err(card, 'in_shilla', '[إنت|إنتِ] بشلّة هسه. [اطلع|اطلعي] منها أول', 409);
    const s = store.addShilla({ name: checkName(card, name), emblem: H.emblemOf(emblem).key, owner_id: card.id }); store.addMember({ shilla_id: s.id, card_id: card.id }); sys(s, 'made', card); return view(card);
  }
  function join(card, code) {
    on(card); const s = store.byInvite(H.cleanInvite(code)); if (!s) throw err(card, 'bad_code', 'رمز الدعوة مو صحيح أو انتهى. [اطلب|اطلبي] رمز جديد من [صديقك|صديقچ]', 404);
    const me = store.memberOf(card.id); if (me?.shilla_id === s.id) return view(card);
    if (me) throw err(card, 'in_shilla', `[إنت|إنتِ] بشلّة «${store.shilla(me.shilla_id)?.name}». [اطلع|اطلعي] منها أول وبعدين [ادخل|ادخلي] هاي`, 409);
    if (store.members(s.id).length >= H.SHILLA_MAX) throw err(card, 'full', `الشلّة كملت ${H.SHILLA_MAX} أشخاص`, 409);
    const old = store.msgs(s.id, 1).at(-1)?.id || 0; store.addMember({ shilla_id: s.id, card_id: card.id }); store.setMember(store.memberOf(card.id), { seen_id: old }); // السوالف القديمة مو «جديدة» عليه
    sys(s, 'joined', card); ping(s, card.id, () => `👋 ${firstName(card.name)} ${card.gender === 'f' ? 'دخلت' : 'دخل'} شلّة «${s.name}»`); return view(card);
  }
  function drop(s, m, key, by) {
    const c = store.card(m.card_id); store.removeMember(m); const left = store.members(s.id);
    if (!left.length) return store.closeShilla(s); store.addMsg({ shilla_id: s.id, card_id: null, kind: 'sys', key, data: { name: firstName(c?.name), gender: c?.gender, by } });
    if (s.owner_id === m.card_id) store.setShilla(s, { owner_id: left[0].card_id });
  }
  function leave(card) { const { me, s } = mine(card); drop(s, me, 'left'); return view(card); }
  const needOwner = (card, s) => { if (s.owner_id !== card.id) throw err(card, 'not_owner', 'بس اللي سوّى الشلّة يگدر يغير هذا', 403); };
  function remove(card, pub) { const { s, members } = mine(card); needOwner(card, s); const m = peer(card, members, pub); if (m.card_id === card.id) throw err(card, 'self', 'حتى [تطلع|تطلعين] [اضغط|اضغطي] «اطلع من الشلّة»'); drop(s, m, 'removed'); store.newCode(s); return view(card); }
  function edit(card, { name, emblem, code } = {}) {
    const { s } = mine(card); needOwner(card, s); if (name !== undefined) { const n = checkName(card, name); if (n !== s.name) { store.setShilla(s, { name: n }); sys(s, 'renamed', card, { name: n }); } }
    if (emblem !== undefined) store.setShilla(s, { emblem: H.emblemOf(emblem).key }); if (code) store.newCode(s); return view(card);
  }
  function post(card, { kind, key, to } = {}) {
    const { me, s, members } = mine(card); const f = card.gender === 'f'; const n = firstName(card.name);
    if (store.msgs(s.id, 12).filter((x) => x.card_id === card.id && Date.now() - Date.parse(x.at) < 20000).length >= 6) throw err(card, 'slow', 'شوية شوية 😄 [انتظر|انتظري] كم ثانية', 429);
    let m;
    if (kind === 'say') {
      const x = H.sayByKey(key); if (!x) throw err(card, 'bad_say', 'هاي الجملة مو موجودة'); const t = to && x.one ? peer(card, members, to) : null; if (t && t.card_id === card.id) throw err(card, 'self', '[اختار|اختاري] غير [نفسك|نفسچ] 😄');
      m = store.addMsg({ shilla_id: s.id, card_id: card.id, kind, key, data: t ? { to: t.card_id } : {} }); const tp = t && person(t);
      if (t) ping(s, card.id, () => `💬 ${n}: ${H.sayText(key, { from: card.gender, to: tp })}`, { only: t.card_id }); else ping(s, card.id, () => `💬 ${n} بشلّة «${s.name}»: ${H.sayText(key, { from: card.gender })}`, { soft: key !== 'here' && key !== 'way' });
    } else if (kind === 'sticker') {
      const x = H.stickerByKey(key); if (!x) throw err(card, 'bad_sticker', 'هذا الملصق مو موجود'); m = store.addMsg({ shilla_id: s.id, card_id: card.id, kind, key, data: {} }); ping(s, card.id, () => `💬 ${n} ${f ? 'دزت' : 'دز'} ملصق «${x.t}»`, { soft: true });
    } else if (kind === 'meet') {
      const x = H.meetByKey(key); if (!x) throw err(card, 'bad_meet', '[اختار|اختاري] وقت من القائمة'); m = store.addMsg({ shilla_id: s.id, card_id: card.id, kind, key, data: { yes: [card.id], no: [] } }); ping(s, card.id, (o) => `📍 ${n} ${f ? 'تگول' : 'يگول'}: نتلاقى بـ CHA i ENJOY ${x.t}؟ ${o ? 'جاية؟' : 'جاي؟'}`);
    } else throw err(card, 'bad_kind', 'هالنوع مو موجود');
    store.setMember(me, { seen_id: m.id }); return view(card);
  }
  const msgOf = (card, s, id) => { const x = store.msg(s.id, Number(id)); if (!x) throw err(card, 'no_msg', 'هاي الرسالة ما موجودة', 404); return x; };
  function heart(card, id) { const { s } = mine(card); const x = msgOf(card, s, id); const h = x.data.hearts || []; store.setMsg(x, { ...x.data, hearts: h.includes(card.id) ? h.filter((y) => y !== card.id) : [...h, card.id] }); return view(card); }
  function rsvp(card, id, yes) {
    const { s } = mine(card); const x = msgOf(card, s, id); if (x.kind !== 'meet') throw err(card, 'no_msg', 'هاي الرسالة ما موجودة', 404); const rest = (l) => (l || []).filter((y) => y !== card.id); const was = (x.data.yes || []).includes(card.id);
    store.setMsg(x, { ...x.data, yes: yes ? [...rest(x.data.yes), card.id] : rest(x.data.yes), no: yes ? rest(x.data.no) : [...rest(x.data.no), card.id] }); if (yes && !was && x.card_id && x.card_id !== card.id) ping(s, card.id, () => `🙌 ${firstName(card.name)} ${card.gender === 'f' ? 'جاية' : 'جاي'} ${H.meetByKey(x.key)?.t || ''}`, { only: x.card_id }); return view(card);
  }
  function duel(card, { to, drink } = {}) {
    const { me, s, members } = mine(card); const t = peer(card, members, to); if (t.card_id === card.id) throw err(card, 'self', '[تحدى|تحدي] غير [نفسك|نفسچ] 😄'); const d = drinkById(drink);
    if (!d || !kitchen.openDrinks(card.id).includes(d.id)) throw err(card, 'locked', 'هذا المشروب بعده مقفول [عندك|عندچ]', 409);
    const open = openDuels(s.id); if (open.some((x) => (x.a === card.id && x.b === t.card_id) || (x.b === card.id && x.a === t.card_id))) throw err(card, 'duel_open', 'بينكم تحدي بعده ما خلص', 409); if (open.filter((x) => x.a === card.id).length >= 3) throw err(card, 'duel_many', '[عندك|عندچ] 3 تحديات مفتوحة. [كملها|كمليها] أول', 409);
    const z = store.addDuel({ shilla_id: s.id, drink: d.id, a: card.id, b: t.card_id }); const m = store.addMsg({ shilla_id: s.id, card_id: card.id, kind: 'duel', key: String(z.id), data: { duel: z.id } }); store.setMember(me, { seen_id: m.id });
    ping(s, card.id, (f) => `🎯 ${firstName(card.name)} ${card.gender === 'f' ? 'تتحداك' : 'يتحداك'} بـ${d.name}! ${f ? 'عندچ' : 'عندك'} يومين`.replace(/تحداك/, f ? 'تحداچ' : 'تحداك'), { only: t.card_id }); return { ...view(card), duelId: z.id };
  }
  function seen(card) { const { me, s } = mine(card); const l = store.msgs(s.id, 1).at(-1); if (l && l.id > (me.seen_id || 0)) store.setMember(me, { seen_id: l.id }); return { ok: true }; }
  function mute(card, v) { const { me } = mine(card); store.setMember(me, { muted: v ? 1 : 0 }); return view(card); }
  function report(card, { reason, about } = {}) {
    const { s, members } = mine(card); const r = H.REPORT_REASONS.find((x) => x.k === reason); if (!r) throw err(card, 'bad_reason', '[اختار|اختاري] سبب التبليغ'); const m = about ? peer(card, members, about) : null;
    store.addReport({ shilla_id: s.id, card_id: card.id, about_id: m?.card_id || null, reason: r.k }); store.tellOwner(`${card.name || firstName('')}: ${r.t}${m ? ` (${store.card(m.card_id)?.name})` : ''}`, s); return { ok: true };
  }

  // ---------- صاحب المحل ----------
  function admin() {
    const g = cfg(); const rows = store.all().map((s) => { const m = store.members(s.id); const c = cupOf(s, m); return { id: s.id, name: s.name, emblem: s.emblem, at: s.created_at, members: m.map((x) => { const k = store.card(x.card_id); return { name: k?.name || '—', code: k?.code, owner: x.card_id === s.owner_id, drops: c.list.find((y) => y.m === x)?.drops || 0 }; }), have: c.have, goal: c.goal, msgs: store.msgCount(s.id), cups: store.cups(s.id).length }; }).sort((a, b) => b.have / b.goal - a.have / a.goal);
    const names = new Map(store.everyShilla().map((s) => [s.id, s.name])); const extra = store.allExtra(ymdPlus(today(), -29));
    return {
      settings: g, shillas: rows, people: rows.reduce((n, x) => n + x.members.length, 0),
      points: { given: extra.filter((x) => x.taken_at).reduce((n, x) => n + x.points, 0), pending: extra.filter((x) => !x.taken_at && x.until >= today()).reduce((n, x) => n + x.points, 0) }, meets: new Set(extra.filter((x) => x.key.startsWith('meet:')).map((x) => x.key)).size,
      reports: store.reports().map((x) => ({ id: x.id, shilla: x.shilla_id, shillaName: names.get(x.shilla_id) || '—', open: Boolean(store.shilla(x.shilla_id)), by: store.card(x.card_id)?.name || '—', about: x.about_id ? store.card(x.about_id)?.name || '—' : null, reason: H.REPORT_REASONS.find((r) => r.k === x.reason)?.t || '', at: x.at })),
    };
  }
  function adminDelete(id) { const s = store.shilla(Number(id)); if (!s) return false; for (const m of store.members(s.id)) store.removeMember(m); store.closeShilla(s); return true; }
  const adminReportDone = (id) => store.doneReport(Number(id));
  // حذف حساب: يطلع من شلته
  function forget(cardId) { const m = store.memberOf(cardId); const s = m && store.shilla(m.shilla_id); if (s) drop(s, m, 'left'); }

  // كل أوامر الصفحة من مكان واحد (السيرفر والنسخة التجريبية)
  const ACTS = {
    create, edit, post, duel, report, join: (c, b) => join(c, b.code), leave: (c) => leave(c), remove: (c, b) => remove(c, b.id), heart: (c, b) => heart(c, b.id), rsvp: (c, b) => rsvp(c, b.id, b.yes === true), seen: (c) => seen(c), mute: (c, b) => mute(c, b.on === true),
  };
  function act(card, name, body) { if (!Object.hasOwn(ACTS, name)) throw err(card, 'bad_act', 'هالطلب مو موجود', 404); return ACTS[name](card, body && typeof body === 'object' ? body : {}); }

  return { act, view, brief, weekTop, preview, create, join, leave, remove, edit, post, heart, rsvp, duel, seen, mute, report, onStamp, onRound, takePending, duelTurns, admin, adminDelete, adminReportDone, forget, cupOf, board };
}
export const DUEL_DRINKS = DRINKS.length;
