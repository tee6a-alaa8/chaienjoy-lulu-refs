// العبارات اللي تدور: كل زيارة، وكل رجعة لنفس الصنف، جملة ثانية. زيدوا أو بدّلوا براحتكم.
// القواعد: لحد 42 حرف، كلام عن مكوّن موجود فعلاً بالصنف، بدون ادعاء صحي، وبدون حرف گ. الجملة الأولى لكل صنف بملف slogans.js.
import { SLOGAN } from './slogans.js';
import { part, shopHour } from './voice.js';

/** [عربي ×3، إنكليزي ×2] */
export const MORE = {
  passion_fruit_jasmine_tea: [['استوائي من أول رشفة', 'باشن وياسمين، تعارف ناجح', 'بارد وحامض، ويطلب أخوه'], ['Tropical from the first sip', 'Tangy, cold and gone too fast']],
  pomegranate_lemon_tea: [['لون ياقوت وطعم ينعش', 'كوب يلمع قبل ما ينشرب', 'رمان وليمون، واليوم يصير أحلى'], ['Ruby colour, bright taste', 'Pomegranate and lemon, ice cold']],
  mint_lemon_jasmine_tea: [['ريحة النعناع توصل قبله', 'نسمة باردة بنص اليوم', 'ليمون ونعناع، والتعب يطير'], ['Mint you notice before you sip', 'A cool breeze at midday']],
  lemon_jasmine_green_tea: [['ياسمين بالكوب، مو بس بالحديقة', 'رشفة هادية بيوم مزدحم', 'ليمون وياسمين، وراحة بال'], ['Jasmine beyond the garden', 'A calm sip on a busy day']],
  lemon_black_tea: [['شاي العصر صار مثلج', 'سمار الشاي ولمعة الليمون', 'الشاي اللي نحبه، بس بثلج'], ['The tea you love, over ice', 'Black tea with a lemon spark']],
  yellow_peach_four_seasons: [['موسم الخوخ ما يخلص هنا', 'خوخ وشاي، أحلى من التوقع', 'نعومة الخوخ ويا برودة الثلج'], ['Peach season never ends here', 'Soft peach meets cold tea']],

  strawberry_matcha: [['الكوب اللي ينصوّر قبل ما ينشرب', 'ماتشا من فوق، ومفاجأة من جوّه', 'أخضر وأبيض وأحمر، والصورة عليكم'], ['Photograph it first, then sip', 'Matcha on top, a surprise below']],
  matcha_chocolate: [['نص ماتشا، نص دلع', 'أخضر وغامق، خلطة تلعب بالمزاج', 'مرارة خفيفة وحلاوة عميقة'], ['Half matcha, half indulgence', 'A little bitter, deeply sweet']],
  mango_strawberry_milk: [['مانجو لو فراولة؟ ليش نختار', 'ألوان تفتح النفس قبل الطعم', 'فاكهتين وحليب، وكل رشفة غير'], ['Mango or strawberry? Why choose', 'Two fruits, milk, no arguments']],
  lemon_mint_yogurt: [['لبن بطريقة ما جربتوها', 'بارد وحامض ويرد الروح', 'نعناع وليمون ولبن، اتفاق بارد'], ['Yogurt like you never had it', 'Mint, lemon and yogurt, ice cold']],

  mango_smoothie: [['أصفر مثل الشمس، وبارد مثل الثلج', 'مانجو يملي الكوب ويملي المزاج', 'اشربوا على مهل، البوبو يفاجئكم'], ['Sunny yellow, ice cold', 'Sip slowly, the pearls surprise']],
  strawberry_smoothie: [['فراولة وجوز هند، سفرة بكوب', 'وردي وبارد، وينحب من النظرة', 'كل رشفة كأنها أول فراولة'], ['Strawberry and coconut, a cup trip', 'Pink, cold and love at sight']],
  chocolate_smoothie: [['حلم الشوكولاتة، بس بمصاصة', 'كثيف وبارد وما ينقاوم', 'شوكولاتة مثلجة ومزاج عالي'], ['A chocolate dream, with a straw', 'Thick, cold, hard to resist']],
  yellow_peach_smoothie: [['خوخ مثلج وحبات تفرقع', 'ناعم مثل الخوخ، لأنه خوخ', 'رشفة خوخ وراحت الزحمة'], ['Iced peach with popping pearls', 'Smooth as peach, because it is']],
  lemon_smoothie: [['ليمون يصحّي حتى الكسل', 'لسعة باردة تعدّل اليوم', 'حامض؟ اي، وبالضبط مثل ما نحب'], ['Lemon that wakes up lazy days', 'A cold zing that fixes the day']],
  apricot_smoothie: [['مشمش وجوز هند، ثنائي ذهبي', 'المشمش رجع، وبثلج هالمرة', 'ذهبي وناعم ويبرّد الخاطر'], ['Apricot and coconut, a golden duo', 'Golden, smooth and cooling']],

  banana_dragonfruit_milkshake: [['لون يوقّف السكرول', 'كريمي لدرجة ينشرب بملعقة', 'موز ودراكون فروت، خلطة جريئة'], ['A colour that stops the scroll', 'Banana and dragon fruit, a bold mix']],
  pistachio_milkshake: [['لعشاق الفستق، والباقي يلحقون', 'أخضر ملوكي بكوب بارد', 'فستق وحليب، وما نحتاج بعد'], ['For pistachio lovers first', 'Royal green in a cold cup']],

  strawberry_sago: [['حبات صغيرة ومتعة كبيرة', 'رشفة فراولة ولعبة ساغو', 'فراولة وحليب، والساغو يكمّلها'], ['Tiny pearls, big fun', 'Strawberry milk you can chew']],
  mango_sago: [['حلى آسيوي مشهور، وصار عدنا', 'كل حبة ساغو تشيل طعم المانجو', 'مانجو وحليب وساغو، واكتملت'], ['A famous Asian dessert, in a cup', 'Every pearl carries mango']],

  matcha_latte: [['لمّن تحتاجون دقيقة هدوء', 'أخضر ناعم لبداية هادية', 'ماتشا ولاتيه، ومزاج رايق'], ['For when you need a quiet minute', 'Smooth green for a calm start']],
  bubble_latte: [['قهوة باردة، وبوبل بكل سحبة', 'كراميل وقهوة وبوبل، ثلاثي خطير', 'لاتيه يخلّي الاستراحة أحلى'], ['Iced coffee, bubbles in every pull', 'Caramel, coffee, bubble: a trio']],
  spanish_latte: [['اللي ما يحب المر، هذا كوبه', 'القهوة من تصير حلوة المعشر', 'نعومة تخفف زحمة اليوم'], ['Not into bitter? This is yours', 'Coffee with a gentle side']],
  americano: [['قهوة صريحة لناس تعرف شتريد', 'أسود وبارد ويصحّي', 'إسبريسو ومي وثلج، والباقي مزاج'], ['Black, cold and wide awake', 'Espresso, water, ice. Enough said']],
  chocolate_latte: [['لمّن القهوة وحدها ما تكفي', 'نصه قهوة، ونصه حلى', 'شوكولاتة تخلّي القهوة تبتسم'], ['When coffee alone is not enough', 'Half coffee, half dessert']],

  caramel_bubble_milk: [['خطوط كراميل تنشاف وتنذاق', 'حليب وكراميل، طفولة بكوب', 'البوبل ينتظركم بآخر الكوب'], ['Caramel stripes you can taste', 'Milk and caramel, like childhood']],
  caramel_bubble_coffee: [['سحبة وحدة وتعرفون ليش', 'كراميل وقهوة، والبوبل مكافأة', 'قهوة بمزاج حلو وحبات طرية'], ['One pull and you’ll know why', 'Caramel, coffee, bubble reward']],
  bubble_milk_tea: [['أول بوبا؟ ابدوا من هنا', 'شاي وحليب وبوبل، القصة كاملة', 'سمعتوا بالبوبا؟ هذا أصلها'], ['First boba? Start here', 'Tea, milk, bubble: the full story']],

  strawberry_protein: [['النادي خلص؟ الحلو بدا', 'كوب وردي لعضلات جدية', 'برّدوا على تعبكم بفراولة'], ['Gym done? The good part starts', 'A pink cup for serious muscles']],
  oreo_protein: [['تمرين اليوم، مكافأته أوريو', 'أوريو وبروتين، صلح تاريخي', 'للي ما ينسى نصيبه من البروتين'], ['Today’s workout, paid in Oreo', 'Oreo and protein finally made up']],

  hot_matcha_latte: [['كوب يلم الإيدين بالبرد', 'ماتشا ساخن وبال مرتاح', 'بخار أخضر ومساء هادي'], ['A cup to hold in the cold', 'Hot matcha, easy mind']],
  hot_bubble_latte: [['بوبل دافي، اي نعم دافي', 'كراميل وقهوة، والبطانية ناقصة', 'دفا ينشرب وينمضغ'], ['Warm bubbles, yes, warm', 'Caramel coffee, blanket weather']],
  hot_espresso: [['كوب صغير وكلمته كبيرة', 'القهوة على أصولها', 'ثواني، ويرجع المزاج لمكانه'], ['Small cup, big words', 'Coffee at its purest']],
  hot_chocolate_latte: [['دفا على طبقتين', 'شوكولاتة وقهوة، والبرد برّه', 'للمساء الطويل والسوالف الحلوة'], ['Chocolate, coffee, cold outside', 'For long evenings and good talk']],
  hot_spanish_latte: [['أول رشفة تدفّي، والثانية تثبّت', 'قهوة ناعمة لصباح بارد', 'حلاوة خفيفة ودفا كامل'], ['Soft coffee for a cold morning', 'Light sweetness, full warmth']],
  hot_americano: [['رفيق الدوام والدراسة', 'أسود وساخن وواضح', 'قهوة ما تجامل'], ['Your partner for work and study', 'Black, hot and honest']],
  hot_caramel_bubble_milk: [['حليب دافي وكراميل، ليلة هنية', 'كراميل يذوب وبوبل دافي', 'الطفولة رجعت، بس أحلى'], ['Warm milk, caramel, good night', 'Melting caramel, warm bubbles']],
  hot_caramel_bubble_coffee: [['بخار وكراميل وبوبل، وينكم؟', 'ما ينشرب على عجل', 'قهوة ساخنة، والشتا يطيب'], ['Hot coffee, caramel, better winter', 'Not one to rush']],
  hot_bubble_milk_tea: [['الكلاسيك، نسخة الشتا', 'قعدة وشاي وبوبل، شنو بعد؟', 'شاي حليب دافي وبيه مفاجأة'], ['The classic, winter edition', 'Warm milk tea, bubbles inside']],
  black_tea: [['الشاي ما يحتاج تعريف', 'كل قعدة تبدي بشاي', 'ساخن وسادة ويكفي'], ['Tea needs no introduction', 'Every gathering starts with tea']],
  golden_flower_tea: [['هدوء ذهبي بكوب', 'شاي للحظة تستاهل', 'رشفة على مهل'], ['Golden calm in a cup', 'For a moment worth slowing down']],
  hot_chocolate: [['أول رشفة تنسّي البرد', 'چوكليت ساخن، والباقي ينتظر', 'كثيف ودافي ويشبه الحضن'], ['One sip and the cold is gone', 'Hot chocolate first, the rest later']],
  corn_milk: [['ذرة وحليب؟ جربوا وبعدين احچوا', 'أصفر ودافي مثل شمس الشتا', 'طعم ما ينلقى بكل مكان'], ['Corn and milk? Try it, then talk', 'Warm and golden like winter sun']],
  caramel_ginger_milk_tea: [['لسعة زنجبيل وحضن كراميل', 'شاي حليب لليالي الباردة', 'زنجبيل وكراميل، حار وحلو اتصالحوا'], ['A ginger kick, a caramel hug', 'Milk tea for cold nights']],

  london_cake: [['تريند ما ينوصف، ينذاق', 'لندن بالاسم، والموصل بالذوق', 'كراميل مملح وصوص بندق، وبعد'], ['A trend best explained by fork', 'London by name, Mosul by taste']],
  matilda_cake: [['كيكة الفيلم، بس هاي تنوكل', 'چوكليت بلجيكي وشوكة وسكوت', 'قطعة تسكّت القعدة كلها'], ['The movie cake, now for real', 'Belgian chocolate, fork, silence']],
  chocolate_cake: [['قطعة تصلح أي يوم', 'نوتيلا وكريمة، والباقي تفاصيل', 'أقصر طريق للفرحة'], ['A slice that fixes any day', 'Nutella and cream, end of story']],
  blueberry_cake: [['كيكة تنصوّر قبل ما تنوكل', 'بنفسجي من برّه، ودلع من جوّه', 'بلوبيري وكريمة بلون الغروب'], ['Purple outside, a treat inside', 'Blueberries and sunset cream']],
  lazy_cake: [['قطعة وحدة؟ نشوف', 'للكسل لذة، وهذا الدليل', 'بسكت وچوكليت، بدون فلسفة'], ['One piece? We’ll see', 'Laziness never tasted better']],
  chinese_cake: [['غيمة طلعت من الفرن', 'تهتز من النعومة', 'قطعة هوا، بس بطعم'], ['A cloud out of the oven', 'So soft it wobbles']],

  san_sebastian: [['محروقة بالقصد، ومحبوبة بالإجماع', 'شوكة وحدة وتعرفون السر', 'صوص چوكليت فوق، وكريمي من جوّه'], ['Burnt on purpose, loved by all', 'One forkful tells the secret']],
  cheesecake_pistachio: [['أخضر وكريمي، وصعب ينتقاسم', 'للي يشوف الفستق ويبتسم', 'فستق من فوق لحد القلب'], ['Green, creamy, hard to share', 'For people who smile at pistachio']],
  cheesecake_chocolate: [['لقمة كريمية، وأختها تنتظر', 'دارك وجبن وبندق، اتفاق خطير', 'لمعة الچوكليت تحچي وحدها'], ['One creamy bite calls another', 'Dark chocolate, cheese, hazelnut']],
  cheesecake_lotus: [['لوتس وجبن، حب من أول شوكة', 'فتات لوتس على كل لقمة', 'طعم اللوتس اللي نعرفه ونحبه'], ['Lotus and cheese, first-fork love', 'Lotus crumbs on every bite']],

  layer_chocolate: [['انزلوا بالملعقة لآخر طبقة', 'كل ملعقة بيها سالفة', 'علبة چوكليت، وما يبقى منها شي'], ['Dig down to the last layer', 'Every spoon tells a story']],
  layer_cloud: [['بياض يذوب على الملعقة', 'خفيفة مثل أول غيمة', 'كريمة ناعمة تنسّي العدّ'], ['Light as the first cloud', 'White cream, golden box']],
  layer_lotus: [['لوتس فوق لوتس، وبعد نريد', 'علبة ذهبية وقلبها لوتس', 'فتات وكريمة، والملعقة ما ترتاح'], ['Lotus on lotus, and still more', 'Crumbs, cream, busy spoon']],
  layer_pistachio: [['علبة لعشاق الأخضر', 'فستق يستاهل ملعقة ثانية', 'صوص فستق وطبقات تنحب'], ['A box for the green lovers', 'Pistachio worth a second spoon']],

  pizza_cookie: [['بيتزا، بس للحلو', 'قرص كوكيز يجمع القعدة', 'نوتيلا ولوز، وكل واحد شريحته'], ['Pizza, but for dessert', 'One cookie, the whole table']],
  layer_cake: [['أربع نكهات، وحيرة حلوة', 'علبة صغيرة ومزاج كبير', 'ملعقة وحدة تنزل بكل الطبقات'], ['Four flavours, one sweet dilemma', 'Small box, big mood']],
  cookie_double: [['دبل چوكليت، دبل فرحة', 'للي يحب الچوكليت بدون حدود', 'غامقة، ومزاجها فاتح'], ['Double chocolate, double joy', 'For chocolate without limits']],
  cookie_red: [['قلبها چوكليت أبيض بلجيكي', 'أحمر يلفت النظر، وطعم يثبّته', 'ريد ڤيلڤيت بشكل كوكيز'], ['A white Belgian chocolate heart', 'Red velvet, in cookie form']],
  cookie_ny: [['نيويورك وصلت بكوكيز', 'صاحبة القهوة المفضلة', 'قطع دارك بكل كسرة'], ['New York, in a cookie', 'Coffee’s favourite friend']],
  butter_cookies: [['ثلاث نكهات، والزبدة وحدة', 'كسرة وحدة وتعرفون الفرق', 'ريحة الزبدة تسبقها'], ['Three flavours, real butter', 'Break one, see the difference']],

  dumpling_beef: [['ثمان قطع، والعيون على الأخيرة', 'لحم وبخار وصوص، جاهزين؟', 'غمسة صوص وتبدي السالفة'], ['Eight pieces, all eyes on the last', 'Dip it and the story begins']],
  dumpling_chicken: [['من البخار لطاولتكم', 'دجاج وصوص، والعيدان ما ترتاح', 'وجبة خفيفة تسوي جو'], ['From the steamer to your table', 'Chicken, sauce, busy chopsticks']],
};

