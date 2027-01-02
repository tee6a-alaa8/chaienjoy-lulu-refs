import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, ageLastStamp, person } from './helpers.js';

const db = await setup();
const L = await import('../src/loyalty.js');
const { resetPushForTests, saveSubscription } = await import('../src/push.js');

const sent = [];
resetPushForTests(async (sub, data) => { sent.push(JSON.parse(data)); });
const subscribe = (card) => saveSubscription(card.id, { endpoint: `https://push.example/${card.id}`, keys: { p256dh: 'x', auth: 'y' } });
const stamp = async (card, count) => {
  const r = await L.addStamps(L.getCardById(card.id), { count, force: true });
  return r;
};

test('join needs a name, a WhatsApp number, how to address them, and consent', () => {
  assert.throws(() => L.createCard(person({ name: ' ' })), (e) => e.code === 'bad_name');
  assert.throws(() => L.createCard(person({ phone: '12345' })), (e) => e.code === 'bad_phone');
  assert.throws(() => L.createCard(person({ gender: undefined })), (e) => e.code === 'bad_gender');
  assert.throws(() => L.createCard(person({ consent: false })), (e) => e.code === 'no_consent');
  const c = L.createCard(person({ name: '  زينب  ', birthday: '2001-3-7', phone: '0777 123 4567' }));
  assert.match(c.code, /^[ACDEFHJKMNPRTUVWXY34679]{6}$/);
  assert.equal(c.name, 'زينب');
  assert.equal(c.birthday, '03-07');
  assert.equal(c.phone, '+9647771234567');
  assert.equal(c.gender, 'f');
  assert.equal(c.avatar, 'char:lulu');
  assert.ok(c.consent_at);
  assert.equal(L.getCardByCode(c.code.toLowerCase().split('').join(' ')).id, c.id);
  assert.equal(L.getCardByPhone('07771234567').id, c.id);
  // نفس الرقم مرة ثانية: الكارت موجود
  assert.throws(() => L.createCard(person({ phone: '+964 777 123 4567' })), (e) => e.code === 'phone_taken' && e.status === 409);
  const boy = L.createCard(person({ name: 'علي', gender: 'm' }));
  assert.equal(boy.avatar, 'char:zain'); // الشخصية الافتراضية للولد: زين
  const chosen = L.createCard(person({ name: 'حسن', gender: 'm', avatar: 'char:bao' }));
  assert.equal(chosen.avatar, 'char:bao');
});

test('bad birthday is ignored at join, and locked once set', () => {
  const c = L.createCard(person({ birthday: '02-31' }));
  assert.equal(c.birthday, null);
  const u = L.updateProfile(c, { birthday: '02-29' });
  assert.equal(u.birthday, '02-29');
  assert.throws(() => L.updateProfile(u, { birthday: '05-05' }), /محفوظ/);
});

test('profile: change gender, avatar, phone (not to a taken number)', () => {
  const a = L.createCard(person());
  const b = L.createCard(person());
  let u = L.updateProfile(a, { gender: 'm', avatar: 'char:dad' });
  assert.equal(u.gender, 'm');
  assert.equal(u.avatar, 'char:dad');
  assert.throws(() => L.updateProfile(u, { avatar: 'photo' }), (e) => e.code === 'bad_avatar');
  assert.throws(() => L.updateProfile(u, { avatar: 'char:nobody' }), (e) => e.code === 'bad_avatar');
  assert.throws(() => L.updateProfile(u, { phone: b.phone }), (e) => e.code === 'phone_taken');
  u = L.updateProfile(u, { phone: '0781 000 0001' });
  assert.equal(u.phone, '+9647810000001');
});

test('ten cups make a free drink of their choice; extra stamps carry over', async () => {
  const c = L.createCard(person({ name: 'علي', gender: 'm' }));
  let r = await L.addStamps(c, { count: 7 });
  assert.equal(r.card.stamps, 7); assert.equal(r.earned, 0);
  ageLastStamp(db, c.id);
  r = await L.addStamps(r.card, { count: 5 });
  assert.equal(r.card.stamps, 2); assert.equal(r.card.rewards, 1); assert.equal(r.earned, 1);
  assert.equal(r.card.cards_done, 1);
  assert.equal(r.card.visits, 2);
  assert.equal(r.card.total_stamps, 12);
});

