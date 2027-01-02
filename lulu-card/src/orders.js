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
const D = MENU_DIR ? await load('data.js') : null;
export const ordersReady = Boolean(F);
export const TABLES = F?.shopTables ?? []; // 1 إلى 5 داخل، و11 إلى 14 خارج

const RANK = { cashier: 1, manager: 2, owner: 3 };
const RING_EVERY = 30000, RING_MAX = 20, HUSH = 5 * 60000; // يرن الموبايل المقفول كل نص دقيقة، لحد 10 دقايق. «وقّف التنبيه» يسكّت هذا الطلب 5 دقايق
const DAY = 86400000;

export class OrderError extends Error { constructor(code, message, status = 400, extra = {}) { super(message); this.code = code; this.status = status; this.extra = extra; } }
const guard = (fn) => { try { return fn(); } catch (e) { if (F && e instanceof F.FlowError) throw new OrderError(e.code, e.message, e.status, { ...(e.fields && { fields: e.fields }), ...(e.code === 'sold_out' && { off: offKeys() }) }); throw e; } };

const parse = (r) => r && { ...JSON.parse(r.json), id: r.id, token: r.token };
const byToken = (t) => (t ? getDb().prepare('SELECT * FROM orders WHERE token = ?').get(String(t)) : null);
export const settings = () => { const s = getSettings(); return { open: ordersReady && s.orders_open !== false, giftBy: s.orders_gift_by || 'cashier', transfer: s.orders_transfer?.number ? s.orders_transfer : null }; };
export const mayGift = (role) => (RANK[role] || 0) >= RANK[settings().giftBy];

// ---------- غير متوفر مؤقتاً: { المفتاح: { at, by } }. يبقى لحد ما أحد يرجّعه متوفر ----------
export const stock = () => getSettings().orders_off || {};
export const offKeys = () => Object.keys(stock());
export function setStock(b = {}, user = {}, now = Date.now()) {
  const keys = (Array.isArray(b.keys) ? b.keys : []).map(String); if (!keys.length || keys.some((k) => !D.STOCK.includes(k))) throw new OrderError('invalid', 'الصنف مو موجود بالمنيو');
  const s = { ...stock() };
  const moved = keys.filter((k) => Boolean(s[k]) !== Boolean(b.off)); for (const k of moved) { if (b.off) s[k] = { at: now, by: user.name || '' }; else delete s[k]; }
  if (moved.length) { setSetting('orders_off', s); audit(user.name || 'صاحب المحل', b.off ? 'item_off' : 'item_on', null, moved.length > 6 ? `${moved.length} أصناف` : moved.map((k) => D.unitOf(k).ar).join('، ')); }
  return s;
}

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

const where = (o) => (o.type === 'table' ? F.tableAr(o.table) : o.type === 'delivery' ? 'توصيل' : 'استلام من المحل');
// المنبّه يگول النوع والعدد والمبلغ بس: شاشة الموبايل المقفول ما يطلع عليها اسم الزبون ولا رقمه
if (F) alarm.describe((row) => { const o = parse(row), n = o.lines.reduce((s, l) => s + l.qty, 0); return { title: `🔔 ${o.said ? 'الزبون جاوب' : 'طلب جديد'}: ${where(o)}`, message: `${o.ref} · ${n === 1 ? 'صنف واحد' : n === 2 ? 'صنفين' : `${n} ${n < 11 ? 'أصناف' : 'صنف'}`} · ${F.total(o).toLocaleString('en-US')} د.ع.` }; });
if (F) alarm.onHush((id) => hush(id));
const ring = (row, o) => {
  const at = Date.now(); getDb().prepare('UPDATE orders SET rings = rings + 1, rung_ms = ? WHERE id = ?').run(at, row.id); alarm.ring(row, at);
  return notifyStaff(['cashier', 'manager', 'owner'], {
    title: `🔔 ${o.said ? 'الزبون جاوب' : 'طلب جديد'}: ${where(o)}`, body: `${o.ref} · ${o.name} · ${o.said ? `${o.said.ar} · ` : ''}${o.lines.map((l) => `${l.qty}× ${l.ar}`).join('، ').slice(0, 110)} · ${F.total(o).toLocaleString('en-US')} د.ع`,
    tag: `order-${row.id}`, kind: 'staff-order', url: '/menu/cashier.html',
  }).catch((e) => console.warn('[orders] notify', e.message));
};

export function createOrder(body = {}, now = Date.now()) {
  if (!settings().open) throw new OrderError('closed', 'الطلب من المنيو متوقف هسه. ارسله بالواتساب ونرد عليك', 503);
  const key = /^[\w-]{12,64}$/.test(body.key) ? body.key : null; const db = getDb();
  const same = key && db.prepare('SELECT * FROM orders WHERE key = ?').get(key);
  if (same) return { order: parse(same), again: true };
  D.setOff(offKeys()); const o = guard(() => F.create(body, { now, token: randomToken(12) }));
  const card = getCardByToken(body.card);
  const { token, ...rest } = o;
  const r = db.prepare('INSERT INTO orders (token, key, status, card_id, json, at_ms, updated_ms) VALUES (?, ?, ?, ?, ?, ?, ?)').run(token, key, o.status, card?.id ?? null, JSON.stringify(rest), now, now);
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(r.lastInsertRowid);
  ring(row, o);
  return { order: parse(row), again: false };
}

