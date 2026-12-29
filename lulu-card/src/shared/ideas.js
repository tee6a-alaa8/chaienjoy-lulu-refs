// جمل جاهزة لخانة «رسالة لزبائن الكارت»: كل موضوع بيه قائمة جمل، وصاحب المحل يبدّل بينها بزر.
// الامتحانات والقريبين من الكوب والاشتياق وفخورين والجمعة: نفس القوائم المحفوظة بالإعدادات (إذا تعدلت هناك تتعدل هنا).
// كل جملة تطلع بنص واحد: [للولد|للبنت]، حتى تنرسل للكل وكل زبون توصله بصيغته.
import * as T from './lines.js';
import { phraseList } from './program.js';
import { EXAM_LISTS, FRIDAY_LISTS, withDua } from './occasions.js';

export const RAIN = [
  '☔ {name}، جو المطر يريدله هوت چوكليت. لولو [تنتظرك|تنتظرچ]',
  '🌧️ المطر برة والدفا يمنا يا {name}. [تعال|تعالي] نشرب شي حار سوة',
  '☔ {name}، صوت المطر وريحة القهوة، أحلى قعدة [تنتظرك|تنتظرچ] بـ CHA i ENJOY',
  '🌧️ يا {name}، الجو بارد و[كوبك|كوبچ] حار. [مر دفّي إيديك|مري دفّي إيديچ] ☕',
  '☕ {name}، مطر وهوت چوكليت، أحلى ثنائي بالموصل اليوم',
  '🏮 لا [يحبسك|يحبسچ] المطر يا {name}، [مكانك الدافي ينتظرك|مكانچ الدافي ينتظرچ]',
  '☔ {name}، الشوارع مبللة، [سوق على مهلك|سوقي على مهلچ]، وإحنا [ننتظرك|ننتظرچ] بشي حار 💛',
  '🧣 {name}، [البس|البسي] زين اليوم، والباقي علينا: كوب حار يدفّي القلب',
  '🌧️ المطر خير ورزق يا {name} 🤍 [تعال|تعالي] نحتفل بيه بكوب دافي',
  '🌽 {name}، جو المطر يريدله حليب الذرة الحار. [جربته|جربتيه]؟',
  '☕ زنجبيل حار وجو مطر يا {name}، هيچ يصير الشتا أحلى',
  '☔ شباك ومطر وكوب حار يا {name}. [اختار قعدتك|اختاري قعدتچ] وإحنا نجهّز الباقي',
];
export const NEW_DRINK = [
  '🆕 نزل مشروب جديد! [تعال جرّبه|تعالي جرّبيه] قبل الكل',
  '🆕 {name}، عدنا طعم جديد، ونريد نسمع [رأيك|رأيچ] بيه 💛',
  '👀 {name}، أكو شي جديد على البار. [خمّن|خمّني] شنو هو؟',
  '🧋 يا {name}، المنيو صار بيه مشروب جديد. [مر ذوقه|مري ذوقيه] اليوم',
  '✨ طعم ما [ذقته|ذقتيه] قبل يا {name}، [ينتظرك|ينتظرچ] بـ CHA i ENJOY',
  '🆕 {name}، مشروبنا الجديد وصل، وأول رشفة أحلى [وياك|وياچ]',
  '🤫 سر صغير يا {name}: نزل مشروب جديد، و[أنت|أنتِ] من أول اللي يعرفون',
  '🏮 يا {name}، عائلة لولو جهّزت مشروب جديد. [تجي تذوقه|تجين تذوقينه] ويانا؟',
  '🆕 {name}، [مليت|مليتي] من نفس الطلب؟ عدنا جديد يغيّر [مزاجك|مزاجچ]',
  '📸 يا {name}، مشروبنا الجديد حلو بالطعم وبالصورة. [صوّره وذوقه|صوّريه وذوقيه]',
];
export const NIGHT = [
  '🌙 [سهران|سهرانة]؟ إحنا مفتحين 24 ساعة، [مر|مري] علينا',
  '🌙 {name}، الليل طويل و[كوبك|كوبچ] جاهز بأي وقت. مفتحين 24 ساعة ☕',
  '✨ السهرة تحلى [وياك|وياچ] يا {name}، وإحنا متواجدين 24 ساعة',
  '🦉 {name}، ما [جاك|جاچ] نوم؟ [تعال|تعالي] نسهر سوة بـ CHA i ENJOY',
  '🌃 الموصل بالليل أحلى ويا كوب حار يا {name}. [ننتظرك|ننتظرچ]',
  '🌙 يا {name}، خلص تعب اليوم وهسه [وقتك أنت. مر ارتاح|وقتچ أنتِ. مري ارتاحي] يمنا',
  '☕ قعدة آخر الليل ويا [أصدقائك|صديقاتچ] يا {name}؟ القعدة دافية وإحنا مفتحين 24 ساعة',
  '📖 {name}، [تدرس|تدرسين] للصبح؟ إحنا صاحين [وياك|وياچ] 24 ساعة',
  '⭐ النجوم طلعت ولولو بعدها صاحية يا {name}. [تجي|تجين]؟',
  '🍩 جوع آخر الليل يا {name}؟ حلى وكوب حار [ينتظرك|ينتظرچ] هسه',
  '🏮 يا {name}، فوانيسنا ما تنطفي. بأي ساعة [تجي|تجين] إحنا هنا',
  '🌙 {name}، كلمة حلوة وكوب دافي قبل النوم. [مر|مري] علينا',
];
export const DRAW = [
  '🏆 سحب هذا الشهر بين كل اللي يزورونا! كل زيارة = فرصة. [تعال|تعالي] وخلي [اسمك|اسمچ] بالسحب',
  '🎁 {name}، السحب قرّب، وزيارة وحدة [تدخلك|تدخلچ] بيه. [نشوفك|نشوفچ] اليوم؟',
  '🍀 {name}، يمكن [اسمك|اسمچ] يطلع هالمرة! كل زيارة هذا الشهر فرصة بالسحب',
  '🏆 منو الفايز هذا الشهر؟ ممكن [أنت|أنتِ] يا {name}. كل زيارة فرصة زيادة',
  '🎉 يا {name}، سحب الشهر يمنا! [زورنا وزيد فرصك|زورينا وزيدي فرصچ]',
  '⏳ {name}، باقي أيام على السحب. [خلي اسمك|خلي اسمچ] بيه',
  '🎟️ {name}، كل زيارة هذا الشهر تذكرة بالسحب. كم تذكرة [عندك|عندچ]؟',
  '🥁 السحب جاي يا {name}. [اسمك|اسمچ] صار بيه لو بعد؟',
];

