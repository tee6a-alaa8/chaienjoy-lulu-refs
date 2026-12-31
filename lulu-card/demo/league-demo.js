// دوري لولو بالنسخة التجريبية: التخزين بالذاكرة، ومجموعات جاهزة حتى تبين المنافسة من أول فتحة
import { ymdPlus } from '../src/shared/program.js';
import { weekStart } from '../src/shared/kitchen.js';

export const emptyLeague = () => ({ seq: 1, groups: [], members: [], results: [], months: [], prizes: [], starts: [], once: '' });

export function leagueStore(D, h) {
  const id = () => D.seq++; const set = (row, x) => Object.assign(row, x);
  const byWeek = (a, b) => (a.week < b.week ? 1 : a.week > b.week ? -1 : 0);
  return {
    ...h,
    groups: (week) => D.groups.filter((x) => !week || x.week === week), addGroup: (x) => { D.groups.push({ id: id(), closed_at: null, ...x }); }, closeGroup: (x) => { D.groups.find((y) => y.id === x.id).closed_at = h.now(); },
    member: (week, c) => D.members.find((m) => m.week === week && m.card_id === c) || null, members: (week, grp) => D.members.filter((m) => m.week === week && m.grp === grp), addMember: (m) => { D.members.push({ id: id(), joined_at: h.now(), ...m }); },
    results: (c) => D.results.filter((r) => r.card_id === c).sort(byWeek), weekResults: (week, grp) => D.results.filter((r) => r.week === week && (!grp || r.grp === grp)),
    addResult: (r) => { D.results.push({ id: id(), seen_at: null, told_at: null, ...r }); }, seenResults: (c) => D.results.forEach((r) => { if (r.card_id === c && !r.seen_at) r.seen_at = h.now(); }), tellResult: (r) => set(r, { told_at: h.now() }),
    months: () => D.months.slice().sort((a, b) => (a.month < b.month ? 1 : -1)), addMonth: (x) => { D.months.push({ told_at: null, ...x }); }, tellMonth: (x) => { D.months.find((y) => y.month === x.month).told_at = h.now(); },
    prizes: (c) => D.prizes.filter((p) => !c || p.card_id === c).sort((a, b) => (a.until < b.until ? -1 : a.until > b.until ? 1 : a.id - b.id)),
    addPrize: (p) => { const r = { id: id(), used_at: null, cups: 0, created_at: h.now(), ...p }; D.prizes.push(r); return r.id; }, usePrize: (p, by) => set(D.prizes.find((x) => x.id === p.id), { used_at: h.now(), cups: by.cups || 0, staff: by.staff || null }),
    starts: () => D.starts, addStart: (x) => { D.starts.push({ sent_at: h.now(), used_at: null, cups: 0, ...x }); }, useStart: (x, y) => set(x, { used_at: h.now(), cups: y.cups || 0 }),
    once: (k) => { if (D.once === k) return false; D.once = k; return true; },
  };
}
export const forgetLeague = (D, c) => { for (const k of ['members', 'results', 'months', 'prizes', 'starts']) D[k] = D[k].filter((x) => x.card_id !== c); };

// مجموعة فضية (أول بنت بالمركز الرابع وأول ولد بالثاني)، ومجموعة برونزية ينضم لها الزبون الجديد، ونتيجة الأسبوع الفات
export function sampleLeague(cards, now, today) {
  const D = emptyLeague(); const week = weekStart(today); const prev = ymdPlus(week, -7); const events = [];
  const L = cards.filter((c) => !c.is_staff && !c.paused_at && c.visits > 0); const her = L.slice(0, 12).find((c) => c.gender === 'f'); const him = L.slice(0, 12).find((c) => c.gender === 'm');
  if (L.length < 18 || !her || !him) return { D, events };
  const rest = L.filter((c) => c !== her && c !== him); const start = Date.parse(`${week}T00:00:00+03:00`); const span = Math.max(3600000, now - start); const iso = (x) => new Date(x).toISOString();
  const silver = [rest[0], him, rest[1], her, ...rest.slice(2, 9)]; const bronze = rest.slice(9, 15);
  const buy = { a: [[0.12, 3], [0.55, 2], [0.8, 1]], b: [[0.2, 2], [0.7, 3]], c: [[0.3, 2], [0.75, 1]], d: [[0.45, 2], [0.85, 1]], e: [[0.4, 3]], f: [[0.5, 2]], g: [[0.6, 1]] };
  const plan = [buy.a, buy.b, buy.c, buy.d, buy.e, buy.e, buy.f, buy.f, buy.g, buy.g, buy.g];
  const seat = (list, grp, level, plans) => {
    D.groups.push({ id: D.seq++, week, grp, level, band: 0, prizes: 1, closed_at: null });
    list.forEach((c, i) => {
      D.members.push({ id: D.seq++, week, grp, level, card_id: c.id, joined_at: iso(start + span * 0.1 + i * 1000) });
      // أول الأسبوع كل الشراءات تصير بنفس اليوم، فالنجوم أقل شوية، بس الترتيب يبقى حي
      for (const [t, n] of plans[i] || []) events.push({ card_id: c.id, type: 'stamp', amount: n, staff: 'cashier', at: iso(start + span * t * 0.97 + i * 1000) });
    });
  };
  seat(silver, 1, 1, plan); seat(bronze, 2, 0, [buy.d, buy.f, buy.f, buy.g, buy.g, buy.g]);
  // الأسبوع الفات: البنت أولى بالبرونزي، والولد ثالث
  const was = [her, rest[2], him, rest[1], ...rest.slice(3, 9), ...rest.slice(9, 12)]; const pts = [93, 81, 64, 52, 43, 41, 32, 30, 22, 21, 20, 12, 3]; const until = ymdPlus(week, 6);
  D.groups.push({ id: D.seq++, week: prev, grp: 1, level: 0, band: 1, prizes: 1, closed_at: iso(start + 60000) });
  was.forEach((c, i) => {
    const pos = i + 1; const p = pos === 1 ? { kind: 'addon', amount: 1 } : pos === 2 ? { kind: 'points', amount: 20 } : pos === 3 ? { kind: 'points', amount: 10 } : null; let prize_id = null;
    if (p) { prize_id = D.seq++; D.prizes.push({ id: prize_id, card_id: c.id, source: 'league', ...p, day: week, until, used_at: null, cups: 0, created_at: iso(start + 60000) }); }
    D.results.push({ id: D.seq++, week: prev, card_id: c.id, grp: 1, level: 0, pos, n: was.length, stars: pts[i], move: pos <= 4 ? 1 : 0, next: pos <= 4 ? 1 : 0, prize_id, seen_at: null, told_at: iso(start + 36000000) });
  });
  return { D, events };
}
