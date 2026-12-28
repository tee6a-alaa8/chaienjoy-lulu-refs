// المنيو والكاشير يحچون ويا السيرفر من هنا. إذا ماكو سيرفر، المنيو يشتغل بالواتساب بس. وبنسخة التجربة كلشي ينحفظ بنفس المتصفح.
import * as F from './flow.js';
import { setOff } from './data.js';
import { DEMO } from './site.js';

const API = new URL('../../api', import.meta.url).href;
export class ShopError extends Error { constructor(status, body) { super(body?.message || 'صار خطأ، جرّبوا مرة ثانية'); this.status = status; this.body = body ?? {}; } }
async function call(path, method = 'GET', body, ms = 0) {
  const cut = ms ? new AbortController() : null, tm = cut && setTimeout(() => cut.abort(), ms);
  let r; try { r = await fetch(API + path, { method, signal: cut?.signal, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, credentials: 'same-origin', keepalive: method === 'POST' }); } catch { throw new ShopError(0, { error: 'offline', message: 'انقطع الاتصال' }); } finally { clearTimeout(tm); }
  if (!r.headers.get('content-type')?.includes('json')) throw new ShopError(r.status || 404, { error: 'no_server' });
  const d = await r.json(); if (!r.ok) throw new ShopError(r.status, d); return d;
}
export const random = (n = 18) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** إذن الإشعارات (لازم من ضغطة)، ويرجع الاشتراك. reason: ios = لازم تنضاف الصفحة للشاشة الرئيسية أول */
async function subscribe(vapid) {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent), app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!('Notification' in window) || !('PushManager' in window) || !navigator.serviceWorker) return { ok: false, reason: ios && !app ? 'ios' : 'unsupported' };
  if (await Notification.requestPermission() !== 'granted') return { ok: false, reason: 'denied' };
  await navigator.serviceWorker.register('/sw.js'); const reg = await navigator.serviceWorker.ready;
  return { ok: true, sub: ((await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(vapid) })).toJSON() };
}

const server = {
  mode: 'server', vapid: null, open: true,
  async config() { const c = await call('/orders/config'); this.vapid = c.vapid; this.open = c.open; this.off = c.off ?? []; return c; },
  send: (b) => call('/orders', 'POST', b, 6000).then((r) => r.order), get: (tk) => call(`/orders/${tk}`).then((r) => r.order), cancel: (tk) => call(`/orders/${tk}/cancel`, 'POST', {}).then((r) => r.order),
  answer: (tk, data) => call(`/orders/${tk}/answer`, 'POST', data).then((r) => r.order),
  async notifyMe(tk) { const r = await subscribe(this.vapid); if (r.ok) await call(`/orders/${tk}/push`, 'POST', { subscription: r.sub }); return r; },
  card: (tk) => call(`/card/${encodeURIComponent(tk)}`).then((r) => r.card),
  opinion: (tk, body) => call(`/card/${encodeURIComponent(tk)}/feedback`, 'POST', { kind: 'opinion', audience: 'owner', body }, 9000),
  me: () => call('/staff/me'),
  async notifyStaff(vapid) { const r = await subscribe(vapid); if (r.ok) await call('/staff/push', 'POST', { subscription: r.sub }); return r; },
  hush: (id) => call('/staff/orders/hush', 'POST', id ? { id } : {}), alarm: () => call('/staff/orders/alarm'), alarmTest: () => call('/staff/orders/alarm/test', 'POST', {}), alarmReset: () => call('/staff/orders/alarm/reset', 'POST', {}),
  stock: (keys, off) => call('/staff/orders/stock', 'PUT', { keys, off }).then((r) => r.stock),
  board: () => call('/staff/orders'), act: (id, action, data) => call(`/staff/orders/${id}`, 'POST', { action, data }).then((r) => r.order), settings: (b) => call('/staff/orders/settings', 'PUT', b).then((r) => r.settings), summary: () => call('/staff/orders/summary'),
};

