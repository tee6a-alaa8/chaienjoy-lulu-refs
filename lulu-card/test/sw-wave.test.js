// الإشعار المتحرك (public/sw.js): التلويحة بالأندرويد بس، توگف إذا الزبون فتح الإشعار أو مسحه، وما تتعدى الحصة الأسبوعية
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { dressPush, HOSTS, pushPic, pushIcon } from '../src/shared/push-look.js';

const CODE = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const ANDROID = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
function phone({ ua = ANDROID, openDays = null, open = false, missing = false, saveData = false } = {}) {
  const on = {}; const shown = []; const tray = new Map(); const store = new Map(); let now = Date.parse('2027-01-02T14:00:00Z'); let hook = null;
  if (openDays !== null) store.set('/__open', JSON.stringify(now - openDays * 86400000));
  class D extends Date { static now() { return now; } }
  const ctx = { console, URL, JSON, Promise, Response, Set, Math, Date: D, navigator: { userAgent: ua, ...(saveData ? { connection: { saveData: true } } : {}) },
    setTimeout: (f, ms, v) => { if (ms > 3000) return 0; now += ms; return setImmediate(() => f(v)); },
    caches: { open: async () => ({ put: async (k, r) => { store.set(k, await r.text()); }, match: async (k) => (store.has(k) ? new Response(store.get(k)) : undefined) }) },
    fetch: async (u) => { const ok = !missing && fs.existsSync(new URL(`../public${u}`, import.meta.url)); return { ok, blob: async () => ({ size: 1 }) }; },
    self: { addEventListener: (k, f) => { on[k] = f; }, skipWaiting() {}, location: { origin: 'https://x.test' },
      clients: { claim() {}, matchAll: async () => (open ? [{ visibilityState: 'visible', url: 'https://x.test/card.html?t=1', postMessage() {} }] : []) },
      registration: { showNotification: async (title, o) => { shown.push({ title, ...o }); tray.set(o.tag, o); hook?.(shown.length, tray, o); }, getNotifications: async ({ tag }) => (tray.has(tag) ? [tray.get(tag)] : []) } } };
  vm.runInNewContext(CODE, ctx);
  return { shown, tray, on: (f) => { hook = f; }, days: (n) => { now += n * 86400000; }, async push(data) { const jobs = []; const from = shown.length; on.push({ data: { json: () => data }, waitUntil: (p) => jobs.push(p) }); await Promise.all(jobs); return shown.slice(from); } };
}
const msg = (kind = 'friday', id = 'a') => ({ kind, body: 'هلا', url: '/c/x', ...dressPush(kind, { id, gender: 'f' }) });

test('كل شخصية إلها 5 لقطات تلويح، خفيفة', () => {
  for (const h of HOSTS) for (let n = 1; n <= 5; n++) for (const [p, max] of [[pushPic(h, n), 34], [pushIcon(h, n), 14]]) { const kb = fs.statSync(new URL(`../public${p}`, import.meta.url)).size / 1024; assert.ok(kb > 1 && kb < max, `${p} ${kb.toFixed(0)}KB`); }
});
test('أندرويد: نفس الإشعار يلوّح بلا صوت، ويوگف على أول لقطة، وكلامه ما يتغير', async () => {
  const p = phone({ openDays: 1 }); const m = msg(); const s = await p.push(m);
  assert.equal(s.length, 10); assert.equal(p.tray.size, 1, 'إشعار واحد بس'); assert.equal(new Set(s.map((x) => x.tag)).size, 1);
  assert.ok(s.slice(1).every((x) => x.renotify === false && x.title === m.title && x.body === 'هلا' && x.timestamp === s[0].timestamp && x.data.url === '/c/x' && x.actions[0].title === m.action));
  assert.ok(new Set(s.map((x) => x.image)).size === 5 && new Set(s.map((x) => x.icon)).size === 5); assert.equal(s.at(-1).image, pushPic(m.host)); assert.equal(s.at(-1).icon, pushIcon(m.host)); assert.equal(s[0].image, pushPic(m.host));
});
test('فتحه أو مسحه بنص التلويحة: ما يرجع يطلعله', async () => {
  const p = phone({ openDays: 1 }); p.on((n, tray, o) => { if (n === 4) tray.delete(o.tag); }); const s = await p.push(msg()); assert.equal(s.length, 4); assert.equal(p.tray.size, 0);
});
test('آيفون، كمبيوتر، توفير بيانات، صور ما وصلت، كارته مفتوح: إشعار واحد عادي', async () => {
  for (const o of [{ ua: IPHONE }, { ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36' }, { saveData: true }, { missing: true }, { open: true }]) { const s = await phone({ openDays: 1, ...o }).push(msg()); assert.equal(s.length, 1, JSON.stringify(o)); assert.equal(s[0].body, 'هلا'); }
});
test('الختم والنقاط وطلبات الكاشير: توصل مرة وحدة، بلا تلويح', async () => {
  for (const k of ['stamp', 'points', 'reward', 'rankup', 'league']) assert.equal((await phone({ openDays: 1 }).push(msg(k))).length, 1, k);
  const s = await phone({ openDays: 1 }).push({ kind: 'staff-order', title: 'طلب جديد', body: 'x', sound: true, tag: 'o1', host: 'omar' }); assert.equal(s.length, 1); assert.equal(s[0].renotify, true);
});
test('الحصة الأسبوعية: ما نوصل أبداً للحد اللي كروم يوگّف عنده الإشعارات (4 باليوم)، والرسالة نفسها توصل دايماً', async () => {
  const away = phone(); const near = phone({ openDays: 0 }); let a = 0; let n = 0; let waved = 0;
  for (let i = 0; i < 14; i++) { const x = (await away.push(msg('friday', `k${i}`))).length; assert.ok(x >= 1); waved += x > 1; a += x; n += (await near.push(msg('friday', `k${i}`))).length; }
  assert.ok(waved >= 2, 'الغايب هم يشوفها تتحرك'); assert.ok(a <= 27, `الغايب ${a}`); assert.ok(n <= 52, `القريب ${n}`);
  away.days(8); assert.ok((await away.push(msg())).length > 1, 'أسبوع جديد، حصة جديدة');
});
