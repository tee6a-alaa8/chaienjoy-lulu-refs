import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup, person, tinyPng } from './helpers.js';

await setup();
const { createApp } = await import('../src/server.js');
const { setFalTransportForTests } = await import('../src/photos.js');
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());

const json = (method, body, cookie) => ({
  method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body ? JSON.stringify(body) : undefined,
});
async function login(pin) {
  const r = await fetch(`${base}/api/staff/login`, json('POST', { pin }));
  return { status: r.status, cookie: (r.headers.get('set-cookie') || '').split(';')[0], body: await r.json() };
}
const ownerCookie = async () => (await login('999999')).cookie;

let card;

test('join validates in her own words, then opens the card', async () => {
  let r = await fetch(`${base}/api/join`, json('POST', person({ name: 'د', phone: '0770 222 3333' })));
  assert.equal(r.status, 400);
  assert.equal((await r.json()).message, 'اكتبي اسمچ حتى نعرف نخاطبچ');
  r = await fetch(`${base}/api/join`, json('POST', person({ name: 'دعاء', phone: '0770 222 3333', consent: false })));
  assert.match((await r.json()).message, /توافقين/);
  r = await fetch(`${base}/api/join`, json('POST', person({ name: 'دعاء محمد', phone: '0770 222 3333', birthday: '07-21', avatar: 'char:mom' })));
  assert.equal(r.status, 201);
  card = await r.json();
  r = await fetch(`${base}/api/join`, json('POST', person({ name: 'دعاء', phone: '07702223333' })));
  assert.equal(r.status, 409);
  assert.match((await r.json()).message, /اطلبي من الكاشير/);

  const c = await (await fetch(`${base}/api/card/${card.token}`)).json();
  assert.equal(c.card.name, 'دعاء محمد');
  assert.equal(c.card.gender, 'f');
  assert.equal(c.card.perReward, 10);
  assert.equal(c.card.rewardName, 'كوب مجاني من اختيارچ');
  assert.deepEqual(c.card.avatar, { kind: 'char', key: 'mom', stage: 0 });
  assert.equal(c.card.tier.key, 'bud');
  assert.match(c.card.progress, /اجمعي 10 أختام وبعدها الكوب المجاني/);
  assert.equal(c.channels.apple, false);
  assert.equal(c.channels.google, false);
  assert.ok(c.channels.vapidPublicKey.length > 40);
  assert.equal(c.brand.phone, '07775997700');
  assert.match(c.brand.mapsUrl, /^https:\/\/maps\.app\.goo\.gl\//);
  assert.ok(c.nearby.length > 5);
  assert.doesNotMatch(c.nearby, /\[|\{/);
  assert.equal((await fetch(`${base}/api/card/nope`)).status, 404);
  const qr = await fetch(`${base}/api/card/${card.token}/qr.svg`);
  assert.match(await qr.text(), /<svg/);
  assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
});

test('health check answers for the hosting platform', async () => {
  const r = await fetch(`${base}/healthz`);
  assert.equal(r.status, 200);
  const h = await r.json();
  assert.equal(h.ok, true);
  assert.equal(h.version, JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version);
  assert.ok(!Number.isNaN(Date.parse(h.builtAt)));
});

test('version: number and release time for the footer, never cached; code files are always rechecked', async () => {
  const r = await fetch(`${base}/api/version`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  const v = await r.json();
  assert.match(v.version, /^\d+\.\d+\.\d+$/);
  assert.ok(!Number.isNaN(Date.parse(v.builtAt)));
  assert.ok(v.id.startsWith(`${v.version}+`));
  // ملفات الكود تنفحص كل مرة حتى النسخة الجديدة توصل لكل الزبائن أول ما يفتحون الكارت
  for (const f of ['/js/card.js', '/js/common.js', '/css/theme.css', '/card.html']) {
    assert.equal((await fetch(`${base}${f}`)).headers.get('cache-control'), 'no-cache', f);
  }
  assert.match((await fetch(`${base}/img/shop.webp`)).headers.get('cache-control'), /max-age/);
});

test('brand info lists the Lulu family characters', async () => {
  const b = await (await fetch(`${base}/api/brand`)).json();
  assert.deepEqual(b.characters.map((c) => c.key).sort(), ['bao', 'dad', 'jiddo', 'leo', 'lin', 'lulu', 'mimi', 'mom', 'noor', 'omar', 'teta', 'zain']);
  assert.ok(b.characters.some((c) => c.gender === 'm') && b.characters.some((c) => c.gender === 'f'));
  assert.equal(b.rewardName, 'كوب مجاني من اختيارك');
  assert.equal(b.stylize, false);
});

test('short link redirects to the card page', async () => {
  const r = await fetch(`${base}/c/${card.token}`, { redirect: 'manual' });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), `/card.html?t=${card.token}`);
});

test('photo: upload, served privately, choose character again, delete', async () => {
  let r = await fetch(`${base}/api/card/${card.token}/photo`, json('POST', { photo: 'data:image/gif;base64,R0lGOD' }));
  assert.equal(r.status, 400);
  assert.match((await r.json()).message, /JPEG أو PNG/);
  r = await fetch(`${base}/api/card/${card.token}/photo`, json('POST', { photo: await tinyPng(40, 30) }));
  assert.match((await r.json()).message, /جرّبي صورة ثانية/);
  r = await fetch(`${base}/api/card/${card.token}/photo`, json('POST', { photo: await tinyPng(300, 200) }));
  assert.equal(r.status, 200);
  const pc = (await r.json()).card;
  assert.equal(pc.avatar.kind, 'photo');
  assert.equal(pc.hasPhoto, true);
  const img = await fetch(`${base}/api/card/${card.token}/photo/photo.jpg`);
  assert.equal(img.headers.get('content-type'), 'image/jpeg');
  const bytes = Buffer.from(await img.arrayBuffer());
  assert.equal(bytes[0], 0xff); assert.equal(bytes[1], 0xd8);
  assert.equal((await fetch(`${base}/api/card/${card.token}/photo/styled.jpg`)).status, 404);
  // التحويل للطابع الصيني بعده مو مفعّل
  r = await fetch(`${base}/api/card/${card.token}/photo/stylize`, json('POST', {}));
  assert.equal(r.status, 503);
  assert.match((await r.json()).message, /اختاري شخصية/);
  r = await fetch(`${base}/api/card/${card.token}`, json('PATCH', { avatar: 'char:teta' }));
  assert.equal((await r.json()).card.avatar.key, 'teta');
  r = await fetch(`${base}/api/card/${card.token}`, json('PATCH', { avatar: 'photo' }));
  assert.equal((await r.json()).card.avatar.kind, 'photo');
  r = await fetch(`${base}/api/card/${card.token}/photo`, json('DELETE'));
  const after = (await r.json()).card;
  assert.equal(after.hasPhoto, false);
  assert.equal(after.avatar.kind, 'char');
});

test('photo stylize with the AI model (mocked): Chinese-style picture, daily limit', async () => {
  const prompts = [];
  setFalTransportForTests(async ({ prompt, image }) => {
    prompts.push(prompt);
    assert.match(image, /^data:image\/jpeg;base64,/);
    const { PNG } = (await import('pngjs')).default;
    const png = new PNG({ width: 200, height: 200 });
    png.data.fill(180);
    return PNG.sync.write(png);
  });
  try {
    let r = await fetch(`${base}/api/join`, json('POST', person({ name: 'تبارك', photo: await tinyPng(320, 320) })));
    const t = (await r.json()).token;
    for (let i = 0; i < 3; i++) {
      r = await fetch(`${base}/api/card/${t}/photo/stylize`, json('POST', {}));
      assert.equal(r.status, 200);
      const pc = (await r.json()).card;
      assert.equal(pc.avatar.kind, 'styled');
      assert.equal(pc.hasStyled, true);
    }
    assert.match(prompts[0], /hijab|head covering/i);
    r = await fetch(`${base}/api/card/${t}/photo/stylize`, json('POST', {}));
    assert.equal(r.status, 429);
    assert.match((await r.json()).message, /جرّبتي 3 مرات/);
    assert.equal((await fetch(`${base}/api/card/${t}/photo/styled.jpg`)).status, 200);
  } finally {
    setFalTransportForTests(null);
  }
});

test('cashier needs the right PIN; owner pages need the owner PIN', async () => {
  assert.equal((await login('000000')).status, 401);
  const cashier = await login('111111');
  assert.equal(cashier.body.role, 'cashier');
  assert.equal((await fetch(`${base}/api/staff/card/${card.code}`)).status, 401);
  const look = await fetch(`${base}/api/staff/card/${card.code}`, { headers: { cookie: cashier.cookie } });
  assert.equal(look.status, 200);
  const sc = (await look.json()).card;
  assert.equal(sc.gender, 'f');
  assert.equal(sc.tier.key, 'bud');
  assert.equal((await fetch(`${base}/api/admin/stats`, { headers: { cookie: cashier.cookie } })).status, 401);
  assert.equal((await fetch(`${base}/api/admin/stats`, { headers: { cookie: await ownerCookie() } })).status, 200);
  assert.equal((await fetch(`${base}/api/staff/card/${card.code}`, { headers: { cookie: 'lc_session=owner.9999999999999.forged' } })).status, 401);
});

test('cashier finds a customer by WhatsApp number and gets a ready WhatsApp link', async () => {
  const { cookie } = await login('111111');
  let r = await fetch(`${base}/api/staff/lookup?phone=${encodeURIComponent('٠٧٧٠ ٢٢٢ ٣٣٣٣')}`, { headers: { cookie } });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).card.code, card.code);
  r = await fetch(`${base}/api/staff/lookup?phone=07709999999`, { headers: { cookie } });
  assert.equal(r.status, 404);
  r = await fetch(`${base}/api/staff/card/${card.code}/whatsapp`, { headers: { cookie } });
  const { link } = await r.json();
  assert.match(link, /^https:\/\/wa\.me\/9647702223333\?text=/);
  assert.ok(decodeURIComponent(link).includes(`/c/${card.token}`));
});

