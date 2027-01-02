// طلبات المنيو بالنسخة التجريبية: نفس src/orders.js بالضبط، بس البيانات بذاكرة المتصفح بدل SQLite.
// القواعد والأسعار ونصوص الحالات من ملفات المنيو نفسها، حتى ما يختلف حساب عن حساب.
import * as F from '../../menu/js/flow.js';
import { say } from '../../menu/js/voice.js';
import { STOCK, setOff } from '../../menu/js/data.js';

const RANK = { cashier: 1, manager: 2, owner: 3 };
const DAY = 86400000;
class OrderError extends Error { constructor(code, message, status = 400, extra = {}) { super(message); this.code = code; this.status = status; this.extra = extra; } }

/** auto: ماكو كاشير (نسخة الزبائن)، فالطلب يمشي وحده خطوة خطوة حتى يشوفون المتابعة كاملة */
export function createOrders({ S, settings, byToken, byId, perOf, random, tell, auto = false }) {
  S.orders ||= [];
  const set = () => { const s = settings(); return { open: s.orders_open !== false, giftBy: s.orders_gift_by || 'cashier', transfer: s.orders_transfer?.number ? s.orders_transfer : null }; };
  const mayGift = (role) => (RANK[role] || 0) >= RANK[set().giftBy];
  const line = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  const stock = () => settings().orders_off || {}, offKeys = () => Object.keys(stock());
  function setStock(b = {}, who) {
    const keys = (Array.isArray(b.keys) ? b.keys : []).map(String); if (!keys.length || keys.some((k) => !STOCK.includes(k))) throw new OrderError('invalid', 'الصنف مو موجود بالمنيو');
    const s = { ...stock() }; for (const k of keys) { if (!b.off) delete s[k]; else s[k] ??= { at: Date.now(), by: who || '' }; } S.settings.orders_off = s; return s;
  }
  const waiting = (r) => r.o.status === 'new' && !F.asking(r.o);
  const find = (fn) => { const r = S.orders.find(fn); if (!r) throw new OrderError('not_found', 'الطلب مو موجود', 404); return r; };
  const forCustomer = (r) => F.forCustomer({ ...r.o, id: r.id, token: r.token }, set().transfer);
  const save = (r, o) => { const { id, token, card, ...rest } = o; r.o = rest; r.status = o.status; r.updated = Date.now(); if (F.asking(o)) r.hush = 0; };
  function staffView(r) {
    const o = { ...structuredClone(r.o), id: r.id }; if (F.asking(o)) o.link = `/menu/?order=${r.token}`; if (waiting(r) && r.hush > Date.now()) o.hush = true; const c = r.card_id && byId(r.card_id);
    if (c) o.card = { code: c.code, name: c.name, stamps: c.stamps, per: perOf(settings()), rewards: c.rewards };
    return o;
  }
  function move(r, action, data, who) {
    const was = r.o.status; save(r, F.act({ ...r.o, id: r.id, token: r.token }, action, data, { who }));
    if ((r.status !== was && r.status !== 'done') || action === 'offer') { const [title, body] = say(r.o, r.o.lang); const c = r.card_id && byId(r.card_id); if (c) tell(c, `${title}. ${body}`); }
  }
  function create(body = {}) {
    if (!set().open) throw new OrderError('closed', 'الطلب من المنيو متوقف هسه. ارسله بالواتساب ونرد عليك', 503);
    const key = /^[\w-]{12,64}$/.test(body.key) ? body.key : null; const same = key && S.orders.find((r) => r.key === key); if (same) return [200, { order: forCustomer(same) }];
    const now = Date.now(); const { token, ...o } = F.create(body, { now, token: random() }); const card = body.card ? byToken(body.card) : null;
    const r = { id: S.orders.reduce((m, x) => Math.max(m, x.id), 0) + 1, token, key, status: o.status, card_id: card?.id ?? null, o, at: now, updated: now }; S.orders = [...S.orders, r].slice(-30);
    return [201, { order: forCustomer(r) }];
  }
  // [بعد كم ثانية من الطلب، العملية، بياناتها، متى تنطبق]
  const STEPS = [[6, 'accept', {}, (o) => o.status === 'new'], [8, 'eta', { minutes: 10 }, (o) => ['pay', 'making'].includes(o.status) && !o.eta], [13, 'fee', { amount: 3000 }, (o) => o.fee?.mode === 'ask' && F.isOpen(o) && o.status !== 'new'],
    [20, 'paid', {}, (o) => o.status === 'pay'], [27, 'ready', { how: 'bring' }, (o) => o.status === 'making'], [50, 'done', {}, (o) => o.status === 'ready']];
  function pilot(r) { const t = (Date.now() - r.at) / 1000; for (const [s, a, d, ok] of STEPS) if (t >= s && ok(r.o)) { move(r, a, d, 'المحل'); return; } }

  function act(r, action, data, role, who) {
    if (action === 'cancel') throw new OrderError('action', 'الإلغاء من عند الزبون. استعملوا «ما نكدر ناخذه»');
    if (action === 'fee' && data?.gift && !mayGift(role)) throw new OrderError('gift_role', 'هدية التوصيل يحددها صاحب المحل. اطلبوها منه', 403);
    move(r, action, data, who); return staffView(r);
  }
  function setSettings(b = {}, role) {
    if (('giftBy' in b || 'transfer' in b) && role !== 'owner') throw new OrderError('owner_only', 'هذا الإعداد لصاحب المحل بس', 403);
    if ('open' in b) S.settings.orders_open = Boolean(b.open);
    if ('giftBy' in b) { if (!RANK[b.giftBy]) throw new OrderError('invalid', 'القيمة مو صحيحة'); S.settings.orders_gift_by = b.giftBy; }
    if ('transfer' in b) {
      const a = { label: line(b.transfer?.label, 40), number: line(b.transfer?.number, 60), name: line(b.transfer?.name, 60) };
      if (a.number && !/\d{4}/.test(a.number.replace(/[\s-]/g, ''))) throw new OrderError('invalid', 'رقم الحساب مو كامل'); S.settings.orders_transfer = a;
    }
    return set();
  }
  function board(role) {
    const now = Date.now(); const open = S.orders.filter((r) => F.isOpen(r.o)).sort((a, b) => a.at - b.at); const closed = S.orders.filter((r) => !F.isOpen(r.o) && r.updated > now - DAY / 2).sort((a, b) => b.updated - a.updated);
    return { now, open: open.map(staffView), closed: closed.map(staffView), settings: set(), stock: stock(), mayGift: mayGift(role) };
  }
  function summary() {
    const L = S.orders.filter((r) => r.at > Date.now() - DAY).map((r) => r.o), ok = L.filter((o) => !['rejected', 'cancelled'].includes(o.status));
    return { orders: ok.length, sum: ok.reduce((s, o) => s + o.sum, 0), refused: L.length - ok.length, gifts: ok.filter((o) => o.fee?.mode === 'gift').map((o) => ({ ref: o.ref, name: o.name, by: o.fee.by })) };
  }

  function route(M, seg, body, role, need, who) {
    try {
      setOff(offKeys());
      if (seg[0] === 'orders') {
        if (seg[1] === 'config') return [200, { open: set().open, off: offKeys(), vapid: 'demo' }];
        if (seg.length === 1 && M === 'POST') return create(body);
        const r = find((x) => x.token === seg[1]);
        if (seg[2] === 'cancel' && M === 'POST') { save(r, F.act({ ...r.o, id: r.id, token: r.token }, 'cancel')); return [200, { order: forCustomer(r) }]; }
        if (seg[2] === 'answer' && M === 'POST') { save(r, F.act({ ...r.o, id: r.id, token: r.token }, 'answer', { u: body?.u, at: body?.at, pick: body?.pick })); return [200, { order: forCustomer(r) }]; }
        if (seg[2] === 'push' && M === 'POST') return [201, { ok: true }];
        if (auto) pilot(r); return [200, { order: forCustomer(r) }];
      }
      need('cashier');
      if (seg[2] === 'count') { const L = S.orders.filter(waiting); return [200, { count: L.length, ready: true, list: L.map(({ id, o }) => ({ id, type: o.type, ...(o.type === 'table' ? { table: o.table } : {}), ...(o.said ? { said: true } : {}) })) }]; }
      if (seg[2] === 'summary') { need('owner'); return [200, summary()]; }
      if (seg[2] === 'settings' && M === 'PUT') { need('owner'); return [200, { settings: setSettings(body, role) }]; }
      if (seg[2] === 'stock' && M === 'PUT') return [200, { stock: setStock(body, who) }];
      if (seg[2] === 'hush' && M === 'POST') { const L = S.orders.filter((r) => waiting(r) && !(r.hush > Date.now()) && (!body?.id || r.id === Number(body.id))); for (const r of L) r.hush = Date.now() + 5 * 60000; return [200, { hushed: L.length }]; }
      if (seg.length === 2) return [200, board(role)];
      return [200, { order: act(find((x) => x.id === Number(seg[2])), String(body?.action || ''), body?.data, role, who) }];
    } catch (e) {
      if (e instanceof OrderError) return [e.status, { error: e.code, message: e.message, ...e.extra }];
      if (e instanceof F.FlowError) return [e.status, { error: e.code, message: e.message, ...(e.fields ? { fields: e.fields } : {}), ...(e.code === 'sold_out' && { off: offKeys() }) }];
      throw e;
    }
  }
  return { route, unlink: (cardId) => { for (const r of S.orders) if (r.card_id === cardId) r.card_id = null; } };
}
