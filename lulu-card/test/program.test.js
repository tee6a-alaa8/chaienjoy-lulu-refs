// قواعد البرنامج المشتركة بين السيرفر والصفحات: الرتب، التصنيفات، صيغة الكلام، والأرقام.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PR from '../src/shared/program.js';
import * as M from '../src/shared/messages.js';

const P = { ...PR, ...M };

const settings = { stamps_per_reward: 10, reward_name: 'كوب مجاني من اختيارك', nearby_phrases: ['أ', 'ب', 'ج'], nearby_rotate_days: 3 };

test('Iraqi WhatsApp numbers are normalized; bad ones rejected', () => {
  assert.equal(P.normalizePhone('0770 123 4567'), '+9647701234567');
  assert.equal(P.normalizePhone('٠٧٧٠١٢٣٤٥٦٧'), '+9647701234567');
  assert.equal(P.normalizePhone('+964 770 123 4567'), '+9647701234567');
  assert.equal(P.normalizePhone('00964-7701234567'), '+9647701234567');
  assert.equal(P.normalizePhone('7801234567'), '+9647801234567');
  assert.equal(P.normalizePhone('+44 7700 900123'), '+447700900123');
  assert.equal(P.normalizePhone('0720 123 4567'), null);
  assert.equal(P.normalizePhone('12345'), null);
  assert.equal(P.prettyPhone('+9647701234567'), '0770 123 4567');
  assert.equal(P.waLink('+9647701234567', 'هلا'), 'https://wa.me/9647701234567?text=%D9%87%D9%84%D8%A7');
});

test('renderText picks the right form for girls and boys and fills placeholders', () => {
  const t = '[اشتقنالك|اشتقنالچ] يا {name}، باقي {left} على {reward}';
  assert.equal(P.renderText(t, { gender: 'f', name: 'سارة أحمد', left: 'كوبين', reward: 'كوب مجاني' }), 'اشتقنالچ يا سارة، باقي كوبين على كوب مجاني');
  assert.equal(P.renderText(t, { gender: 'm', name: 'علي', left: 'كوبين', reward: 'كوب مجاني' }), 'اشتقنالك يا علي، باقي كوبين على كوب مجاني');
});

test('cup and stamp words read naturally in Arabic', () => {
  assert.equal(P.stampsWord(1), 'ختم واحد');
  assert.equal(P.stampsWord(2), 'ختمين');
  assert.equal(P.stampsWord(7), '7 أختام');
  assert.equal(P.cupsWord(1), 'كوب واحد');
  assert.equal(P.cupsWord(2), 'كوبين');
  assert.equal(P.cupsWord(7), '7 أكواب');
  assert.equal(P.cupsWord(14), '14 كوب');
});

test('tiers: completed cards move the customer up, with gendered names', () => {
  let t = P.tierInfo(0, 3, 10, settings, 'f');
  assert.equal(t.key, 'bud');
  assert.equal(t.next.key, 'leaf');
  assert.equal(t.cupsLeft, 7);
  assert.match(t.perks[0], /^10 أختام وبعدها كوب مجاني من اختيارچ$/);
  t = P.tierInfo(6, 0, 10, settings, 'f');
  assert.equal(t.key, 'gold');
  assert.equal(t.name, 'العنقاء الذهبية');
  assert.equal(t.zh, '金凤');
  assert.equal(t.emoji, '🦚');
  assert.equal(t.stage, 3);
  assert.equal(P.tierInfo(6, 0, 10, settings, 'm').name, 'التنين الذهبي');
  assert.equal(P.tierInfo(6, 0, 10, settings, 'm').zh, '金龙');
  t = P.tierInfo(12, 0, 10, settings, 'f');
  assert.equal(t.key, 'emperor');
  assert.equal(t.name, 'إمبراطورة الشاي');
  assert.equal(t.next, null);
  assert.equal(P.tierInfo(12, 0, 10, settings, 'm').name, 'إمبراطور الشاي');
  // 3 كروت + 4 أختام: الذهبي يحتاج 6 كروت، يعني باقي 26 كوب
  t = P.tierInfo(3, 4, 10, settings, 'm');
  assert.equal(t.key, 'jade');
  assert.equal(t.cupsLeft, 26);
});

test('progress and tier lines speak to her as a girl and to him as a boy', () => {
  const reward = 'كوب مجاني من اختيارك';
  // 10 أختام وبعدها الكوب المجاني: عند 9 أختام باقي ختم واحد (مو "الزيارة الجاية مجانية")
  assert.equal(P.progressLine({ stamps: 9, per: 10, gender: 'f', reward }), 'ختم واحد بس وتكملين 10 أختام 🔥 وبعدها الكوب المجاني إلچ 🎁');
  assert.equal(P.progressLine({ stamps: 9, per: 10, gender: 'm', reward }), 'ختم واحد بس وتكمل 10 أختام 🔥 وبعدها الكوب المجاني إلك 🎁');
  assert.equal(P.offerLine(10, 'f'), 'اجمعي 10 أختام وبعدها الكوب المجاني علينا 🎁');
  assert.equal(P.freeCupNumber(10), 11);
  assert.match(P.progressLine({ stamps: 6, per: 10, gender: 'f', reward }), /صرتي بنص الطريق/);
  assert.match(P.progressLine({ stamps: 6, per: 10, gender: 'm', reward }), /صرت بنص الطريق/);
  assert.match(P.progressLine({ stamps: 0, per: 10, rewards: 1, gender: 'f', reward }), /اختاري مشروبچ/);
  const info = P.tierInfo(0, 2, 10, settings, 'f');
  assert.match(P.tierLine(info, 'f'), /وتصيرين 🫧 لؤلؤة الشاي/);
  assert.match(P.tierLine(P.tierInfo(0, 2, 10, settings, 'm'), 'm'), /وتصير 🏮 فارس الشاي/);
  assert.match(P.tierLine(P.tierInfo(10, 0, 10, settings, 'f'), 'f'), /وصلتي لأعلى رتبة/);
});

