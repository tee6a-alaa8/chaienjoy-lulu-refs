// كلام الشخصية: تشوف وضع الزبون وتختار أهم موقف، وتحچي بطبعها، والزبون يرد بأزرار.
// [للولد|للبنت]. كل موقف إله أكثر من صيغة وتتبدل كل يوم، حتى ما يمل.
import { hash, drinkById, DRINKS } from './kitchen.js';
import { stampsWord } from './program.js';
import { leftWord } from './program.js';

// العدد ويا المعدود: نقطة، نقطتين، 3 نقاط، 11 نقطة
const count = (one, two, few, many) => (n) => (n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? `${n} ${few}` : `${n} ${many}`);
const pts = count('نقطة وحدة', 'نقطتين', 'نقاط', 'نقطة');
const degs = count('درجة وحدة', 'درجتين', 'درجات', 'درجة');

const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
const PLACE = 'سايدين الصديق، مقابل باب طب الأسنان. متواجدين 24 ساعة.';
// طبع كل شخصية: افتتاحية قصيرة قبل الكلام
export const VOICES = {
  lulu: { trait: 'مرحة وسريعة', open: ['يلااا!', 'هلا هلا!', 'أخيراً [إجيت|إجيتي]!'] },
  noor: { trait: 'هادئة وذوقها حلو', open: ['[هلا بيك|هلا حبيبتي].', 'نورت[|ي].', 'أهلاً [بيك|بيچ].'] },
  mom: { trait: 'حنونة وتداري', open: ['هلا يمه.', 'شلون[ك|چ] يمه؟', 'نورت[|ي] يمه.'] },
  teta: { trait: 'تدلّل الكل', open: ['[حبيب|حبيبة] تيتا!', 'هلا بـ[نور عيني|نور عيني].', 'تعال[|ي] يم تيتا.'] },
  mimi: { trait: 'تحب الحلويات', open: ['من مطبخ الحلويات:', 'هلا بـ[الحلو|الحلوة]!', 'ريحة الكيك وصلت[ك|چ]؟'] },
  lin: { trait: 'صديقة وتسولف', open: ['تعال[|ي] أگل[ك|چ] شي.', 'شكو ماكو؟', 'عندي [إلك|إلچ] خبر.'] },
  dad: { trait: 'يرحّب بالضيوف', open: ['هلا بـ[الغالي|الغالية]!', 'المحل نوّر.', 'أهلاً وسهلاً [بيك|بيچ].'] },
  omar: { trait: 'أبو لولو، كريم ويعرف ضيوفه', open: ['هلا بـ[ضيفي الغالي|ضيفتي الغالية]!', 'البيت بيت[ك|چ].', 'نورت[نا|ينا] والله.'] },
  leo: { trait: 'متحمس ويحب التحدي', open: ['يلا يا [بطل|بطلة]!', 'جاهز[|ة]؟', '[شفت|شفتي] الترتيب؟'] },
  zain: { trait: 'أنيق ومختصر', open: ['هلا والله.', 'أهلين.', 'باختصار:'] },
  jiddo: { trait: 'حكيم وهادئ', open: ['[اسمع|اسمعي] من جدو:', 'على مهل[ك|چ].', 'هلا [بالغالي|بالغالية].'] },
  bao: { trait: 'جدّي ويضحّك', open: ['شيف باو يگول:', 'المطبخ جاهز.', 'لحظة، أمسح إيدي.'] },
};
// رد = [زر، جواب، { drink, go }]  go: play | album | wardrobe | map | qr
const R = (label, answer, extra = {}) => ({ label, answer, ...extra });
const S = [
  { key: 'cup', mood: 'cheer', when: (x) => x.rewards > 0,
    say: ['[كوبك|كوبچ] المجاني جاهز! [روح|روحي] للكاشير و[اختار|اختاري] اللي [تحبه|تحبينه].', 'عند[ك|چ] {rewards} بالكارت ينتظر[ك|چ]. شنو [تختار|تختارين]؟'],
    re: () => [R('وين المحل؟', PLACE, { go: 'map' }), R('شنو [تقترح|تقترحين]؟', 'هذا أكثر واحد يستاهل كوب مجاني:', { drink: 'matchastraw' }), R('آخذه باچر', 'على راحت[ك|چ]، الكوب محفوظ بكارت[ك|چ].')] },
  { key: 'expiring', mood: 'worry', when: (x) => x.k?.pending?.lastDay > 0,
    say: ['عند[ك|چ] {lastday} من اللعب تنتهي اليوم! [مر|مري] علينا قبل 12 بالليل حتى ما تروح.', 'باقي بس اليوم على {lastday} من اللعب. مشروب واحد يحفظها [إلك|إلچ].'],
    re: () => [R('جاي[|ة] اليوم', 'ننتظر[ك|چ]! أول ختم شراء يضيفها لكارت[ك|چ].', { go: 'map' }), R('ما أكدر', 'عادي، نلعب غيرها باچر.')] },
  { key: 'birthday', mood: 'cheer', when: (x) => x.birthday,
    say: ['كل عام و[إنت|إنتِ] بخير يا {name}! فرحت[ك|چ] تكمل يمنا.', 'اليوم يوم[ك|چ] يا {name}! العائلة كلها تحتفل [بيك|بيچ].'],
    re: () => [R('شكراً!', '[تستاهل|تستاهلين] كل خير! [جيب|جيبي] ربع[ك|چ] و[تعال|تعالي] نحتفل.'), R('شنو يناسب الاحتفال؟', 'لونه لون احتفال:', { drink: 'matchastraw' })] },
  { key: 'champion', mood: 'cheer', when: (x) => x.k?.champion?.me,
    say: ['بـ[طل|طلة] الأسبوع يمي! [كلهم يسألون عنك|كلهم يسألون عنچ].', 'التاج يلبگ[لك|لچ]. [تدافع|تدافعين] عنه هذا الأسبوع؟'],
    re: () => [R('أكيد!', 'هيچ [أريدك|أريدچ]! صنف اليوم ينتظر[ك|چ].', { go: 'play' }), R('وين هديتي؟', '[كوبك|كوبچ] صار بالكارت، [راويه|راويه] للكاشير.')] },
  // المواسم: بعد الهدايا والميلاد، وقبل أي كلام عن اللعب
  { key: 'occasion', mood: 'cheer', when: (x) => x.season?.kind === 'occasion',
    say: ['{season}', '{season}'],
    re: () => [R('الله يسلمكم!', 'الله يسلم[ك|چ]! كل العائلة تسلم علي[ك|چ].'), R('وين المحل؟', PLACE, { go: 'map' })] },
  { key: 'fasting', mood: 'cheer', when: (x) => x.season?.kind === 'ramadan' && x.season.before,
    say: ['رمضان كريم يا {name}! باقي {iftarleft} على الفطور، الله يقوّي[ك|چ].', 'صياماً مقبولاً يا {name}. الفطور اليوم {iftar}، وبعده [ننتظرك|ننتظرچ].'],
    re: () => [R('شكراً، وإنتوا بخير', 'وإنت[|ِ] بألف خير! لا [تنسانا|تنسينا] من دعائ[ك|چ].'), R('أريد أحجز شي للفطور', '[مر|مري] علينا قبل الأذان ونجهزه [إلك|إلچ] للبيت.', { go: 'map' })] },
  { key: 'ramadan', mood: 'cheer', when: (x) => x.season?.kind === 'ramadan' && !x.season.before,
    say: ['تقبّل الله يا {name}! السهرة أحلى يمنا، شنو [تشتهي|تشتهين]؟', 'فطور هني يا {name}! باقي الحلو والقهوة يمنا.'],
    re: () => [R('شي بارد', 'ينعش بعد يوم صيام:', { drink: 'sagomango' }), R('شي حار', 'دافي ويريّح:', { drink: 'cornmilk' }), R('وين المحل؟', PLACE, { go: 'map' })] },
  { key: 'friday', mood: 'cheer', when: (x) => x.season?.kind === 'friday',
    say: ['جمعة مباركة! {season}.', 'جمعة طيبة علي[ك|چ]. {season}.'],
    re: () => [R('آمين', 'تقبّل الله منا ومن[ك|چ]، ونشوف[ك|چ] على خير.'), R('جمعة مباركة عليكم', 'علينا وعلي[ك|چ] يا {name}! العائلة كلها تسلم.')] },
  // الشخصية هي اللي تطلب تغيّر: كل يوم ستايل جديد، مرة وحدة، وبعد ما ينلبس ترجع سوالفها
  { key: 'style', mood: 'cheer', when: (x) => x.k?.wardrobe?.today && !x.k.wardrobe.today.worn,
    say: ['مليت من نفس اللبس! شنو رأي[ك|چ] نجرّب اليوم «{look}»؟', 'شفت ستايل يشبه ذوق[ك|چ]: «{look}». نجربه هسة؟', 'اليوم مزاجي «{look}»! نغيّر سوية؟', 'طلع لي من الخزانة «{look}»، وأحس يلبگ [إلك|إلچ]. نجربه؟'],
    re: (x) => [R('يلا نلبسه', 'شلون طلعت؟ هذا الستايل صار بخزانت[ك|چ]، وباچر واحد جديد!', { go: 'looktoday' }), R('خليني أختار', 'الخزانة كلها [إلك|إلچ]: ألوان ونقشات وإكسسوارات.', { go: 'wardrobe' }), R('عاجبني هيچ', `وأني هم! بس «${x.k.wardrobe.today.name}» ينتظر[ك|چ] لحد 12 بالليل.`)] },
  { key: 'duel', mood: 'cheer', when: (x) => x.shilla?.turn,
    say: ['{rival} {dares} بـ{dueldrink}! نرد {onhim}؟', '[عندك|عندچ] تحدي مفتوح ويا {rival} بـ{dueldrink}. يلا؟'],
    re: () => [R('يلا نلعب', '[ورّي|ورّي] الشلّة شغل الشيفات!', { go: 'duel' }), R('خلي أشوف الشلّة', 'كلهم ينتظرون[ك|چ]:', { go: 'shilla' })] },
  { key: 'friends', mood: 'cheer', when: (x) => x.shilla?.joined && x.shilla.unread > 0,
    say: ['شلّة «{shilla}» يسولفون! [شوف|شوفي] شنو دزوا[لك|لچ].', 'وصلت[ك|چ] سوالف جديدة من «{shilla}».'],
    re: () => [R('افتح الشلّة', 'يلا نشوف شنو سولفوا!', { go: 'shilla' }), R('بعدين', 'تمام، ما تروح مكان.')] },
  { key: 'one', mood: 'cheer', when: (x) => x.left === 1,
    say: ['ختم واحد بس و[تاخذ|تاخذين] [كوبك|كوبچ] المجاني! لا [توقف|توقفين] هسه.', 'باقيل[ك|چ] ختم واحد! أني متحمس[|ة] أكثر من[ك|چ].'],
    re: () => [R('وين المحل؟', PLACE, { go: 'map' }), R('شنو آخذ؟', '[جرب|جربي] هذا، ناعم وبارد:', { drink: 'sagomango' })] },
  { key: 'rank', mood: 'think', when: (x) => x.k?.week?.me && x.k.week.me.position > 1 && x.k.week.me.gap <= 15,
    say: ['باقيل[ك|چ] {gap} و[تصعد|تصعدين] مركز بالترتيب! نلعب جولة؟', 'اللي گدام[ك|چ] يسبق[ك|چ] بـ {gap} بس. [تخليه|تخليه]؟'],
    re: () => [R('يلا نلعب', '[ركز|ركزي] عالميزان وتصير سهلة!', { go: 'play' }), R('بعدين', 'تمام، الترتيب ينغلق الجمعة 12 بالليل.')] },
  { key: 'pending', mood: 'think', when: (x) => x.k?.pending?.points >= 5,
    say: ['عند[ك|چ] {pending} تنتظر أول زيارة. مشروب واحد وتنضاف كلها.', '{pending} من اللعب محجوزة [إلك|إلچ] لحد {until}.'],
    re: () => [R('شلون أفعّلها؟', '[اشترِ|اشتري] أي مشروب، ومن الكاشير يحط الختم تنضاف لوحدها.'), R('شنو أشتري؟', 'هذا يمشي ويا الجو:', { drink: 'cornmilk' })] },
  { key: 'exams', mood: 'cheer', when: (x) => x.student && x.exams,
    say: ['[شد حيلك|شدي حيلچ] بالامتحان! وبعده [تعال ارتاح|تعالي ارتاحي] يمنا.', 'كم مادة بقت؟ [إنت گدها|إنتِ گدها].', 'الله يفتح علي[ك|چ] ويسهّل كل سؤال يا {name}.', 'تعب[ك|چ] ما يضيع يا {name}، والله وي[اك|اچ].', 'ربي يذكّر[ك|چ] كل شي [درسته|درستيه]، وفخورين [بيك|بيچ] من هسه.'],
    re: () => [R('[ادعولي|ادعولي]', 'بالتوفيق من كل عائلة لولو!'), R('أريد شي يصحّيني', 'هذا يصحصح[ك|چ]:', { drink: 'americano' })] },
  { key: 'away', mood: 'sad', when: (x) => x.daysAway >= 10,
    say: ['وين[ك|چ]؟ اشتقنا[لك|لچ]! شنو [مشتهي|مشتهية] اليوم؟', '{days} ما شفنا[ك|چ]. المكان ناقص بدون[ك|چ].'],
    re: () => [R('شي حار', 'دافي وحلو من أول رشفة:', { drink: 'cornmilk' }), R('شي بارد', 'مانجو وساغو، ينعش:', { drink: 'sagomango' })] },
  { key: 'proud', mood: 'cheer', when: (x) => x.visits >= 3 && x.day % 4 === 1,
    say: ['تعرف[|ين] شي يا {name}؟ فخورين إن[ك|چ] ويانا.', 'كل مرة [تجي|تجين] المكان يحلى يا {name}.', '[إنت مو زبون|إنتِ مو زبونة]، [إنت|إنتِ] من أهل البيت.'],
    re: () => [R('وأني فخور[|ة] بيكم', 'هالكلمة تكفينا سنة كاملة!'), R('شنو جديدكم؟', 'هذا يستاهل [تجربه|تجربينه]:', { drink: 'matchastraw' })] },
  { key: 'invite', mood: 'think', when: (x) => x.shilla?.enabled && !x.shilla.joined && x.day % 3 === 2,
    say: ['اللعب ويا الربع أحلى! [سوّي|سوّي] شلّة و[ادعُ|ادعي] أصدقاء[ك|چ].', 'شلّة من 3 أشخاص تعبّي الكوب الكبير أسرع. ندعي أصدقاء[ك|چ]؟'],
    re: () => [R('شنو الشلّة؟', '2 لـ 6 أصدقاء يلعبون سوية ويربحون نقاط سوية.', { go: 'shilla' }), R('بعدين', 'براحت[ك|چ]!')] },
  { key: 'late', mood: 'sleepy', when: (x) => x.hour < 5,
    say: ['بعد[ك|چ] صاحي[|ة]؟ إحنا هم! متواجدين 24 ساعة.', 'سهرة؟ المحل بعده مفتّح ينتظر[ك|چ].'],
    re: () => [R('أريد شي دافي', 'خوش اختيار لهالوقت:', { drink: 'hotchoco' }), R('راح أنام', '[تصبح|تصبحين] على خير، ونشوف[ك|چ] باچر.')] },
  { key: 'mission', mood: 'think', when: (x) => x.k?.enabled && x.k.mission && !x.k.mission.done && x.day % 3 === 0,
    say: ['مهمة هذا الأسبوع: {mission}. {missiondone}', 'اذا [كملت|كملتي] مهمة الأسبوع، ينفتح لي لون ملابس جديد! {mission}.'],
    re: () => [R('يلا', 'هيچ أحب!', { go: 'play' }), R('شنو الجائزة؟', 'لون جديد لملابسي، ويبقى [إلك|إلچ] دائماً.', { go: 'wardrobe' })] },
  { key: 'daily', mood: 'cheer', when: (x) => x.k?.enabled && x.k.tries?.left > 0 && x.day % 3 === 1,
    say: ['صنف اليوم {daily}. [تكدر تسويه|تكدرين تسوينه] بـ 3 نجوم؟', 'المطبخ زحمة وصنف اليوم {daily}. [تساعدني|تساعديني]؟'],
    re: () => [R('يلا نبدي', '[البس|البسي] المريلة!', { go: 'play' }), R('مو هسه', 'براحت[ك|چ]، صنف اليوم يبقى لحد 12 بالليل.')] },
  { key: 'styled', mood: 'cheer', when: (x) => x.k?.wardrobe?.today?.worn,
    say: ['كل ما أشوف روحي بـ«{look}» أفرح! باچر شنو نلبس؟', '«{look}» يلبگ لي، مو؟ ذوق[ك|چ] حلو.'],
    re: () => [R('[صوّر|صوّري] لوكي', '[دزها لربعك|دزيها لصديقاتچ]، أو [نزلها|نزليها] ستوري:', { go: 'lookshot' }), R('خليني أغيّر', 'كل شي بالخزانة [إلك|إلچ]:', { go: 'wardrobe' })] },
  { key: 'mood', mood: 'think', when: () => true,
    say: ['شلون مزاج[ك|چ] اليوم يا {name}؟', 'شنو يناسب يوم[ك|چ] هذا؟', '[گلّي|گلّيلي]، شنو مزاج[ك|چ] هسه؟'],
    re: () => [R('[بردان|بردانة]', 'هذا يدفّي[ك|چ]:', { drink: 'cornmilk' }), R('[تعبان|تعبانة]', 'قهوة بالحليب تعدّل المزاج:', { drink: 'spanish' }), R('[فرحان|فرحانة]', 'نكمل الفرحة بلون حلو:', { drink: 'matchastraw' }), R('[جوعان|جوعانة]', 'هذا يشبّع[ك|چ]:', { drink: 'proteinoreo' })] },
];

