// نسخة المتصفح من API كارت الوفاء (للنسخة التجريبية فقط).
// نفس منطق src/loyalty.js و src/automations.js و src/routes/api.js، بس البيانات بالذاكرة بدل SQLite.
// النصوص والرتب والتصنيفات والصيغ (ولد/بنت) تجي من نفس الملف المشترك src/shared/program.js.
// إذا تغيّر منطق السيرفر، لازم يتغير هنا هم حتى تبقى التجربة مطابقة.
import {
  CHARACTERS, characterByKey, tierInfo, tiersFrom, activityStatus, STATUSES, progressLine, tierLine,   textContext, renderText, normalizePhone, prettyPhone, waLink, firstName, rewardName, genderize, fillPerk, DEFAULT_TIERS,
  nearbyPhrase, nearRadius, tierView, defaultChar, pointsInfo, POINT_RULES, hoursLabel, characterLines, stampsWord, MAKER, charImgPath, birthYearOf, ageOf,
  birthdayGiftType, birthdayGiftLabel, birthdayGiftLine, giftDays, ymdPlus, birthdayGiftOf,   GROUP_SEGMENTS, groupTexts, vcardEntry, giftSource, giftCupDays, giftCupView, giftValidLine, giftCupLabel, dayLabel,
  pointsN,
} from '../src/shared/program.js';
import { stampMessage, birthdayMessage, winbackPhrase, nudgePhrase, lastDayLine, redeemLine, referralLine, BIRTHDAY_TEXTS_M } from '../src/shared/messages.js';
import * as O from '../src/shared/occasions.js';
import { dressPush } from '../src/shared/push-look.js';
import { permGaps, sleepCashier, sleepCopy, wakeDue, wakeText } from '../src/shared/wake.js';
import { ideasView, IDEA_MAX } from '../src/shared/ideas.js';
import { buildCardSvg, VARIANTS } from '../src/shared/card-svg.js';
import { createKitchen } from '../src/shared/kitchen-core.js';
import { createShilla } from '../src/shared/shilla-core.js';
import { SHILLA_DEFAULTS } from '../src/shared/shilla.js';
import { shillaStore, sampleShilla, shillaBot } from './shilla-demo.js';
import { samplePlay } from './play-seed.js';
import { createLeague } from '../src/shared/league-core.js';
import { LEAGUE_DEFAULTS, championText } from '../src/shared/league.js';
import { leagueStore, sampleLeague, forgetLeague } from './league-demo.js';
import { createOrders } from './orders-demo.js';
import { createCustomerFile } from './customer-file-demo.js';
import { linkWhatsApp, PAUSED_CASHIER } from '../src/shared/customer-file.js';
import { GAME_DEFAULTS, drinkByKey, weekStart } from '../src/shared/kitchen.js';

const CODE_ALPHABET = 'ACDEFHJKMNPRTUVWXY34679';
const TOKEN_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const RECENT_STAMP_SECONDS = 45;
const TZ = 'Asia/Baghdad';
const DAY = 86400000;

const EDITABLE = {
  program_name: 'text', reward_name: 'text', stamps_per_reward: 'int:3:12',
  birthday_enabled: 'bool', birthday_texts_m: 'lines', birthday_texts_f: 'lines',
  birthday_gift_type: 'enum:none,cup,discount,custom', birthday_discount: 'int:5:100', birthday_gift_text: 'text', birthday_gift_days: 'int:1:30',
  winback_enabled: 'bool', winback_days: 'int:3:90', winback_texts_m: 'lines', winback_texts_f: 'lines',
  wake_enabled: 'bool', wallet_nudge_enabled: 'bool', nudge_enabled: 'bool', nudge_days: 'int:2:30', nudge_texts_m: 'lines', nudge_texts_f: 'lines',
  nearby_enabled: 'bool', nearby_phrases_m: 'lines', nearby_phrases_f: 'lines', nearby_rotate_days: 'int:1:30', nearby_radius_m: 'int:20:500',
  latitude: 'coord:-90:90', longitude: 'coord:-180:180',
  referral_enabled: 'bool', rankup_gift: 'bool', emperor_monthly: 'bool', leaderboard_public: 'bool',
  gift_days_rankup: 'int:1:90', gift_days_monthly: 'int:1:90', gift_days_owner: 'int:1:90', gift_days_draw: 'int:1:90', gift_lastday_enabled: 'bool',
  tiers: 'tiers', ai_daily_limit: 'int:0:1000', send_hour: 'int:0:23', maps_url: 'url',
  points_enabled: 'bool', points_per_stamp: 'int:20:1000', points_values: 'pointsmap', points_presets: 'presets',
  quiet_from: 'int:0:23', quiet_to: 'int:0:23', streak_visits: 'int:2:10', streak_days: 'int:2:30',
  review_url: 'url', wa_enabled: 'bool', wa_auto: 'bool', wa_milestones: 'bool', wa_min_days: 'int:0:30',
  wa_welcome: 'bool', welcome_text: 'longtext',
  league_enabled: 'bool', league_prizes: 'bool', league_points_2: 'int:0:100', league_points_3: 'int:0:100', league_prize_days: 'int:1:30', league_quiet_double: 'bool', league_push: 'bool', league_month: 'bool',
  prize_with_purchase: 'bool', prize_cap: 'int:0:10000000', cost_cup: 'int:0:100000', cost_addon: 'int:0:100000', price_cup: 'int:0:1000000',
  shilla_enabled: 'bool', shilla_cup_points: 'int:0:50', shilla_meet_points: 'int:0:50', shilla_meet_need: 'int:2:6', game_enabled: 'bool', game_tries: 'int:1:10', game_points: 'starpoints', game_month_cap: 'int:0:500', game_pending_days: 'int:1:30', game_drink: 'drink', game_champion: 'bool', gift_days_champion: 'int:1:90',
  survey_enabled: 'bool', survey_every_days: 'int:7:180', announce_updates: 'bool', friday_enabled: 'bool', friday_texts_m: 'lines', friday_texts_f: 'lines',
  friday_hour: 'int:6:22', friday_dua: 'bool', friday_duas_m: 'lines', friday_duas_f: 'lines', pride_enabled: 'bool', pride_days: 'int:7:90', pride_texts_m: 'lines', pride_texts_f: 'lines',
};

const SEGMENTS = {
  all: 'الكل',
  new: '🆕 الجدد',
  regular: '🔁 الدائمين',
  active: '🔥 النشيطين',
  cooling: '⚠️ اللي دا يبتعدون',
  away: '💤 الغايبين',
  near_reward: '🎯 قربوا على الكوب المجاني',
  rewards: '🎁 عندهم كوب ما استلموه',
  birthday_month: '🎂 ميلادهم هذا الشهر',
  month_visitors: '📅 زاروا هذا الشهر',
  'tier:bud': '🌱🌸 بذرة / زهرة الشاي', 'tier:leaf': '🏮🫧 فارس / لؤلؤة الشاي', 'tier:jade': '💚💎 أمير / أميرة اليشم',
  'tier:gold': '🐉🦚 التنين / العنقاء الذهبية', 'tier:emperor': '👑 إمبراطور / إمبراطورة الشاي',
  points_near: '⭐ نقاطهم قربت تعبّي الكوب',
  no_notify: '🔕 ما فعّلوا الإشعارات', asleep: '😴 كارتهم نايم (طفوا الإشعارات أو الموقع)',
  no_review: '✍️ ما قيّمونا على Google بعد',
  students: '🎓 الطلاب',
  staff: '🧑‍🍳 الموظفين',
};

// واتساب المحل بالتجربة: الرسائل تنحفظ بالسجل وتطلع كإشعار أخضر، وما تنرسل فعلاً
const WA_MARKETING = new Set(['broadcast', 'winback', 'nudge']);
const WA_AUTO = new Set(['birthday', 'winback', 'nudge', 'monthly', 'gift_lastday']);
const WA_MILESTONE = new Set(['reward', 'rankup', 'gift']);
const VISIT_WHY = { play: '🧋 نقاط اللعب', shilla_meet: '👯 لمّة الشلّة', shilla_cup: '🧋 كوب الشلّة', league: '🏆 دوري لولو' };
const POINT_REASON = { play: '🧋 مطبخ لولو', shilla_meet: '👯 تلاقيتوا بالمحل', shilla_cup: '🧋 امتلى كوب الشلّة', league: '🏆 دوري لولو', welcome: '🎉 هدية الانضمام', notify: '🔔 تفعيل الإشعارات', location: '📍 تفعيل الموقع', birthday: '🎂 يوم الميلاد', streak: '🔥 زيارات الأسبوع', quiet: '🌙 زيارة بساعات الهدوء', review: '✍️ التقييم على Google' };
const DEFAULT_WELCOME = 'تم تسجيل[ك|چ] بنجاح 🎉 و[صرت|صرتي] من عائلة CHA i ENJOY 🏮{gift}';

class LoyaltyError extends Error {
  constructor(code, message, status = 400, extra = {}) { super(message); this.code = code; this.status = status; Object.assign(this, extra); }
}
const customerError = (gender, code, message, status = 400, extra = {}) => new LoyaltyError(code, genderize(message, gender), status, extra);