// ---------- جملة الولد + جملة البنت = نص واحد [ولد|بنت] ----------
const clean = (t) => String(t ?? '').replace(/[[\]|]/g, ' ').replace(/\s+/g, ' ').trim();
const side = (t, f) => t.replace(/\[([^\]|]*)\|([^\]]*)\]/g, (_, m, w) => (f ? w : m)).replace(/\s+/g, ' ').trim();
export function pairText(m, f) {
  const a = clean(m); const b = clean(f || m); if (a === b || !b) return a; if (!a) return b;
  const A = a.split(' '); const B = b.split(' ');
  const L = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let x = []; let y = []; let i = 0; let j = 0;
  const flush = () => {
    if (!x.length && !y.length) return;
    let p = x.join(' '); let q = y.join(' '); let end = '';
    while (p && q && p.at(-1) === q.at(-1) && /[،.!؟…:]/.test(p.at(-1))) { end = p.at(-1) + end; p = p.slice(0, -1); q = q.slice(0, -1); } // علامة الترقيم برة القوس
    out.push(`[${p}|${q}]${end}`); x = []; y = [];
  };
  while (i < A.length || j < B.length) {
    if (i < A.length && j < B.length && A[i] === B[j]) { flush(); out.push(A[i]); i++; j++; } else if (j >= B.length || (i < A.length && L[i + 1][j] >= L[i][j + 1])) x.push(A[i++]); else y.push(B[j++]);
  }
  flush();
  const t = out.join(' ');
  return side(t, false) === a && side(t, true) === b ? t : `[${a}|${b}]`;
}
// إذا قائمة وحدة أطول (صاحب المحل زاد جمل للبنات بس مثلاً): كل جملة محفوظة تطلع، والطرف الثاني ياخذ جملة من قائمته
function pairLists(ms, fs) { const n = Math.max(ms.length, fs.length); return Array.from({ length: n }, (_, i) => pairText(ms[i % ms.length], fs[i % fs.length])); }