test('a second stamp within 45 seconds needs confirmation', async () => {
  const c = L.createCard(person());
  await L.addStamps(c);
  await assert.rejects(L.addStamps(L.getCardById(c.id)), (e) => e.code === 'recent_stamp' && e.status === 409);
  const r = await L.addStamps(L.getCardById(c.id), { force: true });
  assert.equal(r.card.stamps, 2);
});

test('stamp count must be 1..10', async () => {
  const c = L.createCard(person());
  await assert.rejects(L.addStamps(c, { count: 0 }), /1 إلى 10/);
  await assert.rejects(L.addStamps(c, { count: 11 }), /1 إلى 10/);
});

test('redeem uses one free drink and fails when none', async () => {
  const c = L.createCard(person());
  await assert.rejects(L.redeem(c), (e) => e.code === 'no_reward');
  await L.addStamps(c, { count: 10 });
  const r = await L.redeem(L.getCardById(c.id));
  assert.equal(r.card.rewards, 0); assert.equal(r.card.total_redeemed, 1);
});

test('ranks: every completed card counts; rank-up gives a gift cup from jade up', async () => {
  const c = L.createCard(person({ name: 'نور الهدى' }));
  subscribe(c);
  let r = await stamp(c, 10);
  assert.equal(r.rankUp.key, 'leaf');
  assert.equal(r.rankUp.gift, undefined);
  assert.equal(r.card.tier, 'leaf');
  assert.equal(r.card.rewards, 1);
  await stamp(c, 10);
  sent.length = 0;
  r = await stamp(c, 10);
  assert.equal(r.rankUp.key, 'jade');
  assert.equal(r.rankUp.gift, true);
  assert.equal(r.card.rewards, 4); // 3 كروت + كوب هدية الرتبة
  assert.match(sent[0].body, /مبروك يا نور! صرتي 💎 أميرة اليشم 玉公主/);
  assert.match(sent[0].body, /حطتلچ كوب هدية/);
  const pc = L.publicCard(r.card);
  assert.equal(pc.tier.key, 'jade');
  assert.equal(pc.tier.name, 'أميرة اليشم');
  assert.equal(pc.tier.next.key, 'gold');
  assert.equal(pc.tier.cupsLeft, 30);
  assert.match(pc.tier.line, /وتصيرين 🦚 العنقاء الذهبية/);
  assert.equal(pc.tiers.length, 5);
});

test('every message speaks to her as a girl and to him as a boy', async () => {
  const her = L.createCard(person({ name: 'رسل' }));
  const him = L.createCard(person({ name: 'مصطفى', gender: 'm' }));
  subscribe(her); subscribe(him);
  sent.length = 0;
  await stamp(her, 9);
  await stamp(him, 9);
  assert.match(sent[0].body, /چ/);
  assert.doesNotMatch(sent[0].body, /إلك|كارتك|اختيارك|وصلت /);
  assert.doesNotMatch(sent[1].body, /چ/);
  sent.length = 0;
  await stamp(her, 1); // أول كارت يكمل = رتبة جديدة 🍃
  await stamp(him, 1);
  assert.match(sent[0].body, /مبروك يا رسل! صرتي 🫧 لؤلؤة الشاي/);
  assert.match(sent[0].body, /عروض خاصة توصلچ قبل الكل/);
  assert.match(sent[1].body, /صرت 🏮 فارس الشاي/);
  assert.match(sent[1].body, /عروض خاصة توصلك قبل الكل/);
  sent.length = 0;
  await stamp(her, 10); // كارت ثاني: كوب مجاني بدون رتبة جديدة
  await stamp(him, 10);
  assert.match(sent[0].body, /مبروك يا رسل.*كوب مجاني من اختيارچ (جاهز|ينتظرچ).*ورّي الكارت للكاشير/);
  assert.match(sent[1].body, /مبروك يا مصطفى.*كوب مجاني من اختيارك (جاهز|ينتظرك).*ورّي الكارت للكاشير/);
  assert.match(L.publicCard(L.getCardById(her.id)).tiers[0].perks[0], /من اختيارچ/);
  assert.match(L.publicCard(L.getCardById(her.id)).progress, /اختاري مشروبچ/);
  assert.match(L.publicCard(L.getCardById(him.id)).progress, /اختار مشروبك/);
  sent.length = 0;
  await L.redeem(L.getCardById(her.id));
  await L.giftReward(L.getCardById(her.id));
  await L.giftReward(L.getCardById(him.id));
  assert.doesNotMatch(sent.map((m) => m.body).join(' | '), /undefined/);
  assert.match(sent.at(-2).body, /چ/);
});