/** شريط البروتين: [سطر كبير لحد 34 حرف، سطر صغير لحد 40]. كل زيارة تبدي من مكان ثاني */
export const GYM = {
  ar: [
    ['خلّصتوا التمرين؟ كوبكم جاهز', 'بروتين بارد بطعم الفراولة أو الأوريو'],
    ['عضلاتكم تعبت؟ خلّوها تشرب', 'مفتحين 24 ساعة، حتى لو نص الليل'],
    ['لياقتكم تهمكم؟ هذا كوبكم', 'بروتين بلس ويا الجوز بنفس السعر'],
    ['خلص التمرين، وبدت المكافأة', 'كوب بروتين بارد ينتظركم'],
    ['يوم أرجل؟ كوبكم يهوّنها', 'فراولة لو أوريو، والخيار إلكم'],
    ['آخر عدّة بالنادي، أول رشفة هنا', 'قسم الأبطال بانتظاركم'],
    ['البروتين ما لازم يكون ممل', 'جربوه بطعم الأوريو'],
    ['عمر يتمرن، وياسمين ما تقصّر', 'شوفوا تمرينهم وكوبهم'],
    ['عضلاتكم تسأل: وين الكوب؟', 'بروتين بطعم ينحب'],
    ['كوب لكم وكوب لشريك التمرين', 'فراولة وأوريو سوا'],
    ['طالعين من النادي؟ مرّوا بينا', 'متواجدين 24 ساعة'],
    ['تعبكم اليوم يستاهل طعم', 'بروتين وفراولة بكوب واحد'],
    ['الهدف بعيد؟ خطوة وكوب', 'البروتين يساعد العضل يكبر ويا التمرين'],
    ['جوز فوق، وبروتين جوّه', 'اختاروا بروتين بلس بدون زيادة'],
    ['الشنطة جاهزة؟ والكوب هم', 'اطلبوه هسه، وخذوه بطريقكم'],
  ],
  en: [
    ['Done training? Cup’s ready', 'Cold protein, strawberry or Oreo'],
    ['Tired muscles? Sip this', 'Open 24 hours, midnight too'],
    ['Into fitness? Your cup', 'Protein Plus, no extra charge'],
    ['Workout over, reward on', 'A cold protein cup is waiting'],
    ['Leg day is cup day', 'Strawberry or Oreo, you choose'],
    ['Last rep there, first sip here', 'See the Champions corner'],
    ['Protein, never dull', 'Try it in Oreo flavour'],
    ['One for you, one to share', 'Strawberry and Oreo together'],
    ['Leaving the gym? Pass by', 'Here 24 hours a day'],
    ['Big goal? One cup closer', 'Protein helps muscle grow'],
  ],
  ku: [['ڕاهێنانت تەواو بوو؟ کوپەکەت ئامادەیە', 'پڕۆتینی سارد بە تامی فراولە یان ئۆریۆ'], ['ماسولکەکانت ماندوون؟', '24 کاتژمێر کراوەین'], ['تەندروستیت گرنگە؟', 'پڕۆتین پڵەس لەگەڵ گوێز بە هەمان نرخ']],
};
/** عنوان قسم الأبطال */
export const CHAMP = {
  ar: [
    ['تمرينكم يستاهل هالكوب', 'تتعبون بالنادي وتهتمون بأكلكم؟ كمّلوها بكوب بروتين بارد، بطعم تنتظروه بعد كل تمرين.'],
    ['الأبطال يعرفون طلبهم', 'حديد وعرق والتزام، وبعدها كوب بارد يخلّي التعب ذكرى حلوة.'],
    ['نص الشغل بالنادي، ونصه هنا', 'أنتم كمّلتوا عدّاتكم، والكوب ينتظر دوره: فراولة لو أوريو؟'],
    ['التزامكم يستاهل دلع', 'البروتين صار إله طعم تشتاقوله، مو واجب تخلّصوه.'],
  ],
  en: [
    ['Your workout earned this cup', 'You train hard and eat well. Finish it with a cold protein cup you will look forward to after every session.'],
    ['Champions know their order', 'Iron, sweat and discipline, then a cold cup that makes it all worth it.'],
    ['Half the work is at the gym', 'You finished your reps. Now it is the cup’s turn: strawberry or Oreo?'],
    ['Discipline deserves a treat', 'Protein with a taste you miss, not a chore you finish.'],
  ],
};
/** الكلمة الكبيرة ورا أول كوب: عامة، أو حسب وقت الموصل */
export const HOOK = {
  ar: { any: ['أول رشفة تبدي هنا', 'اليوم شنو نشرب؟', 'مزاجكم بكوب', 'شنو جوّه الكوب؟'], morning: ['صباحكم يبدي بكوب'], noon: ['استراحة تستاهل'], evening: ['مساءكم أحلى بكوب'], night: ['سهرانين؟ إحنا هم'] },
  en: { any: ['It starts with one sip', 'What are we sipping today?', 'Your mood, in a cup', 'What’s inside the cup?'], morning: ['Mornings start here'], noon: ['A break worth taking'], evening: ['Evenings taste better'], night: ['Up late? So are we'] },
  ku: { any: ['یەکەم قوم لێرەوە'] },
};
export const EMPTY = {
  ar: ['اختار شي من المنيو وراح يطلع هنا.', 'سلتك خفيفة هسه، وكوب واحد يغيّرها.', 'كل سلة حلوة بدت بأول كوب.', 'مكان أول كوب محجوز هنا.'],
  en: ['Pick something from the menu and it will show up here.', 'Light for now. One cup changes that.', 'Every good cart starts with one cup.', 'The first cup’s seat is saved here.'],
  ku: ['شتێک لە مینیو هەڵبژێرە، لێرە دەردەکەوێت.'],
};

