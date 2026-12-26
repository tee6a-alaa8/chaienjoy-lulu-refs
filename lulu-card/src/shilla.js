// شلّة لولو (السيرفر): التخزين بـ SQLite والإشعارات. القواعد بـ shared/shilla.js والمحرك بـ shared/shilla-core.js
import crypto from 'node:crypto';
import { getDb, getSettings, nowIso } from './db.js';
import { localParts } from './time.js';
import { ymdPlus } from './shared/program.js';
import { createShilla } from './shared/shilla-core.js';
import { kitchen } from './kitchen.js';
import { customerError, getCardById, sendToCard, awardPoints } from './loyalty.js';
import { sendWebPush } from './push.js';
import { notifyStaff } from './push.js';

const one = (sql, ...a) => getDb().prepare(sql).get(...a) || null;
const all = (sql, ...a) => getDb().prepare(sql).all(...a);
const run = (sql, ...a) => getDb().prepare(sql).run(...a);
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code6 = () => { for (let i = 0; i < 60; i++) { const c = [...crypto.randomBytes(6)].map((b) => ABC[b % ABC.length]).join(''); if (!one('SELECT 1 x FROM shillas WHERE code = ?', c)) return c; } throw new Error('shilla code'); };
const msg = (x) => x && { ...x, data: x.data ? JSON.parse(x.data) : {} };
const utc = (ymd) => `${ymdPlus(ymd, -1)}T00:00:00.000Z`;
const patch = (table, cols) => (row, x) => { for (const k of Object.keys(x)) { if (!cols.includes(k)) continue; run(`UPDATE ${table} SET ${k} = ? WHERE id = ?`, x[k], row.id); row[k] = x[k]; } };
const later = (p) => Promise.resolve(p).catch((e) => console.warn('[shilla]', e.message));

