// طلبات المنيو: تنحفظ هنا، ترن عند الكاشير لحد ما أحد يوافق، والزبون يتابعها من موبايله.
// قواعد الرحلة والأسعار بملف واحد مشترك ويا المنيو نفسه (menu/js/flow.js)، حتى ما يختلف حساب عن حساب.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { MENU_DIR } from './config.js';
import { getDb, getSettings, setSetting, randomToken } from './db.js';
import { getCardByToken, getCardById, audit } from './loyalty.js';
import { notifyStaff, pushOrder, sendWebPush } from './push.js';
import * as alarm from './alarm.js';

const load = (f) => import(pathToFileURL(path.join(MENU_DIR, 'js', f)).href);
const F = MENU_DIR ? await load('flow.js') : null;
const V = MENU_DIR ? await load('voice.js') : null;
export const ordersReady = Boolean(F);
export const TABLES = F?.shopTables ?? 0;

const RANK = { cashier: 1, manager: 2, owner: 3 };
const RING_EVERY = 30000, RING_MAX = 20, HUSH = 5 * 60000; // يرن الموبايل المقفول كل نص دقيقة، لحد 10 دقايق. «وقّف الرنين» يسكّته 5 دقايق
const DAY = 86400000;

export class OrderError extends Error { constructor(code, message, status = 400, extra = {}) { super(message); this.code = code; this.status = status; this.extra = extra; } }
const guard = (fn) => { try { return fn(); } catch (e) { if (F && e instanceof F.FlowError) throw new OrderError(e.code, e.message, e.status, e.fields ? { fields: e.fields } : {}); throw e; } };

const parse = (r) => r && { ...JSON.parse(r.json), id: r.id, token: r.token };
const byToken = (t) => (t ? getDb().prepare('SELECT * FROM orders WHERE token = ?').get(String(t)) : null);
export const settings = () => { const s = getSettings(); return { open: ordersReady && s.orders_open !== false, giftBy: s.orders_gift_by || 'cashier', transfer: s.orders_transfer?.number ? s.orders_transfer : null }; };
export const mayGift = (role) => (RANK[role] || 0) >= RANK[settings().giftBy];

const line = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
export function setOrderSettings(b = {}, user = {}) {
  if ('open' in b) setSetting('orders_open', Boolean(b.open));
  if ('giftBy' in b) { if (!RANK[b.giftBy]) throw new OrderError('invalid', 'القيمة مو صحيحة'); setSetting('orders_gift_by', b.giftBy); }
  if ('transfer' in b) {
    const a = { label: line(b.transfer?.label, 40), number: line(b.transfer?.number, 60), name: line(b.transfer?.name, 60) };
    if (a.number && !/\d{4}/.test(a.number.replace(/[\s-]/g, ''))) throw new OrderError('invalid', 'رقم الحساب مو كامل');
    setSetting('orders_transfer', a); audit(user.name || 'صاحب المحل', 'transfer_account', null, a.number ? `${a.label} ${a.number}`.trim() : 'انشال');
  }
  return settings();
}

const where = (o) => (o.type === 'table' ? `طاولة ${o.table}` : o.type === 'delivery' ? 'توصيل' : 'استلام من المحل');
// المنبّه يگول النوع والعدد والمبلغ بس: شاشة الموبايل المقفول ما يطلع عليها اسم الزبون ولا رقمه
if (F) alarm.describe((row) => { const o = parse(row), n = o.lines.reduce((s, l) => s + l.qty, 0); return { title: `🔔 طلب جديد: ${where(o)}`, message: `${o.ref} · ${n === 1 ? 'صنف واحد' : n === 2 ? 'صنفين' : `${n} ${n < 11 ? 'أصناف' : 'صنف'}`} · ${F.total(o).toLocaleString('en-US')} د.ع.` }; });
if (F) alarm.onHush(() => hush());
const ring = (row, o) => {
  const at = Date.now(); getDb().prepare('UPDATE orders SET rings = rings + 1, rung_ms = ? WHERE id = ?').run(at, row.id); alarm.ring(row, at);
  return notifyStaff(['cashier', 'manager', 'owner'], {
    title: `🔔 طلب جديد: ${where(o)}`, body: `${o.ref} · ${o.name} · ${o.lines.map((l) => `${l.qty}× ${l.ar}`).join('، ').slice(0, 110)} · ${F.total(o).toLocaleString('en-US')} د.ع`,
    tag: `order-${row.id}`, kind: 'staff-order', url: '/menu/cashier.html',
  }).catch((e) => console.warn('[orders] notify', e.message));
};

