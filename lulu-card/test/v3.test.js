// النسخة الثالثة: النقاط، الأذونات، تقييم Google، واتساب المحل، صورة البطاقة، الشخصية المتطورة، وجمل القرب للولد وللبنت.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { setup, person, ageLastStamp } from './helpers.js';

process.env.WHATSAPP_VERIFY_TOKEN = 'verify-me';
process.env.WHATSAPP_APP_SECRET = 'app-secret';
const db = await setup();
const L = await import('../src/loyalty.js');
const P = await import('../src/shared/program.js');
const WA = await import('../src/whatsapp.js');
const { renderCardImage, cardSvg, headlineFor, VARIANTS } = await import('../src/cardimage.js');
const { passJson } = await import('../src/wallet/pass.js');
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const json = (method, body, cookie) => ({
  method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined,
});
const login = async (pin) => ((await fetch(`${base}/api/staff/login`, json('POST', { pin }))).headers.get('set-cookie') || '').split(';')[0];
const pointsEvents = (id) => db.getDb().prepare("SELECT staff, amount FROM events WHERE card_id = ? AND type = 'points' ORDER BY id").all(id);

// نسجل كل اللي ينرسل لـ Meta بدل ما نرسله فعلاً
const calls = [];
WA.setWhatsAppTransportForTests(async (req) => {
  calls.push(req);
  if (req.path.endsWith('/media')) return { id: `media-${calls.length}` };
  return { messages: [{ id: `wamid.${calls.length}` }] };
});

test('characters: twelve Lulu family members, each with five stages', () => {
  assert.equal(P.CHARACTERS.length, 12);
  for (const c of P.CHARACTERS) for (let s = 0; s < P.STAGES; s++) {
    assert.ok(fs.existsSync(new URL(`../public${P.charImgPath(c.key, s)}`, import.meta.url)), `${c.key} stage ${s}`);
    assert.ok(fs.existsSync(new URL(`../pass-assets/chars/${c.key}-${s}.png`, import.meta.url)), `${c.key} pass ${s}`);
  }
  assert.deepEqual(P.CHARACTERS.filter((c) => c.gender === 'f').map((c) => c.key), ['lulu', 'noor', 'mom', 'teta', 'mimi', 'lin']);
  assert.deepEqual(P.CHARACTERS.filter((c) => c.gender === 'm').map((c) => c.key), ['omar', 'dad', 'leo', 'zain', 'jiddo', 'bao']);
  assert.equal(P.charImgPath('mimi', 0), '/img/chars/mimi.webp');
  assert.equal(P.charImgPath('leo', 4), '/img/chars/leo-4.webp');
  assert.equal(P.charImgPath('nobody', 9), '/img/chars/lulu-4.webp');
  assert.equal(P.defaultChar('m'), 'zain');
  assert.equal(P.charImgPath('zain', 4), '/img/chars/zain-4.webp');
  assert.equal(P.defaultChar('f'), 'lulu');
});

test('ranks: separate names for boys (dragon path) and girls (phoenix path)', () => {
  const s = db.getSettings();
  const names = (g) => [0, 1, 3, 6, 10].map((n) => P.tierInfo(n, 0, 10, s, g).name);
  assert.deepEqual(names('m'), ['بذرة الشاي', 'فارس الشاي', 'أمير اليشم', 'التنين الذهبي', 'إمبراطور الشاي']);
  assert.deepEqual(names('f'), ['زهرة الشاي', 'لؤلؤة الشاي', 'أميرة اليشم', 'العنقاء الذهبية', 'إمبراطورة الشاي']);
  assert.equal(P.tierInfo(10, 0, 10, s, 'f').zh, '茶后');
  assert.equal(P.tierInfo(10, 0, 10, s, 'm').zh, '茶皇');
  assert.equal(P.tierInfo(3, 0, 10, s, 'm').stage, 2);
});

test('the character talks to her as a girl and to him as a boy, and pushes to the next stage', () => {
  const s = db.getSettings();
  const her = P.characterLines({ info: P.tierInfo(1, 8, 10, s, 'f'), gender: 'f', left: 2, charName: 'لولو' });
  assert.ok(her.some((l) => /ساعديني 🥺/.test(l)));
  assert.ok(her.some((l) => /أميرة اليشم/.test(l)));
  assert.ok(her.some((l) => /ختمين بس على الكوب المجاني 🔥 لا توقفين/.test(l)));
  assert.ok(her.every((l) => !/ساعدني|توقف هسه|انت سر/.test(l)));
  const him = P.characterLines({ info: P.tierInfo(10, 0, 10, s, 'm'), gender: 'm', left: 10, rewards: 1, charName: 'ليو' });
  assert.match(him[0], /كوبك المجاني جاهز! روح للكاشير واختار/);
  assert.ok(him.some((l) => /صرنا 👑 إمبراطور الشاي سوا/.test(l)));
  assert.ok(him.some((l) => /مبسوط لأنك/.test(l)));
  // لولو (بنت) تحچي ويا ولد: هي مبسوطة، وهو المخاطَب بصيغة الولد
  const mixed = P.characterLines({ info: P.tierInfo(0, 2, 10, s, 'm'), gender: 'm', left: 8, charName: 'لولو', charGender: 'f' });
  assert.ok(mixed.some((l) => /وأنا مبسوطة لأنك|و?مبسوطة لأنك/.test(l)));
  assert.ok(mixed.some((l) => /وتصير 🏮 فارس الشاي، وأنا أتطور وياك/.test(l)));
});

