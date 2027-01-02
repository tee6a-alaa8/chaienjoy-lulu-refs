// الكارت «النايم»: كان مفعّل، وبعدين الزبون طفى الإشعارات أو الموقع من موبايله.
// ما يضيع منه شي (الأختام والنقاط والهدايا محفوظة)، بس الكود والنقاط والهدايا تتوقف لحد ما يشغّلها مرة ثانية.
// قواعد صافية بدون سيرفر وبدون متصفح: يستخدمها السيرفر وصفحة الكارت والنسخة التجريبية.

// missing: شنو ناقص حتى يشتغل الكارت (ما تفعّل أبداً، أو انطفى). off: اللي كان شغّال وانطفى بس
export function permGaps(card, settings = {}) {
  if (settings.require_perms === false || card.is_staff || card.perms_free) return { missing: [], off: [] };
  const shop = Boolean(settings.latitude && settings.longitude); // بدون موقع للمحل ما نطلب موقع الزبون
  const off = [card.notify_ok && card.notify_off ? 'notify' : '', shop && card.location_ok && card.location_off ? 'location' : ''].filter(Boolean);
  const missing = [!card.notify_ok || card.notify_off ? 'notify' : '', shop && (!card.location_ok || card.location_off) ? 'location' : ''].filter(Boolean);
  return { missing, off };
}

// شنو يگول إشعار المتصفح: هذا الجهاز كان مفعّل (had) وحالته هسة state. «ما يعرف» أو «اسألني» بالموقع مو طفي:
// الآيفون يرجع يسأل كل مرة، والأندرويد إله «هالمرة بس»
export const notifyTurnedOff = (had, state) => Boolean(had) && (state === 'denied' || state === 'default');
export const locationTurnedOff = (had, state) => Boolean(had) && state === 'denied';

// ---------- الكلام: خفيف دم، وبلا زعل ----------
const WHAT = { notify: ['الإشعارات', 'مطفية'], location: ['الموقع', 'مطفي'], both: ['الإشعارات والموقع', 'مطفيين'] };
export const offKey = (off) => (off.length > 1 ? 'both' : off[0] || 'notify');

// سطر اليوم بشاشة الكارت. كل يوم واحد: [ولد، بنت]
const SCREEN = {
  notify: [
    ['لولو دا تناديك، بس الإشعارات مطفية!', 'لولو دا تناديچ، بس الإشعارات مطفية!'],
    ['بندق حط راسه على كودك ونام، وينتظر الإشعارات ترجع', 'بندق حط راسه على كودچ ونام، وينتظر الإشعارات ترجع'],
    ['لونا غطّت كودك ببطانية لحد ما ترجع الإشعارات', 'لونا غطّت كودچ ببطانية لحد ما ترجع الإشعارات'],
  ],
  location: [
    ['لولو واگفة بباب المحل تدوّر عليك، والموقع مطفي!', 'لولو واگفة بباب المحل تدوّر عليچ، والموقع مطفي!'],
    ['بندق ماسك الخريطة بالمقلوب، وما يعرف وينك', 'بندق ماسك الخريطة بالمقلوب، وما يعرف وينچ'],
    ['لونا غطّت كودك ببطانية لحد ما يرجع الموقع', 'لونا غطّت كودچ ببطانية لحد ما يرجع الموقع'],
  ],
  both: [
    ['كارتك أخذ غفوة: الإشعارات والموقع مطفيين', 'كارتچ أخذ غفوة: الإشعارات والموقع مطفيين'],
    ['بندق ولونا نايمين على كودك، وينتظروك تصحّيهم', 'بندق ولونا نايمين على كودچ، وينتظروچ تصحّيهم'],
  ],
};
export function sleepCopy(gender, off, day = 0) {
  const f = gender === 'f' ? 1 : 0; const g = (m, w) => (f ? w : m); const k = offKey(off); const list = SCREEN[k];
  return {
    title: g('كارتك نايم', 'كارتچ نايم'),
    line: list[((day % list.length) + list.length) % list.length][f],
    safe: g('أختامك ونقاطك وهداياك محفوظة كلها. بس الكود والنقاط والهدايا واگفة لحد ما تشغّل', 'أختامچ ونقاطچ وهداياچ محفوظة كلها. بس الكود والنقاط والهدايا واگفة لحد ما تشغّلين') + ` ${WHAT[k][0]} مرة ثانية.`,
    button: g('صحّي كارتك', 'صحّي كارتچ'),
    done: g('صباح الخير! رجع كارتك يشتغل ☀️', 'صباح الخير! رجع كارتچ يشتغل ☀️'),
  };
}

