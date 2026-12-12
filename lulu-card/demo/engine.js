// نسخة المتصفح من API كارت لولو (للنسخة التجريبية فقط).
// نفس منطق src/loyalty.js و src/routes/api.js بس البيانات بالذاكرة بدل SQLite.
// إذا غيّرتوا منطق السيرفر، غيّروه هنا هم حتى تبقى التجربة مطابقة.

const CODE_ALPHABET = 'ACDEFHJKMNPRTUVWXY34679';
const RECENT_STAMP_SECONDS = 45;
const TZ = 'Asia/Baghdad';
const DAY = 86400000;

export const BRAND = {
  name: 'CHA i ENJOY',
  chinese: '茶之己',
  instagram: 'chaienjoy_mosul',
  instagramUrl: 'https://www.instagram.com/chaienjoy_mosul/',
  phone: '07775997700',
  phoneIntl: '+9647775997700',
  address: 'الموصل – سايدين الصديق، مقابل باب طب الأسنان',
  hours: 'مفتوحين 24 ساعة',
  menuUrl: 'https://chaienjoymosul.specter-iq.com',
  colors: { rust: '#A4471B', cream: '#FFF8EE', brown: '#4A2A17', gold: '#FFC46B' },
};

export const DEFAULT_SETTINGS = {
  program_name: 'كارت لولو',
  stamps_per_reward: 6,
  reward_name: 'مشروب مجاني',
  birthday_enabled: true,
  birthday_gift: true,
  birthday_text: 'كل عام وانت بخير 🎂 لولو حاطتلك مشروب مجاني بالكارت، تعال خذه!',
  winback_enabled: true,
  winback_days: 14,
  winback_text: 'اشتقنالك! 🥺 صارلك فترة ما مريت علينا. تعال هالأسبوع ولولو تنتظرك',
  nearby_enabled: true,
  nearby_text: 'قريب من CHA i ENJOY؟ مر علينا ☕ لولو تنتظرك',
  latitude: '',
  longitude: '',
  referral_enabled: true,
  send_hour: 19,
  maps_url: '',
};

const EDITABLE = {
  program_name: 'text', reward_name: 'text', stamps_per_reward: 'int:3:12',
  birthday_enabled: 'bool', birthday_gift: 'bool', birthday_text: 'text',
  winback_enabled: 'bool', winback_days: 'int:3:90', winback_text: 'text',
  nearby_enabled: 'bool', nearby_text: 'text', latitude: 'coord:-90:90', longitude: 'coord:-180:180',
  referral_enabled: 'bool', send_hour: 'int:0:23', maps_url: 'url',
};

class LoyaltyError extends Error {
  constructor(code, message, status = 400, extra = {}) { super(message); this.code = code; this.status = status; Object.assign(this, extra); }
}

const nowIso = () => new Date().toISOString();
const daysAgoIso = (d, from = Date.now()) => new Date(from - d * DAY).toISOString();
const normalizeCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

function localParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
  const p = Object.fromEntries(fmt.formatToParts(date).map((x) => [x.type, x.value]));
  return { year: Number(p.year), hour: Number(p.hour), ymd: `${p.year}-${p.month}-${p.day}`, md: `${p.month}-${p.day}` };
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
function cleanPhone(s) {
  if (!s) return null;
  const digits = String(s).replace(/[^\d+]/g, '');
  return /^\+?\d{8,15}$/.test(digits) ? digits : null;
}
function randomString(n, alphabet) {
  const bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map((b) => alphabet[b % alphabet.length]).join('');
}

// البيانات التجريبية تنحفظ كـ "قبل كم ملي ثانية" حتى تبقى الأرقام حديثة كل ما تنفتح الصفحة
export function stateFromSeed(seed, now = Date.now()) {
  const at = (ago) => (ago == null ? null : new Date(now - ago).toISOString());
  return {
    v: 1,
    seq: { event: 1, message: 1 },
    settings: { ...DEFAULT_SETTINGS, ...(seed.settings || {}) },
    cards: seed.cards.map((c) => ({
      ...c, created_at: at(c.created_ago), last_visit_at: at(c.last_visit_ago), offer_at: at(c.offer_ago), notice_at: at(c.notice_ago),
    })),
    events: seed.events.map((e, i) => ({ id: i + 1, card_id: e.card_id, type: e.type, amount: e.amount, staff: e.staff, at: at(e.ago) })),
    messages: seed.messages.map((m, i) => ({ ...m, id: i + 1, at: at(m.ago) })),
    cardMessages: [],
    lastAutoRun: '',
  };
}