const saved = (s, key, [m, f]) => [phraseList(s, key, 'm', m, f), phraseList(s, key, 'f', m, f)];
const dua = (say, list) => say.map((t, i) => withDua(t, list[i % list.length]));
function exam(s, say, duas) {
  const [dm, df] = saved(s, `exam_${duas}`, EXAM_LISTS[duas]); const [m, f] = saved(s, `exam_${say}`, EXAM_LISTS[say]);
  return pairLists(dua(m, dm), dua(f, df));
}
function friday(s) {
  const [m, f] = saved(s, 'friday_texts', FRIDAY_LISTS.texts); const [dm, df] = saved(s, 'friday_duas', FRIDAY_LISTS.duas);
  return pairLists(dua(dm.map((_, i) => m[i % m.length]), dm), dua(df.map((_, i) => f[i % f.length]), df)); // 16 دعاء ويا التهاني: كل دعاء يطلع
}

export const IDEA_MAX = 400; // طول النص ويا الأقواس (الزبون يشوف نصه بس، فأقصر)
// seg: منو أنسب ناس لهذا الموضوع (أول مجموعة بيها زبائن). بدونها: الكل
export function ideaTopics(s = {}) {
  return [
    { key: 'rain', label: '☔ جو المطر', texts: RAIN },
    { key: 'new', label: '🆕 مشروب جديد', texts: NEW_DRINK },
    { key: 'night', label: '🌙 السهرانين', texts: NIGHT },
    { key: 'exam', label: '📚 الامتحانات', seg: ['students'], texts: [...exam(s, 'mid', 'duas'), ...exam(s, 'start', 'duas')] },
    { key: 'examend', label: '🎓 خلصت الامتحانات', seg: ['students'], texts: exam(s, 'end', 'end_duas') },
    { key: 'near', label: '🎯 قرّب على الكوب', seg: ['near_reward'], texts: pairLists(...saved(s, 'nudge_texts', [T.NUDGE_TEXTS_M, T.NUDGE_TEXTS_F])) },
    { key: 'miss', label: '🥺 اشتقنالكم', seg: ['away', 'cooling'], texts: pairLists(...saved(s, 'winback_texts', [T.WINBACK_TEXTS_M, T.WINBACK_TEXTS_F])) },
    { key: 'pride', label: '💛 فخورين بيكم', texts: pairLists(...saved(s, 'pride_texts', [T.PRIDE_TEXTS_M, T.PRIDE_TEXTS_F])) },
    { key: 'friday', label: '🕌 الجمعة', texts: friday(s) },
    { key: 'draw', label: '🏆 إعلان سحب', texts: DRAW },
  ].map((t) => ({ ...t, texts: [...new Set(t.texts)].filter((x) => x && x.length <= IDEA_MAX) })).filter((t) => t.texts.length);
}
// render(نص، صيغة) = شكله عند الزبون. sent: { النص: آخر مرة انرسل }
export const ideasView = (s, render, sent = {}) => ideaTopics(s).map((t) => ({ ...t, texts: t.texts.map((x) => ({ t: x, m: render(x, 'm'), f: render(x, 'f'), sentAt: sent[x] || null })) }));