test('referral: friend first stamp gives the inviter one bonus stamp, only once (gendered)', async () => {
  const inviter = L.createCard(person({ name: 'سارة' }));
  const friend = L.createCard(person({ name: 'أحمد', gender: 'm', ref: inviter.code }));
  subscribe(inviter);
  assert.equal(friend.referred_by, inviter.id);
  sent.length = 0;
  const r = await L.addStamps(friend);
  assert.equal(r.referral.referrerCode, inviter.code);
  assert.equal(L.getCardById(inviter.id).stamps, 1);
  assert.match(sent.at(-1).body, /صديقچ أحمد زارنا لأول مرة/);
  assert.match(sent.at(-1).body, /ختم هدية/);
  ageLastStamp(db, friend.id);
  await L.addStamps(L.getCardById(friend.id));
  assert.equal(L.getCardById(inviter.id).stamps, 1);
});

test('web push goes to subscribed cards; stamp text says how many are left', async () => {
  const c = L.createCard(person());
  assert.equal(saveSubscription(c.id, { endpoint: 'http://not-https', keys: { p256dh: 'a', auth: 'b' } }), false);
  assert.ok(subscribe(c));
  sent.length = 0;
  const r = await L.addStamps(c, { count: 2 });
  assert.equal(sent.length, 1);
  assert.match(sent[0].body, /باقي 8 أختام/);
  assert.match(sent[0].url, new RegExp(`^/card\\.html\\?t=${c.token}&n=1&k=stamp&h=[a-z]+$`)); // يفتح الكارت ونفس الشخصية اللي بالإشعار تستقبله
  assert.deepEqual(L.getCardById(c.id).notice_text, sent[0].body);
  assert.equal(r.card.stamps, 2);
});

test('broadcast is personalised per customer (name, cups left, gender)', async () => {
  const her = L.createCard(person({ name: 'ملاك' }));
  const him = L.createCard(person({ name: 'يوسف', gender: 'm' }));
  const before = L.segmentCount('all');
  const r = await L.broadcast('  {name}، [تعال|تعالي] جرّب البوبل كراميل ☕ باقي {left}  ', 'all');
  assert.equal(r.audience, before);
  assert.equal(L.getCardById(her.id).offer_text, 'ملاك، تعالي جرّب البوبل كراميل ☕ باقي 10 أختام');
  assert.equal(L.getCardById(him.id).offer_text, 'يوسف، تعال جرّب البوبل كراميل ☕ باقي 10 أختام');
  await assert.rejects(L.broadcast('   '), /اكتب/);
  const withRewards = await L.broadcast('مشروبك المجاني ينتظرك', 'rewards');
  assert.equal(withRewards.audience, L.segmentCount('rewards'));
  assert.ok(L.listMessages().some((m) => m.id === withRewards.id));
});

test('segments: near reward, rank, away, birthday month', async () => {
  const near = L.createCard(person({ name: 'قريبة' }));
  await stamp(near, 8);
  assert.ok(L.segmentCards('near_reward').some((c) => c.id === near.id));
  assert.ok(L.segmentCards('tier:jade').length >= 1);
  assert.ok(L.segmentCards('tier:bud').some((c) => c.id === near.id));
  const away = L.createCard(person({ name: 'غايبة' }));
  const old = new Date(Date.now() - 50 * 86400000).toISOString();
  db.getDb().prepare('UPDATE cards SET created_at = ?, last_visit_at = ?, visits = 2 WHERE id = ?').run(old, old, away.id);
  assert.ok(L.segmentCards('away').some((c) => c.id === away.id));
  assert.ok(!L.segmentCards('active').some((c) => c.id === away.id));
  const counts = L.segmentCounts();
  assert.equal(counts.all, L.segmentCount('all'));
  assert.equal(typeof counts['tier:emperor'], 'number');
  assert.equal(L.segmentCards('nonsense').length, counts.all);
});

test('leaderboard ranks by completed cards and shows first names only', async () => {
  const lb = L.leaderboard();
  assert.equal(lb[0].firstName, 'نور');
  assert.equal(lb[0].cardsDone, 3);
  assert.ok(lb.every((x, i) => i === 0 || lb[i - 1].cardsDone >= x.cardsDone));
  const top = L.getCardById(L.getCardByCode(lb[0].code).id);
  assert.deepEqual(L.rankOf(top), { position: 1, of: L.segmentCount('all') });
  const pc = L.publicCard(top);
  assert.equal(pc.rank.position, 1);
  assert.ok(pc.leaderboard.length <= 5);
  assert.equal(pc.leaderboard[0].firstName, 'نور'); // الزبون يشوف الاسم الأول بس
  assert.equal(pc.leaderboard[0].name, undefined);
  assert.ok(!JSON.stringify(pc.leaderboard).includes('+964'));
});