/** الجديدة اللي تحتاج الكاشير. اللي ننتظر زبونها يختار بديل ما ترن */
const waiting = () => getDb().prepare("SELECT * FROM orders WHERE status = 'new'").all().filter((r) => !F.asking(JSON.parse(r.json)));
function save(row, o) {
  const { id, token, card, ...rest } = o;
  const at = Date.now(); getDb().prepare('UPDATE orders SET status = ?, json = ?, updated_ms = ? WHERE id = ?').run(o.status, JSON.stringify(rest), at, row.id);
  const rang = row.status === 'new' && !F.asking(JSON.parse(row.json)), rings = o.status === 'new' && !F.asking(o);
  if (rang && !rings) { if (o.status === 'new') getDb().prepare('UPDATE orders SET rung_ms = 0 WHERE id = ?').run(row.id); alarm.stop(row, at); ringRest(); } // انقبل واحد، أو ننتظر جواب زبونه: يسكت، وإذا أكو غيره ينتظر يرجع يرن
  return { ...o, id: row.id, token: row.token };
}

/** إشعار للزبون بنفس الجملة اللي تطلع بشاشته */
function tellCustomer(row, o, priced = false) {
  const [title, text] = V.say(o, o.lang), n = priced ? o.fee.amount.toLocaleString('en-US') : '', all = F.total(o).toLocaleString('en-US');
  const body = !priced ? text : o.lang === 'en' ? `Delivery ${n} IQD, total ${all} IQD. ${text}` : `أجرة التوصيل ${n} د.ع، والكلي ${all} د.ع. ${text}`; const payload = { title: `${title} · ${o.ref}`, body, kind: 'order', tag: `order-${o.ref}`, url: `/menu/?order=${row.token}` };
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
  D.setOff(offKeys()); const was = parse(row), o = save(row, guard(() => F.act(was, action, data, { who: user.name })));
  if (gift) audit(user.name, 'delivery_gift', row.card_id ? getCardById(row.card_id) : null, `${o.ref} · ${o.name} · ${o.address}`);
  if (['edit', 'answer'].includes(action)) audit(user.name, 'order_edit', null, `${o.ref} · ${was.sum.toLocaleString('en-US')} ← ${o.sum.toLocaleString('en-US')} د.ع`);
  if (o.status !== was.status || action === 'offer') tellCustomer(row, o, action === 'accept' && o.fee?.mode === 'fee'); // الأجرة انحددت قبل الموافقة: الزبون يعرفها بنفس الإشعار
  else if (['edit', 'answer'].includes(action)) Promise.resolve(pushOrder(row.id, { title: `عدّلنا طلبك · ${o.ref}`, body: `شوف التعديل. الكلي هسه ${F.total(o).toLocaleString('en-US')} د.ع`, kind: 'order', tag: `order-${o.ref}`, url: `/menu/?order=${row.token}` })).catch(() => {});
  else if (action === 'fee' && o.status !== 'new') {
    const n = o.fee.amount; Promise.resolve(pushOrder(row.id, { title: n ? `أجرة التوصيل ${n.toLocaleString('en-US')} د.ع · ${o.ref}` : `التوصيل هدية منا إلك · ${o.ref}`, body: `الكلي ${F.total(o).toLocaleString('en-US')} د.ع، ${F.byTransfer(o) ? 'افتح الطلب وشوف رقم الحساب' : 'كاش عند الاستلام'}`, kind: 'order', tag: `order-${o.ref}`, url: `/menu/?order=${row.token}` })).catch(() => {});
  }
  return staffView(getDb().prepare('SELECT * FROM orders WHERE id = ?').get(row.id));
}

export function customerOrder(token) { const r = byToken(token); if (!r) throw new OrderError('not_found', 'الطلب مو موجود', 404); return F.forCustomer(parse(r), settings().transfer); }
export function customerCancel(token) { const r = byToken(token); if (!r) throw new OrderError('not_found', 'الطلب مو موجود', 404); return F.forCustomer(save(r, guard(() => F.act(parse(r), 'cancel')))); }
/** الزبون اختار البديل، أو كمّل بدونه. الطلب اللي ينتظر موافقة يرجع يرن، والباقي يوصل للكادر إشعار */
export function customerAnswer(token, data = {}) {
  const r = byToken(token); if (!r) throw new OrderError('not_found', 'الطلب مو موجود', 404);
  D.setOff(offKeys()); const o = save(r, guard(() => F.act(parse(r), 'answer', { u: data.u, at: data.at, pick: data.pick })));
  if (F.isOpen(o) && !F.asking(o)) {
    if (o.status === 'new') { getDb().prepare('UPDATE orders SET rings = 0 WHERE id = ?').run(r.id); ring(byToken(token), o); }
    else notifyStaff(['cashier', 'manager', 'owner'], { title: `الزبون جاوب · ${o.ref}`, body: `${o.name} ${o.said?.ar ?? ''}`, tag: `order-${r.id}`, kind: 'staff-order', url: '/menu/cashier.html' }).catch((e) => console.warn('[orders] notify', e.message));
  }
  return F.forCustomer(o, settings().transfer);
}
export const orderIdByToken = (token) => byToken(token)?.id ?? null;

