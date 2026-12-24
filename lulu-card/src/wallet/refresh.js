// لما نغيّر شكل بطاقة المحفظة (أو رابط الموقع)، الكروت المحفوظة من قبل تتحدث وحدها، بدون ما الزبون يسوي شي وبدون إشعار.
import { googleConfigured, appleConfigured, config } from '../config.js';
import { getDb, nowIso } from '../db.js';
import { getCardById } from '../loyalty.js';
import { FACE_VERSION } from './face.js';
import { syncClass, pushGoogleUpdate } from './google.js';
import { pushPassUpdate } from './apns.js';

const print = () => `${FACE_VERSION}|${config.baseUrl}`;
const read = (key) => getDb().prepare('SELECT value FROM wallet_secrets WHERE key = ?').get(key)?.value;
const write = (key, value) => getDb().prepare('INSERT INTO wallet_secrets (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at').run(key, value, nowIso());

export async function refreshSavedCards({ gapMs = 120, google = googleConfigured(), apple = appleConfigured() } = {}) {
  const db = getDb(); const now = print(); const out = { google: 0, apple: 0 };
  const wait = () => new Promise((r) => setTimeout(r, gapMs));
  if (google) {
    const c = await syncClass();
    if (c.status >= 300) throw new Error(`google class ${c.status} ${String(c.json?.error?.message || '').slice(0, 200)}`);
    if (read('google_face') !== now) {
      for (const { card_id: id } of db.prepare('SELECT card_id FROM google_objects').all()) {
        const card = getCardById(id); if (!card) continue;
        out.google += await pushGoogleUpdate(card); await wait();
      }
      write('google_face', now);
    }
  }
  if (apple && read('apple_face') !== now) {
    for (const { card_id: id } of db.prepare('SELECT DISTINCT card_id FROM apple_regs').all()) {
      db.prepare('UPDATE cards SET updated_ms = ? WHERE id = ?').run(Date.now(), id); // الآيفون يسأل: شنو اللي تغيّر بعد آخر مرة؟
      out.apple += await pushPassUpdate(id); await wait();
    }
    write('apple_face', now);
  }
  return out;
}
