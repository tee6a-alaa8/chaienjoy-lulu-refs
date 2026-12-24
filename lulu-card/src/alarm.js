// منبّه الطلبات: إشعار المتصفح ينكتم إذا الموبايل بالصامت، فهذا يوصل لتطبيق ntfy (مجاني، أندرويد) اللي يرن بصوت المنبّه.
// التطبيق يتصل بهذا السيرفر مباشرة برابط سري، بدون أي سيرفر ثاني بالنص. نفس لغة ntfy: سطر JSON لكل رسالة، أو WebSocket.
import crypto from 'node:crypto';
import { config } from './config.js';
import { getDb, getSetting, setSetting, secretSetting, randomToken } from './db.js';

const EVENTS = { ring: 'message', stop: 'message_delete' };
const HEART = 30000, LIFE = 14 * 60000, KEEP = 2 * 3600000, MAX = 12; // الاستضافة تقطع أي اتصال HTTP بعد 15 دقيقة، فنسده قبلها والتطبيق يرجع يتصل بنفس اللحظة
const live = new Set(), boot = Date.now();
let lastSeen = 0;

export const topic = () => secretSetting('alarm_topic', () => `cha_${randomToken(18)}`);
const isTopic = (t) => { const a = Buffer.from(String(t)), b = Buffer.from(topic()); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const sec = (ms) => Math.floor(ms / 1000);
/** رقم الرسالة بيه وقتها، فمن يرجع الاتصال نعرف شنو فات الموبايل */
const mid = (ms, seq, k) => `${ms.toString(36)}_${seq}_${k}`;
const since = (s) => { const m = /^([0-9a-z]{7,10})_/.exec(String(s ?? '')); return m ? parseInt(m[1], 36) : 0; };

function ringMsg({ seq, ms, title, message }) {
  const url = `${config.baseUrl}/orders`;
  return { id: mid(ms, seq, 'r'), sequence_id: seq, time: sec(ms), event: EVENTS.ring, topic: topic(), priority: 5, title, message, click: url, icon: `${config.baseUrl}/menu/img/b/orders-192.png`, actions: [{ id: 'open', action: 'view', label: 'افتح الطلبات', clear: true, url }] };
}
const stopMsg = (seq, ms) => ({ id: mid(ms, seq, 's'), sequence_id: seq, time: sec(ms), event: EVENTS.stop, topic: topic() });
const send = (m) => { for (const c of [...live]) c.send(m); return live.size; };

let words = null;
/** orders.js يگول شلون ينكتب الطلب */
export const describe = (fn) => { words = fn; };
const seqOf = (row) => `order-${row.id}`;
export const ring = (row, ms = Date.now()) => send(ringMsg({ seq: seqOf(row), ms, ...words(row) }));
export const stop = (row, ms = Date.now()) => send(stopMsg(seqOf(row), ms));

/** اللي فات الموبايل وهو بدون نت: الطلبات اللي بعدها تنتظر، واللي انقبلت حتى يسكت */
function missed(from) {
  if (!words) return [];
  const db = getDb(), floor = Math.max(from, Date.now() - KEEP);
  return [
    ...(from ? db.prepare("SELECT id, updated_ms ms FROM orders WHERE status <> 'new' AND rings > 0 AND updated_ms > ? ORDER BY updated_ms").all(floor).map((r) => stopMsg(seqOf(r), r.ms)) : []),
    ...db.prepare("SELECT * FROM orders WHERE status = 'new' AND rung_ms > ? ORDER BY rung_ms").all(floor).map((r) => ringMsg({ seq: seqOf(r), ms: r.rung_ms, ...words(r) })),
  ];
}

const hello = () => ({ id: mid(Date.now(), 'open', 'o'), time: sec(Date.now()), event: 'open', topic: topic() });
function join(c, from) {
  for (const m of [hello(), ...missed(from)]) c.send(m);
  c.beat = setInterval(() => c.send({ id: mid(Date.now(), 'k', 'k'), time: sec(Date.now()), event: 'keepalive', topic: topic() }), HEART); c.beat.unref?.();
  live.add(c); lastSeen = Date.now(); if (!getSetting('alarm_used')) setSetting('alarm_used', true);
  if (live.size > MAX) [...live][0].close();
}
function leave(c) { if (!live.delete(c)) return; clearInterval(c.beat); clearTimeout(c.life); lastSeen = Date.now(); }

/** GET /<topic>/json و /auth. أي رابط ثاني يكمل طريقه عادي */
export function alarmHttp(req, res, next) {
  const m = /^\/(cha_[\w-]{16,60})\/(json|auth)$/.exec(req.path); if (req.method !== 'GET' || !m) return next();
  if (!isTopic(m[1])) return res.sendStatus(403);
  if (m[2] === 'auth') return res.json({ success: true });
  const from = since(req.query.since); res.set({ 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
  if (req.query.poll === '1') return res.send(missed(from).map((x) => `${JSON.stringify(x)}\n`).join(''));
  const c = { send: (x) => res.write(`${JSON.stringify(x)}\n`), close: () => { leave(c); res.end(); } };
  c.life = setTimeout(c.close, LIFE); c.life.unref?.(); res.on('close', () => leave(c)); res.flushHeaders(); join(c, from);
}

/** نفس الشي بـ WebSocket، إذا أحد اختاره من إعدادات التطبيق */
export function alarmUpgrade(req, socket) {
  const u = new URL(req.url, 'http://x'), m = /^\/(cha_[\w-]{16,60})\/ws$/.exec(u.pathname), key = req.headers['sec-websocket-key'];
  if (!m || !key || !isTopic(m[1])) return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
  const accept = crypto.createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`); socket.setNoDelay(true);
  const frame = (op, b) => { const n = b.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : null; if (h && socket.writable) socket.write(Buffer.concat([h, b])); };
  const c = { send: (x) => frame(1, Buffer.from(JSON.stringify(x))), close: () => { leave(c); frame(8, Buffer.from([0x03, 0xe8])); socket.end(); } };
  let buf = Buffer.alloc(0);
  socket.on('data', (d) => {
    buf = Buffer.concat([buf, d]); if (buf.length > 65536) return socket.destroy();
    while (buf.length >= 6) { // رسائل الموبايل قصيرة ومقنّعة دائماً: نبض أو إغلاق
      const op = buf[0] & 15, n = buf[1] & 127; if (n > 125 || !(buf[1] & 128)) return socket.destroy(); if (buf.length < 6 + n) return;
      const k = buf.subarray(2, 6), p = Buffer.from(buf.subarray(6, 6 + n).map((x, i) => x ^ k[i % 4])); buf = buf.subarray(6 + n);
      if (op === 9) frame(10, p); else if (op === 8) return c.close();
    }
  });
  socket.on('close', () => leave(c)); socket.on('error', () => leave(c)); join(c, since(u.searchParams.get('since')));
}

/** للكاشير: كم موبايل متصل هسه، وإذا انقطع من شوكت */
export const alarmState = () => ({ on: live.size, used: Boolean(getSetting('alarm_used')), off: live.size ? 0 : Date.now() - (lastSeen || boot) });
export function alarmLinks() {
  const host = config.baseUrl.replace(/^https?:\/\//, ''), q = `display=${encodeURIComponent('طلبات CHA i ENJOY')}${config.baseUrl.startsWith('http://') ? '&secure=false' : ''}`, play = 'https://play.google.com/store/apps/details?id=io.heckel.ntfy';
  return { ...alarmState(), app: play, link: `intent://${host}/${topic()}?${q}#Intent;scheme=ntfy;package=io.heckel.ntfy;S.browser_fallback_url=${encodeURIComponent(play)};end` };
}
/** تجربة: يرن بعد شوية حتى يقفلون الموبايل، ويوقف وحده */
export function alarmTest(wait = 10000, long = 20000) {
  const seq = `test-${Date.now().toString(36)}`;
  setTimeout(() => send(ringMsg({ seq, ms: Date.now(), title: '🔔 تجربة المنبّه', message: 'هيچ يرن من يوصل طلب جديد. يوقف وحده بعد شوية.' })), wait).unref?.();
  setTimeout(() => send(stopMsg(seq, Date.now())), wait + long).unref?.();
  return { ...alarmState(), wait };
}
/** رابط سري جديد: كل الموبايلات القديمة تنقطع */
export function alarmReset() { for (const c of [...live]) c.close(); setSetting('alarm_topic', `cha_${randomToken(18)}`); setSetting('alarm_used', false); return alarmLinks(); }
export const closeAlarms = () => { for (const c of [...live]) c.close(); };