export function createOrder(body = {}, now = Date.now()) {
  if (!settings().open) throw new OrderError('closed', 'الطلب من المنيو متوقف هسه. ارسله بالواتساب ونرد عليك', 503);
  const key = /^[\w-]{12,64}$/.test(body.key) ? body.key : null; const db = getDb();
  const same = key && db.prepare('SELECT * FROM orders WHERE key = ?').get(key);
  if (same) return { order: parse(same), again: true };
  const o = guard(() => F.create(body, { now, token: randomToken(12) }));
  const card = getCardByToken(body.card);
  const { token, ...rest } = o;
  const r = db.prepare('INSERT INTO orders (token, key, status, card_id, json, at_ms, updated_ms) VALUES (?, ?, ?, ?, ?, ?, ?)').run(token, key, o.status, card?.id ?? null, JSON.stringify(rest), now, now);
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(r.lastInsertRowid);
  ring(row, o);
  return { order: parse(row), again: false };
}

function save(row, o) {
  const { id, token, card, ...rest } = o;
  const at = Date.now(); getDb().prepare('UPDATE orders SET status = ?, json = ?, updated_ms = ? WHERE id = ?').run(o.status, JSON.stringify(rest), at, row.id);
  if (row.status === 'new' && o.status !== 'new') { alarm.stop(row, at); for (const r of getDb().prepare("SELECT * FROM orders WHERE status = 'new' AND rung_ms <= ?").all(at)) alarm.ring(r, at + 1); } // انقبل واحد: يسكت، وإذا أكو غيره ينتظر يرجع يرن
  return { ...o, id: row.id, token: row.token };
}

/** إشعار للزبون بنفس الجملة اللي تطلع بشاشته */
function tellCustomer(row, o) {
  const [title, body] = V.say(o, o.lang); const payload = { title: `${title} · ${o.ref}`, body, kind: 'order', tag: `order-${o.ref}`, url: `/menu/?order=${row.token}` };
  if (['done'].includes(o.status)) return;
  Promise.all([pushOrder(row.id, payload), row.card_id ? sendWebPush(row.card_id, payload) : 0]).catch((e) => console.warn('[orders] customer', e.message));
}

/** ضغطة زر عند الكاشير. user = الموظف المسجل دخول */
export function staffAct(id, action, data, user) {
  const row = getDb().prepare('SELECT * FROM orders WHERE id = ?').get(Number(id));
  if (!row) throw new OrderError('not_found', 'الطلب مو موجود', 404);
  if (action === 'cancel') throw new OrderError('action', 'الإلغاء من عند الزبون. استعملوا «ما نكدر ناخذه»');
  const gift = action === 'fee' && data?.gift;
  if (gift && !mayGift(user.role)) throw new OrderError('gift_role', 'هدية التوصيل يحددها صاحب المحل. اطلبوها منه', 403);
  const was = parse(row), o = save(row, guard(() => F.act(was, action, data, { who: user.name })));
  if (gift) audit(user.name, 'delivery_gift', row.card_id ? getCardById(row.card_id) : null, `${o.ref} · ${o.name} · ${o.address}`);
  if (o.status !== was.status) tellCustomer(row, o);
  else if (action === 'fee' && o.status !== 'new') {
    const n = o.fee.amount; Promise.resolve(pushOrder(row.id, { title: n ? `أجرة التوصيل ${n.toLocaleString('en-US')} د.ع · ${o.ref}` : `التوصيل هدية منا إلك · ${o.ref}`, body: `الكلي ${F.total(o).toLocaleString('en-US')} د.ع، ${F.byTransfer(o) ? 'افتح الطلب وشوف رقم الحساب' : 'كاش عند الاستلام'}`, kind: 'order', tag: `order-${o.ref}`, url: `/menu/?order=${row.token}` })).catch(() => {});
  }
  return staffView({ ...row, json: JSON.stringify(o), status: o.status });
}