/** كل جمل الصنف بلغة وحدة، والأساسية أول وحدة */
export const linesOf = (id, lang) => { const L = lang === 'en' ? 1 : lang === 'ku' ? 2 : 0; return [SLOGAN[id][L], ...(MORE[id]?.[L] ?? [])]; };
const at = (list, n) => list[((n % list.length) + list.length) % list.length];

/** الدوّار: يتذكر عدد الزيارات بموبايل الزبون، وكم مرة رجع لكل صنف. إذا الموبايل ما يحفظ، يبدي من مكان عشوائي */
export class Spin {
  constructor(store) {
    this.back = {}; let v = Math.floor(Math.random() * 60);
    try { const s = store ?? localStorage, old = s.getItem('chai.visit'); v = old === null ? 0 : (parseInt(old, 10) || 0) + 1; s.setItem('chai.visit', String(v % 9e5)); } catch { /* تصفح خاص */ }
    this.v = v;
  }
  slogan(id, lang) { return at(linesOf(id, lang), this.v + (this.back[id] ?? 0)); }
  /** الصنف صار بالواجهة: أول مرة يبقى على جملته، وكل رجعة بعدها جملة جديدة */
  front(id) { this.back[id] = id in this.back ? this.back[id] + 1 : 0; }
  /** تنحسب مرة وحدة بالزيارة، لأن المسرح يسأل عنها بكل حركة */
  hook(lang, when = part(shopHour())) { const H = HOOK[lang]; return this[`hook_${lang}`] ??= at([H.any[0], ...(H[when] ?? []), ...H.any.slice(1)], this.v); }
  gym(lang, n = 5) { const L = GYM[lang]; return Array.from({ length: Math.min(n, L.length) }, (_, i) => at(L, this.v * 7 + i)); } // 7 ما يقسم 15 ولا 10، فكل زيارة تبدي من عبارة ثانية
  champ(lang) { return at(CHAMP[lang] ?? CHAMP.ar, this.v); }
  empty(lang) { return at(EMPTY[lang], this.v); }
}