test('nearby phrases: different words and compliments for girls and boys', () => {
  const s = db.getSettings();
  const now = Date.UTC(2026, 0, 1);
  const n = s.nearby_phrases_m.length;
  assert.ok(n >= 30); assert.equal(s.nearby_phrases_f.length, n);
  for (let d = 0; d < n * 3; d += 3) {
    const m = P.nearbyPhrase(s, now + d * 86400000, 'm');
    const f = P.nearbyPhrase(s, now + d * 86400000, 'f');
    assert.ok(m && f);
    assert.ok(!/[چ]|ين\b.*تعالي|مري /.test(m), m); // كلام الولد ما بيه صيغة البنت
    assert.ok(/چ|ين |ين؟|انة|تعالي|مري|جرّبي|لؤلؤة|صاحبة|تيتا|ميمي/.test(f) || /يا \{name\}، كوب واحد|بالليل لو بالنهار|على بعد خطوات|تكمل بكوب/.test(f), f);
  }
  // بدون قائمة خاصة: القائمة القديمة احتياط
  assert.equal(P.nearbyPhrase({ nearby_phrases: ['قديم'], nearby_rotate_days: 3 }, now, 'f'), 'قديم');
});

test('points: welcome and birthday on join, once only; permissions add points once', async () => {
  const c = L.createCard(person({ name: 'هبة', birthday: '05-02' }));
  assert.equal(c.points, 30); // 20 انضمام + 10 ميلاد
  assert.deepEqual(pointsEvents(c.id).map((e) => e.staff), ['welcome', 'birthday']);
  let r = await L.grantPermission(c, 'notify');
  assert.equal(r.award.points, 20);
  assert.ok(r.card.notify_ok);
  r = await L.grantPermission(r.card, 'notify');
  assert.equal(r.award, null); // مرة وحدة بس
  r = await L.grantPermission(r.card, 'location');
  assert.equal(r.card.points, 60);
  await assert.rejects(() => L.grantPermission(r.card, 'camera'), /إذن مو معروف/);
  const pub = L.publicCard(r.card);
  assert.equal(pub.points.points, 60);
  assert.equal(pub.points.per, 100);
  assert.match(pub.points.line, /جمعتي 60 من 100 نقطة/);
  assert.deepEqual(pub.perms, { notify: true, location: true, review: false, off: [] });
  const ways = Object.fromEntries(pub.points.ways.map((w) => [w.key, w]));
  assert.equal(ways.notify.done, true);
  assert.equal(ways.birthday.done, true);
  assert.equal(ways.welcome.done, true);
  assert.match(ways.location.label, /فعّلي الموقع حتى نذكرچ لما تكونين قريبة/);
});

test('points: 100 points fill the next cup and add a bonus stamp; gifts from the shop', async () => {
  const c = L.createCard(person({ name: 'زينب' })); // 20 نقطة
  let r = await L.giftPoints(c, { points: 50, reason: '📸 ستوري وتاك لحسابنا', staff: 'cashier' });
  assert.equal(r.card.points, 70);
  assert.equal(r.card.stamps, 0);
  assert.match(r.body, /^زينب، انضافتلچ \+50 نقطة ⭐ · السبب: 📸 ستوري وتاك لحسابنا\. صار عندچ 70 من 100، ولما تكملين 100 ينضاف ختم هدية/);
  r = await L.giftPoints(r.card, { points: 45 });
  assert.equal(r.stamps, 1);
  assert.equal(r.card.stamps, 1);
  assert.equal(r.card.points, 15);
  assert.equal(r.card.total_points, 115);
  assert.match(r.body, /انضافتلچ \+45 نقطة ⭐ هدية من CHA i ENJOY 🎁، وتعبى الكوب! انضاف إلچ ختم هدية ✨ باقي 9 أختام/);
  await assert.rejects(() => L.giftPoints(r.card, { points: 0 }), /من 1 إلى 1000/);
  // ختم النقاط يكمّل الكارت مثل أي ختم
  db.getDb().prepare('UPDATE cards SET stamps = 9, points = 90 WHERE id = ?').run(c.id);
  r = await L.giftPoints(L.getCardById(c.id), { points: 10 });
  assert.equal(r.earned, 1);
  assert.equal(r.card.rewards, 1);
  assert.equal(r.card.cards_done, 1);
});