export const shilla = createShilla({
  lp: (d) => localParts(d), now: nowIso, settings: () => getSettings(), card: (id) => getCardById(id),
  error: (card, code, text, status) => customerError(card.gender, code, text, status),
  rounds: (id) => all('SELECT ymd, score, stars, done_at, duel FROM play_rounds WHERE card_id = ?', id),
  points: (id) => all('SELECT * FROM play_points WHERE card_id = ?', id),
  visitDays: (id, from) => all("SELECT at FROM events WHERE card_id = ? AND type = 'stamp' AND at >= ?", id, utc(from)).map((r) => localParts(new Date(r.at)).ymd).filter((y) => y >= from),
  // الشلل والأعضاء
  shilla: (id) => one('SELECT * FROM shillas WHERE id = ? AND closed_at IS NULL', id),
  all: () => all('SELECT * FROM shillas WHERE closed_at IS NULL ORDER BY id'), everyShilla: () => all('SELECT id, name FROM shillas'),
  byInvite: (code) => (code ? one('SELECT * FROM shillas WHERE code = ? AND closed_at IS NULL', code) : null),
  addShilla: (s) => one('SELECT * FROM shillas WHERE id = ?', run('INSERT INTO shillas (code, name, emblem, owner_id, created_at) VALUES (?, ?, ?, ?, ?)', code6(), s.name, s.emblem, s.owner_id, nowIso()).lastInsertRowid),
  setShilla: patch('shillas', ['name', 'emblem', 'owner_id']), newCode: (s) => { s.code = code6(); run('UPDATE shillas SET code = ? WHERE id = ?', s.code, s.id); },
  closeShilla: (s) => { run('UPDATE shillas SET closed_at = ? WHERE id = ?', nowIso(), s.id); run('DELETE FROM shilla_msgs WHERE shilla_id = ?', s.id); run('DELETE FROM shilla_duels WHERE shilla_id = ?', s.id); },
  memberOf: (id) => one('SELECT * FROM shilla_members WHERE card_id = ?', id), members: (sid) => all('SELECT * FROM shilla_members WHERE shilla_id = ? ORDER BY id', sid),
  addMember: (m) => run('INSERT INTO shilla_members (pub, shilla_id, card_id, joined_at) VALUES (?, ?, ?, ?)', crypto.randomBytes(6).toString('base64url'), m.shilla_id, m.card_id, nowIso()),
  removeMember: (m) => run('DELETE FROM shilla_members WHERE id = ?', m.id), setMember: patch('shilla_members', ['seen_id', 'muted', 'pinged_at']),
  // السوالف
  msgs: (sid, n) => all('SELECT * FROM (SELECT * FROM shilla_msgs WHERE shilla_id = ? ORDER BY id DESC LIMIT ?) ORDER BY id', sid, n).map(msg),
  msg: (sid, id) => msg(one('SELECT * FROM shilla_msgs WHERE shilla_id = ? AND id = ?', sid, id)), msgCount: (sid) => one('SELECT COUNT(*) n FROM shilla_msgs WHERE shilla_id = ?', sid).n,
  addMsg: (m) => ({ id: Number(run('INSERT INTO shilla_msgs (shilla_id, card_id, kind, key, data, at) VALUES (?, ?, ?, ?, ?, ?)', m.shilla_id, m.card_id, m.kind, m.key, JSON.stringify(m.data || {}), nowIso()).lastInsertRowid) }),
  setMsg: (x, data) => run('UPDATE shilla_msgs SET data = ? WHERE id = ?', JSON.stringify(data), x.id),
  // التحديات والكوب والنقاط
  duels: (sid) => all('SELECT * FROM shilla_duels WHERE shilla_id = ? ORDER BY id', sid), setDuel: patch('shilla_duels', ['a_score', 'b_score', 'winner', 'day', 'done_at']),
  addDuel: (d) => ({ id: Number(run('INSERT INTO shilla_duels (shilla_id, drink, a, b, at) VALUES (?, ?, ?, ?, ?)', d.shilla_id, d.drink, d.a, d.b, nowIso()).lastInsertRowid) }),
  cups: (sid) => all('SELECT * FROM shilla_cups WHERE shilla_id = ?', sid), addCup: (x) => run('INSERT OR IGNORE INTO shilla_cups (shilla_id, week, drops, at) VALUES (?, ?, ?, ?)', x.shilla_id, x.week, x.drops, nowIso()).changes > 0,
  extra: (id) => all('SELECT * FROM shilla_points WHERE card_id = ? ORDER BY ymd', id), allExtra: (since) => all('SELECT * FROM shilla_points WHERE ymd >= ?', since),
  addExtra: (p) => run('INSERT OR IGNORE INTO shilla_points (card_id, key, ymd, points, until, taken_at) VALUES (?, ?, ?, ?, ?, ?)', p.card_id, p.key, p.ymd, p.points, p.until, p.taken_at),
  takeExtra: (x) => run('UPDATE shilla_points SET taken_at = ? WHERE id = ?', nowIso(), x.id), give: (id, n, reason) => later(awardPoints(id, n, reason)),
  // التبليغات
  addReport: (r) => run('INSERT INTO shilla_reports (shilla_id, card_id, about_id, reason, at) VALUES (?, ?, ?, ?, ?)', r.shilla_id, r.card_id, r.about_id, r.reason, nowIso()),
  reports: () => all('SELECT * FROM shilla_reports WHERE done_at IS NULL ORDER BY id DESC LIMIT 50'), doneReport: (id) => run('UPDATE shilla_reports SET done_at = ? WHERE id = ?', nowIso(), id).changes > 0,
  tellOwner: (body, s) => later(notifyStaff(['owner'], { title: `🚩 تبليغ عن شلّة «${s.name}»`, body, tag: 'shilla', kind: 'feedback', url: '/admin' })),
  // سوالف الشلّة: إشعار بالموبايل بس. الأحداث الكبيرة (big): كل القنوات
  notify: (c, body, { big = false } = {}) => later(big ? sendToCard(c, 'shilla', body, { setOffer: false, whatsapp: false }) : sendWebPush(c.id, { title: getSettings().program_name, body, kind: 'shilla', url: `/shilla.html?t=${c.token}` })),
}, { openDrinks: (id) => kitchen.openDrinks(id), outfit: (c) => { const l = kitchen.lookOf(c); return l.outfit ?? l.rank; } });