export function createEngine(state, { onNotify = () => {} } = {}) {
  const S = state;
  S.seq.event = Math.max(S.seq.event, ...S.events.map((e) => e.id + 1), 1);
  S.seq.message = Math.max(S.seq.message, ...S.messages.map((m) => m.id + 1), 1);

  const settings = () => S.settings;
  const byId = (id) => S.cards.find((c) => c.id === id) || null;
  const byToken = (t) => (t ? S.cards.find((c) => c.token === String(t)) || null : null);
  const byCode = (c) => { const code = normalizeCode(c); return code ? S.cards.find((x) => x.code === code) || null : null; };
  const eventsOf = (id, types) => S.events.filter((e) => e.card_id === id && (!types || types.includes(e.type)));
  const lastStamp = (id) => { const ev = eventsOf(id, ['stamp']); return ev.length ? ev[ev.length - 1].at : null; };
  const logEvent = (cardId, type, amount = 1, staff = null) => S.events.push({ id: S.seq.event++, card_id: cardId, type, amount, staff, at: nowIso() });
  const addMessage = (m) => { const msg = { id: S.seq.message++, delivered: 0, segment: null, ...m, at: nowIso() }; S.messages.push(msg); return msg; };

  function newCode() {
    for (let i = 0; i < 50; i++) { const c = randomString(6, CODE_ALPHABET); if (!byCode(c)) return c; }
    throw new Error('code');
  }

  function brandInfo() {
    const s = settings();
    return {
      ...BRAND,
      mapsUrl: s.maps_url || 'https://www.google.com/maps/search/?api=1&query=CHA+i+ENJOY+%D8%A7%D9%84%D9%85%D9%88%D8%B5%D9%84',
      programName: s.program_name,
      perReward: Number(s.stamps_per_reward),
      rewardName: s.reward_name,
      referralEnabled: Boolean(s.referral_enabled),
    };
  }

  function publicCard(card) {
    const s = settings(); const per = Number(s.stamps_per_reward);
    const history = eventsOf(card.id, ['stamp', 'redeem', 'bonus', 'reward']).slice(-12).reverse()
      .map(({ type, amount, at }) => ({ type, amount, at }));
    return {
      code: card.code, name: card.name, birthday: card.birthday, stamps: card.stamps, rewards: card.rewards,
      perReward: per, left: per - card.stamps, rewardName: s.reward_name, programName: s.program_name,
      totalRedeemed: card.total_redeemed, visits: card.visits,
      offer: card.offer_text ? { text: card.offer_text, at: card.offer_at } : null,
      referralEnabled: Boolean(s.referral_enabled), createdAt: card.created_at, history,
    };
  }

  function staffCard(card) {
    const s = settings();
    return {
      code: card.code, name: card.name, stamps: card.stamps, rewards: card.rewards,
      perReward: Number(s.stamps_per_reward), rewardName: s.reward_name, visits: card.visits,
      lastVisitAt: card.last_visit_at, lastStampAt: lastStamp(card.id),
      offer: card.offer_text ? { text: card.offer_text, at: card.offer_at } : null,
      birthdayToday: card.birthday === localParts().md, createdAt: card.created_at,
    };
  }

  function createCard({ name, birthday, phone, ref } = {}) {
    const referrer = ref ? byCode(ref) : null;
    const card = {
      id: crypto.randomUUID(), code: newCode(), token: randomString(24, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'),
      name: cleanText(name, 40), birthday: normalizeBirthday(birthday), phone: cleanPhone(phone),
      stamps: 0, rewards: 0, total_stamps: 0, total_redeemed: 0, visits: 0, last_visit_at: null,
      offer_text: null, offer_at: null, notice_text: null, notice_at: null,
      referred_by: referrer?.id || null, referral_paid: 0, wallet: false, push: false, created_at: nowIso(),
    };
    S.cards.push(card);
    logEvent(card.id, 'join', 1);
    return card;
  }

  function sendToCard(card, kind, body, { setOffer = true, messageId = null, notify = true } = {}) {
    let mid = messageId;
    if (!mid) mid = addMessage({ kind, body, audience: 1 }).id;
    const now = nowIso();
    if (setOffer) { card.offer_text = body; card.offer_at = now; }
    if (notify) { card.notice_text = body; card.notice_at = now; }
    S.cardMessages.push({ card_id: card.id, message_id: mid, kind, at: now });
    const reached = Boolean(card.wallet || card.push);
    if (notify) onNotify({ token: card.token, title: settings().program_name, body, kind });
    if (!messageId && reached) { const m = S.messages.find((x) => x.id === mid); if (m) m.delivered = 1; }
    return { web: card.push, apple: card.wallet };
  }

  function applyStamps(card, count, type, staff) {
    const per = Number(settings().stamps_per_reward);
    let stamps = card.stamps + count; let earned = 0;
    while (stamps >= per) { stamps -= per; earned++; }
    card.stamps = stamps; card.rewards += earned; card.total_stamps += count;
    logEvent(card.id, type, count, staff);
    if (earned) logEvent(card.id, 'reward', earned, staff);
    return earned;
  }

  function addStamps(card, { count = 1, staff = null, force = false } = {}) {
    const n = Math.trunc(Number(count));
    if (!(n >= 1 && n <= 10)) throw new LoyaltyError('bad_count', 'عدد الأختام لازم يكون من 1 إلى 10');
    const last = lastStamp(card.id);
    if (last && !force) {
      const secs = Math.round((Date.now() - Date.parse(last)) / 1000);
      if (secs < RECENT_STAMP_SECONDS) throw new LoyaltyError('recent_stamp', `انضاف ختم لهذا الكارت قبل ${secs} ثانية. متأكد تريد تضيف مرة ثانية؟`, 409, { seconds: secs });
    }
    const firstEver = card.total_stamps === 0;
    const earned = applyStamps(card, n, 'stamp', staff);
    card.visits += 1; card.last_visit_at = nowIso();
    const s = settings();
    const left = Number(s.stamps_per_reward) - card.stamps;
    const body = earned ? `مبروك 🎉 ${s.reward_name} جاهز! ورّي الكارت للكاشير وخذه` : `ختم جديد ☕ باقي ${left} على ${s.reward_name}`;
    sendToCard(card, earned ? 'reward' : 'stamp', body, { setOffer: false });
    let referral = null;
    if (firstEver && card.referred_by && !card.referral_paid && s.referral_enabled) {
      card.referral_paid = 1;
      const referrer = byId(card.referred_by);
      if (referrer) {
        const rEarned = applyStamps(referrer, 1, 'bonus', 'referral');
        const who = card.name ? `صديقك ${card.name}` : 'صديقك';
        sendToCard(referrer, 'referral', rEarned ? `${who} زارنا لأول مرة 💛 وصار عندك ${s.reward_name}!` : `${who} زارنا لأول مرة 💛 لولو ضافتلك ختم هدية`, { setOffer: false });
        referral = { referrerCode: referrer.code };
      }
    }
    return { card, earned, referral };
  }

  function redeem(card, { staff = null } = {}) {
    if (card.rewards < 1) throw new LoyaltyError('no_reward', 'ما عنده مشروب مجاني حالياً');
    card.rewards -= 1; card.total_redeemed += 1;
    logEvent(card.id, 'redeem', 1, staff);
    sendToCard(card, 'redeem', 'بالعافية 💛 استمتع بمشروبك المجاني من لولو', { setOffer: false, notify: false });
    return { card };
  }

  function giftReward(card, { staff = null, note = null } = {}) {
    card.rewards += 1;
    logEvent(card.id, 'bonus', 1, staff || 'gift');
    sendToCard(card, 'gift', cleanText(note, 160) || `لولو حاطتلك ${settings().reward_name} هدية 🎁`, { setOffer: true });
    return { card };
  }

  const SEGMENTS = {
    all: () => true,
    active: (c) => c.last_visit_at && c.last_visit_at >= daysAgoIso(30),
    inactive: (c) => !c.last_visit_at || c.last_visit_at < daysAgoIso(30),
    rewards: (c) => c.rewards > 0,
  };
  const segmentCount = (seg) => S.cards.filter(SEGMENTS[seg] || SEGMENTS.all).length;

  function broadcast(text, segment = 'all', kind = 'broadcast') {
    const body = cleanText(text, 160);
    if (!body) throw new LoyaltyError('empty', 'اكتب نص العرض أول');
    const seg = SEGMENTS[segment] ? segment : 'all';
    const cards = S.cards.filter(SEGMENTS[seg]);
    const msg = addMessage({ kind, body, segment: seg, audience: cards.length });
    let delivered = 0;
    for (const c of cards) { const r = sendToCard(c, kind, body, { setOffer: true, messageId: msg.id }); if (r.web || r.apple) delivered++; }
    msg.delivered = delivered;
    return { id: msg.id, audience: cards.length, delivered };
  }

  function sendMany(cards, kind, body, prepare) {
    if (!cards.length) return { audience: 0, delivered: 0 };
    const msg = addMessage({ kind, body, segment: 'auto', audience: cards.length });
    let delivered = 0;
    for (const c of cards) { if (prepare) prepare(c); const r = sendToCard(c, kind, body, { setOffer: true, messageId: msg.id }); if (r.web || r.apple) delivered++; }
    msg.delivered = delivered;
    return { audience: cards.length, delivered };
  }

  function runAutomations() {
    const s = settings(); const lp = localParts();
    S.lastAutoRun = lp.ymd;
    const result = { skipped: false, date: lp.ymd, birthday: { audience: 0, delivered: 0 }, winback: { audience: 0, delivered: 0 } };
    const done = new Set();
    if (s.birthday_enabled) {
      const keys = birthdayKeysFor(); const since = daysAgoIso(300);
      const cards = S.cards.filter((c) => keys.includes(c.birthday)
        && !S.cardMessages.some((m) => m.card_id === c.id && m.kind === 'birthday' && m.at >= since));
      result.birthday = sendMany(cards, 'birthday', s.birthday_text, (c) => {
        done.add(c.id);
        if (s.birthday_gift) { c.rewards += 1; logEvent(c.id, 'bonus', 1, 'birthday'); }
      });
    }
    if (s.winback_enabled) {
      const cutoff = daysAgoIso(Math.max(3, Number(s.winback_days) || 14));
      const cards = S.cards.filter((c) => {
        const ref = c.last_visit_at || c.created_at;
        return ref <= cutoff && !done.has(c.id) && !S.cardMessages.some((m) => m.card_id === c.id && m.kind === 'winback' && m.at >= ref);
      });
      result.winback = sendMany(cards, 'winback', s.winback_text);
    }
    return result;
  }

  function stats() {
    const week = daysAgoIso(7);
    const stampsSince = (iso) => S.events.filter((e) => e.type === 'stamp' && e.at >= iso);
    const visited = S.cards.filter((c) => c.visits >= 1).length;
    const returning = S.cards.filter((c) => c.visits >= 2).length;
    const daily = {};
    for (const e of stampsSince(daysAgoIso(14))) {
      const d = new Date(Date.parse(e.at) + 3 * 3600000).toISOString().slice(0, 10);
      daily[d] = (daily[d] || 0) + 1;
    }
    const sum = (arr) => arr.reduce((a, e) => a + e.amount, 0);
    return {
      customers: S.cards.length,
      newThisWeek: S.cards.filter((c) => c.created_at >= week).length,
      visitsThisWeek: stampsSince(week).length,
      redeemedThisWeek: sum(S.events.filter((e) => e.type === 'redeem' && e.at >= week)),
      redeemedTotal: sum(S.events.filter((e) => e.type === 'redeem')),
      rewardsWaiting: S.cards.reduce((a, c) => a + c.rewards, 0),
      returningRate: visited ? Math.round((returning / visited) * 100) : 0,
      withWallet: S.cards.filter((c) => c.wallet).length,
      withPush: S.cards.filter((c) => c.push).length,
      inactive: segmentCount('inactive'),
      daily: Object.keys(daily).sort().map((d) => ({ d, n: daily[d] })),
    };
  }

  function listCustomers({ q = '', limit = 50 } = {}) {
    const term = String(q).trim(); const code = normalizeCode(term);
    const lim = Math.min(Math.max(Number(limit) || 50, 1), 500);
    const rows = S.cards
      .filter((c) => !term || (c.name || '').includes(term) || (c.phone || '').includes(term) || (code && c.code.includes(code)))
      .sort((a, b) => (b.last_visit_at || b.created_at).localeCompare(a.last_visit_at || a.created_at))
      .slice(0, lim);
    return rows.map((c) => ({
      code: c.code, name: c.name, birthday: c.birthday, phone: c.phone, stamps: c.stamps, rewards: c.rewards,
      visits: c.visits, lastVisitAt: c.last_visit_at, createdAt: c.created_at, totalRedeemed: c.total_redeemed,
      wallet: Boolean(c.wallet), push: Boolean(c.push),
    }));
  }

  const listMessages = (limit = 40) => S.messages
    .filter((m) => ['broadcast', 'birthday', 'winback', 'gift'].includes(m.kind) && m.audience > 0)
    .sort((a, b) => b.id - a.id).slice(0, limit)
    .map(({ id, kind, body, segment, audience, delivered, at }) => ({ id, kind, body, segment, audience, delivered, at }));

  const publicSettings = () => Object.fromEntries(Object.keys(EDITABLE).map((k) => [k, S.settings[k]]));

  function putSettings(body = {}) {
    const errors = [];
    for (const [key, rule] of Object.entries(EDITABLE)) {
      if (!(key in body)) continue;
      const v = body[key]; const [type, a, b] = rule.split(':');
      if (type === 'bool') S.settings[key] = Boolean(v);
      else if (type === 'int') {
        const n = Math.trunc(Number(v));
        if (Number.isFinite(n) && n >= Number(a) && n <= Number(b)) S.settings[key] = n; else errors.push(key);
      } else if (type === 'coord') {
        if (v === '' || v == null) { S.settings[key] = ''; continue; }
        const n = Number(v);
        if (Number.isFinite(n) && n >= Number(a) && n <= Number(b)) S.settings[key] = String(n); else errors.push(key);
      } else if (type === 'url') {
        const t = String(v || '').trim();
        if (!t || /^https:\/\/[^\s]+$/.test(t)) S.settings[key] = t; else errors.push(key);
      } else {
        const t = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 160);
        if (t) S.settings[key] = t; else errors.push(key);
      }
    }
    if (errors.length) return [400, { error: 'invalid', fields: errors, message: 'بعض القيم مو صحيحة', settings: publicSettings() }];
    return [200, { settings: publicSettings() }];
  }

  const RANK = { cashier: 1, owner: 2 };
  const notFound = (message) => [404, { error: 'not_found', message }];

  // يرجع [status, body]. role = دور الصفحة اللي طلبت (الكاشير أو صاحب المحل)
  function route(method, path, body, role) {
    const url = new URL(path, 'https://demo.invalid/');
    const p = url.pathname.replace(/^\/api/, '');
    const seg = p.split('/').filter(Boolean).map(decodeURIComponent);
    const need = (min) => { if (!(RANK[role] >= RANK[min])) throw new LoyaltyError('unauthorized', 'لازم تسجل دخول', 401); };
    const M = method.toUpperCase();

    if (p === '/brand') return [200, brandInfo()];
    if (p === '/join' && M === 'POST') { const c = createCard(body || {}); return [201, { token: c.token, code: c.code }]; }
    if (seg[0] === 'card') {
      const card = byToken(seg[1]); if (!card) return notFound('الكارت مو موجود');
      if (seg.length === 2 && M === 'GET') {
        return [200, { card: publicCard(card), brand: brandInfo(), channels: { apple: false, vapidPublicKey: 'demo' }, joinUrl: 'join.html' }];
      }
      if (seg.length === 2 && M === 'PATCH') {
        const { name, birthday, phone } = body || {};
        if (name !== undefined) card.name = cleanText(name, 40);
        if (phone !== undefined) card.phone = cleanPhone(phone);
        if (birthday !== undefined) {
          if (card.birthday) throw new LoyaltyError('birthday_locked', 'تاريخ الميلاد محفوظ، ما يتغير من هنا. كلم الكاشير إذا بيه غلط.');
          const b = normalizeBirthday(birthday); if (!b) throw new LoyaltyError('bad_birthday', 'تاريخ الميلاد مو صحيح');
          card.birthday = b;
        }
        return [200, { card: publicCard(card) }];
      }
      if (seg.length === 2 && M === 'DELETE') {
        S.cards = S.cards.filter((c) => c.id !== card.id);
        S.events = S.events.filter((e) => e.card_id !== card.id);
        S.cardMessages = S.cardMessages.filter((m) => m.card_id !== card.id);
        return [200, { ok: true }];
      }
      if (seg[2] === 'push') { card.push = M === 'POST'; return [M === 'POST' ? 201 : 200, { ok: true }]; }
    }
    if (p === '/staff/me') return [200, { role: role || null }];
    if (p === '/staff/login') return [200, { role: role || 'cashier' }];
    if (p === '/staff/logout') return [200, { ok: true }];
    if (seg[0] === 'staff' && seg[1] === 'card') {
      need('cashier');
      const card = byCode(seg[2]); if (!card) return notFound('ما لكينا كارت بهذا الكود');
      if (!seg[3]) return [200, { card: staffCard(card) }];
      if (seg[3] === 'stamp') { const r = addStamps(card, { count: body?.count ?? 1, staff: role, force: Boolean(body?.force) }); return [200, { card: staffCard(r.card), earned: r.earned, referral: r.referral }]; }
      if (seg[3] === 'redeem') return [200, { card: staffCard(redeem(card, { staff: role }).card) }];
    }
    if (seg[0] === 'admin') {
      need('owner');
      if (p === '/admin/stats') {
        return [200, {
          stats: stats(),
          segments: { all: segmentCount('all'), active: segmentCount('active'), inactive: segmentCount('inactive'), rewards: segmentCount('rewards') },
          channels: { apple: true, webPush: true, https: true },
          baseUrl: 'https://card.example',
        }];
      }
      if (p === '/admin/customers') return [200, { customers: listCustomers({ q: url.searchParams.get('q') || '', limit: url.searchParams.get('limit') }) }];
      if (p === '/admin/messages') return [200, { messages: listMessages(40) }];
      if (p === '/admin/broadcast') return [200, broadcast(body?.text, body?.segment || 'all')];
      if (seg[1] === 'card' && seg[3] === 'gift') {
        const card = byCode(seg[2]); if (!card) return notFound('ما لكينا كارت بهذا الكود');
        return [200, { card: staffCard(giftReward(card, { staff: 'owner', note: body?.note }).card) }];
      }
      if (p === '/admin/settings' && M === 'GET') {
        return [200, { settings: publicSettings(), defaults: Object.fromEntries(Object.keys(EDITABLE).map((k) => [k, DEFAULT_SETTINGS[k]])) }];
      }
      if (p === '/admin/settings' && M === 'PUT') return putSettings(body);
      if (p === '/admin/automations/run') return [200, runAutomations()];
    }
    return [404, { error: 'not_found', message: 'مو موجود' }];
  }

  function handle(method, path, body, role) {
    try { return route(method, path, body, role); } catch (err) {
      if (err instanceof LoyaltyError) return [err.status, { error: err.code, message: err.message, seconds: err.seconds }];
      console.error(err);
      return [500, { error: 'server', message: 'صار خطأ، جرّب مرة ثانية' }];
    }
  }

  return { handle, state: S, byToken };
}
