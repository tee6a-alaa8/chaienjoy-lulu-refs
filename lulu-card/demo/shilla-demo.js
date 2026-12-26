// شلّة لولو بالنسخة التجريبية: تخزين بالذاكرة، شلّة جاهزة للعرض، وأصدقاء يردّون حتى تبين السوالف شلون تصير
import { ymdPlus } from '../src/shared/program.js';
import { weekStart } from '../src/shared/kitchen.js';

export function shillaStore(D, h) {
  const id = (k) => { D.seq[k] = (D.seq[k] || 0) + 1; return D.seq[k]; };
  const set = (row, x) => Object.assign(row, x);
  return {
    lp: h.lp, now: h.now, settings: h.settings, card: h.card, error: h.error, rounds: h.rounds, points: h.points, visitDays: h.visitDays, notify: h.notify, give: h.give, tellOwner: () => {},
    shilla: (i) => D.shillas.find((s) => s.id === i && !s.closed_at) || null, all: () => D.shillas.filter((s) => !s.closed_at), everyShilla: () => D.shillas,
    byInvite: (c) => (c && D.shillas.find((s) => s.code === c && !s.closed_at)) || null,
    addShilla: (s) => { const r = { id: id('s'), code: h.code(), created_at: h.now(), closed_at: null, ...s }; D.shillas.push(r); return r; },
    setShilla: set, newCode: (s) => { s.code = h.code(); },
    closeShilla: (s) => { s.closed_at = h.now(); D.msgs = D.msgs.filter((m) => m.shilla_id !== s.id); D.duels = D.duels.filter((d) => d.shilla_id !== s.id); },
    memberOf: (c) => D.members.find((m) => m.card_id === c) || null, members: (s) => D.members.filter((m) => m.shilla_id === s),
    addMember: (m) => D.members.push({ pub: h.pub(), joined_at: h.now(), seen_id: 0, muted: 0, pinged_at: null, ...m }), removeMember: (m) => { D.members = D.members.filter((x) => x !== m); }, setMember: set,
    msgs: (s, n) => D.msgs.filter((m) => m.shilla_id === s).slice(-n), msg: (s, i) => D.msgs.find((m) => m.shilla_id === s && m.id === i) || null, msgCount: (s) => D.msgs.filter((m) => m.shilla_id === s).length,
    addMsg: (m) => { const r = { id: id('m'), at: h.now(), data: {}, ...m }; D.msgs.push(r); return r; }, setMsg: (x, data) => { x.data = data; },
    duels: (s) => D.duels.filter((d) => d.shilla_id === s), setDuel: set, addDuel: (d) => { const r = { id: id('d'), a_score: null, b_score: null, winner: null, day: null, done_at: null, at: h.now(), ...d }; D.duels.push(r); return r; },
    cups: (s) => D.cups.filter((c) => c.shilla_id === s), addCup: (x) => { if (D.cups.some((c) => c.shilla_id === x.shilla_id && c.week === x.week)) return false; D.cups.push({ ...x, at: h.now() }); return true; },
    extra: (c) => D.points.filter((p) => p.card_id === c), allExtra: (since) => D.points.filter((p) => p.ymd >= since), addExtra: (p) => D.points.push({ ...p }), takeExtra: (p) => { p.taken_at = h.now(); },
    addReport: (r) => D.reports.push({ id: id('r'), at: h.now(), done_at: null, ...r }), reports: () => D.reports.filter((r) => !r.done_at).reverse(), doneReport: (i) => { const r = D.reports.find((x) => x.id === i); if (r) r.done_at = h.now(); return Boolean(r); },
  };
}

// شلّة أول زبون (٤ أصدقاء) وشلتين غيرها، ويا سوالف وتحدي مفتوح ودعوة تنتظر
export function sampleShilla(cards, now) {
  const D = { seq: {}, shillas: [], members: [], msgs: [], duels: [], cups: [], points: [], reports: [] };
  const L = cards.filter((c) => !c.is_staff).slice(0, 12); if (L.length < 4) return D;
  const ago = (min) => new Date(now - min * 60000).toISOString(); const day = 1440; let pub = 0;
  const make = (code, name, emblem, list, back) => { const id = (D.seq.s = (D.seq.s || 0) + 1); D.shillas.push({ id, code, name, emblem, owner_id: list[0].id, created_at: ago(back), closed_at: null }); list.forEach((c, i) => D.members.push({ pub: `f${(pub += 1)}`, shilla_id: id, card_id: c.id, joined_at: ago(back - i * 30), seen_id: 0, muted: 0, pinged_at: null })); return id; };
  const [me, a, b, c] = L; const s1 = make('LULU24', 'أبطال البوبل', 'bobo', [a, me, b, c], 12 * day);
  if (L.length >= 7) make('NOOR77', 'ربع الجامعة', 'matcha', L.slice(4, 7), 20 * day);
  if (L.length >= 9) make('STAR88', 'شلّة السهر', 'star', L.slice(7, 9), 9 * day);
  const msg = (min, who, kind, key, data = {}) => { const id = (D.seq.m = (D.seq.m || 0) + 1); D.msgs.push({ id, shilla_id: s1, card_id: who?.id || null, kind, key, data, at: ago(min) }); return id; };
  const duel = (x) => { const id = (D.seq.d = (D.seq.d || 0) + 1); D.duels.push({ id, shilla_id: s1, a_score: null, b_score: null, winner: null, day: null, done_at: null, ...x }); return id; };
  msg(3 * day, a, 'sys', 'joined'); msg(2 * day + 50, b, 'say', 'crave'); msg(2 * day + 46, a, 'sticker', 'bunduq-run');
  const old = duel({ drink: 8, a: b.id, b: a.id, a_score: 74, b_score: 81, winner: a.id, at: ago(1500), done_at: ago(1380), day: ymdPlus(new Date(now).toISOString().slice(0, 10), -1) });
  msg(1500, b, 'duel', String(old), { duel: old }); msg(1380, null, 'duelend', String(old), { duel: old }); msg(1370, b, 'sticker', 'luna-pout'); msg(1366, a, 'say', 'praise', { to: me.id, hearts: [b.id] });
  msg(190, c, 'say', 'fill', { hearts: [a.id, b.id] }); msg(95, a, 'meet', 'today8', { yes: [a.id, c.id], no: [] });
  const open = duel({ drink: 16, a: b.id, b: me.id, a_score: 78, at: ago(42) }); const last = msg(42, b, 'duel', String(open), { duel: open }); msg(40, b, 'sticker', 'lulu-dare');
  const open2 = duel({ drink: 8, a: c.id, b: a.id, a_score: 72, at: ago(31) }); msg(31, c, 'duel', String(open2), { duel: open2 });
  D.members.filter((m) => m.shilla_id === s1).forEach((m) => { m.seen_id = m.card_id === me.id ? last - 2 : m.card_id === a.id ? last + 1 : last + 2; });
  D.cups.push({ shilla_id: s1, week: ymdPlus(weekStart(new Date(now).toISOString().slice(0, 10)), -7), drops: 41, at: ago(8 * day) });
  return D;
}