test('stamp through the API, duplicate guard, ten cups, rank-up', async () => {
  const { cookie } = await login('111111');
  let r = await fetch(`${base}/api/staff/card/${card.code}/stamp`, json('POST', { count: 2, orderNo: '1001' }, cookie));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).card.stamps, 2);
  r = await fetch(`${base}/api/staff/card/${card.code}/stamp`, json('POST', { orderNo: '1002' }, cookie));
  assert.equal(r.status, 409);
  const body = await r.json();
  assert.equal(body.error, 'recent_stamp');
  assert.equal(typeof body.seconds, 'number');
  r = await fetch(`${base}/api/staff/card/${card.code}/stamp`, json('POST', { force: true, count: 8, orderNo: '1003' }, cookie));
  const done = await r.json();
  assert.equal(done.earned, 1);
  assert.equal(done.rankUp.key, 'leaf');
  assert.equal(done.card.tier.key, 'leaf');
  r = await fetch(`${base}/api/staff/card/${card.code}/redeem`, json('POST', { orderNo: '1004' }, cookie));
  assert.equal((await r.json()).card.rewards, 0);
});

test('owner: settings validation, gendered preview, broadcast, gift, export', async () => {
  const cookie = await ownerCookie();
  let r = await fetch(`${base}/api/admin/settings`, json('PUT', { stamps_per_reward: 50 }, cookie));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { stamps_per_reward: 10, latitude: '36.38', maps_url: 'http://insecure' }, cookie));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', {
    stamps_per_reward: 10, latitude: '36.385262', nearby_phrases_f: 'لولو تسلم عليچ 🐸\n\n  {name}، CHA i ENJOY قريب منچ  ', nearby_rotate_days: 2,
  }, cookie));
  const s = (await r.json()).settings;
  assert.equal(s.stamps_per_reward, 10);
  assert.equal(s.latitude, '36.385262');
  assert.deepEqual(s.nearby_phrases_f, ['لولو تسلم عليچ 🐸', '{name}، CHA i ENJOY قريب منچ']);
  assert.equal(s.nearby_phrases_m.length, 12); // قائمة الولد ما تغيرت
  assert.equal(s.nearby_radius_m, 50); // مسافة تذكير القرب الافتراضية
  assert.equal((await (await fetch(`${base}/api/brand`)).json()).shop.radius, 50);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { nearby_radius_m: 5 }, cookie));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { nearby_radius_m: 80 }, cookie));
  assert.equal((await r.json()).settings.nearby_radius_m, 80);
  assert.equal((await (await fetch(`${base}/api/brand`)).json()).shop.radius, 80);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { nearby_radius_m: 50 }, cookie));
  assert.equal(r.status, 200);
  r = await fetch(`${base}/api/admin/settings`, json('PUT', { tiers: [{ min: 0 }] }, cookie));
  assert.equal(r.status, 400);

  r = await fetch(`${base}/api/admin/preview`, json('POST', { text: '[تعال|تعالي] يا {name}، باقي {left}' }, cookie));
  const pv = await r.json();
  assert.equal(pv.m, 'تعال يا علي، باقي 3 أختام');
  assert.equal(pv.f, 'تعالي يا سارة، باقي 3 أختام');

  r = await fetch(`${base}/api/admin/broadcast`, json('POST', { text: 'جو المطر: هوت چوكليت [ينتظرك|ينتظرچ] يا {name} ☔', segment: 'active' }, cookie));
  const b = await r.json();
  assert.ok(b.audience >= 1);
  const mine = await (await fetch(`${base}/api/card/${card.token}`)).json();
  assert.equal(mine.card.offer.text, 'جو المطر: هوت چوكليت ينتظرچ يا دعاء ☔');
  r = await fetch(`${base}/api/admin/card/${card.code}/gift`, json('POST', {}, cookie));
  assert.equal((await r.json()).card.rewards, 1);
  r = await fetch(`${base}/api/admin/export.csv`, { headers: { cookie } });
  const csv = await r.text();
  assert.ok(csv.includes('دعاء'));
  assert.ok(csv.includes('+9647702223333'));
  const msgs = await (await fetch(`${base}/api/admin/messages`, { headers: { cookie } })).json();
  assert.ok(msgs.messages.length >= 1);
});