function staffView(r) {
  const o = parse(r); if (F.asking(o)) o.link = `/menu/?order=${o.token}`; delete o.token; const c = r.card_id && getCardById(r.card_id);
  if (r.status === 'new' && r.rung_ms > Date.now()) o.hush = true; // الرنين موقوف مؤقتاً
  if (c) o.card = { code: c.code, name: c.name, stamps: c.stamps, per: Number(getSettings().stamps_per_reward), rewards: c.rewards };
  return o;
}
/** شاشة الكاشير: كل المفتوح، واللي خلص بآخر 12 ساعة */
export function board(user, now = Date.now()) {
  const db = getDb(), open = db.prepare(`SELECT * FROM orders WHERE status IN (${F.OPEN.map(() => '?').join(',')}) ORDER BY at_ms LIMIT 200`).all(...F.OPEN);
  const closed = db.prepare(`SELECT * FROM orders WHERE status NOT IN (${F.OPEN.map(() => '?').join(',')}) AND updated_ms > ? ORDER BY updated_ms DESC LIMIT 40`).all(...F.OPEN, now - DAY / 2);
  return { now, open: open.map(staffView), closed: closed.map(staffView), settings: settings(), stock: stock(), mayGift: mayGift(user.role), alarm: alarm.alarmState() };
}
/** «وقّف التنبيه»: يسكّت هذا الطلب بس، على كل الأجهزة. يبقى ينتظر، وإذا محد رد عليه يذكّرهم بعد 5 دقايق. غيره اللي ينتظر يبقى يرن، والجديد يرن عادي.
    بدون id: كل اللي يرن هسه */
export function hush(id, now = Date.now()) {
  const db = getDb(), loud = waiting().filter((r) => r.rung_ms <= now), L = id ? loud.filter((r) => r.id === Number(id)) : loud;
  for (const r of L) db.prepare('UPDATE orders SET rung_ms = ?, rings = MIN(rings, ?) WHERE id = ?').run(now + HUSH - RING_EVERY, RING_MAX - 6, r.id);
  ringRest(loud.filter((r) => !L.includes(r)));
  return { hushed: L.length, alarm: alarm.hushAll(id && !L.length ? [{ id: Number(id) }] : L, now) };
}
/** من يسكت واحد، الموبايل يوقف الصوت كله، فالباقي اللي ينتظر نرجع نرنه. بعد لحظة، لأن التطبيق ما يضمن ترتيب رسالتين ورا بعض */
const REST = 2500;
function ringRest(L = waiting().filter((r) => r.rung_ms && r.rung_ms <= Date.now())) {
  const ids = new Set(L.map((r) => r.id)); if (!ids.size) return;
  setTimeout(() => { try { const now = Date.now(); for (const r of waiting().filter((x) => ids.has(x.id) && x.rung_ms && x.rung_ms <= now)) alarm.ring(r, now); } catch (e) { console.warn('[orders] ring', e.message); } }, REST).unref();
}
export const newCount = () => waiting().length;
/** للجرس الناطق: نوع كل طلب ينتظر وطاولته، بدون اسم ولا رقم */
export const newOnes = () => waiting().map((r) => { const o = parse(r); return { id: r.id, type: o.type, ...(o.type === 'table' ? { table: o.table } : {}), ...(o.said ? { said: true } : {}) }; });

/** ملخص آخر 24 ساعة لصاحب المحل: عدد الطلبات، المبلغ، وهدايا التوصيل ومنو هداها */
export function summary(now = Date.now()) {
  const L = getDb().prepare('SELECT * FROM orders WHERE at_ms > ?').all(now - DAY).map(parse), ok = L.filter((o) => !['rejected', 'cancelled'].includes(o.status));
  return { orders: ok.length, sum: ok.reduce((s, o) => s + o.sum, 0), refused: L.length - ok.length, gifts: ok.filter((o) => o.fee?.mode === 'gift').map((o) => ({ ref: o.ref, name: o.name, by: o.fee.by })) };
}

/** الطلب اللي محد وافق عليه يرجع يرن على كل الأجهزة. وننظف اشتراكات الطلبات القديمة */
export function ringAgain(now = Date.now()) {
  const db = getDb(), L = db.prepare("SELECT * FROM orders WHERE status = 'new' AND rings < ? AND rung_ms < ?").all(RING_MAX, now - RING_EVERY).filter((r) => !F.asking(JSON.parse(r.json)));
  db.prepare('DELETE FROM order_subs WHERE order_id IN (SELECT id FROM orders WHERE updated_ms < ?)').run(now - 2 * DAY);
  return Promise.all(L.map((r) => ring(r, parse(r)))).then(() => L.length);
}
export function startOrderBell() { if (!ordersReady) return null; const t = setInterval(() => { ringAgain().catch((e) => console.warn('[orders]', e.message)); }, 10000); t.unref(); return t; }
