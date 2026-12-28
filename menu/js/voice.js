// كلام CHA i ENJOY اللي يتغير: عنوان الطلب بالواتساب، وخاتمته، وجمل متابعة الطلب، وردود المحل على الزبون.
// كل قائمة تتبدل حسب وقت الطلب بالموصل ورقم الطلب والأسبوع، حتى ما ينعاد نفس الكلام. زيدوا أو بدّلوا الجمل براحتكم.
export const HELLO = {
  morning: [
    ['صباح الذوق الرفيع', 'يوم يبدي بهيچ اختيار، أكيد يكمل حلو.'],
    ['أحلى قرار بالصبح', 'أول رشفة بعد ما وصلت، والمزاج تعدّل.'],
    ['صباح أهل النكهة', 'ناس تصحى على المنبه، وناس تصحى على ذوق.'],
    ['صباح يبدي صح', 'أول قرار باليوم، وطلع لذيذ.'],
    ['صباحكم بطعم ثاني', 'النهار توه بدا، والمزاج سبقه.'],
    ['فطور المزاج', 'الشغل يبدي بعد أول رشفة.'],
  ],
  noon: [
    ['استراحة على مستوى', 'نص اليوم الثاني يستاهل بداية بهالطعم.'],
    ['اختيار خبير بالنكهات', 'اللي يعرف الطعم، يعرف شنو يطلب.'],
    ['وقت المزاج', 'الشغل يكدر ينتظر خمس دقايق، والكوب لا.'],
    ['نص النهار وأحلى ما بيه', 'طلب يفصل بين زحمتين.'],
    ['هدنة ويا الشغل', 'دقايق لكم، والباقي يلحق.'],
    ['ذوق بعز النهار', 'اختيار ما يحتاج تفكير مرتين.'],
  ],
  evening: [
    ['طلب يرفع الراس', 'مو أي طلب، هذا اختيار ناس تعرف شنو تحب.'],
    ['مساء الذوق الرفيع', 'السهرة الحلوة تبدي من طلب مختار بعناية.'],
    ['اختيار ما ينختلف عليه', 'كل صنف بهذا الطلب إله قصة، والقعدة تكملها.'],
    ['ذوق ينحچى بيه', 'طلب مرتب من أول كوب لآخر لقمة.'],
    ['المسا صار أحلى', 'القعدة كملت بهذا الطلب.'],
    ['طلب إله هيبة', 'نقراه ونبتسم قبل ما نبدي.'],
    ['على مزاج المسا', 'نكهات مختارة، وناس تعرف تختار.'],
  ],
  night: [
    ['سهرة على ذوق', 'الموصل نايمة، والمزاج الحلو صاحي.'],
    ['فكرة آخر الليل', 'أحلى الأفكار تجي بهالوقت، وهذي وحدة منها.'],
    ['إحنا صاحين على مودكم', 'مفتحين 24 ساعة، وهذا الطلب يستاهل السهر.'],
    ['طلب ما ينام', 'متواجدين 24 ساعة، خصوصاً لهيچ ذوق.'],
    ['آخر الليل وأحلاه', 'الساعة ما تهم، المهم الطعم.'],
    ['نجمة الليلة', 'طلب يضوّي سهرة كاملة.'],
  ],
};
export const BYE = [
  'شكراً لهذا الاختيار، ويشرفنا نحضّره.',
  'نحضّره طازج، مثل ما نحب نشربه إحنا.',
  'الذوق عليكم، والباقي علينا.',
  'كل تفصيلة بهذا الطلب وصلتنا، وراح نضبطها مثل ما تحب.',
  'أول رشفة راح تحچي عن نفسها.',
  'طلب مرتب مثل هذا، يستاهل شغل مرتب.',
  'نشتغل عليه كأنه طلبنا إحنا.',
  'صوّروه أول، لأنه راح يخلص بسرعة.',
  'إذا عجبكم خبّروا ربعكم، وإذا لا خبّرونا إحنا.',
  'طلب حلو من ناس أحلى.',
];

export const part = (h) => (h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'noon' : 'evening');
/** ساعة الموصل وين ما كان موبايل الزبون */
export const shopHour = (now = new Date()) => +new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Baghdad' }).format(now);
const seed = (ref, now) => [...String(ref)].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) + Math.floor(+now / 6048e5);
const turn = (list, ref, now) => list[seed(ref, now) % list.length];
export const hello = (ref, now = new Date()) => turn(HELLO[part(shopHour(now))], ref, now);
export const bye = (ref, now = new Date()) => turn(BYE, ref + '!', now);