/** الدخول بنسخة التجربة: أي 4 أرقام، وبصمة الوجه تمثيل بدون كاميرا (التعرّف الحقيقي يصير بسيرفر المحل) */
const who = { role: 'owner', id: 0, name: 'تجربة' }, soon = (v, ms = 700) => new Promise((r) => setTimeout(() => r(v), ms));
const kept = (k, s) => ({ get: () => { try { return JSON.parse(globalThis[s].getItem(k)); } catch { return null; } }, set: (v) => { try { globalThis[s].setItem(k, JSON.stringify(v)); } catch { /* بدون تخزين */ } } });
const inside = kept('chai.demo.in', 'sessionStorage'), faceAt = kept('chai.demo.face', 'localStorage'); // ما نلمس التخزين وقت الاستيراد: ببعض المتصفحات ممنوع ويوقف المنيو
const go = (v) => { inside.set(v); return who; }, mine = () => ({ can: true, fresh: true, here: true, face: faceAt.get() ? { at: faceAt.get(), usedAt: null } : null, phones: [] });
const access = {
  me: async () => ({ ...(inside.get() ? who : { role: null }), face: { here: true, any: !!faceAt.get() } }), pin: async () => go(1), out: async () => { go(0); },
  start: async () => ({ steps: [Math.random() < .5 ? 'right' : 'left'] }), finish: () => soon().then(() => go(1)),
  mine: async () => mine(), confirm: async () => ({ ok: true }), phone: async () => mine(), dropPhone: async () => mine(),
  newStart: async () => ({ steps: ['right', 'left', 'up', 'down'] }), newFinish: () => soon().then(() => { faceAt.set(new Date().toISOString()); return mine(); }), drop: async () => { faceAt.set(null); return mine(); },
  eye: {
    supported: () => true, load: async () => {}, open: async () => () => {},
    async scan(video, steps, { on, signal }) {
      const all = ['front', ...steps]; for (let i = 0; i < all.length; i++) for (let k = 0; k <= 8; k++) { if (signal.aborted) throw Object.assign(new Error('abort'), { code: 'abort' }); on({ step: all[i], hint: i ? null : k < 3 ? 'none' : 'hold', p: (i + k / 8) / all.length }); await soon(0, i ? 170 : 130); }
      on({ step: 'sent', hint: null, p: 1 }); return new Uint8Array(1);
    },
  },
};
const KEY = 'chai.demo';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? { orders: [], open: true, giftBy: 'cashier' }; } catch { return demo.mem ??= { orders: [], open: true, giftBy: 'cashier' }; } };
const write = (d) => { demo.mem = d; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* بدون تخزين: تبقى بهذي الصفحة */ } return d; };
const change = (find, fn) => { const d = read(); setOff(Object.keys(d.off ?? {})); const i = d.orders.findIndex(find); if (i < 0) throw new ShopError(404, { message: 'الطلب مو موجود' }); try { d.orders[i] = { ...fn(d.orders[i]), id: d.orders[i].id }; } catch (e) { throw new ShopError(e.status ?? 400, { error: e.code, message: e.message }); } write(d); return d.orders[i]; };
const demo = {
  mode: 'demo', open: true, access, async config() { this.off = Object.keys(read().off ?? {}); return { open: true, off: this.off }; },
  async send(b) { const d = read(); let o; setOff(Object.keys(d.off ?? {})); try { o = F.create(b, { token: random() }); } catch (e) { throw new ShopError(400, { error: e.code, message: e.message, fields: e.fields, off: Object.keys(d.off ?? {}) }); } o.id = Date.now(); d.orders = [...d.orders, o].slice(-20); write(d); return F.forCustomer(o); },
  get: async (tk) => { const o = read().orders.find((x) => x.token === tk); if (!o) throw new ShopError(404, {}); return F.forCustomer(o, read().transfer); },
  answer: async (tk, data) => F.forCustomer(change((o) => o.token === tk, (o) => ({ ...F.act(o, 'answer', data), hush: 0 })), read().transfer),
  async stock(keys, off) { const d = read(), s = { ...d.off }; for (const k of keys) { if (off) s[k] ??= { at: Date.now(), by: 'تجربة' }; else delete s[k]; } write({ ...d, off: s }); return s; },
  cancel: async (tk) => F.forCustomer(change((o) => o.token === tk, (o) => F.act(o, 'cancel'))),
  notifyMe: async () => ({ ok: false, reason: 'demo' }), card: async () => null, me: async () => who, notifyStaff: async () => ({ ok: false, reason: 'demo' }),
  async board() { const d = read(); return { now: Date.now(), open: d.orders.filter(F.isOpen).map(({ hush, ...o }) => ({ ...o, ...(o.status === 'new' && hush > Date.now() && { hush: true }), ...(F.asking(o) && { link: `./?order=${o.token}` }) })), closed: d.orders.filter((o) => !F.isOpen(o)).reverse(), settings: { open: d.open, giftBy: d.giftBy, transfer: d.transfer }, stock: d.off ?? {}, mayGift: true }; },
  async hush(id) { const d = read(); d.orders = d.orders.map((o) => (o.status === 'new' && (!id || o.id === id) ? { ...o, hush: Date.now() + 5 * 60000 } : o)); write(d); return {}; },
  act: async (id, action, data) => change((o) => o.id === id, (o) => F.act(o, action, data, { who: 'تجربة' })),
  async settings(b) { const d = write({ ...read(), ...b }); return { open: d.open, giftBy: d.giftBy, transfer: d.transfer }; },
  async summary() { const L = read().orders, ok = L.filter((o) => !['rejected', 'cancelled'].includes(o.status)); return { orders: ok.length, sum: ok.reduce((s, o) => s + o.sum, 0), refused: L.length - ok.length, gifts: ok.filter((o) => o.fee?.mode === 'gift').map((o) => ({ ref: o.ref, name: o.name, by: o.fee.by })) }; },
};
export const staffShop = DEMO ? demo : server;
/** null = الصفحة على استضافة بدون سيرفر أصلاً: الواتساب بس. انقطاع النت أو إعادة تشغيل السيرفر مو سبب: يبقى الطلب يروح للكاشير ونعيد المحاولة */
export async function connect() { try { await staffShop.config(); } catch (e) { if (e.body?.error === 'no_server' && e.status < 500) return null; } return staffShop; }
/** غلط بالاتصال ينفع نعيد وياه، مو غلط بالطلب نفسه */
export const mayRetry = (e) => !e.status || e.status === 429 || (e.status >= 500 && e.body?.error !== 'closed');
