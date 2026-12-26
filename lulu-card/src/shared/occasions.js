// المواسم والمناسبات: الجمعة ودعاؤها، رمضان والفطور، الأعياد، امتحانات الطلاب، و«فخورين بيك».
// ملف مشترك: نفس الجمل ونفس الحسابات بالسيرفر وبالنسخة التجريبية وبلوحة المالك.
// القاعدة: رمضان والمناسبات والامتحانات ما يطلع منها شي إلا إذا صاحب المحل حدد اليوم ووافق عليه.
import { genderize, pickPhrase, firstName, ymdPlus, ymdDiff, dayLabel, ramadanDay } from './program.js';

const pad = (n) => String(n).padStart(2, '0');
const isYmd = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`));
const clamp = (v, a, b, d) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
export const weekNo = (ymd) => Math.floor((Date.parse(`${ymd}T12:00:00Z`) / 86400000 + 4) / 7);
export const isFriday = (ymd) => new Date(`${ymd}T12:00:00Z`).getUTCDay() === 5;

// ================= وقت المغرب بالموصل =================
// حساب فلكي لغروب الشمس بموقع المحل (دقته بحدود دقيقة)، وبغداد ثابتة على +3.
// adjust: دقائق يضيفها صاحب المحل حتى يطابق إمساكية المدينة. ما نقرّب لليچوا أبداً، حتى ما أحد يفطر قبل الأذان.
export function maghribMinutes(ymd, lat = 36.385, lng = 43.153, adjust = 0) {
  const [y, m, d] = ymd.split('-').map(Number);
  const jd = Date.UTC(y, m - 1, d, 15) / 86400000 + 2440587.5; // الساعة 6 المغرب بتوقيت بغداد
  const t = (jd - 2451545) / 36525; const rad = Math.PI / 180;
  const L0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360; const M = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const C = Math.sin(M * rad) * (1.914602 - t * (0.004817 + 0.000014 * t)) + Math.sin(2 * M * rad) * (0.019993 - 0.000101 * t) + Math.sin(3 * M * rad) * 0.000289;
  const om = 125.04 - 1934.136 * t; const lam = L0 + C - 0.00569 - 0.00478 * Math.sin(om * rad);
  const eps = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om * rad);
  const dec = Math.asin(Math.sin(eps * rad) * Math.sin(lam * rad)); const vy = Math.tan((eps / 2) * rad) ** 2;
  const eqt = 4 / rad * (vy * Math.sin(2 * L0 * rad) - 2 * e * Math.sin(M * rad) + 4 * e * vy * Math.sin(M * rad) * Math.cos(2 * L0 * rad) - 0.5 * vy * vy * Math.sin(4 * L0 * rad) - 1.25 * e * e * Math.sin(2 * M * rad));
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
  return Math.ceil(720 - 4 * (lng - ha) - eqt + 180) + clamp(adjust, -10, 30, 0);
}
export const clock = (min) => `${((Math.floor(min / 60) + 11) % 12) + 1}:${pad(min % 60)}`;
// اللحظة نفسها (بغداد +3 بدون توقيت صيفي)
const atMinute = (ymd, min) => Date.parse(`${ymd}T00:00:00+03:00`) + min * 60000;
export function leftWord(min) {
  const h = Math.floor(min / 60); const m = min % 60;
  const mm = m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : m <= 10 ? `${m} دقايق` : `${m} دقيقة`; const hh = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : h <= 10 ? `${h} ساعات` : `${h} ساعة`;
  return !h ? mm : !m ? hh : `${hh} و${mm}`;
}

// ================= جمل الجمعة =================
// كل جمعة: تهنئة + دعاء. القائمتين مختلفات بالطول، فالتركيبة ما تنعاد إلا بعد سنين.
export const FRIDAY_GREETINGS_M = [
  'جمعة مباركة يا {name} 🤍', 'جمعتك نور وخير يا {name} 🌿', 'صباح الجمعة يا {name}، عساها جمعة خير عليك وعلى أهلك 🤍', 'يا {name}، جمعة طيبة مثل قلبك ✨',
  'جمعة مباركة يا {name}، من عائلة لولو لعائلتك 🏮', 'يا {name}، بهاليوم المبارك تذكّرناك بالخير 🌙', 'جمعة هادية ومباركة يا {name} 🕊️', '{name}، جمعتك مباركة وأيامك أحلى 💛',
  'عائلة لولو تگلك جمعة مباركة يا {name} 🤍', 'يا {name}، خير يوم طلعت عليه الشمس يوم الجمعة ☀️ جمعة مباركة', 'جمعة مباركة يا {name}، نتمنالك يوم كله راحة 🌿',
];
export const FRIDAY_GREETINGS_F = [
  'جمعة مباركة يا {name} 🤍', 'جمعتچ نور وخير يا {name} 🌿', 'صباح الجمعة يا {name}، عساها جمعة خير عليچ وعلى أهلچ 🤍', 'يا {name}، جمعة طيبة مثل قلبچ ✨',
  'جمعة مباركة يا {name}، من عائلة لولو لعائلتچ 🏮', 'يا {name}، بهاليوم المبارك تذكّرناچ بالخير 🌙', 'جمعة هادية ومباركة يا {name} 🕊️', '{name}، جمعتچ مباركة وأيامچ أحلى 💛',
  'عائلة لولو تگلچ جمعة مباركة يا {name} 🤍', 'يا {name}، خير يوم طلعت عليه الشمس يوم الجمعة ☀️ جمعة مباركة', 'جمعة مباركة يا {name}، نتمنالچ يوم كله راحة 🌿',
];
export const FRIDAY_DUAS_M = [
  'الله يجعل لك من كل همٍّ فرجاً ومن كل ضيقٍ مخرجاً', 'الله يفتحلك أبواب الرزق من حيث لا تحتسب', 'الله يحفظك ويحفظلك أهلك وأحبابك', 'الله يستجيب كل دعوة بقلبك',
  'الله يرزقك راحة البال وطيب الأيام', 'الله يشرح صدرك وييسّر أمرك', 'الله يكتبلك الخير وين ما كان ويرضيك بيه', 'الله يبارك بعمرك وصحتك ورزقك',
  'الله يرحم أمواتنا وأمواتكم ويجمعنا وياهم بالجنة', 'الله يشفي كل مريض ويفرّح قلوب أهله', 'الله يجعل أيامك الجاية أحلى من اللي راحت', 'الله يبعد عنك كل سوء ويقرّبك من كل خير',
  'الله يوفّقك بكل خطوة ويجبر بخاطرك', 'الله يديم الأمان على الموصل وأهلها', 'الله يملي بيتك محبة وبركة', 'الله يرزقك من فضله ويغنيك عن سواه',
];
export const FRIDAY_DUAS_F = [
  'الله يجعل لچ من كل همٍّ فرجاً ومن كل ضيقٍ مخرجاً', 'الله يفتحلچ أبواب الرزق من حيث لا تحتسبين', 'الله يحفظچ ويحفظلچ أهلچ وأحبابچ', 'الله يستجيب كل دعوة بقلبچ',
  'الله يرزقچ راحة البال وطيب الأيام', 'الله يشرح صدرچ وييسّر أمرچ', 'الله يكتبلچ الخير وين ما كان ويرضيچ بيه', 'الله يبارك بعمرچ وصحتچ ورزقچ',
  'الله يرحم أمواتنا وأمواتكم ويجمعنا وياهم بالجنة', 'الله يشفي كل مريض ويفرّح قلوب أهله', 'الله يجعل أيامچ الجاية أحلى من اللي راحت', 'الله يبعد عنچ كل سوء ويقرّبچ من كل خير',
  'الله يوفّقچ بكل خطوة ويجبر بخاطرچ', 'الله يديم الأمان على الموصل وأهلها', 'الله يملي بيتچ محبة وبركة', 'الله يرزقچ من فضله ويغنيچ عن سواه',
];
const byWeek = (list, w) => (list.length ? list[((w % list.length) + list.length) % list.length] : '');
const listOf = (s, key, gender, m, f) => { const own = s?.[`${key}_${gender === 'f' ? 'f' : 'm'}`]; const l = (Array.isArray(own) ? own : []).filter((x) => String(x).trim()); return l.length ? l : gender === 'f' ? f : m; };
export function fridayMessage(s, gender, ymd) {
  const w = weekNo(ymd); const hi = byWeek(listOf(s, 'friday_texts', gender, FRIDAY_GREETINGS_M, FRIDAY_GREETINGS_F), w);
  const dua = byWeek(listOf(s, 'friday_duas', gender, FRIDAY_DUAS_M, FRIDAY_DUAS_F), w);
  return s?.friday_dua === false ? hi : `${hi}${/\p{Extended_Pictographic}\uFE0F?\s*$/u.test(hi) ? '' : '.'} ${dua} 🤲`;
}

// ================= فخورين بيك =================
export const PRIDE_TEXTS_M = [
  'يا {name}، إحنا فخورين إنك واحد من عائلة CHA i ENJOY 💛', 'المكان يحلى بناسه يا {name}، وانت من أحلى ناسه 🌟', '{name}، زبون مثلك وسام على صدرنا 🏅 شكراً لأنك ويانا',
  'كل مرة تدخل من الباب يا {name}، اليوم يصير أحلى إلنا ✨', 'يا {name}، ثقتك بينا أغلى من أي شي. فخورين بيك 💛', 'لو المحل يحچي يا {name}، چان گال: هذا من أهل البيت 🏮',
  '{name}، اسمك بعائلة لولو مكتوب بالذهب ✨ نعتز بيك', 'إحنا نكبر بناس مثلك يا {name} 🌱 شكراً على كل زيارة', 'يا {name}، تعبنا يهون من نشوفك راضي 💛 فخورين إنك اخترتنا', 'بين كل الأماكن اخترتنا يا {name}، وهذا شرف إلنا 🏮',
];
export const PRIDE_TEXTS_F = [
  'يا {name}، إحنا فخورين إنچ وحدة من عائلة CHA i ENJOY 💛', 'المكان يحلى بناسه يا {name}، وانتِ من أحلى ناسه 🌟', '{name}، زبونة مثلچ وسام على صدرنا 🏅 شكراً لأنچ ويانا',
  'كل مرة تدخلين من الباب يا {name}، اليوم يصير أحلى إلنا ✨', 'يا {name}، ثقتچ بينا أغلى من أي شي. فخورين بيچ 💛', 'لو المحل يحچي يا {name}، چان گال: هاي من أهل البيت 🏮',
  '{name}، اسمچ بعائلة لولو مكتوب بالذهب ✨ نعتز بيچ', 'إحنا نكبر بناس مثلچ يا {name} 🌱 شكراً على كل زيارة', 'يا {name}، تعبنا يهون من نشوفچ راضية 💛 فخورين إنچ اخترتينا', 'بين كل الأماكن اخترتينا يا {name}، وهذا شرف إلنا 🏮',
];

// ================= الامتحانات (للطلاب بس) =================
export const EXAM_START = {
  m: ['{name}، وصلت الامتحانات 📚 الله يوفّقك ويفتح عليك، وإحنا واثقين بيك 💛', 'يا {name}، تعبك ما يضيع. اللهم لا سهل إلا ما جعلته سهلاً 🤲 بالتوفيق من كل عائلة لولو', '{name}، توكّل على الله وادخل امتحاناتك بقلب قوي 💪 إحنا وياك بالدعاء'],
  f: ['{name}، وصلت الامتحانات 📚 الله يوفّقچ ويفتح عليچ، وإحنا واثقين بيچ 💛', 'يا {name}، تعبچ ما يضيع. اللهم لا سهل إلا ما جعلته سهلاً 🤲 بالتوفيق من كل عائلة لولو', '{name}، توكّلي على الله وادخلي امتحاناتچ بقلب قوي 💪 إحنا وياچ بالدعاء'],
};
export const EXAM_MID = {
  m: ['الله يثبّت كل معلومة بقلبك يا {name} 🤲 كمّل، وإحنا وياك', '{name}، خذ نفس وارتاح شوية ☕ واللهم ذكّره ما نسي وعلّمه ما جهل', 'يا {name}، كل سؤال تحله يقرّبك من حلمك 🌟 الله وياك', 'سهرك اليوم فرحة باچر يا {name} 📚 الله يقوّيك وييسّرلك', '{name}، عائلة لولو كلها تدعيلك 🤲 شد حيلك يا بطل', 'يا {name}، انت گدها وأكثر 💪 الله يسهّل عليك كل امتحان', 'نام زين واتوكل على الله يا {name} 🌙 باچر يومك إن شاء الله'],
  f: ['الله يثبّت كل معلومة بقلبچ يا {name} 🤲 كمّلي، وإحنا وياچ', '{name}، خذي نفس وارتاحي شوية ☕ واللهم ذكّرها ما نسيت وعلّمها ما جهلت', 'يا {name}، كل سؤال تحلينه يقرّبچ من حلمچ 🌟 الله وياچ', 'سهرچ اليوم فرحة باچر يا {name} 📚 الله يقوّيچ وييسّرلچ', '{name}، عائلة لولو كلها تدعيلچ 🤲 شدي حيلچ يا بطلة', 'يا {name}، انتِ گدها وأكثر 💪 الله يسهّل عليچ كل امتحان', 'نامي زين واتوكلي على الله يا {name} 🌙 باچر يومچ إن شاء الله'],
};
export const EXAM_END = {
  m: ['خلصت الامتحانات يا {name} 🎉 تعبت وتستاهل ترتاح. الله يبشّرك بأحلى نتيجة، وكوب الراحة ينتظرك بـ CHA i ENJOY', '{name}، سويت اللي عليك والباقي على الله 🤲 فخورين بيك. تعال نحتفل بآخر امتحان 🥳'],
  f: ['خلصت الامتحانات يا {name} 🎉 تعبتي وتستاهلين ترتاحين. الله يبشّرچ بأحلى نتيجة، وكوب الراحة ينتظرچ بـ CHA i ENJOY', '{name}، سويتي اللي عليچ والباقي على الله 🤲 فخورين بيچ. تعالي نحتفل بآخر امتحان 🥳'],
};
export function examView(s, ymd) {
  const ok = s?.exam_ok === true && isYmd(s.exam_from) && isYmd(s.exam_to) && s.exam_to >= s.exam_from;
  return { ok, on: ok && ymd >= s.exam_from && ymd <= s.exam_to, day: ok ? ymdDiff(ymd, s.exam_from) + 1 : 0 };
}
// أي جملة توصل اليوم؟ ليلة أول امتحان (أو أول يوم إذا توافقوا متأخر)، وكل كم يوم، وثاني يوم بعد ما تخلص
export function examStep(s, ymd) {
  const v = examView(s, ymd); if (!v.ok) return null;
  if (ymd === ymdPlus(s.exam_from, -1) || (ymd === s.exam_from && s.last_exam_run !== ymdPlus(s.exam_from, -1))) return 'start';
  if (ymd === ymdPlus(s.exam_to, 1)) return 'end';
  return v.on && v.day > 1 && (v.day - 1) % clamp(s.exam_every, 1, 14, 4) === 0 ? 'mid' : null;
}
export const examMessage = (step, gender, seed) => pickPhrase((step === 'start' ? EXAM_START : step === 'end' ? EXAM_END : EXAM_MID)[gender === 'f' ? 'f' : 'm'], seed);

// ================= رمضان =================
// {left} هنا مو الأختام: نستخدم {iftar} وقت المغرب و{iftarleft} كم باقي
export const RAMADAN_HELLO = {
  m: ['رمضان كريم يا {name} 🌙 الله يتقبّل صيامك وقيامك، ويعوده عليك وعلى أهلك بالخير. من عائلة CHA i ENJOY لبيتكم 🏮', 'مبارك عليك الشهر يا {name} 🌙 الله يجعله شهر رحمة وراحة إلك ولكل أهلك 🤍'],
  f: ['رمضان كريم يا {name} 🌙 الله يتقبّل صيامچ وقيامچ، ويعوده عليچ وعلى أهلچ بالخير. من عائلة CHA i ENJOY لبيتكم 🏮', 'مبارك عليچ الشهر يا {name} 🌙 الله يجعله شهر رحمة وراحة إلچ ولكل أهلچ 🤍'],
};
export const RAMADAN_BEFORE_M = [
  'هانت يا {name} 🌙 باقي {iftarleft} على الفطور. الله يتقبّل صيامك، وحلوياتنا حاضرة إذا تحب تكمّل بيها السفرة 🍰',
  '{name}، باقي {iftarleft} على المغرب ({iftar}) 🤲 لا تنسانا من دعوة الصائم، وبعد الفطور كوبك نحضّره بحب ☕',
  'تعب اليوم صار أجر يا {name} ✨ باقي {iftarleft}. فكّر شنو تشتهي بعد الفطور وإحنا نجهّزه 🧋',
  'يا {name}، ريحة الفطور بدت 🍲 باقي {iftarleft}. خذ وياك مشروب بارد من CHA i ENJOY ويحلى الفطور بيه 🥭',
  'الله يقوّيك يا {name} 🌙 باقي {iftarleft} بس. ساغو بارد وحلو على السفرة؟ مر خذه قبل المغرب 🥤',
  '{name}، للصائم فرحتان، والأولى باقيلها {iftarleft} 🤍 صياماً مقبولاً',
  'العزيمة اليوم عندكم يا {name}؟ 🍽️ باقي {iftarleft}. الحلو والمشروبات تلگونها يمنا 🍰',
  'لا تستعجل بالطريق يا {name} 🚗 باقي {iftarleft} على الفطور، وسلامتك أهم. نشوفك بعد المغرب 🌙',
  'باقي {iftarleft} على فطورك يا {name} 🤲 الله يستجيب دعاءك بهالساعة المباركة',
  'يا {name}، ابدأ بالتمر والمي، والختام الحلو يمنا 😋 باقي {iftarleft}',
];
export const RAMADAN_BEFORE_F = [
  'هانت يا {name} 🌙 باقي {iftarleft} على الفطور. الله يتقبّل صيامچ، وحلوياتنا حاضرة إذا تحبين تكمّلين بيها السفرة 🍰',
  '{name}، باقي {iftarleft} على المغرب ({iftar}) 🤲 لا تنسينا من دعوة الصائم، وبعد الفطور كوبچ نحضّره بحب ☕',
  'تعب اليوم صار أجر يا {name} ✨ باقي {iftarleft}. فكّري شنو تشتهين بعد الفطور وإحنا نجهّزه 🧋',
  'يا {name}، ريحة الفطور بدت 🍲 باقي {iftarleft}. خذي وياچ مشروب بارد من CHA i ENJOY ويحلى الفطور بيه 🥭',
  'الله يقوّيچ يا {name} 🌙 باقي {iftarleft} بس. ساغو بارد وحلو على السفرة؟ مري خذيه قبل المغرب 🥤',
  '{name}، للصائم فرحتان، والأولى باقيلها {iftarleft} 🤍 صياماً مقبولاً',
  'العزيمة اليوم عندكم يا {name}؟ 🍽️ باقي {iftarleft}. الحلو والمشروبات تلگونها يمنا 🍰',
  'لا تستعجلين بالطريق يا {name} 🚗 باقي {iftarleft} على الفطور، وسلامتچ أهم. نشوفچ بعد المغرب 🌙',
  'باقي {iftarleft} على فطورچ يا {name} 🤲 الله يستجيب دعاءچ بهالساعة المباركة',
  'يا {name}، ابدي بالتمر والمي، والختام الحلو يمنا 😋 باقي {iftarleft}',
];
export const RAMADAN_AFTER_M = [
  'تقبّل الله صيامك يا {name} 🌙 الفطور خلص، والسهرة تبدي من CHA i ENJOY ☕ ننتظرك',
  'فطور هني يا {name} 🤍 جيب أهلك وربعك، وسهرة رمضان أحلى يمنا 🏮', 'بعد الفطور والتراويح، كوبك المفضل ينتظرك يا {name} 🧋', 'يا {name}، شنو يكمّل ليلة رمضان؟ لمّة حلوة ومشروب من اختيارك ✨ مكانكم محجوز بقلبنا',
  'ذهب الظمأ وابتلّت العروق وثبت الأجر إن شاء الله 🤲 صحة وعافية يا {name}، ونشوفك بالسهرة', '{name}، حلوياتنا جاهزة وتنتظر السهرة 🍰 نص ساعة وياك وويا أهلك تستاهل', 'ليالي رمضان ما تنعاد يا {name} 🌙 خلي ذكرى الليلة يمنا ويا اللي تحبهم',
  'هضمت الفطور يا {name}؟ 😄 لاتيه دافي أو ساغو بارد، وانت اختار', 'كل ختم برمضان يقرّبك من كوبك المجاني يا {name} 🎁 الليلة خوش وقت',
];
export const RAMADAN_AFTER_F = [
  'تقبّل الله صيامچ يا {name} 🌙 الفطور خلص، والسهرة تبدي من CHA i ENJOY ☕ ننتظرچ',
  'فطور هني يا {name} 🤍 جيبي أهلچ وصديقاتچ، وسهرة رمضان أحلى يمنا 🏮', 'بعد الفطور والتراويح، كوبچ المفضل ينتظرچ يا {name} 🧋', 'يا {name}، شنو يكمّل ليلة رمضان؟ لمّة حلوة ومشروب من اختيارچ ✨ مكانكم محجوز بقلبنا',
  'ذهب الظمأ وابتلّت العروق وثبت الأجر إن شاء الله 🤲 صحة وعافية يا {name}، ونشوفچ بالسهرة', '{name}، حلوياتنا جاهزة وتنتظر السهرة 🍰 نص ساعة وياچ وويا أهلچ تستاهل', 'ليالي رمضان ما تنعاد يا {name} 🌙 خلي ذكرى الليلة يمنا ويا اللي تحبينهم',
  'هضمتي الفطور يا {name}؟ 😄 لاتيه دافي أو ساغو بارد، وانتِ اختاري', 'كل ختم برمضان يقرّبچ من كوبچ المجاني يا {name} 🎁 الليلة خوش وقت',
];
// آخر عشر أيام: دعاء بس، بدون تسويق
export const RAMADAN_LAST = {
  m: ['العشر الأواخر يا {name} 🌙 اللهم إنك عفو تحب العفو فاعفُ عنا. لا تنسانا من دعائك', 'يا {name}، الله يبلّغك ليلة القدر ويكتبلك بيها كل خير 🤲', '{name}، أيام وتودّعنا أيامه الحلوة 🤍 الله يتقبّل منك صيام الشهر كله'],
  f: ['العشر الأواخر يا {name} 🌙 اللهم إنك عفو تحب العفو فاعفُ عنا. لا تنسينا من دعائچ', 'يا {name}، الله يبلّغچ ليلة القدر ويكتبلچ بيها كل خير 🤲', '{name}، أيام وتودّعنا أيامه الحلوة 🤍 الله يتقبّل منچ صيام الشهر كله'],
};
// الإمساكية: إذا صاحب المحل لصق أوقاتها (سطر لكل يوم)، هي اللي تمشي بدل الحساب
export function parseTimes(v) {
  const list = (Array.isArray(v) ? v : String(v || '').split(/[\n,،]+/)).map((x) => String(x).replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim()).filter(Boolean);
  return list.map((x) => { const m = x.match(/(\d{1,2})[:.](\d{2})\s*(?:م|pm)?\s*$/i); if (!m) return null; const h = Number(m[1]) % 12; const mm = Number(m[2]); return mm < 60 ? (h + 12) * 60 + mm : null; });
}
export function iftarMinutes(s, ymd) {
  const own = Array.isArray(s?.ramadan_times) ? s.ramadan_times[ymdDiff(ymd, s.ramadan_from)] : null;
  return Number.isInteger(own) ? own : maghribMinutes(ymd, ...shopAt(s), s?.ramadan_adjust);
}
// يطابق الإمساكية ويا الحساب: أي وقت بعيد أكثر من 12 دقيقة أغلب الظن غلط كتابة
export function checkTimes(list, s, from, days) {
  const bad = []; list.forEach((m, i) => { const calc = maghribMinutes(ymdPlus(from, i), ...shopAt(s), 0); if (m == null || Math.abs(m - calc) > 12) bad.push(i + 1); });
  return { bad, short: list.length < days };
}
export const iftarTable = (s, from, days) => Array.from({ length: days }, (_, i) => { const ymd = ymdPlus(from, i); const m = iftarMinutes({ ...s, ramadan_from: from }, ymd); return { day: i + 1, ymd, label: dayLabel(ymd), iftar: clock(m) }; });

const shopAt = (s) => [Number(s?.latitude) || 36.385, Number(s?.longitude) || 43.153];
// وضع رمضان هسه. lp: { ymd } بتوقيت بغداد
export function ramadanView(s, ymd, now = Date.now()) {
  const day = ramadanDay(s, ymd); if (!day) return null; const days = clamp(s.ramadan_days, 29, 30, 30);
  const min = iftarMinutes(s, ymd); const at = atMinute(ymd, min); const left = Math.ceil((at - now) / 60000);
  return { day, days, iftar: clock(min), at: new Date(at).toISOString(), left: Math.max(0, left), before: left > 0, hours: s.ramadan_hours || '' };
}
// أيام الإرسال: كل ramadan_every يوم رسالة وحدة، ومرة قبل الفطور ومرة بعده
export function ramadanStep(s, ymd, now = Date.now()) {
  const v = ramadanView(s, ymd, now); if (!v) return null;
  const every = clamp(s.ramadan_every, 1, 7, 2); const mode = ['both', 'before', 'after'].includes(s.ramadan_mode) ? s.ramadan_mode : 'both';
  if (v.day === 1 || (v.day - 1) % every !== 0) return null; // أول يوم التهنئة تكفي
  const turn = (v.day - 1) / every; const type = mode === 'both' ? (turn % 2 === 1 ? 'before' : 'after') : mode;
  const at = Date.parse(v.at); const from = type === 'before' ? at - clamp(s.ramadan_before, 15, 180, 60) * 60000 : at + clamp(s.ramadan_after, 30, 240, 90) * 60000;
  // قبل الفطور: ما نرسل إذا بقى أقل من 10 دقايق. بعد الفطور: خلال ساعتين
  const to = type === 'before' ? at - 10 * 60000 : from + 120 * 60000;
  return { type, due: now >= from && now < to, turn, view: v };
}
export function ramadanMessage(s, step, gender) {
  const f = gender === 'f';
  if (step.type === 'before' && step.view.day > 20 && step.turn % 4 === 1) return byWeek(RAMADAN_LAST[f ? 'f' : 'm'], Math.floor(step.turn / 4));
  const list = step.type === 'before' ? listOf(s, 'ramadan_before_texts', gender, RAMADAN_BEFORE_M, RAMADAN_BEFORE_F) : listOf(s, 'ramadan_after_texts', gender, RAMADAN_AFTER_M, RAMADAN_AFTER_F);
  return byWeek(list, s?.ramadan_mode === 'both' || !s?.ramadan_mode ? Math.floor(step.turn / 2) : step.turn);
}
export const fillIftar = (text, view) => String(text).replace(/\{iftarleft\}/g, view ? leftWord(view.left) : '').replace(/\{iftar\}/g, view ? view.iftar : '').replace(/\{day\}/g, view ? String(view.day) : '');

// ================= المناسبات =================
// when: md = تاريخ ثابت، hijri = [شهر، يوم] (متوقع لحد رؤية الهلال)، بدونها صاحب المحل يحدد
// to: لمن توصل (all | f | students). art: صورة البانر
const both = (...pairs) => ({ m: pairs.map((p) => genderize(p, 'm')), f: pairs.map((p) => genderize(p, 'f')) });
export const OCCASIONS = [
  { key: 'newyear', emoji: '🎆', title: 'رأس السنة الميلادية', md: '01-01', art: 'gift', texts: both(
    'سنة جديدة سعيدة يا {name} 🎆 شكراً [لأنك|لأنچ] كنت[|ي] ويانا، والجاي أحلى سوا 💛', 'كل عام و[انت|انتِ] بخير يا {name} ✨ سنة كلها صحة وفرح ونجاح. فخورين [بيك|بيچ] بعائلتنا 🏮') },
  { key: 'army', emoji: '🇮🇶', title: 'عيد الجيش العراقي', md: '01-06', art: 'star', texts: both(
    'بعيد الجيش العراقي 🇮🇶 تحية لكل من حمى هالوطن. الله يحفظ العراق وأهله، ويحفظ[ك|چ] يا {name}', 'كل عام وجيشنا والعراق بخير يا {name} 🇮🇶 الله يرحم الشهداء ويديم الأمان') },
  { key: 'isra', emoji: '🌙', title: 'ليلة الإسراء والمعراج', hijri: [7, 27], art: 'lantern', texts: both(
    'بذكرى الإسراء والمعراج 🌙 الله يفرّج هم[ك|چ] ويستجيب دعاء[ك|چ] يا {name}', 'ليلة مباركة يا {name} 🤲 الله يكتب[لك|لچ] بيها خير الدنيا والآخرة') },
  { key: 'shaban', emoji: '🌕', title: 'ليلة النصف من شعبان', hijri: [8, 15], art: 'lantern', texts: both(
    'ليلة النصف من شعبان يا {name} 🌕 الله يبلّغ[ك|چ] رمضان بصحة وعافية', 'كل عام و[انت|انتِ] بخير يا {name} 🤍 ليلة مباركة [عليك|عليچ] وعلى أهل[ك|چ]') },
  { key: 'teacher', emoji: '🍎', title: 'عيد المعلم العراقي', md: '03-01', art: 'gift', texts: both(
    'بعيد المعلم 🍎 شكراً لكل معلم ومعلمة تعبوا علينا. إذا عند[ك|چ] معلم تحب[ه|ينه] يا {name}، [گله|گوليله] اليوم شكراً 💛', 'من علّمني حرفاً 🤍 كل عام ومعلمينا بخير يا {name}') },
  { key: 'women', emoji: '🌷', title: 'يوم المرأة العالمي (للبنات)', md: '03-08', to: 'f', art: 'gift', texts: both(
    'اليوم يومچ يا {name} 🌷 شكراً على قوتچ وحنيتچ، وكل يوم وانتِ بخير', 'يا {name}، يوم المرأة يحلى بيچ 💐 فخورين إنچ من عائلتنا') },
  { key: 'fitr', emoji: '🎉', title: 'عيد الفطر المبارك', hijri: [10, 1], days: 3, art: 'crescent', texts: both(
    'عيد[ك|چ] مبارك يا {name} 🎉 تقبّل الله صيام[ك|چ]، وكل عام و[انت|انتِ] وأهل[ك|چ] بألف خير 🤍', 'عيد سعيد يا {name} 🌙✨ من عائلة لولو لعائلت[ك|چ]: أيام[ك|چ] كلها أعياد', 'كل عام و[انت|انتِ] بخير يا {name} 🎈 فرحة العيد تكمل بلمّة حلوة، والبيت بيت[ك|چ] بـ CHA i ENJOY') },
  { key: 'mother', emoji: '💐', title: 'عيد الأم', md: '03-21', art: 'gift', texts: both(
    'اليوم عيد الأم 💐 [بوس إيد|بوسي إيد] الوالدة يا {name} و[گلها|گوليلها] شكراً. وكل أم من زبائننا تاج راسنا', 'الجنة تحت أقدام الأمهات 🤍 الله يحفظ أمهاتنا ويرحم اللي راحوا. كل عام وأم[ك|چ] بخير يا {name}') },
  { key: 'nowruz', emoji: '🔥', title: 'عيد نوروز', md: '03-21', art: 'star', texts: both(
    'نوروز سعيد يا {name} 🔥🌼 ربيع جديد وأمل جديد لكل العراقيين', 'كل عام و[انت|انتِ] بخير بعيد نوروز يا {name} 🌿 نتمنا[لك|لچ] أيام كلها ربيع وفرح') },
  { key: 'labor', emoji: '🛠️', title: 'عيد العمال', md: '05-01', art: 'star', texts: both(
    'بعيد العمال 🛠️ تحية لكل إيد تتعب بالحلال. الله يعطي[ك|چ] العافية يا {name}', 'كل عام وكل من يتعب ويبني بخير 💪 الله يبارك بتعب[ك|چ] يا {name}') },
  { key: 'adha', emoji: '🐑', title: 'عيد الأضحى المبارك', hijri: [12, 10], days: 4, art: 'crescent', texts: both(
    'أضحى مبارك يا {name} 🤍 تقبّل الله طاعات[ك|چ]، وكل عام و[انت|انتِ] وأهل[ك|چ] بخير', 'عيد[ك|چ] مبارك يا {name} 🎉 الله يعوده [عليك|عليچ] بالصحة والبركة، من عائلة CHA i ENJOY 🏮', 'كل عام و[انت|انتِ] أقرب لكل أحلام[ك|چ] يا {name} ✨ العيد لمّة، والبيت بيت[ك|چ]') },
  { key: 'hijri', emoji: '🌙', title: 'رأس السنة الهجرية', hijri: [1, 1], art: 'crescent', texts: both(
    'عام هجري مبارك يا {name} 🌙 الله يجعلها سنة خير وأمان [عليك|عليچ] وعلى أهل[ك|چ]', 'سنة هجرية جديدة يا {name} 🤍 الله يكتب[لك|لچ] بيها كل اللي [تتمناه|تتمنينه]') },
  { key: 'father', emoji: '👔', title: 'يوم الأب', md: '06-21', art: 'gift', texts: both(
    'اليوم يوم الأب 👔 [گل|گولي] لأبو[ك|چ] إنه بطل[ك|چ] يا {name}، والله يحفظ كل الآباء', 'السند والظهر 🤍 الله يحفظ آباءنا ويرحم اللي راحوا. كل عام وأبو[ك|چ] بخير يا {name}') },
  { key: 'mosul', emoji: '🕊️', title: 'ذكرى تحرير الموصل', md: '07-10', art: 'star', texts: both(
    'بذكرى تحرير مدينتنا 🕊️ الموصل رجعت تضحك بأهلها، و[انت|انتِ] منهم يا {name}. الله يديم الأمان', 'الموصل أم الربيعين 🌿 نفتخر بيها ونفتخر [بيك|بيچ] يا {name}. الرحمة للشهداء') },
  { key: 'mawlid', emoji: '🕌', title: 'المولد النبوي الشريف', hijri: [3, 12], art: 'lantern', texts: both(
    'اللهم صلِّ وسلّم على سيدنا محمد 🤍 مولد مبارك يا {name}، الله يرزق[ك|چ] شفاعته', 'بذكرى المولد النبوي الشريف 🌙 كل عام و[انت|انتِ] بخير يا {name}، وعلى أهل[ك|چ] البركة') },
  { key: 'results', emoji: '🎓', title: 'نتائج الامتحانات (للطلاب)', to: 'students', art: 'star', texts: both(
    'نتائج[ك|چ] طلعت يا {name}؟ 🎓 مهما كانت، تعب[ك|چ] محل فخر إلنا. [تعال نحتفل|تعالي نحتفل] سوا 🎉', 'ألف مبروك لكل من نجح 🎉 واللي ما وصل هسه يوصل باچر. إحنا ويا[ك|چ] يا {name} 💛') },
  { key: 'coffee', emoji: '☕', title: 'يوم القهوة العالمي', md: '10-01', art: 'star', texts: both(
    'اليوم يوم القهوة العالمي يا {name} ☕ وذوق[ك|چ] يستاهل كوب على أصوله. ننتظر[ك|چ]', 'العالم كله يحتفل بالقهوة اليوم ☕ وإحنا نحتفل [بيك|بيچ] يا {name}') },
  { key: 'national', emoji: '🇮🇶', title: 'اليوم الوطني العراقي', md: '10-03', art: 'star', texts: both(
    'كل عام والعراق بخير يا {name} 🇮🇶 وطن واحد وناس قلوبها كبيرة', 'بيومنا الوطني 🇮🇶 الله يحفظ العراق وأهله. فخورين [بيك|بيچ] يا {name}') },
  { key: 'victory', emoji: '🏅', title: 'يوم النصر', md: '12-10', art: 'star', texts: both(
    'بيوم النصر 🏅 الرحمة للشهداء والعافية للجرحى. كل عام والعراق بأمان يا {name} 🇮🇶', 'النصر إلنا كلنا يا {name} 🇮🇶 الله يديم الأمان على كل بيت عراقي') },
  { key: 'xmas', emoji: '🎄', title: 'عيد الميلاد المجيد', md: '12-25', art: 'gift', texts: both(
    'عيد ميلاد مجيد لكل أهلنا المسيحيين 🎄 وأيام دافية وسعيدة [إلك|إلچ] يا {name}', 'أجواء الكريسمس وصلت لعائلة لولو 🎄✨ كل عام و[انت|انتِ] بخير يا {name}') },
  { key: 'shop', emoji: '🎂', title: 'عيد ميلاد CHA i ENJOY', art: 'gift', texts: both(
    'اليوم عيد ميلاد CHA i ENJOY 🎂 وأحلى هدية إلنا [انت|انتِ] يا {name}. شكراً على كل زيارة', 'سنة جديدة من عمرنا يا {name} 🏮 كبرنا [بيك|بيچ]، وفخورين إن[ك|چ] ويانا') },
];
export const occasionByKey = (k) => OCCASIONS.find((o) => o.key === k) || null;

// التاريخ الجاي المتوقع لمناسبة هجرية (تقويم أم القرى): من اليوم ولحد 390 يوم
const hijriFmt = () => new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', month: 'numeric', day: 'numeric' });
const hijriMemo = new Map();
export function nextHijri(month, day, from) {
  const id = `${month}-${day}-${from}`; if (hijriMemo.has(id)) return hijriMemo.get(id);
  if (hijriMemo.size > 300) hijriMemo.clear();
  const fmt = hijriFmt(); let out = null;
  for (let i = 0; i < 390 && !out; i++) {
    const y = ymdPlus(from, i); const p = Object.fromEntries(fmt.formatToParts(new Date(`${y}T12:00:00Z`)).map((x) => [x.type, x.value]));
    if (Number(p.month) === month && Number(p.day) === day) out = y;
  }
  hijriMemo.set(id, out); return out;
}
// التاريخ المقترح الجاي (نبقي المناسبة معروضة لحد ما تخلص أيامها)
export function suggestDate(o, today) {
  const from = ymdPlus(today, 1 - (o.days || 1));
  if (o.hijri) return nextHijri(o.hijri[0], o.hijri[1], from);
  if (!o.md) return null;
  const y = Number(from.slice(0, 4)); const d = `${y}-${o.md}`;
  return d >= from ? d : `${y + 1}-${o.md}`;
}
const cleanList = (l) => (Array.isArray(l) ? l : []).filter((x) => String(x).trim());
// كل المناسبات ويا اللي حدده صاحب المحل. approved صحيحة بس للتاريخ اللي وافق عليه، والسنة الجاية تحتاج موافقة جديدة
export function occasionList(s, today) {
  const saved = s?.occasions && typeof s.occasions === 'object' ? s.occasions : {};
  const own = (Array.isArray(s?.occasions_own) ? s.occasions_own : []).map((o) => ({ key: o.id, emoji: o.emoji || '🎉', title: o.title, own: true, art: 'gift', to: o.to || 'all', days: o.days || 1, texts: { m: [], f: [] } }));
  return [...OCCASIONS, ...own].map((o) => {
    const v = saved[o.key] || {}; const days = clamp(v.days, 1, 7, o.days || 1); const live = isYmd(v.date) && ymdPlus(v.date, days - 1) >= today;
    const guess = suggestDate(o, today); const date = live ? v.date : guess;
    const m = cleanList(v.texts_m); const f = cleanList(v.texts_f);
    return {
      key: o.key, emoji: o.emoji, title: o.title, own: Boolean(o.own), art: o.art, to: o.to || 'all', days, hour: clamp(v.hour, 6, 23, 10),
      date: date || null, expected: Boolean(o.hijri) && !live, sure: Boolean(o.md), approved: Boolean(live && v.ok === true), sent: live && v.sent === v.date,
      texts: { m: m.length ? m : o.texts.m, f: f.length ? f : o.texts.f }, inDays: date ? ymdDiff(date, today) : null,
    };
  }).sort((a, b) => (a.date || '9999') < (b.date || '9999') ? -1 : 1);
}
export const occasionNow = (s, ymd) => occasionList(s, ymd).find((o) => o.approved && ymd >= o.date && ymd <= ymdPlus(o.date, o.days - 1)) || null;
export const occasionText = (o, card, year) => pickPhrase(o.texts[card.gender === 'f' ? 'f' : 'm'], `${card.id || card.code}:${o.key}:${year}`) || '';
export const occasionFits = (o, card) => (o.to === 'f' ? card.gender === 'f' : o.to === 'students' ? card.occupation === 'student' : true);

// رمضان المتوقع الجاي (للوحة المالك)
export const suggestRamadan = (today) => nextHijri(9, 1, ymdPlus(today, -29));

// شنو ينتظر موافقة صاحب المحل خلال كم يوم؟
export function waiting(s, today, within = 21) {
  const out = occasionList(s, today).filter((o) => !o.approved && o.date && o.inDays >= 0 && o.inDays <= within && !(s?.occasions?.[o.key]?.skip === o.date)).map((o) => ({ key: o.key, title: `${o.emoji} ${o.title}`, date: o.date, inDays: o.inDays, expected: o.expected }));
  const r = suggestRamadan(today); const on = s?.ramadan_ok === true && isYmd(s.ramadan_from) && ymdPlus(s.ramadan_from, 29) >= today;
  if (!on && r && ymdDiff(r, today) >= 0 && ymdDiff(r, today) <= within + 9) out.push({ key: 'ramadan', title: '🌙 رمضان المبارك', date: r, inDays: ymdDiff(r, today), expected: true });
  return out.sort((a, b) => a.inDays - b.inDays);
}
export function reminderText(list) {
  const x = list[0]; const more = list.length - 1;
  return `${x.title} ${x.expected ? 'متوقع ' : ''}${x.inDays === 0 ? 'اليوم' : x.inDays === 1 ? 'باچر' : dayLabel(x.date)}. حددوا اليوم ووافقوا حتى توصل التهنئة للزبائن${more > 0 ? ` (وبعدها ${more === 1 ? 'مناسبة ثانية' : `${more} مناسبات`})` : ''}`;
}

// ================= شنو يطلع بكارت الزبون هسه =================
// رمضان: عداد الفطور. العيد: بانر التهنئة. الجمعة: تهنئة ودعاء.
export function seasonFor(card, s, ymd, now = Date.now()) {
  if (card.greet_off) return null;
  const g = card.gender === 'f' ? 'f' : 'm'; const name = firstName(card.name) || (g === 'f' ? 'صديقتنا' : 'صديقنا'); const put = (t) => String(t).replace(/\{name\}/g, name);
  const o = occasionNow(s, ymd); const r = ramadanView(s, ymd, now);
  if (o && occasionFits(o, card)) return { kind: 'occasion', key: o.key, art: o.art, title: `${o.title.replace(/ \(.*\)$/, '')}`, emoji: o.emoji, text: put(occasionText(o, card, ymd.slice(0, 4))) };
  if (r) return { kind: 'ramadan', art: 'lantern', title: 'رمضان كريم', day: r.day, days: r.days, iftar: r.iftar, at: r.at, left: r.left, before: r.before, hours: r.hours, text: put(r.before ? pickPhrase(g === 'f' ? RAMADAN_DAY.f : RAMADAN_DAY.m, `${ymd}`) : pickPhrase(g === 'f' ? RAMADAN_NIGHT.f : RAMADAN_NIGHT.m, `${ymd}`)) };
  if (s?.friday_enabled !== false && isFriday(ymd)) return { kind: 'friday', art: 'lantern', title: 'جمعة مباركة', text: put(byWeek(g === 'f' ? listOf(s, 'friday_duas', 'f', FRIDAY_DUAS_M, FRIDAY_DUAS_F) : listOf(s, 'friday_duas', 'm', FRIDAY_DUAS_M, FRIDAY_DUAS_F), weekNo(ymd))) };
  return null;
}
const RAMADAN_DAY = {
  m: ['الله يقوّيك يا {name}، وبعد الفطور ننتظرك', 'صياماً مقبولاً يا {name}، والحلو بعد الفطور يمنا', 'دعوتك مستجابة يا {name}، لا تنسانا منها'],
  f: ['الله يقوّيچ يا {name}، وبعد الفطور ننتظرچ', 'صياماً مقبولاً يا {name}، والحلو بعد الفطور يمنا', 'دعوتچ مستجابة يا {name}، لا تنسينا منها'],
};
const RAMADAN_NIGHT = {
  m: ['فطور هني يا {name}، والسهرة يمنا', 'تقبّل الله يا {name}، كوبك المفضل ينتظرك', 'صحة وعافية يا {name}، جيب أهلك وتعال'],
  f: ['فطور هني يا {name}، والسهرة يمنا', 'تقبّل الله يا {name}، كوبچ المفضل ينتظرچ', 'صحة وعافية يا {name}، جيبي أهلچ وتعالي'],
};

export const SEASON_DEFAULTS = {
  // 🕌 الجمعة
  friday_hour: 10, friday_dua: true, friday_duas_m: FRIDAY_DUAS_M, friday_duas_f: FRIDAY_DUAS_F, last_friday_run: '',
  // 💛 فخورين بيك: كل كم يوم، وبس للي ما وصله شي من يومين
  pride_enabled: true, pride_days: 21, pride_texts_m: PRIDE_TEXTS_M, pride_texts_f: PRIDE_TEXTS_F,
  // 📚 الامتحانات (بموافقة صاحب المحل)
  exam_ok: false, exam_every: 4, last_exam_run: '',
  // 🌙 رمضان (بموافقة صاحب المحل)
  ramadan_ok: false, ramadan_from: '', ramadan_times: [], ramadan_hours: '', ramadan_days: 30, ramadan_adjust: 3, ramadan_every: 2, ramadan_mode: 'both', ramadan_before: 60, ramadan_after: 90,
  ramadan_before_texts_m: RAMADAN_BEFORE_M, ramadan_before_texts_f: RAMADAN_BEFORE_F, ramadan_after_texts_m: RAMADAN_AFTER_M, ramadan_after_texts_f: RAMADAN_AFTER_F,
  last_ramadan_run: '', last_ramadan_hello: '',
  // 🎉 المناسبات: { key: { date, days, hour, ok, texts_m, texts_f, sent, skip } }
  occasions: {}, occasions_own: [], last_owner_nudge: '', near_season: '',
};

// ================= لوحة المالك (نفس القواعد بالسيرفر والتجربة) =================
export class SeasonError extends Error { constructor(message, code = 'bad_season') { super(message); this.code = code; } }
const line = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const linesOf = (v) => (Array.isArray(v) ? v : String(v || '').split('\n')).map((x) => line(x, 220)).filter(Boolean).slice(0, 12);
// يعدل مناسبة وحدة ويرجع خريطة المناسبات الجديدة. تغيير التاريخ أو الأيام يلغي الموافقة القديمة
export function applyOccasion(s, key, patch = {}, today) {
  const o = occasionList(s, today).find((x) => x.key === key); if (!o) throw new SeasonError('ما لگينا هاي المناسبة', 'not_found');
  const all = { ...(s.occasions || {}) }; const v = { ...(all[key] || {}) };
  if (patch.date !== undefined && patch.date !== v.date) {
    if (!isYmd(patch.date)) throw new SeasonError('حددوا التاريخ أول');
    if (patch.date < today) throw new SeasonError('هذا التاريخ فات. اختاروا اليوم أو يوم جاي');
    v.date = patch.date; v.ok = false; delete v.sent;
  }
  if (patch.days !== undefined) v.days = clamp(patch.days, 1, 7, o.days);
  if (patch.hour !== undefined) v.hour = clamp(patch.hour, 6, 23, 10);
  if (patch.texts_m !== undefined) v.texts_m = linesOf(patch.texts_m);
  if (patch.texts_f !== undefined) v.texts_f = linesOf(patch.texts_f);
  if (patch.skip === true) { v.skip = o.date; v.ok = false; }
  if (patch.ok === true) {
    if (!isYmd(v.date)) { if (!o.date) throw new SeasonError('حددوا التاريخ أول'); v.date = o.date; }
    if (ymdPlus(v.date, clamp(v.days, 1, 7, o.days) - 1) < today) { v.date = o.date; delete v.sent; }
    if (!v.date || v.date < today) throw new SeasonError('هذا التاريخ فات. اختاروا اليوم أو يوم جاي');
    const need = o.to === 'f' ? ['f'] : ['m', 'f']; const has = (g) => (linesOf(v[`texts_${g}`]).length || o.texts[g].length);
    if (need.some((g) => !has(g))) throw new SeasonError('اكتبوا جملة للولد وجملة للبنت قبل الموافقة');
    v.ok = true; delete v.skip;
  } else if (patch.ok === false) v.ok = false;
  all[key] = v; return all;
}
export function addOwnOccasion(s, { title, emoji, to } = {}, id) {
  const name = line(title, 40); if (name.length < 3) throw new SeasonError('اكتبوا اسم المناسبة');
  const list = Array.isArray(s.occasions_own) ? s.occasions_own : []; if (list.length >= 12) throw new SeasonError('وصلتوا لحد 12 مناسبة خاصة');
  return [...list, { id, title: name, emoji: line(emoji, 4) || '🎉', to: ['f', 'students'].includes(to) ? to : 'all', days: 1 }];
}
// موافقة رمضان: لازم أول يوم صحيح، والإمساكية (إذا انلصقت) ما بيها وقت غريب
export function ramadanPatch(s, body = {}, today) {
  const out = {};
  if (body.from !== undefined && body.from !== s.ramadan_from) {
    if (!isYmd(body.from)) throw new SeasonError('حددوا أول يوم رمضان');
    if (ymdPlus(body.from, 29) < today) throw new SeasonError('هذا رمضان خلص. حددوا تاريخ جاي');
    out.ramadan_from = body.from; out.ramadan_ok = false; out.last_ramadan_hello = '';
  }
  if (body.days !== undefined) out.ramadan_days = clamp(body.days, 29, 30, 30);
  if (body.adjust !== undefined) out.ramadan_adjust = clamp(body.adjust, -10, 30, 3);
  if (body.every !== undefined) out.ramadan_every = clamp(body.every, 1, 7, 2);
  if (body.mode !== undefined) out.ramadan_mode = ['both', 'before', 'after'].includes(body.mode) ? body.mode : 'both';
  if (body.before !== undefined) out.ramadan_before = clamp(body.before, 15, 180, 60);
  if (body.after !== undefined) out.ramadan_after = clamp(body.after, 30, 240, 90);
  if (body.hours !== undefined) out.ramadan_hours = line(body.hours, 60);
  for (const k of ['before_texts_m', 'before_texts_f', 'after_texts_m', 'after_texts_f']) if (body[k] !== undefined) { const l = (Array.isArray(body[k]) ? body[k] : String(body[k]).split('\n')).map((x) => line(x, 220)).filter(Boolean).slice(0, 40); if (l.length) out[`ramadan_${k}`] = l; }
  const next = { ...s, ...out };
  if (body.times !== undefined) {
    const list = parseTimes(body.times).slice(0, 30);
    if (list.length) {
      if (!isYmd(next.ramadan_from)) throw new SeasonError('حددوا أول يوم رمضان قبل الإمساكية');
      const c = checkTimes(list, next, next.ramadan_from, 29);
      if (c.bad.length) throw new SeasonError(`راجعوا وقت الفطور باليوم ${c.bad.slice(0, 5).join('، ')}: بعيد عن وقت غروب الموصل`);
      if (c.short) throw new SeasonError(`الإمساكية بيها ${list.length} وقت بس. لازم سطر لكل يوم (29 أو 30)`);
    }
    out.ramadan_times = list;
  }
  if (body.ok === true) {
    if (!isYmd(next.ramadan_from)) throw new SeasonError('حددوا أول يوم رمضان');
    if (ymdPlus(next.ramadan_from, 29) < today) throw new SeasonError('هذا رمضان خلص. حددوا تاريخ جاي');
    out.ramadan_ok = true;
  } else if (body.ok === false) out.ramadan_ok = false;
  return out;
}
export function examPatch(s, body = {}, today) {
  const out = {};
  if (body.from !== undefined && body.from !== s.exam_from) { if (body.from && !isYmd(body.from)) throw new SeasonError('تاريخ البداية مو صحيح'); out.exam_from = body.from; out.exam_ok = false; out.last_exam_run = ''; }
  if (body.to !== undefined && body.to !== s.exam_to) { if (body.to && !isYmd(body.to)) throw new SeasonError('تاريخ النهاية مو صحيح'); out.exam_to = body.to; out.exam_ok = false; }
  if (body.every !== undefined) out.exam_every = clamp(body.every, 1, 14, 4);
  const n = { ...s, ...out };
  if (body.ok === true) {
    if (!isYmd(n.exam_from) || !isYmd(n.exam_to)) throw new SeasonError('حددوا أول يوم وآخر يوم للامتحانات');
    if (n.exam_to < n.exam_from) throw new SeasonError('آخر يوم لازم يكون بعد أول يوم');
    if (n.exam_to < today) throw new SeasonError('هاي الامتحانات خلصت. حددوا تاريخ جاي');
    if (ymdDiff(n.exam_to, n.exam_from) > 75) throw new SeasonError('الفترة طويلة كلش. لحد 75 يوم');
    out.exam_ok = true;
  } else if (body.ok === false) out.exam_ok = false;
  return out;
}
const nextFriday = (ymd) => { let d = ymd; while (!isFriday(d)) d = ymdPlus(d, 1); return d; };
export function seasonsAdmin(s, today) {
  const guess = suggestRamadan(today); const live = isYmd(s.ramadan_from) && ymdPlus(s.ramadan_from, 29) >= today; const from = live ? s.ramadan_from : guess;
  const f = nextFriday(today); const fr = [0, 1, 2, 3].map((i) => { const d = ymdPlus(f, i * 7); return { ymd: d, label: dayLabel(d), m: fridayMessage(s, 'm', d), f: fridayMessage(s, 'f', d) }; });
  const v = { ...s, ramadan_from: from || '' };
  return {
    today, waiting: waiting(s, today, 30), occasions: occasionList(s, today).map((o) => ({ ...o, label: o.date ? dayLabel(o.date) : '' })),
    ramadan: { from, expected: !live, ok: Boolean(live && s.ramadan_ok), days: clamp(s.ramadan_days, 29, 30, 30), adjust: clamp(s.ramadan_adjust, -10, 30, 3), every: s.ramadan_every, mode: s.ramadan_mode, before: s.ramadan_before, after: s.ramadan_after, hours: s.ramadan_hours || '',
      own: Array.isArray(s.ramadan_times) && s.ramadan_times.length > 0, table: from ? iftarTable(v, from, clamp(s.ramadan_days, 29, 30, 30)) : [],
      texts: { before_texts_m: s.ramadan_before_texts_m, before_texts_f: s.ramadan_before_texts_f, after_texts_m: s.ramadan_after_texts_m, after_texts_f: s.ramadan_after_texts_f } },
    friday: { enabled: s.friday_enabled !== false, hour: s.friday_hour, dua: s.friday_dua !== false, next: fr, texts: { friday_texts_m: s.friday_texts_m, friday_texts_f: s.friday_texts_f, friday_duas_m: s.friday_duas_m, friday_duas_f: s.friday_duas_f } },
    exam: { from: s.exam_from || '', to: s.exam_to || '', every: s.exam_every, ok: examView(s, today).ok && s.exam_to >= today, start: EXAM_START, mid: EXAM_MID, end: EXAM_END },
    pride: { enabled: s.pride_enabled !== false, days: s.pride_days, texts: { pride_texts_m: s.pride_texts_m, pride_texts_f: s.pride_texts_f } },
  };
}
// نص تجربة يوصل لجهاز صاحب المحل بس
export function testMessage(s, { kind, key, gender }, today, now = Date.now()) {
  const g = gender === 'f' ? 'f' : 'm'; const card = { id: 'test', name: g === 'f' ? 'سارة' : 'علي', gender: g };
  let t = '';
  if (kind === 'friday') t = fridayMessage(s, g, nextFriday(today));
  else if (kind === 'exam') t = examMessage(['start', 'mid', 'end'].includes(key) ? key : 'start', g, now);
  else if (kind === 'pride') t = pickPhrase(listOf(s, 'pride_texts', g, PRIDE_TEXTS_M, PRIDE_TEXTS_F), now);
  else if (kind === 'ramadan') {
    const at = s.ramadan_from || suggestRamadan(today); const view = { left: clamp(s.ramadan_before, 15, 180, 60), iftar: clock(iftarMinutes({ ...s, ramadan_from: at }, at)), day: 2 };
    t = key === 'hello' ? pickPhrase(RAMADAN_HELLO[g], now) : fillIftar(pickPhrase(key === 'after' ? listOf(s, 'ramadan_after_texts', g, RAMADAN_AFTER_M, RAMADAN_AFTER_F) : listOf(s, 'ramadan_before_texts', g, RAMADAN_BEFORE_M, RAMADAN_BEFORE_F), now), view);
  } else { const o = occasionList(s, today).find((x) => x.key === key); if (!o) throw new SeasonError('ما لگينا هاي المناسبة', 'not_found'); t = pickPhrase(o.texts[g], now); }
  if (!t) throw new SeasonError('ماكو جملة بعد. اكتبوها واحفظوا أول');
  return t.replace(/\{name\}/g, card.name);
}

// ================= شنو ينرسل هسه؟ (نفس القرار بالسيرفر والتجربة) =================
// يرجع: put = إعدادات تنحفظ قبل الإرسال (حتى ما تتكرر الرسالة)، sends = الرسائل، nudge = تذكير لصاحب المحل.
// تهنئة وحدة باليوم لكل زبون: المناسبة أول، بعدها رمضان، بعدها الجمعة.
// force يتجاوز الساعة بس، وما يتجاوز موافقة صاحب المحل ولا وقت الفطور.
export function planSeason(s, { lp, now, force = false }) {
  const ymd = lp.ymd; const put = {}; const sends = []; const from = (h) => force || (lp.hour >= Number(h) && lp.hour < 23); const all = (c) => !c.greet_off;
  const o = occasionNow(s, ymd); const day = ramadanDay(s, ymd);
  if (o && o.date === ymd && !o.sent && from(o.hour)) {
    put.occasions = { ...s.occasions, [o.key]: { ...s.occasions[o.key], sent: ymd } };
    sends.push({ name: 'occasion', kind: 'occasion', key: o.key, to: (c) => all(c) && occasionFits(o, c), text: (c) => occasionText(o, c, lp.year), log: `${o.emoji} ${o.title}` });
  }
  const covered = Boolean(o && o.date === ymd && o.key !== 'xmas' && !['f', 'students'].includes(o.to)); // المناسبة تكفي للكل اليوم
  if (day === 1 && s.last_ramadan_hello !== ymd && !covered && from(s.friday_hour)) {
    put.last_ramadan_hello = ymd; put.last_ramadan_run = ymd;
    sends.push({ name: 'ramadan', kind: 'ramadan', step: 'hello', to: all, text: (c) => pickPhrase(RAMADAN_HELLO[c.gender === 'f' ? 'f' : 'm'], `${c.id}:${ymd}`), log: '🌙 تهنئة رمضان' });
  }
  // يوم الجمعة تكفي تهنئة الجمعة، إلا إذا صاحب المحل اختار رسالة رمضان كل يوم
  const step = ramadanStep(s, ymd, now);
  if (step?.due && s.last_ramadan_run !== ymd && !put.last_ramadan_run && !covered && (!isFriday(ymd) || Number(s.ramadan_every) === 1 || s.friday_enabled === false)) {
    put.last_ramadan_run = ymd; const before = step.type === 'before';
    sends.push({ name: 'ramadan', kind: 'ramadan', step: step.type, to: all, text: (c) => fillIftar(ramadanMessage(s, step, c.gender), step.view), log: before ? '🌙 قبل الفطور' : '🌙 بعد الفطور',
      ttl: before ? Math.max(300, Math.round((Date.parse(step.view.at) - now) / 1000)) : 7200 });
  }
  if (s.friday_enabled !== false && isFriday(ymd) && s.last_friday_run !== ymd && !covered && day !== 1 && from(s.friday_hour)) {
    put.last_friday_run = ymd;
    sends.push({ name: 'friday', kind: 'friday', to: all, text: (c) => fridayMessage(s, c.gender, ymd), log: `🕌 ${fridayMessage(s, 'm', ymd).replace(/\{name\}/g, '…')}` });
  }
  const ex = examStep(s, ymd);
  if (ex && s.last_exam_run !== ymd && from(s.send_hour)) {
    put.last_exam_run = ymd;
    sends.push({ name: 'exam', kind: 'exam', step: ex, to: (c) => c.occupation === 'student', text: (c) => examMessage(ex, c.gender, `${c.id}:${ymd}`), log: { start: '📚 دعاء بداية الامتحانات', mid: '📚 تشجيع ودعاء للطلاب', end: '🎉 خلصت الامتحانات' }[ex] });
  }
  let nudge = [];
  if (s.last_owner_nudge !== ymd && lp.hour >= 12 && !force) { put.last_owner_nudge = ymd; nudge = waiting(s, ymd, 14).filter((x) => [0, 1, 3, 7, 14].includes(x.inDays)); }
  return { put, sends, nudge };
}
// 💛 فخورين بيك: كلمة شكر بلا عرض، موزعة على أيام الأسبوع حتى ما توصل للكل سوية
export const prideDay = (card, now) => [...String(card.code)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 7 === Math.floor(now / 86400000) % 7;
export const prideMessage = (s, card, ymd) => pickPhrase(listOf(s, 'pride_texts', card.gender, PRIDE_TEXTS_M, PRIDE_TEXTS_F), `${card.id}:${ymd}`);
export const PRIDE_QUIET = ['winback', 'nudge', 'broadcast', 'friday', 'ramadan', 'occasion', 'exam', 'birthday', 'direct']; // إذا وصله شي من هذني بآخر يومين ننتظر
export const GREETINGS = ['friday', 'ramadan', 'occasion', 'exam'];
export const beforeIftar = (s, ymd, now) => Boolean(ramadanDay(s, ymd)) && now < atMinute(ymd, iftarMinutes(s, ymd) + 30);
export const quietRamadan = (s, text) => (ramadanDay(s) ? String(text).replace(/[،,]?\s*مفتحين 24 ساعة(?:، )?/, ' ').replace(/\s+/g, ' ').trim() : text);

// ---------- معاينة بالنسخة التجريبية: نفس القواعد على يوم وهمي ----------
export function previewSeason(kind, card, s, ymd) {
  if (kind === 'friday') { const d = nextFriday(ymd); return { season: seasonFor(card, { ...s, occasions: {}, ramadan_ok: false }, d), text: fridayMessage(s, card.gender, d) }; }
  if (kind === 'fasting' || kind === 'iftar') {
    const v = { ...s, occasions: {}, ramadan_ok: true, ramadan_from: ymdPlus(ymd, -4), ramadan_times: [], ramadan_days: 30 }; const m = iftarMinutes(v, ymd);
    const at = atMinute(ymd, kind === 'fasting' ? m - 47 : m + 75); const view = ramadanView(v, ymd, at);
    return { season: seasonFor(card, v, ymd, at), text: fillIftar(ramadanMessage(v, { type: kind === 'fasting' ? 'before' : 'after', turn: 2, view }, card.gender), view) };
  }
  const o = occasionByKey(kind); if (!o) return null;
  const v = { ...s, ramadan_ok: false, occasions: { [kind]: { ...(s.occasions || {})[kind], date: ymd, ok: true, skip: '' } } }; const x = occasionNow(v, ymd);
  return { season: seasonFor(card, v, ymd), text: occasionText(x, card, ymd.slice(0, 4)) };
}