// أصدقاء العرض: كل ما تدز شي، واحد منهم يرد بعد ثانيتين
export function shillaBot(S, shilla, byId) {
  const RE = {
    praise: ['say', 'thanks'], congrats: ['sticker', 'luna-joy'], thanks: ['sticker', 'teta-kiss'], miss: ['sticker', 'bunduq-run'], luck: ['say', 'thanks'], turn: ['say', 'hard'], fill: ['sticker', 'lulu-cheer'], win: ['sticker', 'leo-strong'], hard: ['sticker', 'lulu-dare'],
    here: ['say', 'way'], way: ['sticker', 'omar-welcome'], paid: ['sticker', 'luna-joy'], pay: ['sticker', 'omar-pay'], cant: ['sticker', 'luna-please'], crave: ['say', 'crave'], coffee: ['sticker', 'luna-sleepy'], haha: ['sticker', 'leo-laugh'], morning: ['sticker', 'bunduq-hello'], night: ['say', 'night'],
  };
  const FUN = ['luna-laugh', 'bunduq-clap', 'leo-top', 'teta-laugh', 'bunduq-toast', 'omar-heart']; let turn = 0;
  return (card, act, body, res) => {
    if (!['create', 'post', 'duel'].includes(act) || typeof setTimeout !== 'function') return;
    const D = S.shilla;
    // شلّة جديدة بالعرض: صديقين «يضغطون الرابط» ويدخلون، ويسلّمون
    if (act === 'create') {
      const free = S.cards.filter((c) => !c.is_staff && c.id !== card.id && !D.members.some((m) => m.card_id === c.id)); const pick = [free.find((c) => c.gender === card.gender), free.find((c) => c.gender !== card.gender)].filter(Boolean);
      pick.forEach((c, i) => setTimeout(() => { try { if (!/^char:/.test(c.avatar || '')) c.avatar = c.gender === 'f' ? 'char:lulu' : 'char:zain'; shilla.join(c, res.code); setTimeout(() => { try { shilla.act(c, 'post', i ? { kind: 'sticker', key: 'bunduq-hello' } : { kind: 'say', key: 'crave' }); } catch { /* عرض بس */ } }, 2600); } catch { /* عرض بس */ } }, 7000 + i * 9000)); return;
    }
    const me = D.members.find((m) => m.card_id === card.id); const rest = me ? D.members.filter((m) => m.shilla_id === me.shilla_id && m.card_id !== card.id) : []; if (!rest.length) return;
    const who = byId(rest[(turn += 1) % rest.length].card_id); if (!who) return; const say = (fn) => setTimeout(() => { try { fn(); } catch { /* عرض بس */ } }, 1900);
    if (act === 'duel') { const d = D.duels.find((x) => x.id === res.duelId); const f = d && byId(d.b); if (f) say(() => { shilla.onRound(f.id, { drink: d.drink, score: 70, duel: d.id }); shilla.act(f, 'post', { kind: 'say', key: 'hard' }); }); return; }
    if (body.kind === 'meet') { const m = D.msgs.filter((x) => x.kind === 'meet' && x.card_id === card.id).at(-1); if (m) say(() => { shilla.act(who, 'rsvp', { id: m.id, yes: true }); shilla.act(who, 'post', { kind: 'sticker', key: 'luna-joy' }); }); return; }
    const to = body.to && D.members.find((m) => m.pub === body.to); const from = (to && byId(to.card_id)) || who; const [kind, key] = body.kind === 'say' ? RE[body.key] || ['sticker', FUN[turn % FUN.length]] : ['sticker', FUN[turn % FUN.length]];
    say(() => shilla.act(from, 'post', { kind, key }));
  };
}
