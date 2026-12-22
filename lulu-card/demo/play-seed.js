// لعب تجريبي (للعرض بس): جولات ونقاط معلقة وملصقات لأول كم زبون، حتى الترتيب والألبوم ما يطلعون فاضيين
import { ymdPlus } from '../src/shared/program.js';
import { unlockOrder, weekStart, starsFor, GAME_DEFAULTS } from '../src/shared/kitchen.js';

export function samplePlay(cards, today) {
  const out = { rounds: [], points: [], stickers: [], missions: [], champions: [] };
  const order = unlockOrder(); const at = (ymd, h, m) => `${ymd}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00.000Z`;
  const list = cards.filter((c) => !c.is_staff).slice(0, 12); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  list.forEach((c, i) => {
    const days = i === 0 ? [1, 2, 3, 5, 6, 8] : Array.from({ length: 9 }, (_, n) => n + 1).filter(() => rnd() < 0.62 - i * 0.02);
    days.forEach((back, n) => {
      const ymd = ymdPlus(today, -back); const score = i === 0 ? [88, 79, 91, 72, 66, 58][n] : Math.round(48 + rnd() * 50); const stars = starsFor(score);
      out.rounds.push({ id_pub: `demo${i}x${n}`, card_id: c.id, drink: order[(n + i) % (i === 0 ? 9 : 12)], ymd, started_at: at(ymd, 15, 10 + n), done_at: at(ymd, 15, 11 + n), level: 0, ms: 17000 + Math.round(rnd() * 9000), score, stars, result: null });
      const p = stars ? GAME_DEFAULTS.game_points[stars - 1] : 0; if (p) out.points.push({ card_id: c.id, ymd, points: p, until: ymdPlus(ymd, 6), taken_at: back > (i === 0 ? 2 : 4) ? at(ymd, 18, 0) : null });
    });
    const have = i === 0 ? [12, 7, 15, 1] : order.filter(() => rnd() < 0.18); have.forEach((drink, n) => out.stickers.push({ card_id: c.id, drink, n: n === 0 ? 3 : 1, first_at: at(ymdPlus(today, -20 + n), 17, 0) }));
  });
  if (list[0]) out.missions.push({ card_id: list[0].id, week: ymdPlus(weekStart(today), -7), key: 'days4', at: at(ymdPlus(today, -8), 16, 0) });
  if (list[2]) out.champions.push({ week: ymdPlus(weekStart(today), -7), card_id: list[2].id, score: 517, at: at(weekStart(today), 1, 0) });
  return out;
}