test('points: quiet hours and a visit streak (once per streak window)', async () => {
  const hour = new Date().getUTCHours();
  const local = (hour + 3) % 24; // بغداد UTC+3
  db.setSetting('points_values', { ...db.DEFAULT_SETTINGS.points_values, quiet: 15, streak: 30 });
  db.setSetting('quiet_from', local);
  db.setSetting('quiet_to', (local + 1) % 24);
  const c = L.createCard(person({ name: 'مريم' }));
  let r = await L.addStamps(c, { staff: 'cashier' });
  assert.deepEqual(r.points.map((p) => p.reason), ['quiet']);
  ageLastStamp(db, c.id, 3600);
  r = await L.addStamps(r.card, { staff: 'cashier' });
  ageLastStamp(db, c.id, 3600);
  r = await L.addStamps(r.card, { staff: 'cashier' });
  assert.deepEqual(r.points.map((p) => p.reason), ['quiet', 'streak']);
  ageLastStamp(db, c.id, 3600);
  r = await L.addStamps(r.card, { staff: 'cashier' });
  assert.deepEqual(r.points.map((p) => p.reason), ['quiet']); // الحماس مرة وحدة بالأسبوع
  assert.equal(r.card.points, 20 + 15 * 4 + 30 - 100);
  assert.equal(r.card.stamps, 4 + 1); // 4 زيارات + ختم هدية من النقاط
  db.setSetting('points_values', { ...db.DEFAULT_SETTINGS.points_values, quiet: 0, streak: 0 });
});

test('points can be switched off', async () => {
  db.setSetting('points_enabled', false);
  const c = L.createCard(person());
  assert.equal(c.points, 0);
  assert.equal(L.publicCard(c).points, null);
  await assert.rejects(() => L.giftPoints(c, { points: 10 }), /النقاط مطفية/);
  db.setSetting('points_enabled', true);
});

test('Google review: the click gives no points; the cashier adds 20 once after seeing the posted review', async () => {
  const c = L.createCard(person({ name: 'نور' })); // 20 نقطة انضمام
  let r = await fetch(`${base}/api/card/${c.token}/review`, { method: 'POST' });
  let body = await r.json();
  assert.equal(body.url, 'https://share.google/XdlniHyhUIdYT2CyD');
  let card = L.getCardById(c.id);
  assert.ok(card.review_at);
  assert.equal(card.points, 20); // الضغطة وحدها ما تعطي نقاط
  assert.equal(L.publicCard(card).perms.review, true);
  assert.equal(L.segmentCards('no_review').some((x) => x.id === c.id), false);
  assert.deepEqual(L.staffCard(card).review, { points: 20, done: false });
  const way = () => L.publicCard(L.getCardById(c.id)).points.ways.find((w) => w.key === 'review');
  assert.equal(way().value, 20);
  assert.equal(way().done, false);
  const reviewsBefore = L.stats().reviewsDone;
  // الكاشير شاف التقييم المنشور: +20 مرة وحدة
  const cashier = await login('111111');
  r = await fetch(`${base}/api/staff/card/${c.code}/review`, json('POST', {}, cashier));
  body = await r.json();
  assert.equal(r.status, 200);
  assert.equal(body.points, 20);
  assert.equal(body.card.points.points, 40);
  assert.deepEqual(body.card.review, { points: 20, done: true });
  assert.equal(way().done, true);
  assert.deepEqual(pointsEvents(c.id).map((e) => e.staff), ['welcome', 'review']);
  r = await fetch(`${base}/api/staff/card/${c.code}/review`, json('POST', {}, cashier));
  assert.equal(r.status, 409);
  assert.match((await r.json()).message, /أخذت نقاط التقييم من قبل/);
  assert.equal(L.getCardById(c.id).points, 40);
  assert.equal(L.stats().reviewsDone, reviewsBefore + 1); // لوحة التحكم تحسب التقييمات المؤكدة بس
  // بدون تسجيل دخول ما يصير
  r = await fetch(`${base}/api/staff/card/${c.code}/review`, json('POST', {}));
  assert.equal(r.status, 401);
  // صاحب المحل يطفيها: 0 نقاط
  db.setSetting('points_values', { ...db.DEFAULT_SETTINGS.points_values, review: 0 });
  const d = L.createCard(person({ name: 'رسل' }));
  assert.equal(L.staffCard(d).review, null);
  assert.equal(L.publicCard(d).points.ways.some((w) => w.key === 'review'), false);
  r = await fetch(`${base}/api/staff/card/${d.code}/review`, json('POST', {}, cashier));
  assert.equal(r.status, 400);
  db.setSetting('points_values', db.DEFAULT_SETTINGS.points_values);
});

test('joining with the location consent ticked turns location on with its points; the welcome counts only the join gift', async () => {
  calls.length = 0;
  let r = await fetch(`${base}/api/join`, json('POST', person({ name: 'تقى', location: true })));
  assert.equal(r.status, 201);
  const { token } = await r.json();
  let card = L.getCardByToken(token);
  assert.ok(card.location_ok);
  assert.equal(card.points, 30); // 20 انضمام + 10 موقع
  assert.match(L.welcomeText(card), /هدية الانضمام 20 نقطة ⭐ صارت بكارتچ/);
  // ما وافق، أو المتصفح ما سمح: يبقى مطفي
  r = await fetch(`${base}/api/join`, json('POST', person({ name: 'غدير', location: 'yes' })));
  card = L.getCardByToken((await r.json()).token);
  assert.equal(card.location_ok, null);
  assert.equal(card.points, 20);
});

