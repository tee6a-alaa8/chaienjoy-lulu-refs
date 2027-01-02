// الرسائل التلقائية (مرة باليوم بساعة الإرسال، بتوقيت بغداد):
//  🎂 يوم الميلاد (+ هدية يحددها صاحب المحل)   🥺 "اشتقنالك" للي غاب   🎯 "قربت" للي باقيله كوبين أو أقل
//  👑 كوب كل شهر لأعلى رتبة       🏮 تبديل عبارة القرب من المحل (تحديث صامت للمحافظ)
//  ⏳ تذكير «اليوم آخر يوم» لهدايا إلها مدة، وشيل الأكواب اللي خلص وقتها
// كل رسالة تتخصص لكل زبون: اسمه، كم باقيله، وصيغة الكلام (مؤنث للبنات ومذكر للولد).
import { config, googleConfigured } from './config.js';
import { getDb, getSettings, setSetting, nowIso, sentCount } from './db.js';
import { sendToCard, reached, addGiftCup, expireGiftCups } from './loyalty.js';
import { crownChampion } from './kitchen.js';
import { league, ensureLeagueStart } from './league.js';
import { refreshWallets, inBatches } from './notify.js';
import { birthdayKeysFor, daysAgoIso, localParts } from './time.js';
import {
  renderText, textContext, tierInfo, birthdayGiftType, birthdayGiftLabel, birthdayGiftLine, giftDays, ymdPlus,
  giftCupDays, giftValidLine, giftCupLabel,
} from './shared/program.js';
import { birthdayMessage, winbackPhrase, nudgePhrase, lastDayLine, BIRTHDAY_TEXTS_M } from './shared/messages.js';
import { runSeasonal, greetedToday } from './occasions.js';
import { wakeDue, wakeText, permGaps } from './shared/wake.js';
import { walletPushDue, walletPush, PUSH_PER_DAY } from './shared/wallet-nudge.js';
import { beforeIftar, quietRamadan, prideDay, prideMessage, PRIDE_QUIET } from './shared/occasions.js';

// template: نص واحد للكل، أو دالة ترجع نص لكل زبون (جمل متعددة). logBody: اللي ينحفظ بسجل الرسائل
async function sendMany(list, kind, template, prepare, logBody, { offer = true } = {}) {
  const cards = list.filter((c) => !c.paused_at); // الكارت الموقوف ما نراسله
  if (!cards.length) return { audience: 0, delivered: 0 };
  const db = getDb();
  const settings = getSettings();
  const body = logBody || (typeof template === 'string' ? template : kind);
  const mid = Number(db.prepare('INSERT INTO messages (kind, body, segment, audience, at) VALUES (?, ?, ?, ?, ?)')
    .run(kind, body, 'auto', cards.length, nowIso()).lastInsertRowid);
  let delivered = 0;
  await inBatches(cards, async (card) => {
    if (prepare) prepare(card);
    const fresh = db.prepare('SELECT * FROM cards WHERE id = ?').get(card.id);
    const text = quietRamadan(settings, typeof template === 'function' ? template(fresh) : template); // دوام رمضان يختلف
    const r = await sendToCard(fresh, kind, renderText(text, textContext(fresh, settings)), { setOffer: offer, messageId: mid });
    if (reached(r)) delivered++;
  });
  db.prepare('UPDATE messages SET delivered = ? WHERE id = ?').run(delivered, mid);
  return { audience: cards.length, delivered };
}

// منو يوصله شي فعلاً: عنده إشعارات شغّالة، أو الكارت بمحفظته
const canReach = () => new Set(getDb().prepare('SELECT card_id id FROM push_subs UNION SELECT card_id FROM apple_regs UNION SELECT card_id FROM google_objects WHERE saved_at IS NOT NULL').all().map((r) => r.id));