test('stamp messages are gendered too', () => {
  const reward = 'كوب مجاني';
  for (let turn = 0; turn < 40; turn++) {
    const one = (gender, x) => P.stampMessage({ gender, name: 'نور', id: 'c1', turn, reward, ...x });
    assert.doesNotMatch(one('f', { left: 1 }), /[يو]?كارتك|ختمك|يوصلك|إلك|بيك|وصلت لباب|تكمّل كارتك/); assert.doesNotMatch(one('m', { left: 1 }), /چ|تكمّلين/);
    for (const g of ['m', 'f']) { assert.match(one(g, { left: 1 }), /باقي ختم واحد .*كوب مجاني/); assert.match(one(g, { left: 2 }), /باقي ختمين .*كوب مجاني/); assert.match(one(g, { left: 7 }), /باقي 7 أختام .*كوب مجاني/); }
    assert.match(one('f', { earned: 1 }), /مبروك يا نور.*كوب مجاني.*(جاهز|ينتظرچ).*ورّي الكارت للكاشير/s);
  }
  assert.doesNotMatch(P.stampMessage({ gender: 'm', earned: 1, reward }), /يا |\{|صديقنا/); // بدون اسم
  const jade = P.tierInfo(3, 0, 10, settings, 'f');
  const msg = P.stampMessage({ gender: 'f', name: 'نور', rankUp: jade, rankGift: true, reward });
  assert.match(msg, /صرتي 💎 أميرة اليشم/);
  assert.match(msg, /حطتلچ كوب هدية/);
  assert.doesNotMatch(msg, /حطتلك|تنفتحلك/);
});

test('activity status: new, regular, active, cooling, away', () => {
  const now = Date.parse('2026-12-12T12:00:00Z');
  const ago = (d) => new Date(now - d * 86400000).toISOString();
  assert.equal(P.activityStatus({ created_at: ago(2), last_visit_at: null, visits: 0 }, now), 'new');
  assert.equal(P.activityStatus({ created_at: ago(90), last_visit_at: ago(2), visits: 20, visits30: 5 }, now), 'regular');
  assert.equal(P.activityStatus({ created_at: ago(90), last_visit_at: ago(5), visits: 3, visits30: 1 }, now), 'active');
  assert.equal(P.activityStatus({ created_at: ago(90), last_visit_at: ago(20), visits: 3 }, now), 'cooling');
  assert.equal(P.activityStatus({ created_at: ago(120), last_visit_at: ago(45), visits: 3 }, now), 'away');
});

test('the nearby phrase rotates every few days', () => {
  const day = 86400000;
  const seen = new Set();
  for (let d = 0; d < 9; d += 3) seen.add(P.nearbyPhrase(settings, d * day));
  assert.equal(seen.size, 3);
  assert.equal(P.nearbyPhrase(settings, 0), P.nearbyPhrase(settings, 2 * day));
  assert.equal(P.nearbyPhrase({ nearby_phrases: [] }), '');
});

test('near the shop: within 50 m counts (with a small GPS margin), 65 m does not, and leaving needs 30 m more', async () => {
  const P = await import('../src/shared/program.js');
  const shop = { lat: 36.385262, lng: 43.152672 };
  const at = (m, accuracy) => ({ latitude: shop.lat + m / 111320, longitude: shop.lng, accuracy });
  assert.equal(P.nearVerdict(at(0, 10), shop, 50).near, true);
  assert.equal(P.nearVerdict(at(48, 5), shop, 50).near, true);
  assert.equal(P.nearVerdict(at(58, 20), shop, 50).near, true); // خطأ GPS لحد ربع المسافة
  assert.equal(P.nearVerdict(at(65, 20), shop, 50).near, false);
  assert.equal(P.nearVerdict(at(70, 500), shop, 50).near, false); // دقة ضعيفة ما توسّع أكثر من 12 م
  assert.equal(P.nearVerdict(at(200, 10), shop, 50).near, false);
  assert.equal(P.nearVerdict(at(75, 10), shop, 50, true).near, true); // بعده قريب لحد ما يبتعد
  assert.equal(P.nearVerdict(at(100, 10), shop, 50, true).near, false);
  assert.equal(P.nearVerdict(at(48, 5), shop, 50).distance, 48);
  assert.equal(P.nearRadius({}), 50);
  assert.equal(P.nearRadius({ nearby_radius_m: '80' }), 80);
});

// صفحات الزبون: كل سبب نقاط له اسم عربي، وماكو كود بالعه تعليق
test('every points reason has a customer label, and no comment swallows code', async () => {
  const fs = await import('node:fs'); const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const map = /const POINT_WHY = \{([^\n]+)\};/.exec(read('public/js/card.js'))[1]; const reasons = /const POINT_REASON = \{([^\n]+)\};/.exec(read('src/loyalty.js'))[1];
  for (const [, k] of reasons.matchAll(/(\w+): '/g)) assert.ok(new RegExp(`\\b${k}: '`).test(map), k);
  const js = ['public/js', 'src/shared', 'src', 'demo'].flatMap((d) => fs.readdirSync(new URL(`../${d}/`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
  for (const f of js) read(f).split('\n').forEach((l, i) => assert.ok(!/(^|[;{}\s])\/\/[^'"`]*[\u0600-\u06ff][^'"`]*\s(const|let|var|if|for|return|await|function)\s*[\w({[].*;/.test(l), `${f}:${i + 1}`));
});