test('subscribing to notifications turns them on with points, once', async () => {
  const c = L.createCard(person({ name: 'سجى' }));
  const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'k', auth: 'a' } };
  let r = await fetch(`${base}/api/card/${c.token}/push`, json('POST', { subscription: sub }));
  let body = await r.json();
  assert.equal(r.status, 201);
  assert.equal(body.award.points, 20);
  assert.ok(L.getCardById(c.id).notify_ok);
  r = await fetch(`${base}/api/card/${c.token}/push`, json('POST', { subscription: sub }));
  body = await r.json();
  assert.equal(body.award, null);
  assert.equal(L.getCardById(c.id).points, 40);
  assert.equal(L.publicCard(L.getCardById(c.id)).perms.notify, true);
});

test('API: permissions, card data for the interactive character, and the share image', async () => {
  const c = L.createCard(person({ name: 'ليلى', avatar: 'char:lin' }));
  let r = await fetch(`${base}/api/card/${c.token}/perm`, json('POST', { kind: 'location' }));
  let body = await r.json();
  assert.equal(body.award.points, 10);
  assert.equal(body.card.points.points, 30);
  r = await fetch(`${base}/api/card/${c.token}/perm`, json('POST', { kind: 'nope' }));
  assert.equal(r.status, 400);
  body = await (await fetch(`${base}/api/card/${c.token}`)).json();
  assert.deepEqual(body.card.avatar, { kind: 'char', key: 'lin', stage: 0 });
  assert.equal(body.card.character.key, 'lin');
  assert.equal(body.card.character.maxStage, 4);
  assert.ok(body.card.character.lines.length >= 3);
  assert.equal(body.card.tiers[1].name, 'لؤلؤة الشاي');
  assert.equal(body.card.tiers[1].zh, '珍珠');
  assert.ok(body.nearby.length > 5);
  assert.equal(body.brand.maker.handle, 'omar.a.allayla');
  assert.equal(body.brand.reviewUrl, 'https://share.google/XdlniHyhUIdYT2CyD');
  assert.deepEqual(body.brand.shop, { lat: 36.385262, lng: 43.152672, radius: 50 });
  r = await fetch(`${base}/api/card/${c.token}/share.jpg?v=2`);
  assert.equal(r.headers.get('content-type'), 'image/jpeg');
  const buf = Buffer.from(await r.arrayBuffer());
  assert.equal(buf[0], 0xff);
  assert.ok(buf.length > 30000);
  // صفحة الكارت تقدر تطلب الموقع
  assert.match(r.headers.get('permissions-policy'), /geolocation=\(self\)/);
});

