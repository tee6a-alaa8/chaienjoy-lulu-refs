// لوك الشخصية: زي الرتبة (أو زي الموسم بالكريسمس) أو الزي اللي اختاره الزبون، واللون، والإكسسوار
import { COLORS } from '/shared/kitchen.js';
import { isXmas } from './xmas.js';
export const dyeOf = (key) => { const c = COLORS.find((x) => x.key === key)?.c; return c ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) : null; };
export function lookOpts(card, over = {}) {
  const l = { ...(card.look || {}), ...over }; const top = card.character.stage;
  return { key: card.character.key, stage: l.outfit ?? (isXmas() ? 'x' : top), dye: dyeOf(l.color), pat: l.pat && l.pat !== 'plain' ? l.pat : null, prop: l.prop && l.prop !== 'none' && l.prop !== 'cup' ? l.prop : null };
}
