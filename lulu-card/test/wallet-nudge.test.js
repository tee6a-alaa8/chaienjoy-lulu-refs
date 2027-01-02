// تذكير Google Wallet: التوقيت والنصوص، وصورة البطاقة، وحضور الزر الرسمي
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup, person } from './helpers.js';
import { nudgeDue, nudgeCopy, GAPS } from '../src/shared/wallet-nudge.js';

const { getDb } = await setup();
const L = await import('../src/loyalty.js');
const { createApp } = await import('../src/server.js');
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}`;
after(() => server.close());
const DAY = 86400000; const NOW = Date.UTC(2026, 11, 24);

test('أول مرة: ما يطلع بأول زيارة، ويطلع بالثانية أو بلحظة حلوة', () => {
  assert.equal(nudgeDue({}, 'open', NOW), false);
  assert.equal(nudgeDue({ visits: 1 }, 'open', NOW), false);
  assert.equal(nudgeDue({ visits: 2 }, 'open', NOW), true);
  assert.equal(nudgeDue({ visits: 1 }, 'stamp', NOW), true);
  assert.equal(nudgeDue(null, 'ready', NOW), true);
});

test('بعد «بعدين» ننتظر أكثر كل مرة، وبعدها مرة بالشهر ما أكثر', () => {
  GAPS.forEach((d, i) => {
    const mem = { n: i + 1, at: NOW - d * DAY + 1000, visits: 9 };
    assert.equal(nudgeDue(mem, 'stamp', NOW), false, `قبل ${d} يوم`);
    assert.equal(nudgeDue({ ...mem, at: NOW - d * DAY }, 'stamp', NOW), true, `بعد ${d} يوم`);
  });
  assert.equal(nudgeDue({ n: 4, at: NOW - 31 * DAY, visits: 50 }, 'open', NOW), true);
  assert.equal(nudgeDue({ n: 12, at: NOW - 20 * DAY, visits: 50 }, 'open', NOW), false);
  assert.equal(nudgeDue({ n: 9, at: NOW - 31 * DAY }, 'ready', NOW), true);
  assert.equal(nudgeDue({ n: 9, at: NOW - 29 * DAY }, 'ready', NOW), false);
});

test('النص حسب الحالة وبصيغة الولد أو البنت', () => {
  const c = (x) => ({ gender: 'm', stamps: 4, rewards: 0, perReward: 10, ...x });
  assert.match(nudgeCopy(c({ rewards: 1 })).title, /كوبك المجاني جاهز/);
  assert.match(nudgeCopy(c({ rewards: 1, gender: 'f' }), 'stamp').title, /كوبچ المجاني جاهز/);
  assert.match(nudgeCopy(c(), 'stamp').title, /ختمك وصل/);
  assert.equal(nudgeCopy(c({ stamps: 8 })).title, 'باقي ختمين بس على المجاني!');
  assert.equal(nudgeCopy(c({ stamps: 9 })).title, 'باقي ختم واحد بس على المجاني!');
  assert.equal(nudgeCopy(c({ stamps: 0 })).title, 'شخصيتك صارت كارت بمحفظتك');
  assert.equal(nudgeCopy(c({ stamps: 0, gender: 'f', avatar: { kind: 'photo' } })).title, 'صورتچ صارت كارت بمحفظتچ');
  const girl = JSON.stringify(nudgeCopy(c({ gender: 'f', stamps: 0 })));
  assert.doesNotMatch(girl, /موافقتك|كارتك|جيبك|موبايلك|شخصيتك|وحدك|وياك|كودك|يذكّرك|ضيفه /);
  assert.match(nudgeCopy(c(), 'open', 'apple').consent, /Apple/);
  for (const k of ['m', 'f']) for (const m of ['open', 'stamp', 'ready']) assert.doesNotMatch(JSON.stringify(nudgeCopy(c({ gender: k }), m)), /شاي|\p{Extended_Pictographic}/u);
});

test('صورة البطاقة للشاشة: PNG بمقاس أصغر، وبس لصاحب الرابط', async () => {
  const { token } = L.createCard(person({ name: 'علي', gender: 'm' })); assert.ok(token);
  const r = await fetch(`${base}/api/card/${token}/wallet.png?w=640`);
  assert.equal(r.status, 200); assert.equal(r.headers.get('content-type'), 'image/png'); assert.match(r.headers.get('cache-control'), /private/);
  const b = Buffer.from(await r.arrayBuffer()); assert.equal(b.readUInt32BE(16), 640); assert.equal(b.readUInt32BE(20), Math.round((640 * 812) / 1032));
  assert.equal((await fetch(`${base}/api/card/nope/wallet.png`)).status, 404);
});

test('زر Google الرسمي بالعربي موجود وما متغير', () => {
  const svg = fs.readFileSync(new URL('../public/img/google-wallet-ar.svg', import.meta.url), 'utf8');
  assert.match(svg, /viewBox="0 0 312 50"/); assert.match(svg, /fill="#1F1F1F"/);
});

test('Apple Wallet مخفي لحد ما يتفعل حساب المطورين، و«محفوظ» يطلع من تسجيل الجهاز', async () => {
  const { token, id } = L.createCard(person({ name: 'زينب' }));
  const ch = async () => (await (await fetch(`${base}/api/card/${token}`)).json()).channels;
  const a = await ch(); assert.equal(a.apple, false); assert.equal(a.appleSaved, false); assert.equal(a.googleSaved, false); assert.equal(a.googleView, null);
  const cid = id || L.getCardByToken?.(token)?.id;
  getDb().prepare('INSERT INTO apple_regs (device_id, push_token, card_id, created_at) VALUES (?, ?, ?, ?)').run('d1', 'p1', cid, new Date().toISOString());
  assert.equal((await ch()).appleSaved, true);
  const js = fs.readFileSync(new URL('../public/js/card.js', import.meta.url), 'utf8');
  assert.match(js, /const showApple = !android && channels\.apple;/);
});