const gend = (t, f) => t.replace(/\[([^\]|]*)\|([^\]]*)\]/g, (_, m, fem) => (f ? fem : m));
export function characterTalk(x) {
  const f = x.gender === 'f'; const h = hash(x.seed || ''); const day = Math.floor(Date.parse(`${x.ymd}T12:00:00Z`) / 86400000);
  const ctx = { ...x, k: x.kitchen, day: day + (h % 3) };
  // صاحب الموقف الأهم أول، وباقي المواقف تجي بعده من [يدوس|تدوس] الزبون على الشخصية
  // وقت الصيام ما نقترح مشروبات ولا نسأل عن المزاج
  const fasting = x.season?.kind === 'ramadan' && x.season.before;
  const fit = S.filter((s) => s.when(ctx) && !(fasting && ['away', 'one', 'late', 'mood', 'cup', 'pending', 'proud'].includes(s.key)));
  const until = x.kitchen?.pending?.until; const daily = drinkById(x.kitchen?.daily);
  const m = x.kitchen?.mission; const turn = x.shilla?.turn; const rival = turn && (turn.my === 'a' ? turn.b : turn.a);
  const fill = (t) => gend(t, f)
    .replace('{season}', String(x.season?.text || '').replace(/[.!؟\s]+$/, '')).replace('{iftar}', x.season?.iftar || '').replace('{iftarleft}', leftWord(x.season?.left || 0))
    .replace('{look}', x.kitchen?.wardrobe?.today?.name || '')
    .replace('{name}', x.name || (f ? 'صديقتنا' : 'صديقنا'))
    .replace('{rewards}', x.rewards === 1 ? 'كوب مجاني' : x.rewards === 2 ? 'كوبين مجانيين' : `${x.rewards} أكواب مجانية`)
    .replace('{lastday}', pts(x.kitchen?.pending?.lastDay ?? 0)).replace('{pending}', pts(x.kitchen?.pending?.points ?? 0))
    .replace('{until}', until ? `${Number(until.slice(8))} ${MONTHS[Number(until.slice(5, 7)) - 1]}` : '')
    .replace('{gap}', degs(x.kitchen?.week?.me?.gap ?? 0)).replace('{days}', x.daysAway > 10 ? `${x.daysAway} يوم` : `${x.daysAway} أيام`)
    .replace('{daily}', daily ? daily.name : '').replace('{mission}', m ? gend(m.text, f) : '')
    .replace('{shilla}', x.shilla?.name || '').replace('{rival}', rival?.name || '').replace('{dueldrink}', x.shilla?.turn?.drinkName || '')
    .replace('{dares}', `${rival?.gender === 'f' ? 'تتحدا' : 'يتحدا'}${f ? 'چ' : 'ك'}`).replace('{onhim}', rival?.gender === 'f' ? 'عليها' : 'عليه')
    .replace('{missiondone}', m && m.have ? `${f ? 'وصلتي' : 'وصلت'} ${m.have} من ${m.goal}.` : '').trim();
  const open = (VOICES[x.char] || VOICES.lulu).open;
  return fit.slice(0, 5).map((s, i) => ({
    key: s.key, mood: s.mood,
    text: `${i === 0 ? `${gend(open[(day + h) % open.length], f)} ` : ''}${fill(s.say[(day + h + i) % s.say.length])}`,
    replies: s.re(ctx).map((r) => ({ label: gend(r.label, f), answer: gend(r.answer, f), go: r.go || null, drink: r.drink ? (({ id, key, name, price }) => ({ id, key, name, price }))(DRINKS.find((d) => d.key === r.drink)) : null })),
  }));
}
export { stampsWord };