/** جملة حالة الطلب بشاشة الزبون: [عنوان، شرح]. المفتاح: الحالة، ومرات وياها نوع الطلب */
const SAY = {
  ar: {
    ask: [['نحتاج رأيك بصنف', 'اختار البديل اللي يعجبك. وإذا ما يعجبك، نحذف هذا الصنف ونكمل باقي طلبك مثل ما هو.']],
    new: [['وصلنا طلبك', 'رن عند الكاشير هسه، وراح نأكده.'], ['طلبك صار عدنا', 'الكاشير دا يشوفه، ثواني ونرد.']],
    pay: [['وافقنا على طلبك', 'مر على الكاشير وادفع، ونبدي نحضّره بنفس اللحظة.'], ['كلشي جاهز نبدي', 'باقي الدفع عند الكاشير، والباقي علينا.']],
    'pay.fee': [['وافقنا على طلبك', 'نحسب سعر التوصيل لمنطقتك، وبعدها يطلعلك المبلغ الكامل ورقم الحساب.']],
    'pay.transfer': [['باقي التحويل', 'حوّل المبلغ على حساب المحل، ونبدي نحضّر أول ما يوصل.']],
    making: [['دا نحضّره إلك', 'طازج، ومثل ما طلبته بالضبط.'], ['بيد الباريستا هسه', 'كل طبقة تاخذ وقتها حتى تطلع صح.'], ['الريحة طلعت', 'طلبك دا يتحضّر، شوية وتذوقه.']],
    'ready.call': [['طلبك جاهز', 'مر علينا بالكاونتر واستلمه وهو بأحلى حالة.'], ['صار وقت أول رشفة', 'طلبك ينتظرك على الكاونتر.']],
    'ready.bring': [['طلبك جايك', 'ابقى مرتاح، إحنا نوصّله لطاولتك.']],
    'ready.road': [['طلبك بالطريق', 'طلع من عدنا وجاي عليك، خلّي موبايلك قريب.']],
    done: [['بالعافية', 'نوّرتنا، وننتظر طلبك الجاي.'], ['صحة وعافية', 'إذا عجبك، خلّي غيرك يجربه وياك.']],
    rejected: [['نعتذر منك', 'ما كدرنا ناخذ هذا الطلب هالمرة.']],
    cancelled: [['انلغى الطلب', 'ولا يهمك، المنيو موجود بأي وقت.']],
  },
  en: {
    ask: [['We need your pick', 'Choose the swap you like. If none suits you, we remove this item and make the rest of your order as it is.']],
    new: [['We got your order', 'It just rang at the counter. We will confirm it shortly.']],
    pay: [['Order accepted', 'Please pay at the cashier and we start making it right away.']],
    'pay.fee': [['Order accepted', 'We are working out delivery for your area. Then you will see the full amount and the account number.']],
    'pay.transfer': [['Just the transfer left', 'Send the amount to the shop’s account and we start as soon as it arrives.']],
    making: [['We’re making it now', 'Fresh, and exactly the way you asked.']],
    'ready.call': [['It’s ready', 'Pick it up at the counter while it’s at its best.']],
    'ready.bring': [['It’s on its way to you', 'Stay comfortable, we’ll bring it to your table.']],
    'ready.road': [['Out for delivery', 'It has left the shop. Keep your phone close.']],
    done: [['Enjoy it', 'Lovely to have you. See you next time.']],
    rejected: [['We’re sorry', 'We could not take this order this time.']],
    cancelled: [['Order cancelled', 'No problem. The menu is here any time.']],
  },
};
/** حالة الطلب ونوعها: ask ننتظره يختار بديل، والجاهز حسب طريقة استلامه، والدفع حسب التحويل والأجرة */
export const stateOf = (o) => (o.lines?.some((l) => l.ask) ? 'ask' : o.status === 'ready' ? `ready.${o.how || 'call'}` : o.status === 'pay' && o.pay === 'transfer' ? (o.fee?.mode === 'ask' ? 'pay.fee' : 'pay.transfer') : o.status);
export const say = (o, lang = 'ar') => { const L = SAY[lang] ?? SAY.ar; return turn(L[stateOf(o)], o.ref, new Date(o.at?.new ?? Date.now())); };