test('owner: stats with ranks and segments, customers filter, leaderboard, WhatsApp list, draw', async () => {
  const cookie = await ownerCookie();
  const st = await (await fetch(`${base}/api/admin/stats`, { headers: { cookie } })).json();
  assert.ok(st.stats.customers >= 2);
  assert.equal(st.stats.tiers.length, 5);
  assert.equal(typeof st.segments['tier:leaf'], 'number');
  assert.ok(st.segmentNames.near_reward);
  let r = await fetch(`${base}/api/admin/customers?segment=tier:leaf`, { headers: { cookie } });
  const list = (await r.json()).customers;
  assert.ok(list.length >= 1 && list.every((c) => c.tier === 'leaf'));
  r = await fetch(`${base}/api/admin/leaderboard`, { headers: { cookie } });
  assert.equal((await r.json()).leaderboard[0].code, card.code);
  r = await fetch(`${base}/api/admin/whatsapp`, json('POST', { segment: 'all', text: 'هلا {name}' }, cookie));
  assert.ok((await r.json()).list.some((x) => x.link.includes('wa.me/9647702223333')));
  r = await fetch(`${base}/api/admin/draw`, json('POST', { segment: 'all', winners: 1, title: 'سحب تجربة' }, cookie));
  const d = await r.json();
  assert.equal(d.winners.length, 1);
  assert.equal((await (await fetch(`${base}/api/admin/draws`, { headers: { cookie } })).json()).draws[0].title, 'سحب تجربة');
});

test('only wrong PINs count toward the login lockout', async () => {
  for (let i = 0; i < 10; i++) assert.equal((await login('111111')).status, 200);
  for (let i = 0; i < 8; i++) assert.equal((await login('123456')).status, 401);
  assert.equal((await login('111111')).status, 429);
});

test('customer can add a web-push subscription and delete the card (and its photos)', async () => {
  let r = await fetch(`${base}/api/card/${card.token}/push`, json('POST', { subscription: { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'k', auth: 'a' } } }));
  assert.equal(r.status, 201);
  r = await fetch(`${base}/api/card/${card.token}/push`, json('POST', { subscription: { endpoint: 'javascript:alert(1)' } }));
  assert.equal(r.status, 400);
  r = await fetch(`${base}/api/card/${card.token}`, json('DELETE'));
  assert.equal(r.status, 200);
  assert.equal((await fetch(`${base}/api/card/${card.token}`)).status, 404);
});