const nowIso = () => new Date().toISOString();
const daysAgoIso = (d, from = Date.now()) => new Date(from - d * DAY).toISOString();
const normalizeCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const cleanGender = (g) => (g === 'm' || g === 'f' ? g : null);
const cleanAvatar = (a) => (typeof a === 'string' && /^char:/.test(a) && characterByKey(a.slice(5)) ? a : null);
const cleanLine = (v, max = 200) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function localParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { year: Number(p.year), month: p.month, hour: Number(p.hour), ymd: `${p.year}-${p.month}-${p.day}`, md: `${p.month}-${p.day}` };
}
const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
function birthdayKeysFor(date = new Date()) {
  const { year, md } = localParts(date);
  return md === '02-28' && !isLeap(year) ? [md, '02-29'] : [md];
}
function normalizeBirthday(input) {
  if (!input) return null;
  const m = String(input).trim().match(/^(?:\d{4}-)?(\d{1,2})-(\d{1,2})$/);
  if (!m) return null;
  const month = Number(m[1]); const day = Number(m[2]);
  const maxDay = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (!maxDay || day < 1 || day > maxDay) return null;
  return `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
function cleanText(s, max) {
  if (s == null) return null;
  const t = String(s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
}
function randomString(n, alphabet) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
}
const randomInt = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
function monthStartIso(now = new Date()) {
  const { year, month } = localParts(now);
  return new Date(Date.UTC(year, Number(month) - 1, 1, -3)).toISOString();
}

// البيانات التجريبية تنحفظ كـ "قبل كم ملي ثانية" حتى تبقى الأرقام حديثة كل ما تنفتح الصفحة
export function stateFromSeed(seed, now = Date.now()) {
  const at = (ago) => (ago == null ? null : new Date(now - ago).toISOString());
  return {
    v: 4,
    seq: { event: 1, message: 1, draw: 1, wa: 1, gift: 1 },
    brand: seed.brand,
    play: samplePlay(seed.cards, localParts(new Date(now)).ymd),
    shilla: sampleShilla(seed.cards, now),
    settings: { ...seed.settings },
    cards: seed.cards.map((c) => ({
      ...c, created_at: at(c.created_ago), last_visit_at: at(c.last_visit_ago), offer_at: at(c.offer_ago), notice_at: at(c.notice_ago),
    })),
    events: seed.events.map((e, i) => ({ id: i + 1, card_id: e.card_id, type: e.type, amount: e.amount, staff: e.staff, at: at(e.ago) })),
    messages: seed.messages.map((m, i) => ({ ...m, id: i + 1, at: at(m.ago) })),
    cardMessages: [],
    draws: [],
    giftCups: [],
    orders: [],
    waMessages: (seed.waMessages || []).map((m, i) => ({ ...m, id: i + 1, at: at(m.ago) })),
    feedback: (seed.feedback || []).map((f, i) => ({ ...f, id: i + 1, at: at(f.ago), done_at: at(f.done_ago) })),
  };
}

// stylize: دالة من الصفحة (بالتجربة تأثير بسيط بالـ canvas بدل الذكاء الاصطناعي). baseUrl: رابط صفحة الكارت.
export function createEngine(state, { onNotify = () => {}, onWhatsApp = () => {}, stylize = null, baseUrl = '', autoOrders = false } = {}) {
  const S = state;
  S.nameRequests = S.nameRequests || []; // تجربة محفوظة من قبل هذي الميزة
  S.feedback = S.feedback || [];
  S.reviewClaims = S.reviewClaims || [];
  S.waMessages = S.waMessages || [];
  S.seq.wa = Math.max(S.seq.wa || 1, ...S.waMessages.map((m) => m.id + 1), 1);
  S.seq.event = Math.max(S.seq.event, ...S.events.map((e) => e.id + 1), 1);
  S.seq.message = Math.max(S.seq.message, ...S.messages.map((m) => m.id + 1), 1);
  S.seq.draw = Math.max(S.seq.draw || 1, ...S.draws.map((d) => d.id + 1), 1);
  S.play = S.play || {}; // مطبخ لولو
  for (const k of ['rounds', 'points', 'stickers', 'missions', 'champions']) S.play[k] = S.play[k] || [];
  S.shilla = S.shilla || sampleShilla(S.cards, Date.now());
  for (const [k, v] of Object.entries({ ...SHILLA_DEFAULTS, ...GAME_DEFAULTS, ...LEAGUE_DEFAULTS, ...O.SEASON_DEFAULTS })) if (S.settings[k] === undefined) S.settings[k] = v;
  // دوري لولو: بالتجربة شغال من هالأسبوع، ومجموعاته جاهزة
  const day0 = localParts().ymd; if (!S.settings.league_from || S.settings.league_from > day0) S.settings.league_from = weekStart(day0);
  if (!S.league) {
    const { D, events } = sampleLeague(S.cards, Date.now(), day0); S.league = D;
    if (events.length) {
      const from = new Date(`${weekStart(day0)}T00:00:00+03:00`).toISOString(); const ids = new Set(events.map((e) => e.card_id));
      for (const e of S.events) if (e.type === 'stamp' && ids.has(e.card_id) && e.at >= from) e.at = new Date(Date.parse(e.at) - 7 * DAY).toISOString();
      for (const e of events) { S.events.push({ id: S.seq.event++, ...e }); const c = S.cards.find((x) => x.id === e.card_id); c.last_visit_at = e.at > (c.last_visit_at || '') ? e.at : c.last_visit_at; }
      S.events.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.id - b.id));
    }
  }
  S.giftCups = S.giftCups || [];
  S.seq.gift = Math.max(S.seq.gift || 1, ...S.giftCups.map((g) => g.id + 1), 1);

  const settings = () => S.settings;
  const perOf = (s = settings()) => Number(s.stamps_per_reward);
  const byId = (id) => S.cards.find((c) => c.id === id) || null;
  const byToken = (t) => (t ? S.cards.find((c) => c.token === String(t)) || null : null);
  const byCode = (c) => { const code = normalizeCode(c); return code ? S.cards.find((x) => x.code === code) || null : null; };
  const byPhone = (p) => { const phone = normalizePhone(p); return phone ? S.cards.find((x) => x.phone === phone) || null : null; };
  const eventsOf = (id, types) => S.events.filter((e) => e.card_id === id && (!types || types.includes(e.type)));
  const lastStamp = (id) => { const ev = eventsOf(id, ['stamp']); return ev.length ? ev[ev.length - 1].at : null; };
  const logEvent = (cardId, type, amount = 1, staff = null) => S.events.push({ id: S.seq.event++, card_id: cardId, type, amount, staff, at: nowIso() });
  const addMessage = (m) => { const msg = { id: S.seq.message++, delivered: 0, segment: null, ...m, at: nowIso() }; S.messages.push(msg); return msg; };
  const visits30Of = (id, since = daysAgoIso(30)) => S.events.filter((e) => e.card_id === id && e.type === 'stamp' && e.at >= since).length;
  const statusOf = (card) => activityStatus({ ...card, visits30: visits30Of(card.id) });

  function newCode() {
    for (let i = 0; i < 50; i++) { const c = randomString(6, CODE_ALPHABET); if (!byCode(c)) return c; }
    throw new Error('code');
  }

  // طور الشخصية = رقم الرتبة (0..4): تتطور ويا الزبون
  const stageOf = (card, s = settings()) => tierInfo(card.cards_done || 0, 0, perOf(s), s, card.gender).index;
  function avatarOf(card) {
    const a = card.avatar || '';
    if (a === 'styled' && card.styled_v) return { kind: 'styled', v: card.styled_v, stage: stageOf(card) };
    if ((a === 'photo' || a === 'styled') && card.photo_v) return { kind: 'photo', v: card.photo_v, stage: stageOf(card) };
    const key = a.startsWith('char:') && characterByKey(a.slice(5)) ? a.slice(5) : defaultChar(card.gender);
    return { kind: 'char', key, stage: stageOf(card) };
  }

  function rankOf(card) {
    const ahead = S.cards.filter((c) => c.cards_done > card.cards_done || (c.cards_done === card.cards_done && c.total_stamps > card.total_stamps)).length;
    return { position: ahead + 1, of: S.cards.length };
  }

  function leaderboard({ period = 'all', limit = 10 } = {}) {
    const lim = Math.min(Math.max(Number(limit) || 10, 1), 100);
    const s = settings();
    let rows;
    if (period === 'month') {
      const start = monthStartIso();
      const sums = new Map(); const lastAt = new Map();
      for (const e of S.events) {
        if (e.type !== 'stamp' || e.at < start) continue;
        sums.set(e.card_id, (sums.get(e.card_id) || 0) + e.amount);
        lastAt.set(e.card_id, e.at > (lastAt.get(e.card_id) || '') ? e.at : lastAt.get(e.card_id));
      }
      rows = [...sums.entries()].map(([id, n]) => ({ ...byId(id), month_cups: n, _last: lastAt.get(id) })).filter((c) => c.id)
        .sort((a, b) => b.month_cups - a.month_cups || a._last.localeCompare(b._last)).slice(0, lim);
    } else {
      rows = S.cards.filter((c) => c.total_stamps > 0)
        .sort((a, b) => b.cards_done - a.cards_done || b.total_stamps - a.total_stamps || a.created_at.localeCompare(b.created_at)).slice(0, lim);
    }
    return rows.map((c, i) => {
      const t = tierInfo(c.cards_done, c.stamps, perOf(s), s, c.gender);
      return {
        position: i + 1, code: c.code, name: c.name, firstName: firstName(c.name), gender: c.gender, avatar: avatarOf(c),
        cardsDone: c.cards_done, totalStamps: c.total_stamps, monthCups: c.month_cups ?? null,
        tier: { key: t.key, name: t.name, emoji: t.emoji, zh: t.zh, color: t.color, index: t.index }, phone: c.phone,
      };
    });
  }

  function tierBlock(card, s) {
    const t = tierInfo(card.cards_done, card.stamps, perOf(s), s, card.gender);
    return { ...t, line: tierLine(t, card.gender) };
  }

  function brandInfo() {
    const s = settings();
    return {
      ...S.brand,
      mapsUrl: s.maps_url || 'https://maps.app.goo.gl/xkquB5N1zC4NjrH79',
      programName: s.program_name,
      perReward: perOf(s),
      rewardName: genderize(s.reward_name, 'm'),
      rewardTemplate: s.reward_name,
      referralEnabled: Boolean(s.referral_enabled),
      characters: CHARACTERS,
      stylize: Boolean(stylize) && Number(s.ai_daily_limit) > 0,
      reviewUrl: s.review_url || null,
      shop: s.latitude && s.longitude ? { lat: Number(s.latitude), lng: Number(s.longitude), radius: nearRadius(s) } : null,
      pointsEnabled: Boolean(s.points_enabled),
      unlockPoints: s.points_enabled ? ['welcome', 'notify', 'location'].reduce((n, k) => n + (Number(s.points_values?.[k]) || 0), 0) : 0,
      maker: MAKER,
    };
  }

  const pointsDone = (id) => new Set(eventsOf(id, ['points']).map((e) => e.staff));

  // النقاط ويا طرق جمعها (اللي انحسبت مرة وحدة تنعلّم)
  function pointsBlock(card, s) {
    const info = pointsInfo({ points: card.points, gender: card.gender, settings: s });
    const done = pointsDone(card.id);
    if (card.birthday) done.add('birthday');
    const vals = s.points_values || {};
    const ways = POINT_RULES.filter((r) => r.key === 'gift' || Number(vals[r.key]) > 0).map((r) => ({
      key: r.key, emoji: r.emoji, once: r.once, value: Number(vals[r.key]) || 0, done: r.once && done.has(r.key),
      label: renderText(r.label, { gender: card.gender }).replace('{streak}', s.streak_visits).replace('{quiet}', hoursLabel(s.quiet_from, s.quiet_to)),
    }));
    return { ...info, total: card.total_points, ways };
  }

  // الشخصية التفاعلية: طورها، وكلامها اللي يشجع الزبون
  function characterBlock(card, s) {
    const per = perOf(s);
    const t = tierInfo(card.cards_done, card.stamps, per, s, card.gender);
    const av = avatarOf(card);
    const key = av.kind === 'char' ? av.key : defaultChar(card.gender);
    const ch = characterByKey(key);
    const pts = s.points_enabled ? pointsInfo({ points: card.points, gender: card.gender, settings: s }) : null;
    return {
      key, name: ch.name, stage: t.index, maxStage: tiersFrom(s).length - 1,
      lines: characterLines({ info: t, gender: card.gender, left: per - card.stamps, rewards: card.rewards, charName: ch.name, charGender: ch.gender, points: pts }),
    };
  }

  // ---------- مطبخ لولو: نفس محرك السيرفر، بس البيانات بالذاكرة ----------
  const P = S.play; const dayOf = (iso) => localParts(new Date(iso)).ymd;
  const shilla = createShilla(shillaStore(S.shilla, {
    lp: (d) => localParts(d), now: nowIso, settings: () => settings(), card: byId, code: () => randomString(6, CODE_ALPHABET), pub: () => randomString(8, TOKEN_ALPHABET),
    error: (card, code, msg, status) => customerError(card.gender, code, msg, status),
    rounds: (id) => P.rounds.filter((r) => r.card_id === id), points: (id) => P.points.filter((x) => x.card_id === id),
    visitDays: (id, from) => eventsOf(id, ['stamp']).map((e) => dayOf(e.at)).filter((y) => y >= from),
    notify: (c, body) => sendToCard(c, 'shilla', body, { setOffer: false }), give: (id, n, reason) => { const c = byId(id); const s = settings(); if (c && s.points_enabled && n > 0) announcePoints(c, { points: n, reason, ...addPointsRaw(c, n, reason, null, s), gift: true, why: POINT_REASON[reason] }, s); },
  }), { openDrinks: (id) => kitchen.openDrinks(id), outfit: (c) => { const l = kitchen.lookOf(c); return l.outfit ?? l.rank; } });
  const bot = shillaBot(S, shilla, byId);
  const orders = createOrders({ S, settings: () => settings(), byToken: (t) => byToken(t), byId: (id) => byId(id), perOf, random: () => randomString(24, TOKEN_ALPHABET), auto: autoOrders,
    tell: (c, body) => onNotify({ token: c.token, title: settings().program_name, body, kind: 'order' }) });
  const race = createLeague(leagueStore(S.league, {
    lp: (d) => localParts(d), now: nowIso, settings: () => settings(), card: byId, fail: (code, msg, status) => new LoyaltyError(code, msg, status), allCards: () => S.cards, setCard: (id, x) => Object.assign(byId(id), x),
    face: (c) => { const a = avatarOf(c); return { char: a.kind === 'char' ? a.key : defaultChar(c.gender), stage: a.stage || 0 }; },
    stampRows: (ids, from, to) => S.events.filter((e) => (e.type === 'stamp' || e.type === 'fix_stamp') && (!ids || ids.includes(e.card_id)) && !byId(e.card_id)?.is_staff).map((e) => { const p = localParts(new Date(e.at)); return { card_id: e.card_id, n: e.amount, at: e.at, ymd: p.ymd, hour: p.hour }; }).filter((r) => r.ymd >= from && r.ymd <= to),
    roundRows: (ids, from, to) => { const best = new Map(); for (const r of P.rounds) { if (!r.done_at || r.duel || !(r.stars > 0) || r.ymd < from || r.ymd > to || (ids && !ids.includes(r.card_id)) || byId(r.card_id)?.is_staff) continue; const k = `${r.card_id}|${r.ymd}`; if (!best.has(k) || r.stars > best.get(k).stars) best.set(k, { card_id: r.card_id, ymd: r.ymd, stars: r.stars, at: r.done_at }); } return [...best.values()]; },
    visitCount: (id, from) => eventsOf(id, ['stamp']).filter((e) => dayOf(e.at) >= from).length, lastBuy: (id) => { const l = eventsOf(id, ['stamp']); const e = l[l.length - 1]; return e ? { n: e.amount, at: e.at } : null; },
    reachable: (c) => Boolean(c.push || c.notify_ok), sent: (id) => { const day = localParts().ymd; const t = (y) => new Date(`${y}T00:00:00+03:00`).toISOString(); const l = S.cardMessages.filter((m) => m.card_id === id && m.kind === 'league'); return { today: l.filter((m) => m.at >= t(day)).length, week: l.filter((m) => m.at >= t(weekStart(day))).length, all: l.length }; },
    notify: (c, body, { kind = 'league' } = {}) => sendToCard(c, kind, body, { setOffer: false, whatsapp: false }),
  }));
  const kitchen = createKitchen({
    leagueMark: (id) => race.mark(id), leagueAfter: (id, before) => race.onStars(id, before),
    season: (c) => seasonOf(c), extra: (id) => S.shilla.points.filter((x) => x.card_id === id), duels: (id) => shilla.duelTurns(id), afterRound: (id, r) => shilla.onRound(id, r),
    lp: (d) => localParts(d), settings: () => settings(), card: byId, id: () => randomString(16, TOKEN_ALPHABET),
    error: (card, code, msg, status) => customerError(card.gender, code, msg, status),
    rounds: (id) => P.rounds.filter((r) => r.card_id === id),
    round: (pub, id) => P.rounds.find((r) => r.id_pub === pub && r.card_id === id) || null,
    addRound: (r) => { P.rounds.push({ ...r, started_at: nowIso(), done_at: null, score: 0, stars: 0 }); },
    saveRound: (row, x) => { Object.assign(row, x, { done_at: nowIso() }); },
    saveResult: (row, json) => { row.result = json; },
    points: (id) => P.points.filter((x) => x.card_id === id).sort((a, b) => (a.ymd < b.ymd ? -1 : 1)),
    putPoints: (p) => { const x = P.points.find((y) => y.card_id === p.card_id && y.ymd === p.ymd); if (x) x.points = p.points; else P.points.push({ ...p, taken_at: null }); },
    takePoints: (row) => { row.taken_at = nowIso(); },
    stickers: (id) => P.stickers.filter((x) => x.card_id === id),
    addSticker: (id, drink) => { const x = P.stickers.find((y) => y.card_id === id && y.drink === drink); if (x) { x.n++; return false; } P.stickers.push({ card_id: id, drink, n: 1, first_at: nowIso() }); return true; },
    missions: (id) => P.missions.filter((x) => x.card_id === id).length,
    addMission: (id, week, key) => { if (P.missions.some((x) => x.card_id === id && x.week === week)) return false; P.missions.push({ card_id: id, week, key, at: nowIso() }); return true; },
    champions: () => P.champions.slice().sort((a, b) => (a.week < b.week ? 1 : -1)),
    addChampion: (x) => { P.champions.push({ ...x, at: nowIso() }); },
    weekRows: (from, to) => {
      const best = new Map();
      for (const r of P.rounds) {
        if (!r.done_at || r.duel || r.ymd < from || r.ymd > to || !byId(r.card_id) || byId(r.card_id).is_staff) continue;
        const k = `${r.card_id}|${r.ymd}`; const x = best.get(k);
        if (!x || r.score > x.best) best.set(k, { card_id: r.card_id, ymd: r.ymd, best: r.score, ms: r.ms, at: r.done_at });
      }
      return [...best.values()];
    },
    visitDays: (id, from) => eventsOf(id, ['stamp']).map((e) => dayOf(e.at)).filter((y) => y >= from),
    setLook: (id, json) => { byId(id).look = json; },
    allRounds: (since) => P.rounds.filter((r) => r.ymd >= since), allPoints: (since) => P.points.filter((r) => r.ymd >= since),
    visitCounts: (since) => S.cards.filter((c) => !c.is_staff).map((c) => ({ id: c.id, n: eventsOf(c.id, ['stamp']).filter((e) => dayOf(e.at) >= since).length })),
  });

  function publicCard(card) {
    const s = settings(); const per = perOf(s);
    const friends = shilla.brief(card); const play = kitchen.brief(card, s); const lg = race.brief(card);
    const history = eventsOf(card.id, ['stamp', 'redeem', 'bonus', 'reward', 'rankup', 'points', 'gift_expired', 'name']).slice(-15).reverse()
      .map(({ type, amount, staff, at }) => ({ type, amount, staff, at }));
    const status = statusOf(card);
    const board = s.leaderboard_public && !(lg && !lg.soon)
      ? leaderboard({ limit: 5 }).map((r) => ({ position: r.position, firstName: r.firstName || 'صديق لولو', avatar: r.avatar.kind === 'char' ? r.avatar : { kind: 'initial' }, tier: r.tier, cardsDone: r.cardsDone, me: r.code === card.code }))
      : [];
    return {
      code: card.code, name: card.name, gender: card.gender, phone: prettyPhone(card.phone), birthday: card.birthday, birthYear: card.birth_year || null,
      avatar: avatarOf(card), hasPhoto: Boolean(card.photo_v), hasStyled: Boolean(card.styled_v),
      stamps: card.stamps, rewards: card.rewards, perReward: per, left: per - card.stamps,
      rewardName: rewardName(s, card.gender), programName: s.program_name,
      progress: progressLine({ stamps: card.stamps, per, rewards: card.rewards, gender: card.gender, reward: rewardName(s, card.gender) }),
      tier: tierBlock(card, s),
      tiers: tiersFrom(s).map((t) => ({ ...tierView(t, card.gender), perks: t.perks.map((p) => fillPerk(p, per, card.gender)) })),
      points: s.points_enabled ? pointsBlock(card, s) : null,
      perms: { notify: Boolean(card.notify_ok && !card.notify_off), location: Boolean(card.location_ok && !card.location_off), review: Boolean(card.review_at), off: permGaps(card, s).off },
      notice: card.notice_text && card.notice_at >= daysAgoIso(3) ? { text: card.notice_text, at: card.notice_at } : null,
      gains: eventsOf(card.id, ['points']).filter((e) => e.amount > 0 && e.at >= daysAgoIso(14)).slice(-12).reverse().map((e) => ({ id: e.id, amount: e.amount, why: e.staff })),
      requirePerms: s.require_perms !== false && !card.perms_free, paused: Boolean(card.paused_at),
      reviewUrl: s.review_url || null,
      character: characterBlock(card, s),
      whatsapp: { optOut: Boolean(card.wa_opt_out) },
      greetings: !card.greet_off, season: seasonOf(card, s),
      status: { key: status, ...STATUSES[status] },
      rank: rankOf(card), leaderboard: board,
      cardsDone: card.cards_done, totalStamps: card.total_stamps, totalRedeemed: card.total_redeemed, visits: card.visits,
      offer: card.offer_text ? { text: card.offer_text, at: card.offer_at } : null,
      birthdayGift: birthdayGiftOf(card, localParts().ymd),
      giftCups: giftCupsOf(card),
      referralEnabled: Boolean(s.referral_enabled), createdAt: card.created_at,
      nameRequest: nameRequestView(pendingNameRequest(card.id)), feedback: cardFeedback(card.id), history,
      occupation: card.occupation || null, instagram: card.instagram || null, profileMissing: profileMissing(card),
      isStaff: Boolean(card.is_staff), staffCup: staffCupState(card, s), surveyDue: surveyDue(card, s),
      league: lg, startStamp: race.startOf(card.id),
      kitchen: play, shilla: friends, look: play.look || kitchen.lookOf(card, s), talk: kitchen.talk(card, s, play, friends),
    };
  }

  function staffCard(card) {
    const s = settings();
    const status = statusOf(card);
    const t = tierBlock(card, s);
    return {
      code: card.code, name: card.name, gender: card.gender, phone: prettyPhone(card.phone), avatar: avatarOf(card),
      stamps: card.stamps, rewards: card.rewards, perReward: perOf(s), rewardName: rewardName(s, card.gender),
      tier: { key: t.key, name: t.name, emoji: t.emoji, zh: t.zh, color: t.color, index: t.index, perks: t.perks, next: t.next, cupsLeft: t.cupsLeft },
      status: { key: status, ...STATUSES[status] },
      cardsDone: card.cards_done, totalStamps: card.total_stamps,
      points: s.points_enabled ? { points: card.points, per: Number(s.points_per_stamp) || 100, total: card.total_points } : null,
      pointPresets: s.points_enabled ? (s.points_presets || []) : [],
      review: s.points_enabled && Number(s.points_values?.review) > 0 ? { points: Number(s.points_values.review), done: pointsDone(card.id).has('review') } : null,
      waOptOut: Boolean(card.wa_opt_out),
      visits: card.visits,
      lastVisitAt: card.last_visit_at, lastStampAt: lastStamp(card.id),
      offer: card.offer_text ? { text: card.offer_text, at: card.offer_at } : null,
      birthdayToday: card.birthday === localParts().md, birthdayGift: birthdayGiftOf(card, localParts().ymd), giftCups: giftCupsOf(card),
      occupation: card.occupation || null, instagram: card.instagram || null, isStaff: Boolean(card.is_staff), staffCup: staffCupState(card, s),
      permsMissing: permsMissing(card, s), permsOff: permGaps(card, s).off, paused: Boolean(card.paused_at),
      prizes: race.activePrizes(card.id).map((p) => race.prizeView(p, card)), startStamp: race.startOf(card.id),
      orderRequired: s.require_order_no !== false, createdAt: card.created_at,
    };
  }

  // الشغل والانستا + الموظف + رضا الزبون (نفس src/loyalty.js)
  function profileMissing(card) {
    const m = [];
    if (!card.occupation) m.push('occupation');
    if (!card.birthday) m.push('birthday');
    return m;
  }
  function staffCupState(card, s2 = settings()) {
    if (!card.is_staff) return null;
    const perDay = Math.max(1, Number(s2.staff_cup_per_day) || 1);
    const discount = Math.min(100, Math.max(1, Number(s2.staff_cup_discount) || 50));
    const today = localParts().ymd;
    const usedToday = state.events.filter((e) => e.card_id === card.id && e.type === 'staff_cup' && localParts(new Date(e.at)).ymd === today).length;
    return { discount, perDay, usedToday, available: usedToday < perDay };
  }
  // S.preview: يوم وهمي من أدوات التجربة (جمعة، رمضان، عيد)
  function seasonOf(card, s = settings()) { const ymd = localParts().ymd; return S.preview && !card.greet_off ? O.previewSeason(S.preview, card, s, ymd)?.season || null : O.seasonFor(card, s, ymd); }
  function surveyDue(card, s2 = settings()) {
    if (s2.survey_enabled === false) return false;
    if (card.total_stamps < 3 && card.visits < 2) return false;
    const every = Math.max(7, Number(s2.survey_every_days) || 30);
    return !card.survey_at || Date.parse(card.survey_at) < Date.now() - every * 86400000;
  }

  // ---------- آراء وطلبات الزبائن (نفس src/loyalty.js) ----------
  const FEEDBACK_KINDS = ['opinion', 'request'];
  const FEEDBACK_AUDIENCES = ['all', 'owner'];
  function cleanMultiline(s, max) {
    if (s == null) return null;
    const t = String(s).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
      .split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return t ? t.slice(0, max) : null;
  }
  const feedbackView = (r) => ({ id: r.id, kind: r.kind, audience: r.audience, body: r.body, status: r.status, reply: r.reply || null, at: r.at, doneAt: r.done_at || null });
  const cardFeedback = (cardId, limit = 5) => S.feedback.filter((f) => f.card_id === cardId).sort((a, b) => b.id - a.id).slice(0, limit).map(feedbackView);
  function sendFeedback(card, { kind, audience, body } = {}) {
    const err = (code, msg, status) => customerError(card.gender, code, msg, status);
    if (!FEEDBACK_KINDS.includes(kind)) throw err('bad_kind', '[اختار|اختاري] رأي لو طلب');
    if (!FEEDBACK_AUDIENCES.includes(audience)) throw err('bad_audience', '[اختار|اختاري] لمنو توصل الرسالة');
    const text = cleanMultiline(body, 500);
    if (!text || text.length < 3) throw err('bad_body', '[اكتب|اكتبي] [رأيك|رأيچ] لو [طلبك|طلبچ] (3 أحرف على الأقل)');
    const today = S.feedback.filter((f) => f.card_id === card.id && f.at >= daysAgoIso(1)).length;
    if (today >= 5) throw err('too_many_feedback', '[دزيت|دزيتي] رسائل هواية اليوم. [جرّب|جرّبي] باچر، لو [كلّم|كلّمي] الكاشير بالمحل', 429);
    S.feedback.push({ id: (S.feedback.at(-1)?.id || 0) + 1, card_id: card.id, kind, audience, body: text, status: 'new', reply: null, done_by: null, at: nowIso(), done_at: null });
    return card;
  }
  function feedbackList({ role = 'cashier', status = 'new' } = {}) {
    return S.feedback.filter((f) => (status === 'all' || f.status === status) && (role === 'owner' || f.audience === 'all'))
      .sort((a, b) => b.id - a.id).slice(0, 100).map((f) => {
        const c = S.cards.find((x) => x.id === f.card_id);
        return c ? { ...feedbackView(f), doneBy: f.done_by || null, code: c.code, name: c.name, gender: c.gender, phone: prettyPhone(c.phone), avatar: avatarOf(c) } : null;
      }).filter(Boolean);
  }
  const feedbackCount = (role = 'cashier') => S.feedback.filter((f) => f.status === 'new' && (role === 'owner' || f.audience === 'all')).length;
  function closeFeedback(id, { role = 'cashier', reply } = {}) {
    const r = S.feedback.find((x) => x.id === Number(id));
    if (!r) throw new LoyaltyError('not_found', 'الرسالة مو موجودة', 404);
    if (role !== 'owner' && r.audience !== 'all') throw new LoyaltyError('forbidden', 'هذي الرسالة لصاحب المحل بس', 403);
    const text = role === 'owner' ? cleanText(reply, 300) : null;
    if (r.status === 'done' && !text) throw new LoyaltyError('already_done', 'هذي الرسالة متعلّم عليها من قبل', 409);
    r.status = 'done'; r.done_by = role; r.done_at = nowIso(); if (text) r.reply = text;
    const card = S.cards.find((c) => c.id === r.card_id);
    if (card && text) {
      const f = card.gender === 'f';
      const what = r.kind === 'request' ? (f ? 'طلبچ' : 'طلبك') : (f ? 'رأيچ' : 'رأيك');
      sendToCard(card, 'feedback', `💬 رد CHA i ENJOY على ${what}: ${text}`, { setOffer: false });
    }
    return feedbackView(r);
  }

  // ---------- تصحيح الاسم (نفس src/loyalty.js): الزبون يطلب، وصاحب المحل يوافق أو يرفض ----------
  const pendingNameRequest = (cardId) => S.nameRequests.filter((r) => r.card_id === cardId && r.status === 'pending').pop() || null;
  const nameRequestView = (r) => (r ? { id: r.id, name: r.new_name, oldName: r.old_name, at: r.at } : null);
  function requestNameChange(card, name) {
    const err = (code, msg, status) => customerError(card.gender, code, msg, status);
    const n = cleanText(name, 40);
    if (!n || n.length < 2) throw err('bad_name', '[اكتب|اكتبي] الاسم الصحيح (حرفين على الأقل)');
    if (n === card.name) throw err('same_name', 'هذا نفس الاسم اللي على [كارتك|كارتچ] هسه');
    const pending = pendingNameRequest(card.id);
    const recent = S.nameRequests.filter((r) => r.card_id === card.id && r.at >= daysAgoIso(30)).length;
    if (!pending && recent >= 3) throw err('too_many_requests', '[طلبت|طلبتي] تصحيح الاسم أكثر من مرة هالشهر. [كلّم|كلّمي] الكاشير بالمحل', 429);
    if (pending) { pending.new_name = n; pending.at = nowIso(); }
    else S.nameRequests.push({ id: (S.nameRequests.at(-1)?.id || 0) + 1, card_id: card.id, old_name: card.name, new_name: n, status: 'pending', at: nowIso(), decided_at: null });
    return card;
  }
  function cancelNameRequest(card) {
    for (const r of S.nameRequests) if (r.card_id === card.id && r.status === 'pending') { r.status = 'cancelled'; r.decided_at = nowIso(); }
    return card;
  }
  const nameRequestsList = () => S.nameRequests.filter((r) => r.status === 'pending').map((r) => {
    const c = S.cards.find((x) => x.id === r.card_id);
    return c ? { id: r.id, oldName: r.old_name, newName: r.new_name, at: r.at, code: c.code, name: c.name, gender: c.gender, phone: prettyPhone(c.phone), avatar: avatarOf(c) } : null;
  }).filter(Boolean);
  function decideNameRequest(id, { approve } = {}) {
    const r = S.nameRequests.find((x) => x.id === Number(id));
    if (!r) throw new LoyaltyError('not_found', 'الطلب مو موجود', 404);
    if (r.status !== 'pending') throw new LoyaltyError('already_decided', 'هذا الطلب انحسم من قبل', 409);
    const card = S.cards.find((c) => c.id === r.card_id);
    if (!card) throw new LoyaltyError('not_found', 'الكارت مو موجود', 404);
    r.status = approve ? 'approved' : 'rejected'; r.decided_at = nowIso();
    const f = card.gender === 'f';
    if (approve) {
      card.name = r.new_name;
      logEvent(card.id, 'name', 1, 'owner');
      sendToCard(card, 'name', `✅ ${f ? 'تصحّح اسمچ' : 'تصحّح اسمك'} على الكارت وصار «${r.new_name}». شكراً ${f ? 'إلچ' : 'إلك'} 💛`, { setOffer: false });
    } else {
      sendToCard(card, 'name', f
        ? `ما انقبل تغيير الاسم إلى «${r.new_name}». إذا اسمچ على الكارت بيه غلط، كلّمي الكاشير بالمحل ويساعدچ 💛`
        : `ما انقبل تغيير الاسم إلى «${r.new_name}». إذا اسمك على الكارت بيه غلط، كلّم الكاشير بالمحل ويساعدك 💛`, { setOffer: false });
    }
    return { card, approved: Boolean(approve) };
  }

  // ---------- التسجيل والملف ----------
  function validateJoin({ name, phone, gender, consent } = {}) {
    const g = cleanGender(gender);
    const err = (code, msg, status) => customerError(g, code, msg, status);
    const n = cleanText(name, 40);
    if (!n || n.length < 2) throw err('bad_name', '[اكتب اسمك|اكتبي اسمچ] حتى نعرف [نخاطبك|نخاطبچ]');
    const p = normalizePhone(phone);
    if (!p) throw err('bad_phone', 'رقم الواتساب مو صحيح. [اكتبه|اكتبيه] هيج: 07xx xxx xxxx');
    if (!g) throw err('bad_gender', 'گلّنا شلون نخاطبك: ولد لو بنت؟');
    if (!consent) throw err('no_consent', 'لازم [توافق|توافقين] على حفظ [رقمك|رقمچ] حتى [نراسلك|نراسلچ]');
    if (byPhone(p)) throw err('phone_taken', 'هذا الرقم عنده كارت من قبل. [اطلب|اطلبي] من الكاشير [يرسلك|يرسلچ] رابط [كارتك|كارتچ] على الواتساب 💬', 409);
    return { name: n, phone: p, gender: g };
  }

  function checkPhoto(dataUrl, gender) {
    if (typeof dataUrl !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(dataUrl)) {
      throw customerError(gender, 'bad_photo', 'الصورة مو واضحة. [جرّب|جرّبي] صورة ثانية 📷');
    }
    if (dataUrl.length > 2_400_000) throw customerError(gender, 'too_big', 'الصورة كبيرة، نحتاج صورة أصغر 📷', 413);
  }
  function savePhoto(card, dataUrl) {
    checkPhoto(dataUrl, card.gender);
    card.photo_data = dataUrl; card.photo_v = Date.now(); card.styled_data = null; card.styled_v = 0; card.avatar = 'photo';
    return card;
  }
  function deletePhotos(card) {
    card.photo_data = null; card.styled_data = null; card.photo_v = 0; card.styled_v = 0;
    card.avatar = `char:${defaultChar(card.gender)}`;
    return card;
  }

  function createCard({ name, birthday, phone, gender, avatar, ref, consent, photo, occupation, instagram } = {}) {
    const v = validateJoin({ name, phone, gender, consent });
    if (photo) checkPhoto(photo, v.gender);
    const referrer = ref ? byCode(ref) : null;
    const card = {
      id: crypto.randomUUID(), code: newCode(), token: randomString(24, TOKEN_ALPHABET),
      name: v.name, birthday: normalizeBirthday(birthday), birth_year: normalizeBirthday(birthday) ? birthYearOf(birthday) : null, phone: v.phone, gender: v.gender,
      avatar: cleanAvatar(avatar) || `char:${defaultChar(v.gender)}`, photo_v: 0, styled_v: 0,
      points: 0, total_points: 0, notify_ok: null, location_ok: null, review_at: null, wa_opt_out: 0, greet_off: 0, wa_count: 0, wa_last_at: null,
      stamps: 0, rewards: 0, total_stamps: 0, total_redeemed: 0, visits: 0, cards_done: 0, last_visit_at: null,
      offer_text: null, offer_at: null, notice_text: null, notice_at: null,
      referred_by: referrer?.id || null, referral_paid: 0, wallet: false, push: false, consent_at: nowIso(), created_at: nowIso(),
      occupation: occupation ? String(occupation).slice(0, 20) : null, instagram: instagram ? String(instagram).replace(/^@/, '').slice(0, 40) : null,
    };
    S.cards.push(card);
    logEvent(card.id, 'join', 1);
    const s = settings();
    if (s.points_enabled) {
      joinGift(card, s);
      if (card.birthday) awardOnce(card, 'birthday', s);
    }
    if (photo) savePhoto(card, photo);
    return card;
  }

  function setAvatarChoice(card, avatar) {
    let value = cleanAvatar(avatar);
    if (avatar === 'photo' && card.photo_v) value = 'photo';
    if (avatar === 'styled' && card.styled_v) value = 'styled';
    if (!value) throw customerError(card.gender, 'bad_avatar', '[اختار|اختاري] شخصية أو صورة');
    card.avatar = value;
  }

  function updateProfile(card, { name, birthday, phone, gender, avatar } = {}) {
    if (name !== undefined) {
      const n = cleanText(name, 40);
      if (!n || n.length < 2) throw new LoyaltyError('bad_name', 'الاسم قصير');
      card.name = n;
    }
    if (phone !== undefined) {
      const p = normalizePhone(phone);
      if (!p) throw new LoyaltyError('bad_phone', 'رقم الواتساب مو صحيح');
      if (S.cards.some((c) => c.phone === p && c.id !== card.id)) throw new LoyaltyError('phone_taken', 'هذا الرقم مسجّل على كارت ثاني', 409);
      card.phone = p;
    }
    if (gender !== undefined) {
      const g = cleanGender(gender);
      if (!g) throw new LoyaltyError('bad_gender', 'گلّنا شلون نخاطبك: ولد لو بنت؟');
      card.gender = g;
    }
    if (avatar !== undefined) setAvatarChoice(card, avatar);
    if (birthday !== undefined) {
      if (card.birthday) throw new LoyaltyError('birthday_locked', 'تاريخ الميلاد محفوظ وما يتغير من هنا. إذا بيه غلط، الكاشير يگدر يصلحه.');
      const b = normalizeBirthday(birthday);
      if (!b) throw new LoyaltyError('bad_birthday', 'تاريخ الميلاد مو صحيح');
      card.birthday = b; card.birth_year = birthYearOf(birthday);
      if (settings().points_enabled) awardOnce(card, 'birthday');
    }
    return card;
  }

  // ---------- الرسائل ----------
  function waWanted(kind, s = settings(), { broadcast = false } = {}) {
    if (!s.wa_enabled) return false;
    if (kind === 'broadcast') return broadcast;
    if (kind === 'welcome') return Boolean(s.wa_welcome);
    if (WA_AUTO.has(kind)) return Boolean(s.wa_auto);
    if (WA_MILESTONE.has(kind)) return Boolean(s.wa_milestones);
    return false;
  }

  // يرسل رسالة واتساب (بالتجربة: تنحفظ بالسجل بس) ويا صورة بطاقته. يرجع { status, reason? }
  function sendWhatsApp(card, { kind = 'broadcast', body, force = false } = {}) {
    const s = settings();
    if (!s.wa_enabled && !force) return { status: 'skipped', reason: 'off' };
    if (!card.phone) return { status: 'skipped', reason: 'no_phone' };
    if (card.wa_opt_out) return { status: 'skipped', reason: 'opt_out' };
    const minDays = Math.max(0, Number(s.wa_min_days) || 0);
    if (!force && WA_MARKETING.has(kind) && minDays && card.wa_last_at && Date.now() - Date.parse(card.wa_last_at) < minDays * DAY) {
      S.waMessages.push({ id: S.seq.wa++, card_id: card.id, kind, body, variant: 0, mode: null, status: 'skipped', error: 'too_soon', at: nowIso() });
      return { status: 'skipped', reason: 'too_soon' };
    }
    const variant = (card.wa_count || 0) % VARIANTS.length;
    S.waMessages.push({ id: S.seq.wa++, card_id: card.id, kind, body, variant, mode: 'template', status: 'delivered', error: null, at: nowIso() });
    card.wa_count = (card.wa_count || 0) + 1;
    if (WA_MARKETING.has(kind)) card.wa_last_at = nowIso();
    onWhatsApp({ token: card.token, body, kind });
    return { status: 'sent', variant, mode: 'template' };
  }
  const reached = (r) => Boolean(r && (r.web || r.apple || r.google || r.whatsapp === 'sent'));

  function sendToCard(card, kind, body, { setOffer = true, messageId = null, notify = true, whatsapp } = {}) {
    let mid = messageId;
    if (!mid) mid = addMessage({ kind, body, audience: 1 }).id;
    const now = nowIso();
    if (setOffer) { card.offer_text = body; card.offer_at = now; }
    if (notify) { card.notice_text = body; card.notice_at = now; }
    S.cardMessages.push({ card_id: card.id, message_id: mid, kind, at: now });
    if (notify) { const look = dressPush(kind, card); onNotify({ token: card.token, title: look.title || settings().program_name, body, kind, host: look.host || null }); }
    const result = { web: Boolean(card.push || card.notify_ok), apple: Boolean(card.wallet), google: false };
    const wantWa = whatsapp === undefined ? waWanted(kind) : Boolean(whatsapp);
    result.whatsapp = wantWa ? sendWhatsApp(card, { kind, body }).status : null;
    if (!messageId && reached(result)) { const m = S.messages.find((x) => x.id === mid); if (m) m.delivered = 1; }
    return result;
  }

  // ---------- الأختام والرتب ----------
  function applyStamps(card, count, type, staff) {
    const s = settings(); const per = perOf(s);
    let stamps = card.stamps + count; let earned = 0;
    while (stamps >= per) { stamps -= per; earned++; }
    const before = tierInfo(card.cards_done, 0, per, s, card.gender);
    const after = tierInfo(card.cards_done + earned, 0, per, s, card.gender);
    card.stamps = stamps; card.rewards += earned; card.total_stamps += count; card.cards_done += earned;
    logEvent(card.id, type, count, staff);
    if (earned) logEvent(card.id, 'reward', earned, staff);
    let rankUp = null;
    if (after.index > before.index) {
      card.tier = after.key; card.tier_at = nowIso();
      logEvent(card.id, 'rankup', after.index, staff);
      rankUp = after;
      if (s.rankup_gift && after.index >= 2) {
        const until = addGiftCup(card, 'rankup');
        logEvent(card.id, 'bonus', 1, 'rankup'); rankUp = { ...after, gift: true, giftUntil: until };
      }
    }
    return { earned, rankUp };
  }

  // الكارت الموقوف من المالك: ما ينضاف عليه ولا ينصرف منه شي
  const mustBeOpen = (card) => { if (card.paused_at) throw new LoyaltyError('paused', PAUSED_CASHIER, 423); };
  function addStamps(card, { count = 1, staff = null, force = false, drink = null } = {}) {
    const n = Math.trunc(Number(count));
    if (!(n >= 1 && n <= 10)) throw new LoyaltyError('bad_count', 'عدد الأختام لازم يكون من 1 إلى 10');
    mustBeOpen(card); mustBeAwake(card, 'وبعدها ينحط الختم');
    const last = lastStamp(card.id);
    if (last && !force) {
      const secs = Math.round((Date.now() - Date.parse(last)) / 1000);
      if (secs < RECENT_STAMP_SECONDS) throw new LoyaltyError('recent_stamp', `انضاف ختم لهذا الكارت قبل ${secs} ثانية. متأكد تريد تضيف مرة ثانية؟`, 409, { seconds: secs });
    }
    const firstEver = card.total_stamps === 0; const place = race.mark(card.id);
    let { earned, rankUp } = applyStamps(card, n, 'stamp', staff);
    card.visits += 1; card.last_visit_at = nowIso();
    const s = settings();
    const started = race.takeStart(card.id, n);
    if (started) { const r = applyStamps(card, 1, 'bonus', 'start'); earned += r.earned; rankUp = rankUp || r.rankUp; }
    // نقاط الزيارة: ساعات الهدوء، والحماس (عدة زيارات بأسبوع)
    const visitPoints = s.points_enabled ? visitBonuses(card, s) : [];
    for (const vp of visitPoints) {
      const r = addPointsRaw(card, vp.points, vp.reason, staff, s);
      if (r.earned) earned += r.earned;
      if (r.rankUp && !rankUp) rankUp = r.rankUp;
    }
    const played = s.points_enabled ? kitchen.takePending(card.id) : 0;
    if (played) {
      const r = addPointsRaw(card, played, 'play', staff, s);
      visitPoints.push({ reason: 'play', points: played });
      if (r.earned) earned += r.earned;
      if (r.rankUp && !rankUp) rankUp = r.rankUp;
    }
    if (s.points_enabled) {
      for (const [reason, points] of [['shilla_meet', shilla.onStamp(card.id)], ['shilla_cup', shilla.takePending(card.id)], ['league', race.takePoints(card.id)]]) {
        if (!points) continue;
        const r = addPointsRaw(card, points, reason, staff, s);
        visitPoints.push({ reason, points });
        if (r.earned) earned += r.earned;
        if (r.rankUp && !rankUp) rankUp = r.rankUp;
      }
    }
    const sticker = drink ? kitchen.giveSticker(card.id, drink) : null; const moved = race.onStars(card.id, place);
    const body = stampMessage({
      name: card.name, gender: card.gender, left: perOf(s) - card.stamps, reward: rewardName(s, card.gender),
      earned, rankUp, rankGift: Boolean(rankUp?.gift), giftUntil: rankUp?.giftUntil, id: card.id, turn: card.visits,
    }) + pointsSuffix(card, visitPoints, s) + (sticker?.fresh ? ` · ملصق جديد ${card.gender === 'f' ? 'بألبومچ' : 'بألبومك'}: ${sticker.name} 🧋` : '') + (started ? ' · 🌱 ختم البداية: ختم ثاني هدية' : '') + (moved?.line && !rankUp && !earned ? ` · ${moved.line}` : '');
    sendToCard(card, rankUp ? 'rankup' : earned ? 'reward' : 'stamp', body, { setOffer: false });
    let referral = null;
    if (firstEver && card.referred_by && !card.referral_paid && s.referral_enabled) {
      card.referral_paid = 1;
      const r = byId(card.referred_by);
      if (r) {
        const r1 = applyStamps(r, 1, 'bonus', 'referral');
        const rf = r.gender === 'f';
        const fr = `${card.gender === 'f' ? 'صديقت' : 'صديق'}${rf ? 'چ' : 'ك'}`;
        const who = card.name ? `${fr} ${firstName(card.name)}` : fr;
        const visited = card.gender === 'f' ? 'زارتنا' : 'زارنا';
        const rBody = r1.rankUp
          ? stampMessage({ name: r.name, gender: r.gender, reward: rewardName(s, r.gender), rankUp: r1.rankUp, rankGift: Boolean(r1.rankUp.gift), giftUntil: r1.rankUp.giftUntil, id: r.id, turn: r.visits })
          : r1.earned
            ? `${who} ${visited} لأول مرة 💛 وصار ${rf ? 'عندچ' : 'عندك'} ${rewardName(s, r.gender)}!`
            : `${who} ${visited} لأول مرة 💛 ${referralLine(r, sentCount(r, 'referral'))}`;
        sendToCard(r, 'referral', rBody, { setOffer: false });
        referral = { referrerCode: r.code };
      }
    }
    return { card, earned, rankUp, referral, points: visitPoints, sticker };
  }

  // ---------- النقاط ----------
  // كل points_per_stamp نقطة = ختم هدية
  function addPointsRaw(card, amount, reason, staff, s = settings()) {
    const n = Math.trunc(Number(amount));
    if (!(n > 0)) return { stamps: 0, earned: 0, rankUp: null };
    const per = Math.max(10, Number(s.points_per_stamp) || 100);
    let pts = (card.points || 0) + n; let bonus = 0;
    while (pts >= per) { pts -= per; bonus++; }
    card.points = pts; card.total_points = (card.total_points || 0) + n;
    logEvent(card.id, 'points', n, reason);
    let earned = 0; let rankUp = null;
    if (bonus) { const r = applyStamps(card, bonus, 'bonus', 'points'); earned = r.earned; rankUp = r.rankUp; }
    return { stamps: bonus, earned, rankUp };
  }
  function awardOnce(card, key, s = settings()) {
    const value = Number(s.points_values?.[key]) || 0;
    if (!s.points_enabled || value <= 0 || pointsDone(card.id).has(key)) return null;
    return { key, points: value, ...addPointsRaw(card, value, key, null, s) };
  }
  const permsMissing = (card, s) => permGaps(card, s).missing;
  function mustBeAwake(card, then) { const { off } = permGaps(card, settings()); if (off.length) throw new LoyaltyError('card_asleep', sleepCashier(card.gender, off, then), 409, { missing: off }); }
  function permissionOff(card, kind) { const col = { notify: 'notify', location: 'location' }[kind]; if (!col) throw new LoyaltyError('bad_perm', 'إذن مو معروف'); if (String(card[`${col}_ok`] || '').startsWith('na:')) return card; if (card[`${col}_ok`] && !card[`${col}_off`]) card[`${col}_off`] = nowIso(); return card; }
  // هدية الانضمام: لما يكتمل التسجيل فعلاً
  const joinGift = (card, s = settings()) => (permsMissing(card, s).length ? null : awardOnce(card, 'welcome', s));
  function finishJoin(card) { const gift = joinGift(card); if (gift) announcePoints(card, { ...gift, reason: 'welcome' }); return gift; }
  function visitBonuses(card, s) {
    const out = []; const vals = s.points_values || {};
    const hour = localParts().hour; const from = Number(s.quiet_from); const to = Number(s.quiet_to);
    if (Number(vals.quiet) > 0 && Number.isFinite(from) && Number.isFinite(to) && from !== to
      && (from < to ? hour >= from && hour < to : hour >= from || hour < to)) out.push({ reason: 'quiet', points: Number(vals.quiet) });
    const need = Math.max(2, Number(s.streak_visits) || 3); const since = daysAgoIso(Math.max(1, Number(s.streak_days) || 7));
    if (Number(vals.streak) > 0) {
      const visits = eventsOf(card.id, ['stamp']).filter((e) => e.at >= since).length;
      const already = eventsOf(card.id, ['points']).some((e) => e.staff === 'streak' && e.at >= since);
      if (visits >= need && !already) out.push({ reason: 'streak', points: Number(vals.streak) });
    }
    return out;
  }
  function pointsSuffix(card, visitPoints, s) {
    if (!visitPoints.length) return '';
    const f = card.gender === 'f';
    const sum = visitPoints.reduce((a, v) => a + v.points, 0);
    const why = visitPoints.map((v) => (v.reason === 'quiet' ? '🌙 زيارة الهدوء' : VISIT_WHY[v.reason] || '🔥 الحماس')).join(' و');
    return ` · ${why}: +${pointsN(sum)} ⭐ (${f ? 'عندچ' : 'عندك'} ${card.points} من ${Number(s.points_per_stamp) || 100})`;
  }
  // نفس src/loyalty.js: نقاط الهدية توصل إشعار دائماً ويا السبب
  function announcePoints(card, { points, reason, stamps, earned, rankUp, gift = false, why = '' }, s = settings()) {
    const f = card.gender === 'f';
    const per = Number(s.points_per_stamp) || 100;
    const label = POINT_REASON[reason] || reason;
    const name = firstName(card.name);
    const giftHead = `${name ? `${name}، ` : ''}${f ? 'انضافتلچ' : 'انضافتلك'} +${pointsN(points)} ⭐${why ? ` · السبب: ${why}` : ' هدية من CHA i ENJOY 🎁'}`;
    let body;
    if (rankUp) {
      const msg = stampMessage({ name: card.name, gender: card.gender, reward: rewardName(s, card.gender), rankUp, rankGift: Boolean(rankUp.gift), giftUntil: rankUp.giftUntil, id: card.id, turn: card.visits });
      body = gift ? `${giftHead}. ${msg}` : msg;
    } else if (earned) {
      const msg = `النقاط عبّت الكوب وكمّل ${f ? 'كارتچ' : 'كارتك'}! ${f ? 'صار عندچ' : 'صار عندك'} ${rewardName(s, card.gender)} 🎁`;
      body = gift ? `${giftHead}. ${msg}` : `⭐ ${msg}`;
    } else if (stamps) {
      const msg = `انضاف ${f ? 'إلچ' : 'إلك'} ختم هدية ✨ باقي ${stampsWord(perOf(s) - card.stamps)} على الكوب المجاني`;
      body = gift ? `${giftHead}، وتعبى الكوب! ${msg}` : `⭐ ${label}: +${pointsN(points)}، وتعبى الكوب! ${msg}`;
    } else if (gift) body = `${giftHead}. ${f ? 'صار عندچ' : 'صار عندك'} ${card.points} من ${per}، ولما ${f ? 'تكملين' : 'تكمل'} ${per} ينضاف ختم هدية ☕`;
    else body = `⭐ ${label}: +${pointsN(points)}. ${f ? 'عندچ' : 'عندك'} ${card.points} من ${per}، ولما يتعبى الكوب ينضاف ختم هدية`;
    sendToCard(card, earned || rankUp ? (rankUp ? 'rankup' : 'reward') : 'points', body, { setOffer: false, notify: Boolean(gift || stamps || earned || rankUp) });
    return body;
  }
  function welcomeText(card, s = settings()) {
    const f = card.gender === 'f';
    const welcomePts = Number(s.points_values?.welcome) || 0;
    const gift = !s.points_enabled || welcomePts <= 0 ? ''
      : pointsDone(card.id).has('welcome') ? ` وهدية الانضمام ${pointsN(welcomePts)} ⭐ صارت ${f ? 'بكارتچ' : 'بكارتك'}.`
        : ` وهدية الانضمام ${pointsN(welcomePts)} ⭐ تنضاف أول ما ${f ? 'تفعّلين' : 'تفعّل'} الإشعارات والموقع.`;
    return renderText(String(s.welcome_text || DEFAULT_WELCOME).replace(/\{gift\}/g, gift), textContext(card, s));
  }
  const sendWelcome = (card) => sendToCard(card, 'welcome', welcomeText(card), { setOffer: false, notify: false });
  function grantPermission(card, kind) {
    if (kind === 'notify_na') { if (!card.notify_ok) card.notify_ok = `na:${nowIso()}`; return { card, award: null, welcome: finishJoin(card) }; }
    const col = { notify: 'notify_ok', location: 'location_ok' }[kind];
    if (!col) throw new LoyaltyError('bad_perm', 'إذن مو معروف');
    if (!card[col]) card[col] = nowIso();
    card[`${kind}_off`] = null; // رجع شغّلها: الكارت يصحى
    const award = awardOnce(card, kind);
    if (award) announcePoints(card, { ...award, reason: kind });
    return { card, award, welcome: finishJoin(card) };
  }
  function markReviewClick(card) {
    if (!card.review_at) card.review_at = nowIso();
    logEvent(card.id, 'review_click', 1);
    return card;
  }
  function claimReview(card, googleName) {
    const s = settings();
    if (!s.points_enabled || !(Number(s.points_values?.review) > 0)) throw new LoyaltyError('review_off', 'نقاط التقييم مطفية حالياً');
    if (!card.review_at) throw customerError(card.gender, 'review_first', '[افتح|افتحي] صفحة المحل على Google و[اكتب|اكتبي] [تقييمك|تقييمچ] أول');
    const { off } = permGaps(card, s); if (off.length) throw new LoyaltyError('card_asleep', sleepCopy(card.gender, off).safe, 409, { missing: off });
    if (pointsDone(card.id).has('review')) throw customerError(card.gender, 'review_done', '[أخذت|أخذتي] نقاط التقييم من قبل 💛', 409);
    if (S.reviewClaims.some((r) => r.card_id === card.id && r.status === 'removed')) throw customerError(card.gender, 'review_ask_staff', 'هالمرة [ورّي تقييمك|ورّي تقييمچ] للكاشير، وهو يضيف النقاط', 409);
    const name = cleanText(googleName, 60);
    if (!name || name.length < 2) throw customerError(card.gender, 'bad_google_name', '[اكتب اسمك|اكتبي اسمچ] مثل ما يطلع على Google، حتى نلگى التقييم');
    S.reviewClaims.push({ id: (S.reviewClaims.at(-1)?.id || 0) + 1, card_id: card.id, google_name: name, status: 'new', at: nowIso() });
    const award = awardOnce(card, 'review', s);
    announcePoints(card, { ...award, reason: 'review', gift: true, why: POINT_REASON.review }, s);
    return award;
  }
  const reviewClaims = () => S.reviewClaims.filter((r) => r.status === 'new').sort((a, b) => b.id - a.id).map((r) => { const c = S.cards.find((x) => x.id === r.card_id); return c && { id: r.id, googleName: r.google_name, at: r.at, code: c.code, name: c.name, gender: c.gender }; }).filter(Boolean);
  function decideReviewClaim(id, found) {
    const r = S.reviewClaims.find((x) => x.id === Number(id) && x.status === 'new');
    if (!r) throw new LoyaltyError('no_claim', 'هذا التقييم انراجع من قبل', 404);
    r.status = found ? 'ok' : 'removed'; if (found) return 0;
    const card = S.cards.find((x) => x.id === r.card_id);
    const ev = S.events.find((e) => e.card_id === card.id && e.type === 'points' && e.staff === 'review'); const n = ev?.amount || 0;
    if (ev) { ev.staff = 'review_old'; card.points = Math.max(0, card.points - n); card.total_points = Math.max(0, card.total_points - n); logEvent(card.id, 'points', -n, 'review_void'); }
    const f = card.gender === 'f';
    sendToCard(card, 'points', `ما لگينا ${f ? 'تقييمچ' : 'تقييمك'} على Google، فانسحبت ${pointsN(n)}. إذا منشور، ${f ? 'ورّيه للكاشير وترجع إلچ' : 'ورّيه للكاشير وترجع إلك'} 💛`, { setOffer: false });
    return n;
  }
  function reviewPoints(card) {
    mustBeOpen(card); mustBeAwake(card, 'وبعدها تنضاف النقاط');
    const s = settings();
    if (!s.points_enabled) throw new LoyaltyError('points_off', 'النقاط مطفية من الإعدادات');
    if (!(Number(s.points_values?.review) > 0)) throw new LoyaltyError('review_off', 'نقاط التقييم مطفية من الإعدادات');
    markReviewClick(card); for (const r of S.reviewClaims) if (r.card_id === card.id) r.status = 'ok';
    const award = awardOnce(card, 'review', s);
    if (!award) throw new LoyaltyError('review_done', card.gender === 'f' ? 'أخذت نقاط التقييم من قبل' : 'أخذ نقاط التقييم من قبل', 409);
    announcePoints(card, { ...award, reason: 'review', gift: true, why: POINT_REASON.review }, s);
    return { card, award };
  }
  function giftPoints(card, { points, reason = '', staff = null } = {}) {
    mustBeOpen(card); mustBeAwake(card, 'وبعدها تنضاف النقاط');
    const n = Math.trunc(Number(points));
    if (!(n >= 1 && n <= 1000)) throw new LoyaltyError('bad_points', 'عدد النقاط لازم يكون من 1 إلى 1000');
    const s = settings();
    if (!s.points_enabled) throw new LoyaltyError('points_off', 'النقاط مطفية من الإعدادات');
    const why = cleanText(reason, 60);
    const r = addPointsRaw(card, n, why || '🎁 هدية من CHA i ENJOY', staff || 'gift', s);
    const body = announcePoints(card, { points: n, reason: why, ...r, gift: true, why }, s);
    return { card, ...r, body };
  }

  function redeem(card, { staff = null } = {}) {
    mustBeOpen(card); mustBeAwake(card, 'وبعدها ينصرف الكوب المجاني');
    expireGiftCups({ cardId: card.id });
    if (card.rewards < 1) throw new LoyaltyError('no_reward', 'ما عنده كوب مجاني حالياً');
    const today = localParts().ymd;
    // كوب الهدية اللي ينتهي أول ينصرف أول، وبعدين كوب الأختام (اللي ما إله مدة)
    const gift = activeGiftCups(card.id, today)[0] || null;
    const giftCup = gift ? giftCupView(gift, today, card.gender) : null; // قبل ما يتعلّم مصروف
    if (gift) gift.used_at = nowIso();
    card.rewards -= 1; card.total_redeemed += 1;
    logEvent(card.id, 'redeem', 1, staff);
    const body = redeemLine(card, card.total_redeemed);
    sendToCard(card, 'redeem', body, { setOffer: false, notify: false });
    return { card, giftCup };
  }

  // ---------- أكواب الهدية (إلها مدة يحددها صاحب المحل) ----------
  const activeGiftCups = (cardId, today = localParts().ymd) => S.giftCups
    .filter((g) => g.card_id === cardId && !g.used_at && !g.expired_at && g.until >= today)
    .sort((a, b) => a.until.localeCompare(b.until) || a.id - b.id);
  function addGiftCup(card, source, today = localParts().ymd) {
    const src = giftSource(source);
    const until = ymdPlus(today, giftCupDays(settings(), src) - 1);
    S.giftCups.push({ id: S.seq.gift++, card_id: card.id, source: src, until, created_at: nowIso(), used_at: null, expired_at: null, reminded_at: null });
    card.rewards += 1;
    return until;
  }
  const giftCupsOf = (card, today = localParts().ymd) => activeGiftCups(card.id, today).map((g) => giftCupView(g, today, card.gender)).filter(Boolean);
  function expireGiftCups({ cardId = null, today = localParts().ymd } = {}) {
    const changed = new Set();
    for (const g of S.giftCups) {
      if (g.used_at || g.expired_at || g.until >= today || (cardId && g.card_id !== cardId)) continue;
      g.expired_at = nowIso();
      const c = byId(g.card_id);
      if (c) c.rewards = Math.max(c.rewards - 1, 0);
      logEvent(g.card_id, 'gift_expired', 1, null);
      changed.add(g.card_id);
    }
    return [...changed];
  }

  // الكاشير ينطي هدية الميلاد قبل ما تنتهي (مرة وحدة)
  function usePrize(card, prizeId, { staff = null } = {}) {
    mustBeOpen(card); mustBeAwake(card, 'وبعدها تنصرف الجائزة'); const x = race.handOver(card, prizeId, { staff }); logEvent(card.id, 'prize', 1, staff);
    sendToCard(card, 'redeem', genderize(`بالعافية 💛 [استمتع|استمتعي] بجائزة ${x.label}: ${x.text}`, card.gender), { setOffer: false, notify: false });
    return { card, prize: x };
  }
  function useBirthdayGift(card, { staff = null } = {}) {
    mustBeOpen(card); mustBeAwake(card, 'وبعدها تنصرف هدية الميلاد');
    const gift = birthdayGiftOf(card, localParts().ymd);
    if (!gift) throw new LoyaltyError('no_birthday_gift', 'ما عنده هدية ميلاد فعّالة (يمكن انستخدمت أو انتهى وقتها)');
    card.bday_gift_used_at = nowIso();
    logEvent(card.id, 'bday_used', 1, staff);
    const body = card.gender === 'f' ? `بالعافية 💛 استمتعي بهدية ميلادچ: ${gift.text} 🎂` : `بالعافية 💛 استمتع بهدية ميلادك: ${gift.text} 🎂`;
    sendToCard(card, 'redeem', body, { setOffer: false, notify: false });
    return { card, gift };
  }

  function giftReward(card, { staff = null, note = null, source = 'owner' } = {}) {
    const until = addGiftCup(card, source);
    logEvent(card.id, 'bonus', 1, staff || 'gift');
    const text = renderText(cleanText(note, 160) || '{name}، عائلة لولو [حاطتلك|حاطتلچ] {reward} هدية 🎁', textContext(card, settings()));
    sendToCard(card, 'gift', `${text} ${giftValidLine(until)}`, { setOffer: true });
    return { card, until };
  }

  // ---------- التصنيفات ----------
  function enrichedCards() {
    const s = settings(); const per = perOf(s); const since = daysAgoIso(30);
    const v30 = new Map();
    for (const e of S.events) if (e.type === 'stamp' && e.at >= since) v30.set(e.card_id, (v30.get(e.card_id) || 0) + 1);
    return S.cards.map((c) => ({
      card: c, visits30: v30.get(c.id) || 0,
      statusKey: activityStatus({ ...c, visits30: v30.get(c.id) || 0 }),
      tierKey: tierInfo(c.cards_done, c.stamps, per, s, c.gender).key,
      tierIndex: tierInfo(c.cards_done, c.stamps, per, s, c.gender).index,
      left: per - c.stamps,
    }));
  }
  function segmentRows(segment = 'all') {
    const seg = SEGMENTS[segment] ? segment : 'all';
    const rows = enrichedCards();
    const { month } = localParts(); const monthStart = monthStartIso();
    switch (seg) {
      case 'all': return rows;
      case 'near_reward': return rows.filter((r) => r.card.stamps > 0 && r.left <= 2);
      case 'rewards': return rows.filter((r) => r.card.rewards > 0);
      case 'birthday_month': return rows.filter((r) => r.card.birthday?.startsWith(`${month}-`));
      case 'month_visitors': return rows.filter((r) => r.card.last_visit_at && r.card.last_visit_at >= monthStart);
      case 'points_near': { const pp = Number(settings().points_per_stamp) || 100; return rows.filter((r) => (r.card.points || 0) >= pp * 0.7); }
      case 'no_notify': return rows.filter((r) => !r.card.notify_ok && !r.card.push);
      case 'asleep': return rows.filter((r) => permGaps(r.card, settings()).off.length);
      case 'no_review': return rows.filter((r) => !r.card.review_at && r.card.visits >= 1);
      case 'students': return rows.filter((r) => r.card.occupation === 'student');
      case 'staff': return rows.filter((r) => r.card.is_staff);
      default:
        if (seg.startsWith('tier:')) return rows.filter((r) => r.tierKey === seg.slice(5));
        return rows.filter((r) => r.statusKey === seg);
    }
  }
  const segmentCounts = () => Object.fromEntries(Object.keys(SEGMENTS).map((k) => [k, segmentRows(k).length]));

  const ofGender = (cards, gender) => (gender === 'f' || gender === 'm' ? cards.filter((c) => (gender === 'f' ? c.gender === 'f' : c.gender !== 'f')) : cards);
  function broadcast(text, segment = 'all', kind = 'broadcast', { whatsapp = false, gender = null } = {}) {
    const body = cleanText(text, IDEA_MAX);
    if (!body) throw new LoyaltyError('empty', 'اكتب نص العرض أول');
    const seg = SEGMENTS[segment] ? segment : 'all';
    const cards = ofGender(segmentRows(seg).map((r) => r.card), gender);
    const msg = addMessage({ kind, body, segment: seg, audience: cards.length });
    const s = settings();
    let delivered = 0; let waSent = 0;
    for (const c of cards) {
      const r = sendToCard(c, kind, renderText(body, textContext(c, s)), { setOffer: true, messageId: msg.id, whatsapp: whatsapp && waWanted(kind, s, { broadcast: true }) });
      if (reached(r)) delivered++;
      if (r.whatsapp === 'sent') waSent++;
    }
    msg.delivered = delivered;
    return { id: msg.id, audience: cards.length, delivered, whatsapp: waSent };
  }

  function whatsappList(segment = 'all', text = '', gender = null) {
    const s = settings(); const t = cleanText(text, 600) || '';
    const ok = new Set(ofGender(segmentRows(segment).map((r) => r.card), gender).map((c) => c.id));
    return segmentRows(segment).filter((r) => ok.has(r.card.id) && r.card.phone && !r.card.wa_opt_out).map(({ card: c, statusKey, tierKey }) => ({
      code: c.code, name: c.name, phone: prettyPhone(c.phone), status: statusKey, tier: tierKey,
      link: waLink(c.phone, t ? renderText(t, textContext(c, s)) : ''),
    }));
  }

  // ---------- واتساب المجموعات ----------
  const groupCards = (segment, gender) => ofGender(segmentRows(segment).map((r) => r.card), gender).filter((c) => c.phone && !c.wa_opt_out);
  const checkGroup = (segment, gender) => {
    if (!GROUP_SEGMENTS.includes(segment) || !['m', 'f'].includes(gender)) throw new LoyaltyError('bad_group', 'المجموعة مو معروفة');
  };
  function waGroups() {
    const per = perOf(settings());
    const last = {};
    for (const m of S.messages) if (m.kind === 'wa_group' && (!last[m.segment] || m.at > last[m.segment])) last[m.segment] = m.at;
    return GROUP_SEGMENTS.map((segment) => {
      const side = (g) => ({ gender: g, count: groupCards(segment, g).length, texts: groupTexts(segment, g, per), lastSent: last[`${segment}:${g}`] || null });
      return { segment, label: SEGMENTS[segment], total: segmentRows(segment).length, f: side('f'), m: side('m') };
    });
  }
  function groupContacts(segment, gender) {
    checkGroup(segment, gender);
    const list = groupCards(segment, gender);
    return {
      phones: list.map((c) => c.phone),
      vcf: list.map((c) => vcardEntry({ name: c.name ? cleanText(c.name, 60) : `زبون ${c.code}`, phone: c.phone, note: `CHA i ENJOY · ${SEGMENTS[segment]} · كود ${c.code}` })).join(''),
    };
  }
  function logGroupSend(segment, gender, text) {
    checkGroup(segment, gender);
    const body = cleanText(text, 400);
    if (!body) throw new LoyaltyError('empty', 'نص الرسالة فارغ');
    const n = groupCards(segment, gender).length;
    addMessage({ kind: 'wa_group', body, segment: `${segment}:${gender}`, audience: n });
    return { audience: n };
  }

  const linkOf = (card) => `${baseUrl}card.html?t=${card.token}`;
  const cardLinkMessage = (card) => linkWhatsApp(card, linkOf(card));

  // ---------- السحوبات ----------
  const drawWinner = (c) => ({ code: c.code, name: c.name, phone: prettyPhone(c.phone), link: c.phone ? waLink(c.phone) : null, avatar: avatarOf(c) });
  function runDraw({ segment = 'month_visitors', winners = 1, gift = false, title = '', note = '' } = {}) {
    const seg = SEGMENTS[segment] ? segment : 'month_visitors';
    const n = Math.trunc(Number(winners));
    if (!(n >= 1 && n <= 50)) throw new LoyaltyError('bad_winners', 'عدد الفائزين لازم يكون من 1 إلى 50');
    const pool = segmentRows(seg).map((r) => r.card);
    if (!pool.length) throw new LoyaltyError('empty_pool', 'ماكو زبائن بهذا التصنيف حالياً');
    const arr = pool.slice();
    for (let i = arr.length - 1; i > 0; i--) { const j = randomInt(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    const picked = arr.slice(0, Math.min(n, arr.length));
    const id = S.seq.draw++;
    S.draws.push({ id, title: cleanText(title, 80), segment: seg, pool: pool.length, winners: picked.map((c) => c.id), gift: gift ? 1 : 0, at: nowIso() });
    if (gift) {
      const msg = cleanText(note, 160) || '🎉 مبروك يا {name}! [فزت|فزتي] بسحب CHA i ENJOY، و{reward} صار بكارت[ك|چ]';
      for (const c of picked) giftReward(c, { staff: `draw:${id}`, note: msg, source: 'draw' });
    }
    return { id, pool: pool.length, winners: picked.map(drawWinner) };
  }
  const listDraws = (limit = 10) => S.draws.slice().sort((a, b) => b.id - a.id).slice(0, limit).map((d) => ({
    id: d.id, title: d.title, segment: d.segment, pool: d.pool, gift: Boolean(d.gift), at: d.at,
    winners: d.winners.map(byId).filter(Boolean).map(drawWinner),
  }));

  // ---------- الرسائل التلقائية ----------
  function sendMany(cards, kind, template, prepare, logBody) {
    if (!cards.length) return { audience: 0, delivered: 0 };
    const msg = addMessage({ kind, body: logBody || (typeof template === 'string' ? template : kind), segment: 'auto', audience: cards.length });
    const s = settings();
    let delivered = 0;
    for (const c of cards) {
      if (prepare) prepare(c);
      const text = O.quietRamadan(s, typeof template === 'function' ? template(c) : template);
      const r = sendToCard(c, kind, renderText(text, textContext(c, s)), { setOffer: true, messageId: msg.id });
      if (reached(r)) delivered++;
    }
    msg.delivered = delivered;
    return { audience: cards.length, delivered };
  }
  const giftOne = (c, why, today) => { addGiftCup(c, why, today); logEvent(c.id, 'bonus', 1, why); };
  // كم رسالة من هذا النوع وصلت الزبون (حتى تجيه الجملة اللي بعدها كل مرة)
  function sentCount(c, kind) { return S.cardMessages.filter((m) => m.card_id === c.id && m.kind === kind).length; }
  const sentSince = (c, kind, since) => S.cardMessages.some((m) => m.card_id === c.id && m.kind === kind && m.at >= since);

  // الجمعة ورمضان والمناسبات والامتحانات: نفس قرار السيرفر (planSeason)
  function runSeasonal(force) {
    const s = settings(); const plan = O.planSeason(s, { lp: localParts(), now: Date.now(), force }); const out = {}; Object.assign(s, plan.put);
    for (const x of plan.sends) {
      const cards = S.cards.filter(x.to); let delivered = 0; if (!cards.length) { out[x.name] = { audience: 0, delivered: 0 }; continue; }
      const msg = addMessage({ kind: x.kind, body: x.log, segment: 'auto', audience: cards.length });
      for (const c of cards) if (reached(sendToCard(c, x.kind, renderText(x.text(c, sentCount(c, x.kind)), textContext(c, s)), { setOffer: false, messageId: msg.id, whatsapp: false }))) delivered++;
      msg.delivered = delivered; out[x.name] = { ...(x.key ? { key: x.key } : {}), ...(x.step ? { step: x.step } : {}), audience: cards.length, delivered };
    }
    return out;
  }
  const seasons = () => O.seasonsAdmin(settings(), localParts().ymd);
  function seasonRoute(seg, M, body = {}) {
    const s = settings(); const ymd = localParts().ymd;
    try {
      if (seg.length === 2 && M === 'GET') return [200, seasons()];
      if (seg[2] === 'ramadan') { Object.assign(s, O.ramadanPatch(s, body, ymd)); return [200, seasons()]; }
      if (seg[2] === 'exam') { Object.assign(s, O.examPatch(s, body, ymd)); return [200, seasons()]; }
      if (seg[2] === 'occasion') { s.occasions = O.applyOccasion(s, seg[3], body, ymd); return [200, seasons()]; }
      if (seg[2] === 'own' && M === 'POST') {
        const id = `own${Date.now().toString(36)}`; s.occasions_own = O.addOwnOccasion(s, body, id);
        if (body.date || body.texts_m || body.texts_f) s.occasions = O.applyOccasion(s, id, { date: body.date || undefined, texts_m: body.texts_m, texts_f: body.texts_f }, ymd);
        return [200, { ...seasons(), added: id }];
      }
      if (seg[2] === 'own' && M === 'DELETE') { const { [seg[3]]: gone, ...rest } = s.occasions || {}; s.occasions = rest; s.occasions_own = (s.occasions_own || []).filter((x) => x.id !== seg[3]); return [200, seasons()]; }
      if (seg[2] === 'test') return [200, { text: O.testMessage(s, body, ymd), devices: 0 }];
    } catch (e) { if (e instanceof O.SeasonError) return [e.code === 'not_found' ? 404 : 400, { error: e.code, message: e.message }]; throw e; }
    return null;
  }

  function runAutomations() {
    const s = settings(); const lp = localParts(); const per = perOf(s); const seasonal = runSeasonal(true);
    s.last_auto_run = lp.ymd;
    const empty = { audience: 0, delivered: 0 };
    const result = { skipped: false, date: lp.ymd, birthday: empty, winback: empty, nudge: empty, monthly: empty, lastday: empty, nearby: { rotated: false, refreshed: 0 }, ...seasonal };
    const t0 = new Date(`${lp.ymd}T00:00:00+03:00`).toISOString(); const greeted = new Set(S.cardMessages.filter((m) => O.GREETINGS.includes(m.kind) && m.at >= t0).map((m) => m.card_id));
    result.expired = expireGiftCups({ today: lp.ymd }).length;
    const done = new Set();
    race.timed();
    const won = kitchen.pickChampion();
    if (won) {
      const c = byId(won.cardId); const g = race.cfg(); const buy = Boolean(g.withPurchase && g.from && won.week >= g.from); done.add(c.id); result.champion = won;
      const until = buy ? ymdPlus(lp.ymd, g.cupDays - 1) : addGiftCup(c, 'champion', lp.ymd);
      if (buy) race.givePrize({ card_id: c.id, source: 'champion', kind: 'cup', amount: 1, day: lp.ymd, until }); else logEvent(c.id, 'bonus', 1, 'champion');
      sendToCard(c, 'champion', championText(c, won.score, giftValidLine(until), buy), { setOffer: true });
    }
    if (s.birthday_enabled) {
      const keys = birthdayKeysFor(); const since = daysAgoIso(300);
      const cards = S.cards.filter((c) => keys.includes(c.birthday) && !sentSince(c, 'birthday', since));
      const type = birthdayGiftType(s); const until = ymdPlus(lp.ymd, giftDays(s) - 1); const label = birthdayGiftLabel(s);
      result.birthday = sendMany(cards, 'birthday', (c) => birthdayMessage(s, c, { year: lp.year, until }), (c) => {
        done.add(c.id);
        if (type === 'none') return;
        c.bday_gift = renderText(label, textContext(c, s)); c.bday_gift_until = until; c.bday_gift_used_at = null;
        logEvent(c.id, 'bday_gift', 1, 'birthday');
      }, renderText(`${BIRTHDAY_TEXTS_M[0]} ${birthdayGiftLine(s, until)}`, textContext({ name: '…', gender: 'm', stamps: 0, cards_done: 0 }, s)));
    }
    // 😴 كارت نايم: تذكير خفيف ويتباعد، نفس src/automations.js
    if (s.wake_enabled !== false && s.require_perms !== false) {
      const cards = S.cards.filter((c) => permGaps(c, s).off.length && wakeDue(c) && !done.has(c.id) && !greeted.has(c.id)); cards.forEach((c) => done.add(c.id));
      result.wake = sendMany(cards, 'wake', (c) => wakeText(c, permGaps(c, s).off, sentCount(c, 'wake')), (c) => { const since = [c.notify_off, c.location_off].filter(Boolean).sort().pop(); c.wake_n = c.wake_at > since ? (c.wake_n || 0) + 1 : 1; c.wake_at = nowIso(); }, '😴 صحّي كارتك (جمل متعددة)');
    }
    const monthKey = lp.ymd.slice(0, 7);
    if (s.emperor_monthly && s.last_month_run !== monthKey) {
      s.last_month_run = monthKey;
      const top = S.cards.filter((c) => tierInfo(c.cards_done, c.stamps, per, s, c.gender).next === null);
      result.monthly = sendMany(top, 'monthly',
        `👑 {name}، [هدية الإمبراطور|هدية الإمبراطورة] لهذا الشهر وصلت: {reward} صار [بكارتك|بكارتچ]. شكراً [لأنك|لأنچ] من أوفى زبائن CHA i ENJOY ${giftValidLine(ymdPlus(lp.ymd, giftCupDays(s, 'monthly') - 1))}`,
        (c) => { done.add(c.id); giftOne(c, 'monthly', lp.ymd); });
    }
    if (s.winback_enabled) {
      const cutoff = daysAgoIso(Math.max(3, Number(s.winback_days) || 14));
      const cards = S.cards.filter((c) => {
        const ref = c.last_visit_at || c.created_at;
        return ref <= cutoff && !done.has(c.id) && !greeted.has(c.id) && !sentSince(c, 'winback', ref);
      });
      cards.forEach((c) => done.add(c.id));
      result.winback = sendMany(cards, 'winback', (c) => winbackPhrase(s, c, sentCount(c, 'winback')), null, '🥺 اشتقنالك (جمل متعددة)');
    }
    if (s.nudge_enabled) {
      const cutoff = daysAgoIso(Math.max(2, Number(s.nudge_days) || 5));
      const cards = S.cards.filter((c) => c.stamps > 0 && c.stamps >= per - 2 && c.last_visit_at && c.last_visit_at <= cutoff
        && !done.has(c.id) && !greeted.has(c.id) && !sentSince(c, 'nudge', c.last_visit_at));
      cards.forEach((c) => done.add(c.id));
      result.nudge = sendMany(cards, 'nudge', (c) => nudgePhrase(s, c, sentCount(c, 'nudge')), null, '🎯 قرّبت على الكوب (جمل متعددة)');
    }
    // ⏳ اليوم آخر يوم لهدية (كوب هدية أو هدية الميلاد): تذكير وحدة لكل زبون
    if (s.gift_lastday_enabled) {
      const cups = S.giftCups.filter((g) => g.until === lp.ymd && !g.used_at && !g.expired_at && !g.reminded_at);
      const since = daysAgoIso(0.8);
      const ids = [...new Set([
        ...cups.map((g) => g.card_id), ...S.league.prizes.filter((x) => x.until === lp.ymd && !x.used_at).map((x) => x.card_id),
        ...S.cards.filter((c) => c.bday_gift && !c.bday_gift_used_at && c.bday_gift_until === lp.ymd).map((c) => c.id),
      ])].filter((id) => !done.has(id));
      const cards = ids.map(byId).filter((c) => c && !sentSince(c, 'gift_lastday', since));
      const itemsOf = (c) => {
        const list = cups.filter((g) => g.card_id === c.id).map((g) => giftCupLabel(g.source, c.gender));
        if (c.bday_gift && !c.bday_gift_used_at && c.bday_gift_until === lp.ymd) list.push(`🎂 ${c.gender === 'f' ? 'هدية ميلادچ' : 'هدية ميلادك'} (${c.bday_gift})`);
        for (const x of S.league.prizes.filter((y) => y.card_id === c.id && y.until === lp.ymd && !y.used_at)) { const v = race.prizeView(x, c); list.push(`${v.label}: ${v.text}`); }
        return list.join(' و');
      };
      result.lastday = sendMany(cards, 'gift_lastday',
        (c) => `⏳ {name}، اليوم آخر يوم [لهديتك|لهديتچ]: ${itemsOf(c)}. ${lastDayLine(c, sentCount(c, 'gift_lastday'))}`,
        (c) => { done.add(c.id); for (const g of cups) if (g.card_id === c.id) g.reminded_at = nowIso(); },
        '⏳ اليوم آخر يوم للهدية');
    }
    if (s.pride_enabled !== false) {
      const gap = daysAgoIso(Math.max(7, Number(s.pride_days) || 21)); const quiet = daysAgoIso(2);
      const cards = S.cards.filter((c) => c.visits >= 2 && c.created_at <= daysAgoIso(7) && !done.has(c.id) && !greeted.has(c.id) && O.prideDay(c, Date.now()) && !sentSince(c, 'pride', gap) && !O.PRIDE_QUIET.some((k) => sentSince(c, k, quiet)));
      result.pride = sendMany(cards, 'pride', (c) => O.prideMessage(s, c, sentCount(c, 'pride')), null, '💛 فخورين بيك (جمل متعددة)');
    }
    const idx = Math.floor(Date.now() / DAY / Math.max(1, Number(s.nearby_rotate_days) || 3));
    if (s.nearby_enabled && idx !== Number(s.nearby_phrase_index)) { s.nearby_phrase_index = idx; result.nearby.rotated = true; }
    return result;
  }

  // ---------- صاحب المحل ----------
  function stats() {
    const s = settings(); const week = daysAgoIso(7);
    const stampsSince = (iso) => S.events.filter((e) => e.type === 'stamp' && e.at >= iso);
    const visited = S.cards.filter((c) => c.visits >= 1).length;
    const returning = S.cards.filter((c) => c.visits >= 2).length;
    const daily = {};
    for (const e of stampsSince(daysAgoIso(14))) {
      const d = new Date(Date.parse(e.at) + 3 * 3600000).toISOString().slice(0, 10);
      daily[d] = (daily[d] || 0) + 1;
    }
    const sum = (arr) => arr.reduce((a, e) => a + e.amount, 0);
    const rows = enrichedCards();
    const count = (key, field) => rows.filter((r) => r[field] === key).length;
    return {
      customers: S.cards.length,
      newThisWeek: S.cards.filter((c) => c.created_at >= week).length,
      visitsThisWeek: stampsSince(week).length,
      cupsThisWeek: sum(stampsSince(week)),
      redeemedThisWeek: sum(S.events.filter((e) => e.type === 'redeem' && e.at >= week)),
      redeemedTotal: sum(S.events.filter((e) => e.type === 'redeem')),
      rewardsWaiting: S.cards.reduce((a, c) => a + c.rewards, 0),
      returningRate: visited ? Math.round((returning / visited) * 100) : 0,
      withWallet: S.cards.filter((c) => c.wallet).length,
      withGoogle: 0,
      withPush: S.cards.filter((c) => c.push || c.notify_ok).length,
      withPhone: S.cards.filter((c) => c.phone).length,
      inactive: count('away', 'statusKey'),
      per: perOf(s),
      tiers: tiersFrom(s).map((t) => {
        const m = tierView(t, 'm'); const f = tierView(t, 'f');
        return { key: t.key, name: m.name, nameF: f.name, emoji: m.emoji, emojiF: f.emoji, zh: m.zh, zhF: f.zh, color: t.color, min: t.min, n: count(t.key, 'tierKey') };
      }),
      pointsTotal: S.cards.reduce((a, c) => a + (c.total_points || 0), 0),
      pointsPer: Math.max(10, Number(s.points_per_stamp) || 100), pointsEnabled: Boolean(s.points_enabled),
      withLocation: S.cards.filter((c) => c.location_ok).length,
      reviewClicks: S.cards.filter((c) => c.review_at).length,
      reviewsDone: S.cards.filter((c) => pointsDone(c.id).has('review')).length,
      waSent: S.waMessages.filter((m) => ['sent', 'delivered', 'read'].includes(m.status) && m.at >= week).length,
      waOptOut: S.cards.filter((c) => c.wa_opt_out).length,
      nameRequests: S.nameRequests.filter((r) => r.status === 'pending').length,
      feedbackNew: S.feedback.filter((f) => f.status === 'new').length,
      statuses: Object.entries(STATUSES).map(([key, x]) => ({ key, ...x, n: count(key, 'statusKey') })),
      daily: Object.keys(daily).sort().map((d) => ({ d, n: daily[d] })),
    };
  }

  function listCustomers({ q = '', limit = 50, segment = 'all', sort = 'recent' } = {}) {
    const lim = Math.min(Math.max(Number(limit) || 50, 1), 500);
    const term = String(q).trim();
    let rows = segmentRows(segment);
    if (term) {
      const code = normalizeCode(term);
      const digits = term.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
      const tail = digits.length >= 4 ? digits.replace(/^(00964|964|0)/, '') : '';
      rows = rows.filter(({ card: c }) => (c.name || '').includes(term) || (tail && (c.phone || '').includes(tail)) || (code && c.code.includes(code)) || (term.length >= 3 && (c.instagram || '').toLowerCase().includes(term.replace(/^@/, '').toLowerCase())));
    }
    const by = {
      recent: (a, b) => (b.card.last_visit_at || b.card.created_at).localeCompare(a.card.last_visit_at || a.card.created_at),
      top: (a, b) => b.card.cards_done - a.card.cards_done || b.card.total_stamps - a.card.total_stamps,
      away: (a, b) => (a.card.last_visit_at || a.card.created_at).localeCompare(b.card.last_visit_at || b.card.created_at),
    }[sort] || (() => 0);
    rows.sort(by);
    return rows.slice(0, lim).map(({ card: c, visits30, tierKey, statusKey }) => ({
      paused: Boolean(c.paused_at), occupation: c.occupation || null, instagram: c.instagram || null, isStaff: Boolean(c.is_staff),
      code: c.code, name: c.name, gender: c.gender, birthday: c.birthday, birthYear: c.birth_year || null, age: ageOf(c.birth_year, c.birthday), phone: prettyPhone(c.phone), phoneIntl: c.phone,
      avatar: avatarOf(c), stamps: c.stamps, rewards: c.rewards, cardsDone: c.cards_done, totalStamps: c.total_stamps,
      visits: c.visits, visits30, lastVisitAt: c.last_visit_at, createdAt: c.created_at, totalRedeemed: c.total_redeemed,
      tier: tierKey, tierIndex: tierInfo(c.cards_done, c.stamps, perOf(), settings(), c.gender).index, status: statusKey, wallet: Boolean(c.wallet), push: Boolean(c.push || c.notify_ok),
      points: c.points || 0, totalPoints: c.total_points || 0, review: Boolean(c.review_at), location: Boolean(c.location_ok), waOptOut: Boolean(c.wa_opt_out),
    }));
  }

  const waLog = (limit = 40) => S.waMessages.slice().sort((a, b) => b.id - a.id).slice(0, Math.min(Math.max(Number(limit) || 40, 1), 200)).map((m) => {
    const c = byId(m.card_id) || {};
    return { id: m.id, kind: m.kind, body: m.body, variant: m.variant, mode: m.mode, status: m.status, error: m.error, at: m.at, code: c.code, name: c.name, phone: c.phone, gender: c.gender };
  });
  function waStats() {
    const since = daysAgoIso(30); const last30 = {};
    for (const m of S.waMessages) if (m.at >= since) last30[m.status] = (last30[m.status] || 0) + 1;
    return { configured: true, last30, optOut: S.cards.filter((c) => c.wa_opt_out).length };
  }

  // فحص الربط بالتجربة: نتيجة مثال لرقم المحل وهو مربوط (واتساب بزنس + Cloud API)
  function waCheck() {
    const last = S.waMessages.filter((m) => m.status !== 'skipped').sort((x, y) => y.at.localeCompare(x.at))[0];
    const lc = last ? byId(last.card_id) || {} : {};
    return {
      configured: true,
      keys: { token: true, phoneNumberId: true, wabaId: true, verifyToken: true, appSecret: true },
      template: { name: 'lulu_card_update', language: 'ar', status: 'APPROVED', category: 'MARKETING', error: null },
      number: {
        display: '+964 777 599 7700', verifiedName: 'CHA i ENJOY', nameStatus: 'APPROVED', quality: 'GREEN',
        platform: 'CLOUD_API', onBizApp: true, codeVerification: 'VERIFIED', limit: 'TIER_250', limitCount: 250,
      },
      numberError: null,
      webhook: { verifiedAt: daysAgoIso(3), lastAt: last ? last.at : daysAgoIso(0) },
      lastMessage: last ? { at: last.at, kind: last.kind, status: last.status, mode: last.mode, error: last.error, name: lc.name || null } : null,
      apiVersion: 'v27.0',
      checkedAt: nowIso(),
      demo: true,
    };
  }

  // صورة بطاقة الزبون (SVG). الشخصية رابط نسبي، والصفحة تحولها لصورة
  function cardImageSvg(card, { kind = 'broadcast', variant = 0, headline, layout } = {}) {
    const s = settings();
    const av = avatarOf(card);
    const photo = av.kind === 'styled' ? card.styled_data : av.kind === 'photo' ? card.photo_data : null;
    const avatarHref = photo || charImgPath(av.kind === 'char' ? av.key : defaultChar(card.gender), stageOf(card)).replace(/^\//, '');
    return buildCardSvg(card, { kind, variant, settings: s, headline, layout, avatarHref, brand: S.brand });
  }

  const listMessages = (limit = 40) => S.messages
    .filter((m) => ['broadcast', 'birthday', 'winback', 'nudge', 'gift', 'monthly', 'friday', 'ramadan', 'occasion', 'exam', 'pride', 'update'].includes(m.kind) && m.audience > 0)
    .sort((a, b) => b.id - a.id).slice(0, limit)
    .map(({ id, kind, body, segment, audience, delivered, at }) => ({ id, kind, body, segment, audience, delivered, at }));

  const publicSettings = () => Object.fromEntries(Object.keys(EDITABLE).map((k) => [k, k === 'tiers' ? (S.settings.tiers || DEFAULT_TIERS) : S.settings[k]]));

  function validTiers(v) {
    if (!Array.isArray(v) || v.length !== DEFAULT_TIERS.length) return null;
    const out = v.map((t, i) => ({
      m: cleanLine(t?.m, 30) || DEFAULT_TIERS[i].m,
      f: cleanLine(t?.f, 30) || DEFAULT_TIERS[i].f,
      min: i === 0 ? 0 : Math.trunc(Number(t?.min)),
      perks: (Array.isArray(t?.perks) ? t.perks : []).map((p) => cleanLine(p, 80)).filter(Boolean).slice(0, 4),
    }));
    for (let i = 1; i < out.length; i++) if (!(out[i].min > out[i - 1].min && out[i].min <= 500)) return null;
    return out;
  }

  function putSettings(body = {}) {
    const errors = [];
    for (const [key, rule] of Object.entries(EDITABLE)) {
      if (!(key in body)) continue;
      const v = body[key]; const [type, a, b] = rule.split(':');
      if (type === 'bool') S.settings[key] = Boolean(v);
      else if (type === 'enum') {
        if (a.split(',').includes(v)) S.settings[key] = v; else errors.push(key);
      } else if (type === 'int') {
        const n = Math.trunc(Number(v));
        if (Number.isFinite(n) && n >= Number(a) && n <= Number(b)) S.settings[key] = n; else errors.push(key);
      } else if (type === 'coord') {
        if (v === '' || v == null) { S.settings[key] = ''; continue; }
        const n = Number(v);
        if (Number.isFinite(n) && n >= Number(a) && n <= Number(b)) S.settings[key] = String(n); else errors.push(key);
      } else if (type === 'url') {
        const t = String(v || '').trim();
        if (!t || /^https:\/\/[^\s]+$/.test(t)) S.settings[key] = t; else errors.push(key);
      } else if (type === 'lines') {
        const list = (Array.isArray(v) ? v : String(v || '').split('\n')).map((l) => cleanLine(l, 220)).filter(Boolean).slice(0, 40);
        if (list.length) S.settings[key] = list; else errors.push(key);
      } else if (type === 'starpoints') {
        const list = (Array.isArray(v) ? v : []).map((x) => Math.trunc(Number(x)));
        if (list.length === 3 && list.every((n, i) => n >= 0 && n <= 20 && (i === 0 || n >= list[i - 1]))) S.settings[key] = list; else errors.push(key);
      } else if (type === 'drink') {
        if (!v || drinkByKey(v)) S.settings[key] = v || ''; else errors.push(key);
      } else if (type === 'date') {
        if (!v || /^\d{4}-\d{2}-\d{2}$/.test(String(v))) S.settings[key] = v || ''; else errors.push(key);
      } else if (type === 'pointsmap') {
        const keys = POINT_RULES.filter((r) => r.key !== 'gift').map((r) => r.key);
        const out = {}; let ok = v && typeof v === 'object';
        for (const k of keys) { const n = Math.trunc(Number(v?.[k] ?? 0)); if (Number.isFinite(n) && n >= 0 && n <= 1000) out[k] = n; else ok = false; }
        if (ok) S.settings[key] = out; else errors.push(key);
      } else if (type === 'presets') {
        const list = (Array.isArray(v) ? v : []).map((x) => ({ label: cleanLine(x?.label, 40), points: Math.trunc(Number(x?.points)) }))
          .filter((x) => x.label && x.points >= 1 && x.points <= 1000).slice(0, 6);
        if (Array.isArray(v)) S.settings[key] = list; else errors.push(key);
      } else if (type === 'tiers') {
        if (v === null) { S.settings[key] = null; continue; }
        const t = validTiers(v);
        if (t) S.settings[key] = t; else errors.push(key);
      } else {
        const t = cleanLine(v, type === 'longtext' ? 500 : 200);
        if (t) S.settings[key] = t; else errors.push(key);
      }
    }
    if (errors.length) return [400, { error: 'invalid', fields: errors, message: 'بعض القيم مو صحيحة', settings: publicSettings() }];
    return [200, { settings: publicSettings() }];
  }

  function preview(text) {
    const t = cleanLine(text, 500); return { m: sampleText(t, 'm'), f: sampleText(t, 'f') };
  }
  const sampleText = (text, gender, s = settings()) => renderText(text, textContext({ name: gender === 'f' ? 'سارة' : 'علي', gender, stamps: perOf(s) - 3, cards_done: 1 }, s));
  function messageIdeas() {
    const s = settings(); const sent = {}; for (const m of S.messages) if (m.kind === 'broadcast' && m.audience > 0 && !(sent[m.body] > m.at)) sent[m.body] = m.at;
    return ideasView(s, (t, g) => sampleText(t, g, s), sent);
  }

  const RANK = { cashier: 1, owner: 2 };
  const notFound = (message) => [404, { error: 'not_found', message }];
  function removeCard(card) {
    shilla.forget(card.id); orders.unlink(card.id); forgetLeague(S.league, card.id);
    S.cards = S.cards.filter((c) => c.id !== card.id);
    S.events = S.events.filter((e) => e.card_id !== card.id);
    S.cardMessages = S.cardMessages.filter((m) => m.card_id !== card.id);
    S.giftCups = S.giftCups.filter((g) => g.card_id !== card.id);
    S.nameRequests = S.nameRequests.filter((r) => r.card_id !== card.id);
    S.feedback = S.feedback.filter((f) => f.card_id !== card.id);
    S.reviewClaims = S.reviewClaims.filter((r) => r.card_id !== card.id);
    for (const k of Object.keys(P)) P[k] = P[k].filter((x) => x.card_id !== card.id);
  }
  const customerFile = createCustomerFile({
    S, linkOf, staffCard, updateProfile, sendToCard, expireGiftCups, cleanText, removeCard, nowIso, normalizeBirthday, Err: LoyaltyError, renderFor: (card, t) => renderText(t, textContext(card, settings())),
    addStamps: (card, b) => { const n = Math.trunc(Number(b.count)); if (!(n >= 1 && n <= 10)) throw new LoyaltyError('bad_count', 'عدد الأختام لازم يكون من 1 إلى 10'); mustBeOpen(card); const r = applyStamps(card, n, 'bonus', 'owner'); S.events.filter((e) => e.card_id === card.id && e.type === 'bonus').at(-1).note = cleanText(b.note, 80) || null; sendToCard(card, 'gift', `${firstName(card.name)}، وصلتك هدية من CHA i ENJOY: ${stampsWord(n)} 🎁`.replace('وصلتك', card.gender === 'f' ? 'وصلتچ' : 'وصلتك')); return r; },
    storyAward: (card) => { const n = Number(settings().points_values?.story) || 5; giftPoints(card, { points: n, reason: '📸 ستوري', staff: 'story' }); return n; },
  });
  const photoOf = (card, kind) => (kind === 'styled' ? card.styled_data : card.photo_data) || null;

  // يرجع [status, body] (أو Promise لتحويل الصورة). role = دور الصفحة اللي طلبت (الكاشير أو صاحب المحل)
  function route(method, path, body, role) {
    const url = new URL(path, 'https://demo.invalid/');
    const p = url.pathname.replace(/^\/api/, '');
    const seg = p.split('/').filter(Boolean).map(decodeURIComponent);
    const need = (min) => { if (!(RANK[role] >= RANK[min])) throw new LoyaltyError('unauthorized', 'لازم تسجل دخول', 401); };
    const M = method.toUpperCase();
    const q = (k) => url.searchParams.get(k);

    if (p === '/brand') return [200, brandInfo()];
    // رقم الإصدار (بالتجربة: وقت بناء النسخة التجريبية)
    if (p === '/version') return [200, typeof __DEMO_VERSION__ !== 'undefined' ? __DEMO_VERSION__ : { version: 'demo', builtAt: new Date().toISOString(), commit: '', id: 'demo' }];
    if (p === '/join' && M === 'POST') {
      const c = createCard(body || {});
      if (body?.location === true) grantPermission(c, 'location');
      let joined = false; if (body?.shilla) { try { shilla.join(c, body.shilla); joined = true; } catch { /* الكارت انحسب */ } }
      setTimeout(() => sendWelcome(c), 1200); // رسالة الترحيب على واتساب المحل
      return [201, { token: c.token, code: c.code, shilla: joined }];
    }
    if (seg[0] === 'shilla' && seg.length === 2 && M === 'GET') { const x = shilla.preview(seg[1]); return x ? [200, x] : [404, { error: 'bad_code', message: 'رمز الدعوة مو صحيح أو انتهى' }]; }
    if (seg[0] === 'card') {
      const card = byToken(seg[1]); if (!card) return notFound('الكارت مو موجود');
      if (seg.length === 2 && M === 'GET') {
        const s = settings();
        return [200, {
          card: publicCard(card), brand: brandInfo(), channels: { apple: false, google: true, googleSaved: Boolean(card.google_saved), googleView: card.google_saved ? 'https://pay.google.com/gp/v/object/demo' : null, appleSaved: false, vapidPublicKey: 'demo', whatsapp: true },
          nearby: s.nearby_enabled ? renderText(nearbyPhrase(s, Date.now(), card.gender), textContext(card, s)) : '', joinUrl: 'join.html',
        }];
      }
      if (seg[2] === 'google-check' && M === 'POST') { if (q('demo')) card.google_saved = q('demo') === 'save' ? 1 : 0; if (card.google_saved && !card.paused_at && !permsMissing(card, settings()).length) awardOnce(card, 'wallet'); return [200, { saved: Boolean(card.google_saved) }]; }
      if (seg.length === 2 && M === 'PATCH') {
        const { name, occupation, instagram, ...rest } = body || {};
        if (name !== undefined) requestNameChange(card, name); // الاسم يحتاج موافقة صاحب المحل
        if (occupation) card.occupation = String(occupation).slice(0, 20);
        if (instagram) card.instagram = String(instagram).replace(/^@/, '').replace(/[^\w.]/g, '').slice(0, 30);
        return [200, { card: publicCard(updateProfile(card, rest)) }];
      }
      if (seg[2] === 'greetings' && M === 'POST') { card.greet_off = body?.on === false ? 1 : 0; return [200, { card: publicCard(card) }]; }
      if (seg[2] === 'survey' && seg.length === 3 && M === 'POST') { card.survey_at = new Date().toISOString(); return [201, { card: publicCard(card) }]; }
      if (seg[2] === 'survey' && seg[3] === 'skip' && M === 'POST') { card.survey_at = new Date().toISOString(); return [200, { card: publicCard(card) }]; }
      if (seg[2] === 'name' && seg.length === 3 && M === 'POST') return [201, { card: publicCard(requestNameChange(card, body?.name)) }];
      if (seg[2] === 'name' && seg.length === 3 && M === 'DELETE') return [200, { card: publicCard(cancelNameRequest(card)) }];
      if (seg[2] === 'kitchen' && seg.length === 3 && M === 'GET') return [200, kitchen.state(card)];
      if (seg[2] === 'kitchen' && seg[3] === 'start' && M === 'POST') return [201, kitchen.start(card, body?.drink, { duel: body?.duel })];
      if (seg[2] === 'kitchen' && seg[3] === 'finish' && M === 'POST') return [200, kitchen.finish(card, body || {})];
      if (seg[2] === 'league' && seg.length === 3 && M === 'GET') return [200, { ...race.view(card), menu: S.brand?.menuUrl || 'menu.html', kitchen: kitchen.weekView(card), shillas: shilla.weekTop(card) }];
      if (seg[2] === 'league' && M === 'POST') return seg[3] === 'seen' ? [200, race.seen(card)] : seg[3] === 'prefs' ? [200, race.prefs(card, body || {})] : notFound('ما لگينا هذا الأمر');
      if (seg[2] === 'shilla' && seg.length === 3 && M === 'GET') return [200, shilla.view(card)];
      if (seg[2] === 'shilla' && seg.length === 4 && M === 'POST') { const r = shilla.act(card, seg[3], body); bot(card, seg[3], body || {}, r); return [200, r]; }
      if (seg[2] === 'pets' && M === 'POST') return [200, { card: publicCard(kitchen.carePets(card)) }];
      if (seg[2] === 'look' && M === 'PUT') return [200, { card: publicCard(kitchen.setLook(card, body || {})) }];
      if (seg[2] === 'feedback' && seg.length === 3 && M === 'POST') return [201, { card: publicCard(sendFeedback(card, { kind: body?.kind, audience: body?.audience, body: body?.body })) }];
      if (seg.length === 2 && M === 'DELETE') {
        removeCard(card);
        return [200, { ok: true }];
      }
      if (seg[2] === 'photo' && seg.length === 3 && M === 'POST') return [200, { card: publicCard(savePhoto(card, body?.photo)) }];
      if (seg[2] === 'photo' && seg.length === 3 && M === 'DELETE') return [200, { card: publicCard(deletePhotos(card)) }];
      if (seg[2] === 'photo' && seg[3] === 'stylize' && M === 'POST') {
        if (!stylize || !card.photo_data) throw customerError(card.gender, 'no_photo', '[ارفع|ارفعي] صورة أول 📷');
        return Promise.resolve(stylize(card.photo_data, card.gender)).then((data) => {
          card.styled_data = data; card.styled_v = Date.now(); card.avatar = 'styled';
          return [200, { card: publicCard(card) }];
        });
      }
      if (seg[2] === 'photo' && seg[3] && M === 'GET') {
        const data = photoOf(card, seg[3].startsWith('styled') ? 'styled' : 'photo');
        return data ? [200, { dataUrl: data }] : notFound('ماكو صورة');
      }
      if (seg[2] === 'push') {
        if (M !== 'POST') { card.push = false; return [200, { ok: true }]; }
        card.push = true;
        const r = grantPermission(card, 'notify');
        return [201, { ok: true, award: r.award ? { key: r.award.key, points: r.award.points, stamps: r.award.stamps } : null }];
      }
      if (seg[2] === 'perm' && M === 'POST') {
        if (seg[3] === 'off') return [200, { card: publicCard(permissionOff(card, String(body?.kind || ''))) }];
        const r = grantPermission(card, String(body?.kind || ''));
        return [200, { card: publicCard(r.card), award: r.award ? { key: r.award.key, points: r.award.points, stamps: r.award.stamps } : null, welcome: r.welcome ? r.welcome.points : 0 }];
      }
      if (seg[2] === 'review' && seg[3] === 'done' && M === 'POST') { const r = claimReview(card, body?.name); return [201, { card: publicCard(card), points: r.points, stamps: r.stamps }]; }
      if (seg[2] === 'review' && M === 'POST') { markReviewClick(card); return [200, { ok: true, url: settings().review_url || null }]; }
      if (seg[2] === 'wallet.svg') return [200, { svg: cardImageSvg(card, { kind: 'wallet', layout: 'wallet' }) }];
      if (seg[2] === 'share.svg') return [200, { svg: cardImageSvg(card, { kind: 'broadcast', variant: Math.abs(Number(q('v')) || 0) % VARIANTS.length, headline: 'كارت الوفاء مالتي' }) }];
    }
    if (seg[0] === 'orders' || (seg[0] === 'staff' && seg[1] === 'orders')) return orders.route(M, seg, body, role, need, role === 'owner' ? 'صاحب المحل' : 'الكاشير');
    if (p === '/staff/me') return [200, { role: role || null }];
    if (p === '/staff/login') return [200, { role: role || 'cashier' }];
    if (p === '/staff/logout') return [200, { ok: true }];
    if (p === '/staff/lookup') {
      need('cashier');
      const card = byPhone(q('phone'));
      return card ? [200, { card: staffCard(card) }] : notFound('ما لكينا كارت بهذا الرقم');
    }
    if (p === '/staff/feedback' && M === 'GET') {
      need('cashier');
      const status = ['new', 'done', 'all'].includes(q('status')) ? q('status') : 'new';
      return [200, { items: feedbackList({ role, status }), count: feedbackCount(role), role }];
    }
    if (seg[0] === 'staff' && seg[1] === 'review-claims') {
      if (!role) return [401, { error: 'login' }];
      if (seg.length === 2) return [200, { items: reviewClaims() }];
      if (M === 'POST') { const removed = decideReviewClaim(seg[2], body?.found === true); return [200, { removed, items: reviewClaims() }]; }
    }
    if (seg[0] === 'staff' && seg[1] === 'feedback' && seg.length === 3 && M === 'POST') {
      need('cashier');
      const item = closeFeedback(seg[2], { role, reply: body?.reply });
      return [200, { item, count: feedbackCount(role) }];
    }
    if (seg[0] === 'staff' && seg[1] === 'card') {
      need('cashier');
      const card = byCode(seg[2]); if (!card) return notFound('ما لكينا كارت بهذا الكود');
      if (!seg[3]) return [200, { card: staffCard(card) }];
      if (seg[3] === 'photo.jpg') { const d = photoOf(card, avatarOf(card).kind); return d ? [200, { dataUrl: d }] : notFound('ماكو صورة'); }
      if (seg[3] === 'whatsapp') {
        if (!card.phone) return [400, { error: 'no_phone', message: 'هذا الكارت ما بيه رقم واتساب' }];
        return [200, { link: cardLinkMessage(card) }];
      }
      if (seg[3] === 'stamp') {
        const r = addStamps(card, { count: body?.count ?? 1, staff: role, force: Boolean(body?.force), drink: body?.drink || null });
        return [200, {
          card: staffCard(r.card), earned: r.earned, referral: r.referral, points: r.points || [], sticker: r.sticker || null,
          rankUp: r.rankUp ? { key: r.rankUp.key, name: r.rankUp.name, emoji: r.rankUp.emoji, index: r.rankUp.index, gift: Boolean(r.rankUp.gift) } : null,
        }];
      }
      if (seg[3] === 'points' && M === 'POST') {
        const n = Math.trunc(Number(body?.points));
        if (role !== 'owner' && n > 100) return [403, { error: 'too_many_points', message: 'الكاشير يگدر يهدي لحد 100 نقطة. أكثر من هيج من لوحة صاحب المحل' }];
        const r = giftPoints(card, { points: n, reason: body?.reason, staff: role });
        return [200, { card: staffCard(r.card), stamps: r.stamps, earned: r.earned }];
      }
      if (seg[3] === 'review' && M === 'POST') {
        const r = reviewPoints(card);
        return [200, { card: staffCard(r.card), points: r.award.points, stamps: r.award.stamps, earned: r.award.earned }];
      }
      if (seg[3] === 'wa-image.svg') {
        const kind = ['reward', 'rankup', 'birthday', 'winback', 'nudge', 'gift', 'broadcast'].includes(q('kind')) ? q('kind') : 'broadcast';
        return [200, { svg: cardImageSvg(card, { kind, variant: Number(q('v')) || card.wa_count || 0 }) }];
      }
      if (seg[3] === 'redeem') { const r = redeem(card, { staff: role }); return [200, { card: staffCard(r.card), giftCup: r.giftCup }]; }
      if (seg[3] === 'prize') { const r = usePrize(card, seg[4], { staff: role }); return [200, { card: staffCard(r.card), prize: r.prize }]; }
      if (seg[3] === 'birthday-gift') { const r = useBirthdayGift(card, { staff: role }); return [200, { card: staffCard(r.card), gift: r.gift }]; }
    }
    if (seg[0] === 'admin') {
      need('owner');
      if (p === '/admin/stats') {
        return [200, {
          stats: stats(), segments: segmentCounts(), segmentNames: SEGMENTS,
          channels: { apple: true, google: true, webPush: true, https: true, stylize: Boolean(stylize), whatsapp: true },
          whatsapp: waStats(),
          baseUrl: 'https://card.example',
        }];
      }
      // 📲 المحافظ: بالتجربة نعرضها مفعّلة (مثل أزرار الكارت)، ورفع الملفات بس بالنسخة الحقيقية
      if (p === '/admin/wallet' && M === 'GET') {
        const validTo = new Date(Date.now() + 330 * 86400000).toISOString();
        return [200, {
          https: true,
          apple: { enabled: true, source: 'dashboard', passTypeId: 'pass.com.chaienjoy.card', teamId: 'DEMO123456', name: 'CHA i ENJOY', validTo, daysLeft: 330, installedAt: new Date().toISOString(), csrPending: false, csrAt: null },
          google: { enabled: true, saves: { tried: 14, saved: 11, last: { ok: true, at: new Date().toISOString() } }, source: 'dashboard', issuerId: '3388000000022000000', email: 'chaienjoy-wallet@chaienjoy.iam.gserviceaccount.com', lastTest: { ok: true, created: false, at: new Date().toISOString() }, pending: null },
        }];
      }
      if (seg[1] === 'wallet') throw new LoyaltyError('demo', 'بالنسخة التجريبية ما ننرفع شهادات. هذا يشتغل بالنسخة الحقيقية من لوحة التحكم ← 📲 المحافظ.', 400);
      if (p === '/admin/name-requests' && M === 'GET') return [200, { requests: nameRequestsList() }];
      if (seg[1] === 'name-requests' && seg.length === 3 && M === 'POST') {
        const r = decideNameRequest(seg[2], { approve: body?.approve === true });
        return [200, { approved: r.approved, card: staffCard(r.card), requests: nameRequestsList() }];
      }
      if (p === '/admin/backup') return [200, { demo: true }];
      if (p === '/admin/customers') return [200, { customers: listCustomers({ q: q('q') || '', limit: q('limit'), segment: q('segment') || 'all', sort: q('sort') || 'recent' }) }];
      if (p === '/admin/leaderboard') return [200, { leaderboard: leaderboard({ period: q('period') === 'month' ? 'month' : 'all', limit: q('limit') || 20 }) }];
      if (p === '/admin/messages') return [200, { messages: listMessages(40) }];
      const genderOf = (g) => (g === 'f' || g === 'm' ? g : null);
      if (p === '/admin/broadcast') return [200, broadcast(body?.text, body?.segment || 'all', 'broadcast', { whatsapp: Boolean(body?.whatsapp), gender: genderOf(body?.gender) })];
      if (p === '/admin/wa-groups' && M === 'GET') return [200, { groups: waGroups() }];
      if (seg[0] === 'admin' && seg[1] === 'wa-groups' && seg.length === 5) {
        if (seg[4] === 'contacts' && M === 'GET') return [200, groupContacts(seg[2], seg[3])];
        if (seg[4] === 'sent' && M === 'POST') return [200, logGroupSend(seg[2], seg[3], body?.text)];
      }
      if (p === '/admin/whatsapp/log') return [200, { log: waLog(q('limit') || 40), stats: waStats() }];
      if (p === '/admin/whatsapp/check') return [200, waCheck()];
      if (p === '/admin/whatsapp/test') {
        const phone = normalizePhone(body?.phone);
        if (!phone) return [400, { error: 'bad_phone', message: 'اكتب رقم واتساب عراقي صحيح، مثل 0777 599 7700' }];
        const card = byPhone(phone);
        const g = card ? card.gender : body?.gender === 'f' ? 'f' : 'm';
        const text = genderize('رسالة تجربة من كارت الوفاء ✅ إذا [وصلتك|وصلتچ] هذي الرسالة، يعني واتساب المحل مربوط صح', g);
        if (card) return [200, { ...sendWhatsApp(card, { kind: 'test', body: text, force: true }), card: card.code }];
        return [200, { status: 'sent', mode: 'template', card: null }];
      }
      if (p === '/admin/whatsapp') return [200, { list: whatsappList(body?.segment || 'all', body?.text || '', genderOf(body?.gender)) }];
      if (p === '/admin/draw') return [200, runDraw({ ...body, gift: Boolean(body?.gift) })];
      if (p === '/admin/draws') return [200, { draws: listDraws(10) }];
      if (seg[1] === 'card' && seg.length <= 4) { const card = byCode(seg[2]); if (!card) return notFound('ما لكينا كارت بهذا الكود'); const x = customerFile(card, seg[3], M, body || {}); if (x) return x; }
      if (seg[1] === 'card' && seg[3] === 'whatsapp') {
        const card = byCode(seg[2]); if (!card) return notFound('ما لكينا كارت بهذا الكود');
        const text = cleanLine(body?.text, 600);
        if (!text) return [400, { error: 'empty', message: 'اكتب الرسالة أول' }];
        return [200, sendWhatsApp(card, { kind: 'broadcast', body: renderText(text, textContext(card, settings())), force: true })];
      }
      if (seg[1] === 'card' && seg[3] === 'points') {
        const card = byCode(seg[2]); if (!card) return notFound('ما لكينا كارت بهذا الكود');
        const r = giftPoints(card, { points: body?.points, reason: body?.reason, staff: 'owner' });
        return [200, { card: staffCard(r.card), stamps: r.stamps, earned: r.earned }];
      }
      if (seg[1] === 'card' && seg[3] === 'gift') {
        const card = byCode(seg[2]); if (!card) return notFound('ما لكينا كارت بهذا الكود');
        const r = giftReward(card, { staff: 'owner', note: body?.note });
        return [200, { card: staffCard(r.card), until: r.until, untilLabel: dayLabel(r.until) }];
      }
      if (p === '/admin/settings' && M === 'GET') return [200, { settings: publicSettings() }];
      if (p === '/admin/settings' && M === 'PUT') return putSettings(body);
      if (p === '/admin/preview') return [200, preview(body?.text)];
      if (p === '/admin/ideas') return [200, { topics: messageIdeas() }];
      if (seg[1] === 'seasons') { const x = seasonRoute(seg, M, body || {}); if (x) return x; }
      if (p === '/admin/kitchen') return [200, kitchen.stats()];
      if (p === '/admin/league') return [200, race.admin()];
      if (p === '/admin/start-stamp' && M === 'POST') { const r = race.sendStart(); return [200, { ...r, league: race.admin() }]; }
      if (p === '/admin/shillas') return [200, shilla.admin()];
      if (seg[1] === 'shillas' && seg.length === 3 && M === 'DELETE') return shilla.adminDelete(seg[2]) ? [200, shilla.admin()] : notFound('الشلّة مو موجودة');
      if (seg[1] === 'shillas' && seg[2] === 'reports') { shilla.adminReportDone(seg[3]); return [200, shilla.admin()]; }
      if (p === '/admin/automations/run') return [200, runAutomations()];
    }
    return [404, { error: 'not_found', message: 'هذي الميزة تشتغل بالنسخة الحقيقية بس، مو بالتجربة' }];
  }

  const asError = (err) => {
    if (err instanceof LoyaltyError) return [err.status, { error: err.code, message: err.message, seconds: err.seconds }];
    console.error(err);
    return [500, { error: 'server', message: 'صار خطأ، جرّبوا مرة ثانية' }];
  };

  let lastSweep = '';
  function handle(method, path, body, role) {
    try {
      const today = localParts().ymd;
      if (lastSweep !== today) { lastSweep = today; expireGiftCups({ today }); }
      const r = route(method, path, body, role);
      return r instanceof Promise ? r.catch(asError) : r;
    } catch (err) { return asError(err); }
  }

  // أدوات التجربة: يوم وهمي (جمعة، رمضان، عيد) حتى تشوفون شلون يطلع للزبون. null = يرجع لليوم الحقيقي
  function previewDay(kind, token) {
    S.preview = kind || null; const card = byToken(token); if (!kind || !card) return null;
    const p = O.previewSeason(kind, card, settings(), localParts().ymd); return p ? renderText(p.text, textContext(card, settings())) : null;
  }
  return { handle, state: S, byToken, previewDay };
}
