// أصوات العائلة: لكل شخصية ومناسبة، ملف الصوت والجملة المكتوبة نفسها (اللي ينقره هو اللي ينقري بالفقاعة).
// 01 لـ 08: اختيارات صاحب المحل بصوت لولو. الكلام جمع أو محايد حتى يصلح للولد والبنت.
const L = (f, t) => [f, t];
export const VOICES = {
  lulu: { hello: L('01', 'هلا والله!'), laugh: L('02', 'هههه!'), start: L('03', 'يلا نبدي!'), ok: L('04', 'تمام!'), wrong: L('05', 'أوووه، مو هذا!'), hurry: L('06', 'بسرعة بسرعة!'), praise: L('07', 'عاشت الأيادي!'), low: L('08', 'شوية بعد وتضبط!'),
    stamp: L('lulu-stamp', 'ختم جديد! يا سلام!'), win: L('lulu-win', 'مبروك! هالكوب علينا!'), champ: L('lulu-champ', 'إجانا بطل جديد!'), miss: L('lulu-miss', 'وين هالغيبة؟ مشتاقيلكم!'), chat: L('lulu-chat', 'شلونكم اليوم؟'), play: L('lulu-play', 'يلا نلعب سوية!') },
  noor: { hello: L('noor-hello', 'هلا وميّة هلا!'), laugh: L('14', 'هههه!'), praise: L('noor-praise', 'عاشت إيدكم! ذوق!'), win: L('noor-win', 'مبروك! فرّحتوا گلبي!'), chat: L('noor-chat', 'شلونكم اليوم؟ زينين؟'), play: L('noor-play', 'تعالوا نلعب سوية!') },
  lin: { hello: L('lin-hello', 'هلو! شكو ماكو؟'), laugh: L('18', 'هههه!'), praise: L('lin-praise', 'حلو هواية!'), win: L('lin-win', 'مبروك! فرّحتونا والله!'), chat: L('lin-chat', 'ها، شنو الأخبار؟'), play: L('lin-play', 'يلا نلعب! نشوف منو يفوز!') },
  mom: { hello: L('mom-hello', 'هلا يمّه، نوّرتوا!'), laugh: L('22', 'هههه!'), praise: L('mom-praise', 'عاشت إيدكم يمّه!'), win: L('mom-win', 'ألف مبروك يمّه!'), chat: L('mom-chat', 'شلونكم يمّه؟ مرتاحين؟'), play: L('mom-play', 'يلا يمّه، خل نشوف شطارتكم!') },
  mimi: { hello: L('mimi-hello', 'هلا بيكم، هلا!'), laugh: L('26', 'هههه!'), praise: L('mimi-praise', 'هاي تخبّل!'), win: L('mimi-win', 'مبروك! تستاهلون كل خير!'), chat: L('mimi-chat', 'ها، شراح نسوّي اليوم؟'), play: L('mimi-play', 'يلا عالمطبخ!') },
  teta: { hello: L('teta-hello', 'هلا بيكم، هلا يا بعد گلبي!'), laugh: L('30', 'هههه!'), praise: L('teta-praise', 'تسلم هالإيدين!'), win: L('teta-win', 'ألف مبروك حبايبي!'), chat: L('teta-chat', 'شلونكم حبايبي؟ زينين؟'), play: L('teta-play', 'يلا، خل أشوف شطارتكم!') },
  omar: { hello: L('omar-hello', 'هلا بيكم، نوّرتونا!'), laugh: L('omar-laugh', 'هههه!'), praise: L('omar-praise', 'عاشت إيدكم، شغل مرتّب!'), win: L('omar-win', 'ألف مبروك، تستاهلون!'), chat: L('omar-chat', 'شلونكم؟ المكان مكانكم!'), play: L('omar-play', 'يلا، راوونا شطارتكم!') },
  dad: { hello: L('dad-hello', 'هلا بالغوالي!'), laugh: L('34', 'هههه!'), praise: L('dad-praise', 'عفية! شغل مرتّب!'), win: L('dad-win', 'ألف مبروك!'), chat: L('dad-chat', 'ها، شكو ماكو؟'), play: L('dad-play', 'يلا، منو يتحداني؟') },
  leo: { hello: L('leo-hello', 'هلا بالأبطال!'), laugh: L('38', 'هههه!'), praise: L('leo-praise', 'عفية! هاي قويّة!'), win: L('leo-win', 'فزنا! فزنا!'), chat: L('leo-chat', 'شلونكم؟ شكو ماكو؟'), play: L('leo-play', 'يلا نلعب، يلا!') },
  zain: { hello: L('zain-hello', 'هلا والله، شلونكم؟'), laugh: L('42', 'هههه!'), praise: L('zain-praise', 'عاشت إيدكم، نظيف!'), win: L('zain-win', 'مبروك! تستاهلون!'), chat: L('zain-chat', 'ها، كلشي تمام؟'), play: L('zain-play', 'يلا، نشوف منو أقوى!') },
  bao: { hello: L('bao-hello', 'هلا بيكم بمطبخي!'), laugh: L('46', 'هههه!'), praise: L('bao-praise', 'هذا شغل شيفات!'), win: L('bao-win', 'مبروك يا شيف! عفية!'), chat: L('bao-chat', 'ها، جاهزين للشغل؟'), play: L('bao-play', 'يلا يا شيف، خل نشتغل!') },
  jiddo: { hello: L('jiddo-hello', 'هلا بيكم وليداتي!'), laugh: L('50', 'هههه!'), praise: L('jiddo-praise', 'على كيفكم، تمام!'), win: L('jiddo-win', 'ألف مبروك وليداتي!'), chat: L('jiddo-chat', 'شلونكم وليداتي؟ زينين؟'), play: L('jiddo-play', 'يلا، خل نشوف همّتكم!') },
};
export const lineOf = (char, kind) => { const v = VOICES[char]?.[kind]; return v ? { id: v[0], text: v[1] } : null; };
export const clipsOf = (char, kinds) => [...new Set((kinds || Object.keys(VOICES[char] || {})).map((k) => VOICES[char]?.[k]?.[0]).filter(Boolean))];