const giftOne = (db, cardId, why, today) => {
  addGiftCup(cardId, why, { today });
  db.prepare("INSERT INTO events (card_id, type, amount, staff, at) VALUES (?, 'bonus', 1, ?, ?)").run(cardId, why, nowIso());
};

// أكواب الهدية اللي خلص وقتها تنشال من الكارت، وكارت المحفظة يتحدث بصمت (كل 10 دقايق ويا المجدول)
export async function sweepGiftCups({ now = new Date() } = {}) {
  const ids = expireGiftCups({ today: localParts(now).ymd });
  const db = getDb();
  for (const id of ids) {
    const card = db.prepare('SELECT * FROM cards WHERE id = ?').get(id);
    if (card) await refreshWallets(card).catch(() => {});
  }
  return ids.length;
}

export async function runAutomations({ force = false, now = new Date() } = {}) {
  const s = getSettings();
  const lp = localParts(now);
  const seasonal = await runSeasonal({ force, now });
  const early = lp.hour < Number(s.send_hour) || beforeIftar(s, lp.ymd, now.getTime()); // برمضان: ماكو تذكير تسويقي قبل الفطور
  if (!force && (early || s.last_auto_run === lp.ymd)) return { skipped: !Object.keys(seasonal).length, seasonal };
  setSetting('last_auto_run', lp.ymd);
  const db = getDb();
  const per = Number(s.stamps_per_reward);
  const empty = { audience: 0, delivered: 0 };
  const result = { skipped: false, date: lp.ymd, birthday: empty, winback: empty, nudge: empty, monthly: empty, lastday: empty, nearby: { rotated: false, refreshed: 0 } };
  Object.assign(result, seasonal);
  result.expired = await sweepGiftCups({ now });
  const done = new Set();

  // 🎂 يوم الميلاد
  if (s.birthday_enabled) {
    const keys = birthdayKeysFor(now);
    const cards = db.prepare(
      `SELECT * FROM cards c WHERE birthday IN (${keys.map(() => '?').join(',')})
       AND NOT EXISTS (SELECT 1 FROM card_messages m WHERE m.card_id = c.id AND m.kind = 'birthday' AND m.at >= ?)`,
    ).all(...keys, daysAgoIso(300, now.getTime()));
    // الهدية (إذا صاحب المحل اختار وحدة) تبقى صالحة birthday_gift_days يوم، والزبون يشوف آخر يوم إلها
    const type = birthdayGiftType(s);
    const until = ymdPlus(lp.ymd, giftDays(s) - 1);
    const label = birthdayGiftLabel(s);
    result.birthday = await sendMany(cards, 'birthday', (card) => birthdayMessage(s, card, { year: lp.year, until }), (card) => {
      done.add(card.id);
      if (type === 'none') return;
      const text = renderText(label, textContext(card, s));
      db.prepare('UPDATE cards SET bday_gift = ?, bday_gift_until = ?, bday_gift_used_at = NULL, updated_ms = ? WHERE id = ?')
        .run(text, until, Date.now(), card.id);
      db.prepare("INSERT INTO events (card_id, type, amount, staff, at) VALUES (?, 'bday_gift', 1, 'birthday', ?)").run(card.id, nowIso());
    }, renderText(`${BIRTHDAY_TEXTS_M[0]} ${birthdayGiftLine(s, until)}`, textContext({ name: '…', gender: 'm', stamps: 0, cards_done: 0 }, s)));
  }

  // 👑 أول الشهر: كوب مجاني لأعلى رتبة
  const monthKey = lp.ymd.slice(0, 7);
  if (s.emperor_monthly && s.last_month_run !== monthKey) {
    setSetting('last_month_run', monthKey);
    const top = db.prepare('SELECT * FROM cards').all()
      .filter((c) => tierInfo(c.cards_done, c.stamps, per, s, c.gender).next === null);
    result.monthly = await sendMany(top, 'monthly',
      `👑 {name}، [هدية الإمبراطور|هدية الإمبراطورة] لهذا الشهر وصلت: {reward} صار [بكارتك|بكارتچ]. شكراً [لأنك|لأنچ] من أوفى زبائن CHA i ENJOY ${giftValidLine(ymdPlus(lp.ymd, giftCupDays(s, 'monthly') - 1))}`,
      (card) => { done.add(card.id); giftOne(db, card.id, 'monthly', lp.ymd); });
  }

  // 🏆 بطل مطبخ لولو عن الأسبوع اللي خلص (السبت للجمعة)
  const crowned = await crownChampion({ now });
  if (crowned) { done.add(crowned.cardId); result.champion = crowned; }

  // اللي وصلته اليوم تهنئة أو دعاء أو «شنو الجديد» ما ندزله تذكير تسويقي (بس الميلاد والهدايا اللي تنتهي توصل دائماً)
  const greeted = greetedToday(lp.ymd);

  // 😴 كارت نايم: الزبون طفى الإشعارات أو الموقع بعد التفعيل. تذكير خفيف ويتباعد (WAKE_GAPS)، وبس للي يوصله شي (إشعار أو محفظة)
  if (s.wake_enabled !== false && s.require_perms !== false) {
    const at = now.getTime(); const reach = canReach();
    const cards = db.prepare('SELECT * FROM cards WHERE (notify_off IS NOT NULL OR location_off IS NOT NULL) AND paused_at IS NULL').all()
      .filter((c) => permGaps(c, s).off.length && wakeDue(c, at) && reach.has(c.id) && !done.has(c.id) && !greeted.has(c.id));
    cards.forEach((c) => done.add(c.id));
    result.wake = await sendMany(cards, 'wake', (c) => wakeText(c, permGaps(c, s).off, sentCount(c.id, 'wake')),
      (c) => db.prepare('UPDATE cards SET wake_n = CASE WHEN wake_at > COALESCE(MAX(notify_off, location_off), notify_off, location_off) THEN wake_n + 1 ELSE 1 END, wake_at = ? WHERE id = ?').run(now.toISOString(), c.id), '😴 صحّي كارتك (جمل متعددة)', { offer: false });
  }

  // 🥺 اشتقنالك: غاب أكثر من winback_days (مرة وحدة لكل غيبة)
  if (s.winback_enabled) {
    const days = Math.max(3, Number(s.winback_days) || 14);
    const cards = db.prepare(
      `SELECT * FROM cards c WHERE COALESCE(c.last_visit_at, c.created_at) <= ?
       AND NOT EXISTS (SELECT 1 FROM card_messages m WHERE m.card_id = c.id AND m.kind = 'winback'
                       AND m.at >= COALESCE(c.last_visit_at, c.created_at))`,
    ).all(daysAgoIso(days, now.getTime())).filter((c) => !done.has(c.id) && !greeted.has(c.id));
    cards.forEach((c) => done.add(c.id));
    result.winback = await sendMany(cards, 'winback', (card) => winbackPhrase(s, card, sentCount(card.id, 'winback')), null, '🥺 اشتقنالك (جمل متعددة)');
  }

  // 🎯 قربت: باقيله كوبين أو أقل وما زارنا من nudge_days (مرة وحدة لكل زيارة)
  if (s.nudge_enabled) {
    const days = Math.max(2, Number(s.nudge_days) || 5);
    const cards = db.prepare(
      `SELECT * FROM cards c WHERE c.stamps > 0 AND c.stamps >= ? AND c.last_visit_at <= ?
       AND NOT EXISTS (SELECT 1 FROM card_messages m WHERE m.card_id = c.id AND m.kind = 'nudge' AND m.at >= c.last_visit_at)`,
    ).all(per - 2, daysAgoIso(days, now.getTime())).filter((c) => !done.has(c.id) && !greeted.has(c.id));
    cards.forEach((c) => done.add(c.id));
    result.nudge = await sendMany(cards, 'nudge', (card) => nudgePhrase(s, card, sentCount(card.id, 'nudge')), null, '🎯 قرّبت على الكوب (جمل متعددة)');
  }

  // ⏳ اليوم آخر يوم لهدية (كوب هدية أو هدية الميلاد): تذكير وحدة لكل زبون
  if (s.gift_lastday_enabled) {
    const cups = db.prepare('SELECT * FROM gift_cups WHERE until = ? AND used_at IS NULL AND expired_at IS NULL AND reminded_at IS NULL ORDER BY id').all(lp.ymd);
    const bdays = db.prepare('SELECT id FROM cards WHERE bday_gift IS NOT NULL AND bday_gift_used_at IS NULL AND bday_gift_until = ?').all(lp.ymd);
    const since = daysAgoIso(0.8, now.getTime());
    const prizes = db.prepare('SELECT * FROM prizes WHERE until = ? AND used_at IS NULL ORDER BY id').all(lp.ymd); // جوائز الدوري اللي تنتهي اليوم
    const ids = [...new Set([...cups.map((c) => c.card_id), ...prizes.map((p) => p.card_id), ...bdays.map((r) => r.id)])].filter((id) => !done.has(id));
    const cards = ids.map((id) => db.prepare('SELECT * FROM cards WHERE id = ?').get(id)).filter((c) => c
      && !db.prepare("SELECT 1 FROM card_messages WHERE card_id = ? AND kind = 'gift_lastday' AND at >= ?").get(c.id, since));
    const itemsOf = (c) => {
      const list = cups.filter((x) => x.card_id === c.id).map((x) => giftCupLabel(x.source, c.gender));
      if (c.bday_gift && !c.bday_gift_used_at && c.bday_gift_until === lp.ymd) list.push(`🎂 ${c.gender === 'f' ? 'هدية ميلادچ' : 'هدية ميلادك'} (${c.bday_gift})`);
      for (const p of prizes.filter((x) => x.card_id === c.id)) { const v = league.prizeView(p, c); list.push(`${v.label}: ${v.text}`); }
      return list.join(' و');
    };
    result.lastday = await sendMany(cards, 'gift_lastday',
      (c) => `⏳ {name}، اليوم آخر يوم [لهديتك|لهديتچ]: ${itemsOf(c)}. ${lastDayLine(c, sentCount(c.id, 'gift_lastday'))}`,
      (c) => { done.add(c.id); db.prepare('UPDATE gift_cups SET reminded_at = ? WHERE card_id = ? AND until = ? AND reminded_at IS NULL').run(nowIso(), c.id, lp.ymd); },
      '⏳ اليوم آخر يوم للهدية');
  }

  // 💛 فخورين بيك: كلمة شكر بلا عرض، كل pride_days يوم، وموزعة على أيام الأسبوع حتى ما توصل للكل سوية
  if (s.pride_enabled !== false) {
    const gap = Math.max(7, Number(s.pride_days) || 21);
    const cards = db.prepare(
      `SELECT * FROM cards c WHERE c.visits >= 2 AND c.created_at <= ? AND NOT EXISTS (SELECT 1 FROM card_messages m WHERE m.card_id = c.id AND
       ((m.kind = 'pride' AND m.at >= ?) OR (m.kind IN (${PRIDE_QUIET.map(() => '?').join(',')}) AND m.at >= ?)))`,
    ).all(daysAgoIso(7, now.getTime()), daysAgoIso(gap, now.getTime()), ...PRIDE_QUIET, daysAgoIso(2, now.getTime()))
      .filter((c) => !done.has(c.id) && !greeted.has(c.id) && prideDay(c, now.getTime()));
    result.pride = await sendMany(cards, 'pride', (c) => prideMessage(s, c, sentCount(c.id, 'pride')), null, '💛 فخورين بيك (جمل متعددة)');
  }

  // 💳 أصحاب الأندرويد اللي كارتهم بعده مو بمحفظة Google: تذكير يتباعد (PUSH_GAPS)، واللي وصلته رسالة بآخر يومين يرتاح
  if (s.wallet_nudge_enabled !== false && googleConfigured()) {
    const gift = s.points_enabled ? Number(s.points_values?.wallet) || 0 : 0;
    const cards = db.prepare(
      `SELECT * FROM cards c WHERE c.paused_at IS NULL AND c.notify_off IS NULL AND EXISTS (SELECT 1 FROM push_subs p WHERE p.card_id = c.id AND p.endpoint LIKE '%fcm.googleapis.com%')
       AND NOT EXISTS (SELECT 1 FROM google_objects g WHERE g.card_id = c.id AND g.saved_at IS NOT NULL)
       AND NOT EXISTS (SELECT 1 FROM card_messages m WHERE m.card_id = c.id AND m.kind NOT IN ('stamp', 'points', 'reward') AND m.at >= ?)
       ORDER BY COALESCE(c.wallet_at, c.created_at)`,
    ).all(daysAgoIso(2, now.getTime())).filter((c) => !done.has(c.id) && !greeted.has(c.id) && !permGaps(c, s).missing.length && walletPushDue(c, now.getTime())).slice(0, PUSH_PER_DAY);
    cards.forEach((c) => done.add(c.id));
    if (gift) result.wallet = await sendMany(cards, 'wallet', (c) => walletPush(c, c.wallet_n - 1, gift), (c) => db.prepare('UPDATE cards SET wallet_at = ?, wallet_n = wallet_n + 1 WHERE id = ?').run(now.toISOString(), c.id), '💳 ضيف كارتك لمحفظة Google (جمل متعددة)', { offer: false });
  }

  // 🏮 عبارة القرب تتبدل (قائمة للولد وقائمة للبنات، كل nearby_rotate_days يوم): نحدّث كروت المحافظ بصمت حتى توصل العبارة الجديدة
  const idx = Math.floor(now.getTime() / 86400000 / Math.max(1, Number(s.nearby_rotate_days) || 3));
  if (s.nearby_enabled && idx !== Number(s.nearby_phrase_index)) {
    setSetting('nearby_phrase_index', idx);
    result.nearby.rotated = true;
    result.nearby.refreshed = await refreshAllWallets();
  }
  return result;
}