export function customerOrder(token) { const r = byToken(token); if (!r) throw new OrderError('not_found', 'الطلب مو موجود', 404); return F.forCustomer(parse(r), settings().transfer); }
export function customerCancel(token) { const r = byToken(token); if (!r) throw new OrderError('not_found', 'الطلب مو موجود', 404); return F.forCustomer(save(r, guard(() => F.act(parse(r), 'cancel')))); }
export const orderIdByToken = (token) => byToken(token)?.id ?? null;

function staffView(r) {
  const o = parse(r); delete o.token; const c = r.card_id && getCardById(r.card_id);
  if (r.status === 'new' && r.rung_ms > Date.now()) o.hush = true; // الرنين موقوف مؤقتاً
  if (c) o.card = { code: c.code, name: c.name, stamps: c.stamps, per: Number(getSettings().stamps_per_reward), rewards: c.rewards };
  return o;
}
/** شاشة الكاشير: كل المفتوح، واللي خلص بآخر 12 ساعة */
export function board(user, now = Date.now()) {
  const db = getDb(), open = db.prepare(`SELECT * FROM orders WHERE status IN (${F.OPEN.map(() => '?').join(',')}) ORDER BY at_ms LIMIT 200`).all(...F.OPEN);
  const closed = db.prepare(`SELECT * FROM orders WHERE status NOT IN (${F.OPEN.map(() => '?').join(',')}) AND updated_ms > ? ORDER BY updated_ms DESC LIMIT 40`).all(...F.OPEN, now - DAY / 2);
  return { now, open: open.map(staffView), closed: closed.map(staffView), settings: settings(), mayGift: mayGift(user.role), alarm: alarm.alarmState() };
}
/** «وقّف الرنين هالمرة»: يسكت على كل الأجهزة. الطلب يبقى ينتظر، وإذا محد رد عليه يذكّرهم بعد 5 دقايق */
export function hush(now = Date.now()) {
  const db = getDb(), L = db.prepare("SELECT * FROM orders WHERE status = 'new' AND rung_ms <= ?").all(now);
  for (const r of L) db.prepare('UPDATE orders SET rung_ms = ?, rings = MIN(rings, ?) WHERE id = ?').run(now + HUSH - RING_EVERY, RING_MAX - 6, r.id);
  return { hushed: L.length, alarm: alarm.hushAll(L, now) };
}
export const newCount = () => getDb().prepare("SELECT COUNT(*) n FROM orders WHERE status = 'new'").get().n;

/** ملخص آخر 24 ساعة لصاحب المحل: عدد الطلبات، المبلغ، وهدايا التوصيل ومنو هداها */
export function summary(now = Date.now()) {
  const L = getDb().prepare('SELECT * FROM orders WHERE at_ms > ?').all(now - DAY).map(parse), ok = L.filter((o) => !['rejected', 'cancelled'].includes(o.status));
  return { orders: ok.length, sum: ok.reduce((s, o) => s + o.sum, 0), refused: L.length - ok.length, gifts: ok.filter((o) => o.fee?.mode === 'gift').map((o) => ({ ref: o.ref, name: o.name, by: o.fee.by })) };
}

/** الطلب اللي محد وافق عليه يرجع يرن على كل الأجهزة. وننظف اشتراكات الطلبات القديمة */
export function ringAgain(now = Date.now()) {
  const db = getDb(), L = db.prepare("SELECT * FROM orders WHERE status = 'new' AND rings < ? AND rung_ms < ?").all(RING_MAX, now - RING_EVERY);
  db.prepare('DELETE FROM order_subs WHERE order_id IN (SELECT id FROM orders WHERE updated_ms < ?)').run(now - 2 * DAY);
  return Promise.all(L.map((r) => ring(r, parse(r)))).then(() => L.length);
}
export function startOrderBell() { if (!ordersReady) return null; const t = setInterval(() => { ringAgain().catch((e) => console.warn('[orders]', e.message)); }, 10000); t.unref(); return t; }