test('card image: a different look every message, gendered headline, no emoji', () => {
  const s = db.getSettings();
  const her = { name: 'سارة علي', gender: 'f', avatar: 'char:mimi', stamps: 7, rewards: 0, cards_done: 6, points: 40, wa_count: 0 };
  const svgs = VARIANTS.map((_, v) => cardSvg(her, { kind: 'nudge', variant: v, settings: s }));
  assert.equal(new Set(svgs.map((x) => x.match(/stop-color="([^"]+)"/)[1])).size, VARIANTS.length);
  assert.match(svgs[0], /باقي 3 أختام بس!/);
  assert.match(svgs[0], /سارة · العنقاء الذهبية/);
  assert.match(svgs[0], /金凤/);
  assert.equal(headlineFor('reward', her, s, 0), 'كوبچ المجاني جاهز!');
  assert.equal(headlineFor('reward', { ...her, gender: 'm' }, s, 0), 'كوبك المجاني جاهز!');
  assert.equal(headlineFor('winback', { ...her, gender: 'm', name: 'علي' }, s, 0), 'اشتقنالك يا علي');
  assert.doesNotMatch(cardSvg(her, { headline: 'هلا 💛🎉', settings: s }), /💛|🎉/);
  const jpg = renderCardImage(her, { kind: 'reward', variant: 1, settings: s });
  assert.equal(jpg[0], 0xff);
  assert.equal(jpg[1], 0xd8);
});

test('WhatsApp: template from the shop number with the card image and a link button', async () => {
  calls.length = 0;
  const c = L.createCard(person({ name: 'رهف عادل', phone: '07701112233' }));
  const r = await WA.sendWhatsApp(c, { kind: 'broadcast', body: 'عرض اليوم:\nهوت چوكليت    ينتظرچ' });
  assert.equal(r.status, 'sent');
  assert.equal(r.mode, 'template');
  assert.equal(calls.length, 2);
  assert.ok(calls[0].path.endsWith('/media'));
  const msg = calls[1].json;
  assert.equal(msg.to, '9647701112233');
  assert.equal(msg.type, 'template');
  assert.equal(msg.template.name, 'lulu_card_update');
  assert.equal(msg.template.language.code, 'ar');
  assert.deepEqual(msg.template.components[0], { type: 'header', parameters: [{ type: 'image', image: { id: 'media-1' } }] });
  assert.deepEqual(msg.template.components[1].parameters.map((p) => p.text), ['رهف', 'عرض اليوم: هوت چوكليت ينتظرچ']);
  assert.equal(msg.template.components[2].parameters[0].text, c.token);
  const after = L.getCardById(c.id);
  assert.equal(after.wa_count, 1);
  assert.ok(after.wa_last_at);
  // رسالة تسويقية ثانية بنفس اليوم: ما تنرسل (wa_min_days)
  const again = await WA.sendWhatsApp(after, { kind: 'broadcast', body: 'عرض ثاني' });
  assert.deepEqual(again, { status: 'skipped', reason: 'too_soon' });
  // الكوب المجاني ما يتأثر بالحد، والصورة تتبدل (variant 1)
  const won = await WA.sendWhatsApp(after, { kind: 'reward', body: 'كوبچ المجاني جاهز' });
  assert.equal(won.status, 'sent');
  assert.equal(won.variant, 1);
});

test('WhatsApp: inside the 24-hour window it sends a normal image message', async () => {
  calls.length = 0;
  const c = L.createCard(person({ name: 'علي', gender: 'm', phone: '07802223344' }));
  db.getDb().prepare('UPDATE cards SET wa_inbound_at = ? WHERE id = ?').run(new Date().toISOString(), c.id);
  const r = await WA.sendWhatsApp(L.getCardById(c.id), { kind: 'gift', body: 'هدية إلك' });
  assert.equal(r.mode, 'session');
  assert.equal(calls[1].json.type, 'image');
  assert.match(calls[1].json.image.caption, /^أهلاً علي 💛\n\nهدية إلك\n\nكارتك: https:\/\/lulu.test\/c\//);
});

test('WhatsApp: milestones go out automatically with the stamp; plain stamps do not', async () => {
  calls.length = 0;
  const c = L.createCard(person({ name: 'نور', phone: '07703334455' }));
  db.getDb().prepare('UPDATE cards SET stamps = 9 WHERE id = ?').run(c.id);
  const r = await L.addStamps(L.getCardById(c.id), { staff: 'cashier' });
  assert.equal(r.earned, 1);
  assert.equal(r.delivery.whatsapp, 'sent');
  const text = calls.find((x) => x.json)?.json.template.components[1].parameters[1].text;
  assert.match(text, /صرتي 🫧 لؤلؤة الشاي/); // أول كارت مكتمل = رتبة جديدة
  calls.length = 0;
  ageLastStamp(db, c.id);
  const r2 = await L.addStamps(L.getCardById(c.id), { staff: 'cashier' });
  assert.equal(r2.delivery.whatsapp, null);
  assert.equal(calls.length, 0);
  db.setSetting('wa_milestones', false);
  assert.equal(WA.waWanted('reward', db.getSettings()), false);
  db.setSetting('wa_milestones', true);
  assert.equal(WA.waWanted('broadcast', db.getSettings()), false);
  assert.equal(WA.waWanted('broadcast', db.getSettings(), { broadcast: true }), true);
});

test('WhatsApp webhook: verify, signature, stop/start, delivery status', async () => {
  let r = await fetch(`${base}/wa/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=12345`);
  assert.equal(await r.text(), '12345');
  r = await fetch(`${base}/wa/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1`);
  assert.equal(r.status, 403);

  calls.length = 0;
  const c = L.createCard(person({ name: 'دانية', phone: '07704445566' }));
  const sent = await WA.sendWhatsApp(c, { kind: 'reward', body: 'كوبچ جاهز' });
  const post = async (payload, secret = 'app-secret') => {
    const raw = JSON.stringify(payload);
    const sig = `sha256=${crypto.createHmac('sha256', secret).update(raw).digest('hex')}`;
    return fetch(`${base}/wa/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-hub-signature-256': sig }, body: raw });
  };
  const msg = (text) => ({ entry: [{ changes: [{ value: { messages: [{ from: '9647704445566', id: 'in1', type: 'text', text: { body: text } }] } }] }] });
  r = await post(msg('إيقاف'), 'wrong-secret');
  assert.equal(r.status, 401);
  r = await post(msg('إيقاف'));
  assert.equal(r.status, 200);
  let card = L.getCardById(c.id);
  assert.equal(card.wa_opt_out, 1);
  assert.ok(card.wa_inbound_at);
  assert.equal(calls.at(-1).json.text.body, 'تم 💛 ما راح نرسلچ رسائل بعد. وإذا رديتي ترجعين توصلچ عروضنا، ارسلي كلمة: تشغيل');
  assert.deepEqual(await WA.sendWhatsApp(card, { kind: 'reward', body: 'x' }), { status: 'skipped', reason: 'opt_out' });
  r = await post(msg('تشغيل'));
  card = L.getCardById(c.id);
  assert.equal(card.wa_opt_out, 0);
  assert.match(calls.at(-1).json.text.body, /هلا بيچ من جديد/);
  // حالة الرسالة: وصلت ← انقرت (وما ترجع لـ "وصلت")
  const st = (status) => ({ entry: [{ changes: [{ value: { statuses: [{ id: sent.waId, status }] } }] }] });
  await post(st('read'));
  await post(st('delivered'));
  const row = db.getDb().prepare('SELECT status FROM wa_messages WHERE wa_id = ?').get(sent.waId);
  assert.equal(row.status, 'read');
  assert.ok(WA.listWaMessages().some((m) => m.kind === 'inbound' && m.body === 'تشغيل'));
});

test('WhatsApp check: number, coexistence, limit, template, webhook; owner only', async () => {
  const { config } = await import('../src/config.js');
  const seen = [];
  let fullFails = false;
  let templates = [{ name: 'lulu_card_update', language: 'ar', status: 'APPROVED', category: 'MARKETING' }];
  WA.setWhatsAppTransportForTests(async (req) => {
    seen.push(req);
    if (req.method === 'GET' && req.path.includes('message_templates')) return { data: templates };
    if (req.method === 'GET' && req.path.endsWith('fields=name_status')) return { name_status: 'APPROVED' };
    if (req.method === 'GET' && req.path.includes('is_on_biz_app')) {
      if (fullFails) { const e = new Error('(#100) Tried accessing nonexisting field'); e.code = 100; throw e; }
      return { display_phone_number: '+964 777 599 7700', verified_name: 'CHA i ENJOY', quality_rating: 'GREEN', code_verification_status: 'VERIFIED', platform_type: 'CLOUD_API', is_on_biz_app: true, whatsapp_business_manager_messaging_limit: 'TIER_250' };
    }
    if (req.method === 'GET') return { display_phone_number: '+964 777 599 7700', verified_name: 'CHA i ENJOY', quality_rating: 'YELLOW' };
    if (req.path.endsWith('/media')) return { id: 'media-x' };
    return { messages: [{ id: `wamid.t${seen.length}` }] };
  });
  config.whatsapp.wabaId = 'waba-1';
  try {
    let r = await WA.checkConnection();
    assert.equal(r.configured, true);
    assert.deepEqual(r.number, { display: '+964 777 599 7700', verifiedName: 'CHA i ENJOY', nameStatus: 'APPROVED', quality: 'GREEN', platform: 'CLOUD_API', onBizApp: true, codeVerification: 'VERIFIED', limit: 'TIER_250', limitCount: 250 });
    assert.equal(r.template.status, 'APPROVED');
    assert.ok(seen.some((x) => x.path === 'waba-1/message_templates?name=lulu_card_update&fields=name,status,language,category'));
    // حساب ما يعرف الحقول الجديدة: نرجع للأساسيات بدون ما يفشل الفحص
    fullFails = true; templates = [];
    r = await WA.checkConnection();
    assert.equal(r.numberError, null);
    assert.equal(r.number.quality, 'YELLOW');
    assert.equal(r.number.onBizApp, null);
    assert.equal(r.template.status, 'MISSING');
    // إشعارات Meta: التأكيد ووصول أول إشعار ينحفظون
    await fetch(`${base}/wa/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=7`);
    await WA.handleWebhook({ entry: [] });
    r = await WA.checkConnection();
    assert.ok(r.webhook.verifiedAt);
    assert.ok(r.webhook.lastAt);
    // رسالة تجربة: رقم مو مسجل = بطاقة نموذجية بدون سجل، رقم مسجل = بكارته وبالسجل
    seen.length = 0;
    let t = await WA.sendTest({ phone: '0750 111 2233', gender: 'f' });
    assert.equal(t.status, 'sent');
    assert.equal(t.card, null);
    const tpl = seen.find((x) => x.json?.type === 'template').json;
    assert.equal(tpl.to, '9647501112233');
    assert.match(tpl.template.components[1].parameters[1].text, /إذا وصلتچ هذي الرسالة/);
    assert.equal(tpl.template.components[2].parameters[0].text, 'test');
    const c = L.createCard(person({ name: 'صاحب المحل', gender: 'm', phone: '07709990000' }));
    t = await WA.sendTest({ phone: '07709990000' });
    assert.equal(t.card, c.code);
    assert.equal(db.getDb().prepare("SELECT kind FROM wa_messages WHERE card_id = ? ORDER BY id DESC").get(c.id).kind, 'test');
    assert.equal((await WA.sendTest({ phone: '123' })).reason, 'bad_phone');
    // من لوحة التحكم: لصاحب المحل بس
    assert.equal((await fetch(`${base}/api/admin/whatsapp/check`)).status, 401);
    const owner = await login('999999');
    const res = await fetch(`${base}/api/admin/whatsapp/check`, { headers: { cookie: owner } });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).keys.appSecret, true);
    const bad = await fetch(`${base}/api/admin/whatsapp/test`, json('POST', { phone: 'x' }, owner));
    assert.equal(bad.status, 400);
  } finally {
    config.whatsapp.wabaId = null;
    WA.setWhatsAppTransportForTests(async (req) => {
      calls.push(req);
      if (req.path.endsWith('/media')) return { id: `media-${calls.length}` };
      return { messages: [{ id: `wamid.${calls.length}` }] };
    });
  }
});

test('cashier: gift points up to 100; owner: more points, WhatsApp to one customer, log, image', async () => {
  const cashier = await login('111111');
  const owner = await login('999999');
  const c = L.createCard(person({ name: 'بتول', phone: '07705556677' }));
  let r = await fetch(`${base}/api/staff/card/${c.code}/points`, json('POST', { points: 150, reason: 'x' }, cashier));
  assert.equal(r.status, 403);
  r = await fetch(`${base}/api/staff/card/${c.code}/points`, json('POST', { points: 80, reason: '🏆 فازت بمسابقة' }, cashier));
  let body = await r.json();
  assert.equal(body.stamps, 1); // 20 + 80 = 100 ← ختم هدية
  assert.equal(body.card.points.points, 0);
  r = await fetch(`${base}/api/admin/card/${c.code}/points`, json('POST', { points: 250 }, owner));
  body = await r.json();
  assert.equal(body.stamps, 2);
  assert.equal(body.card.points.points, 50);
  calls.length = 0;
  r = await fetch(`${base}/api/admin/card/${c.code}/whatsapp`, json('POST', { text: '[هلا|هلا بيچ] يا {name}، عندچ {points}' }, owner));
  body = await r.json();
  assert.equal(body.status, 'sent');
  assert.equal(calls[1].json.template.components[1].parameters[1].text, 'هلا بيچ يا بتول، عندچ 50 نقطة');
  r = await fetch(`${base}/api/admin/whatsapp/log`, { headers: { cookie: owner } });
  body = await r.json();
  assert.ok(body.log.length >= 1);
  assert.equal(body.stats.configured, true);
  r = await fetch(`${base}/api/staff/card/${c.code}/wa-image.jpg?kind=reward`, { headers: { cookie: cashier } });
  assert.equal(r.headers.get('content-type'), 'image/jpeg');
  r = await fetch(`${base}/api/admin/broadcast`, json('POST', { text: 'عرض {name}', segment: 'all', whatsapp: true }, owner));
  body = await r.json();
  assert.ok(body.whatsapp >= 1);
  const st = await (await fetch(`${base}/api/admin/stats`, { headers: { cookie: owner } })).json();
  assert.equal(st.channels.whatsapp, true);
  assert.equal(st.stats.tiers[3].nameF, 'العنقاء الذهبية');
  assert.equal(st.stats.tiers[3].zhF, '金凤');
});

test('settings: points values, presets, gendered nearby lists, review link, WhatsApp switches', async () => {
  const owner = await login('999999');
  let r = await fetch(`${base}/api/admin/settings`, json('PUT', { points_values: { welcome: 30, notify: -5 } }, owner));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', {
    points_values: { welcome: 30, notify: 25, location: 10, birthday: 10, streak: 0, quiet: 15 },
    points_presets: [{ label: '🎤 لايف', points: 40 }, { label: '', points: 10 }, { label: 'كثير', points: 5000 }],
    points_per_stamp: 120, review_url: 'https://g.page/r/test', wa_min_days: 5, wa_auto: false,
    nearby_phrases_m: 'يا بطل ☕\nيا ذوق',
  }, owner));
  const s = (await r.json()).settings;
  assert.equal(s.points_values.welcome, 30);
  assert.deepEqual(s.points_presets, [{ label: '🎤 لايف', points: 40 }]);
  assert.equal(s.points_per_stamp, 120);
  assert.equal(s.review_url, 'https://g.page/r/test');
  assert.equal(s.wa_auto, false);
  assert.deepEqual(s.nearby_phrases_m, ['يا بطل ☕', 'يا ذوق']);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { review_url: 'http://no' }, owner));
  assert.equal(r.status, 400);
  // نرجع الإعدادات الافتراضية للاختبارات اللي بعدها
  for (const k of ['points_values', 'points_presets', 'points_per_stamp', 'review_url', 'wa_min_days', 'wa_auto', 'nearby_phrases_m']) db.setSetting(k, db.DEFAULT_SETTINGS[k]);
});

test('welcome on WhatsApp right after joining: thanks, confirmation, family, in her words', async () => {
  calls.length = 0;
  const r = await fetch(`${base}/api/join`, json('POST', { name: 'شهد محمد', phone: '07706667788', gender: 'f', consent: true }));
  assert.equal(r.status, 201);
  const { token } = await r.json();
  for (let i = 0; i < 50 && !calls.some((c) => c.json); i++) await new Promise((ok) => setTimeout(ok, 20));
  const msg = calls.find((c) => c.json).json;
  assert.equal(msg.to, '9647706667788');
  assert.deepEqual(msg.template.components[1].parameters.map((p) => p.text), ['شهد',
    'تم تسجيلچ بنجاح 🎉 وصرتي رسمياً من عائلة CHA i ENJOY 🏮 شكراً لأنچ اخترتينا 💛 كارتچ جاهز: اجمعي 10 أختام وبعدها كوب مجاني من اختيارچ علينا 🎁 وهدية الانضمام 20 نقطة ⭐ صارت بكارتچ. ننتظرچ بأي وقت، مفتحين 24 ساعة ☕']);
  assert.equal(msg.template.components[2].parameters[0].text, token);
  const card = L.getCardByToken(token);
  assert.equal(card.wa_last_at, null); // الترحيب ما يحسب رسالة تسويقية
  assert.ok(db.getDb().prepare("SELECT 1 FROM card_messages WHERE card_id = ? AND kind = 'welcome'").get(card.id));
  // للولد بصيغة الولد
  const boy = L.createCard(person({ name: 'حسن', gender: 'm' }));
  assert.equal(L.welcomeText(boy), 'تم تسجيلك بنجاح 🎉 وصرت رسمياً من عائلة CHA i ENJOY 🏮 شكراً لأنك اخترتنا 💛 كارتك جاهز: اجمع 10 أختام وبعدها كوب مجاني من اختيارك علينا 🎁 وهدية الانضمام 20 نقطة ⭐ صارت بكارتك. ننتظرك بأي وقت، مفتحين 24 ساعة ☕');
  db.setSetting('wa_welcome', false);
  calls.length = 0;
  const res = await L.sendWelcome(boy);
  assert.equal(res.whatsapp, null);
  assert.equal(calls.length, 0);
  db.setSetting('wa_welcome', true);
});

test('Apple pass: gendered phrase near the shop, points, WhatsApp and designer credit', () => {
  const c = L.createCard(person({ name: 'آية' }));
  const j = passJson(L.getCardById(c.id));
  assert.match(j.locations[0].relevantText, /چ|تعالي|مري|ست البنات|أميرة|لؤلؤة|صاحبة|تيتا/);
  assert.equal(j.storeCard.auxiliaryFields.find((f) => f.key === 'points').value, '20 من 100');
  assert.equal(j.storeCard.secondaryFields.find((f) => f.key === 'stamps').label, 'الأختام');
  const back = Object.fromEntries(j.storeCard.backFields.map((f) => [f.key, f]));
  assert.equal(back.maker.value, 'Omar Alaa Al-layla · instagram.com/omar.a.allayla');
  assert.match(back.review.value, /قيّمينا على Google/);
  assert.match(back.how.value, /اجمعي 10 أختام وبعدها الكوب المجاني علينا وتختارينه من المنيو/);
});

test('birth year: stored with the date, age in the customer list and the export', async () => {
  const now = new Date();
  const y = now.getFullYear() - 24;
  const c = L.createCard(person({ name: 'رسل', phone: '0770 404 1234', birthday: `${y}-3-9` }));
  assert.equal(c.birthday, '03-09');
  assert.equal(c.birth_year, y);
  assert.equal(L.publicCard(c).birthYear, y);
  const row = L.listCustomers({ all: true, q: 'رسل' })[0];
  assert.equal(row.birthYear, y);
  assert.equal(row.age, P.ageOf(y, '03-09'));
  assert.ok(row.age === 23 || row.age === 24);
  // سنة خارج المدى أو 29 شباط بسنة مو كبيسة: الميلاد ينحفظ بدون سنة
  assert.equal(P.birthYearOf(`${now.getFullYear() - 5}-01-01`), null);
  assert.equal(P.birthYearOf('1700-01-01'), null);
  assert.equal(P.birthYearOf('2001-02-29'), null);
  assert.equal(P.birthYearOf('2000-02-29'), 2000);
  assert.equal(P.birthYearOf('03-09'), null);
  assert.equal(P.ageOf(2000, '12-31', new Date(2026, 11, 30)), 25);
  assert.equal(P.ageOf(2000, '12-31', new Date(2026, 11, 31)), 26);
  const old = L.createCard(person({ name: 'قديم', phone: '0770 404 5678', birthday: '05-05' }));
  assert.equal(old.birth_year, null);
  // تضاف لاحقاً من صفحة الكارت ويا السنة
  const late = L.createCard(person({ name: 'متأخر', phone: '0770 404 9999' }));
  assert.equal(L.updateProfile(late, { birthday: `${y}-11-2` }).birth_year, y);
  // الإكسل بيه سنة الميلاد والعمر
  const cookie = await login(process.env.OWNER_PIN);
  const csv = await (await fetch(`${base}/api/admin/export.csv`, { headers: { cookie } })).text();
  assert.match(csv.split('\n')[0], /"سنة الميلاد","العمر"/);
  assert.match(csv, new RegExp(`"رسل".*"03-09","${y}","${row.age}"`));
});

test('welcome card link: page with a large WhatsApp preview, image and download', async () => {
  const card = L.createCard(person({ name: 'نور علي', gender: 'f' }));
  const t = encodeURIComponent(card.token);
  const page = await fetch(`${base}/w/${t}`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /<meta property="og:image" content="https:\/\/lulu\.test\/w\/[^"]+\/card\.jpg">/);
  assert.match(html, /أهلاً بيچ يا نور بعائلة CHA i ENJOY/);
  assert.match(html, /حمّلي البطاقة/);
  assert.match(html, new RegExp(`href="/c/${t}"`));
  const img = await fetch(`${base}/w/${t}/card.jpg?dl=1`);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/jpeg');
  assert.match(img.headers.get('content-disposition'), /^attachment; filename="cha-i-enjoy-welcome-/);
  const buf = Buffer.from(await img.arrayBuffer());
  assert.equal(buf[0], 0xff); assert.equal(buf[1], 0xd8); // JPEG
  assert.equal((await fetch(`${base}/w/nope`)).status, 404);
  assert.equal((await fetch(`${base}/w/nope/card.jpg`)).status, 404);
});