// رسالة الكاشير (تطلع لما يمسح كارت نايم). then: شنو يصير بعد ما يصحى
export function sleepCashier(gender, off, then = 'وبعدها ينحط الختم') {
  const f = gender === 'f'; const k = offKey(off);
  return `كارت ${f ? 'الزبونة' : 'الزبون'} نايم 😴 لأن ${WHAT[k][0]} ${WHAT[k][1]}. خلّي${f ? 'ها تفتح كارتها وتضغط «صحّي كارتچ»' : 'ه يفتح كارته ويضغط «صحّي كارتك»'}، ${then}. ${f ? 'أختامها محفوظة.' : 'أختامه محفوظة.'}`;
}

// ---------- التذكير: قليل ويتباعد، حتى ما يزعج ----------
// أول تذكير بعد يوم، وبعدها 3 أيام، أسبوع، أسبوعين، وبعدين كل 3 أسابيع
export const WAKE_GAPS = [1, 3, 7, 14, 21];
const DAY = 86400000;
export function wakeDue(card, now = Date.now()) {
  const since = [card.notify_off, card.location_off].filter(Boolean).sort().pop(); if (!since) return false;
  const last = card.wake_at && card.wake_at > since ? card.wake_at : since; const n = card.wake_at && card.wake_at > since ? Number(card.wake_n) || 0 : 0;
  return now - Date.parse(last) >= WAKE_GAPS[Math.min(n, WAKE_GAPS.length - 1)] * DAY - 3600000; // ساعة سماح حتى ما يتأخر يوم كامل
}
// {name} الاسم، {off} «الموقع مطفي»، {on} «الموقع». كل جملة: [ولد، بنت]
const REMIND = [
  ['{name}، لونا تدوّر عليك و{off} 🐾 ضغطة وحدة، وترجع نقاطك وهداياك تشتغل', '{name}، لونا تدوّر عليچ و{off} 🐾 ضغطة وحدة، وترجع نقاطچ وهداياچ تشتغل'],
  ['{name}، كودك نايم والكاشير يمشي على أطراف أصابعه 🤫 افتح كارتك وصحّيه', '{name}، كودچ نايم والكاشير يمشي على أطراف أصابعه 🤫 افتحي كارتچ وصحّيه'],
  ['أختامك محفوظة وتنتظرك يا {name} ☕ بس {off}. شغّلها من كارتك، ونكمل الطريق للكوب المجاني', 'أختامچ محفوظة وتنتظرچ يا {name} ☕ بس {off}. شغّليها من كارتچ، ونكمل الطريق للكوب المجاني'],
  ['بندق ماسك الخريطة بالمقلوب ويدوّر عليك يا {name} 🦦 شغّل {on}، وخلّيه يرتاح', 'بندق ماسك الخريطة بالمقلوب ويدوّر عليچ يا {name} 🦦 شغّلي {on}، وخلّيه يرتاح'],
  ['{name}، مشروبك الجاي يحتاج كارت صاحي 😄 شغّل {on}، ونرجع نعدّ أختامك سوية', '{name}، مشروبچ الجاي يحتاج كارت صاحي 😄 شغّلي {on}، ونرجع نعدّ أختامچ سوية'],
];
export const wakeTitle = (gender) => (gender === 'f' ? 'كارتچ نايم 😴' : 'كارتك نايم 😴');
export function wakeText(card, off, n = 0) {
  const k = offKey(off); const one = REMIND[n % REMIND.length][card.gender === 'f' ? 1 : 0];
  const line = k === 'location' ? one.replace('شغّلها من', 'شغّله من').replace('شغّليها من', 'شغّليه من') : k === 'both' ? one.replace('شغّلها من', 'شغّلهم من').replace('شغّليها من', 'شغّليهم من') : one;
  return line.replace('{off}', `${WHAT[k][0]} ${WHAT[k][1]}`).replace('{on}', WHAT[k][0]);
}