test('draw: random winners from a segment, optional gift cup with a gendered note', async () => {
  const before = L.getCardById(L.getCardByCode(L.leaderboard()[0].code).id).rewards;
  const r = await L.runDraw({ segment: 'tier:jade', winners: 1, gift: true, title: 'سحب الشتاء' });
  assert.equal(r.pool, L.segmentCount('tier:jade'));
  assert.equal(r.winners.length, 1);
  assert.match(r.winners[0].link, /^https:\/\/wa\.me\/9647/);
  const w = L.getCardByCode(r.winners[0].code);
  assert.equal(w.rewards, before + 1);
  assert.match(w.notice_text, /فزتي بسحب CHA i ENJOY/);
  assert.equal(L.listDraws()[0].title, 'سحب الشتاء');
  await assert.rejects(L.runDraw({ segment: 'birthday_month', winners: 0 }), (e) => e.code === 'bad_winners');
  db.getDb().prepare("UPDATE cards SET birthday = NULL").run();
  await assert.rejects(L.runDraw({ segment: 'birthday_month' }), (e) => e.code === 'empty_pool');
});

test('WhatsApp list: personalised text and wa.me links', () => {
  const list = L.whatsappList('all', 'هلا {name} 🌸 [عندك|عندچ] عرض اليوم');
  assert.ok(list.length >= 5);
  const zainab = list.find((x) => x.name === 'زينب');
  assert.match(zainab.link, /^https:\/\/wa\.me\/9647771234567\?text=/);
  assert.equal(decodeURIComponent(zainab.link.split('text=')[1]), 'هلا زينب 🌸 عندچ عرض اليوم');
});

test('stats and customer search', async () => {
  const s = L.stats();
  assert.ok(s.customers >= 8);
  assert.ok(s.visitsThisWeek >= 5);
  assert.equal(typeof s.returningRate, 'number');
  assert.ok(s.withPhone >= 8);
  assert.ok(s.tiers.find((t) => t.key === 'jade').n >= 1);
  assert.equal(s.statuses.length, 5);
  assert.equal(L.listCustomers({ q: 'زينب' })[0].name, 'زينب');
  assert.equal(L.listCustomers({ q: '0777 123' })[0].name, 'زينب');
  const top = L.listCustomers({ sort: 'top' });
  assert.ok(top[0].cardsDone >= top[1].cardsDone);
});

test('delete removes the card and its data', async () => {
  const c = L.createCard(person({ name: 'حذف' }));
  await L.addStamps(c);
  L.deleteCard(c);
  assert.equal(L.getCardById(c.id), null);
  assert.equal(db.getDb().prepare('SELECT COUNT(*) n FROM events WHERE card_id = ?').get(c.id).n, 0);
});

test('points from the shop always reach the customer as a notification, with the reason', async () => {
  const c = L.createCard(person({ name: 'علي حسن', gender: 'm' }));
  assert.ok(subscribe(c));
  sent.length = 0;
  const r = await L.giftPoints(L.getCardById(c.id), { points: 20, reason: 'تعويض عن التأخير', staff: 'owner' });
  assert.equal(r.stamps, 0); // ما تعبى كوب، ومع هذا لازم يوصل إشعار
  assert.equal(sent.length, 1);
  assert.match(sent[0].body, /^علي، انضافتلك \+20 نقطة ⭐ · السبب: تعويض عن التأخير\./);
  assert.equal(sent[0].kind, 'points');
  assert.equal(L.getCardById(c.id).notice_text, sent[0].body);
  // بدون سبب: هدية من CHA i ENJOY
  sent.length = 0;
  await L.giftPoints(L.getCardById(c.id), { points: 5, staff: 'cashier' });
  assert.equal(sent.length, 1);
  assert.match(sent[0].body, /انضافتلك \+5 نقاط ⭐ هدية من CHA i ENJOY 🎁/);
  // نقاط تفعيل الموقع (الزبون فاتح الكارت ويشوفها) تبقى بدون إشعار
  sent.length = 0;
  await L.grantPermission(L.getCardById(c.id), 'location');
  assert.equal(sent.length, 0);
});