// يحدّث كل كروت المحافظ بصمت (بدون إشعار): بعد تبديل جملة القرب، أو لما يتغير موقع المحل أو جمل القرب بالإعدادات
export async function refreshAllWallets() {
  const db = getDb();
  let refreshed = 0;
  const ids = db.prepare('SELECT DISTINCT card_id id FROM apple_regs UNION SELECT card_id id FROM google_objects').all();
  for (const { id } of ids) {
    db.prepare('UPDATE cards SET updated_ms = ? WHERE id = ?').run(Date.now(), id);
    const card = db.prepare('SELECT * FROM cards WHERE id = ?').get(id);
    if (!card) continue;
    const r = await refreshWallets(card);
    if (r.apple || r.google) refreshed++;
  }
  return refreshed;
}

// دوري لولو: أول تشغيل يحدد السبت اللي يبدي بيه، ويوم السبت يقفل الأسبوع ويرسل النتائج، والجمعة المسا «آخر ساعات»
export function leagueTick(now = new Date()) { ensureLeagueStart(now); return league.timed(); }

export function startScheduler() {
  if (!config.automationsEnabled) return;
  try { ensureLeagueStart(); } catch (e) { console.error('[league] failed', e); }
  const tick = () => sweepGiftCups().catch((e) => console.error('[gifts] failed', e))
    .then(() => runAutomations()).then((r) => { if (!r.skipped) console.log('[auto]', JSON.stringify(r)); })
    .then(() => leagueTick())
    .catch((e) => console.error('[auto] failed', e));
  setTimeout(tick, 5000).unref();
  setInterval(tick, 10 * 60 * 1000).unref();
}
