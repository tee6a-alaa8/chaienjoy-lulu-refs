// أصوات العائلة: لكل شخصية ومناسبة، ملف الصوت والجملة المكتوبة نفسها (اللي ينقره هو اللي ينقري بالفقاعة).
// 01 لـ 08: اختيارات صاحب المحل بصوت لولو. الكلام جمع أو محايد حتى يصلح للولد والبنت.
const L = (f, t) => [f, t];
export const VOICES = {
  lulu: { hello: L('01', 'هلا والله!'), laugh: L('02', 'هههه!'), start: L('03', 'يلا نبدي!'), ok: L('04', 'تمام!'), wrong: L('05', 'أوووه، مو هذا!'), hurry: L('06', 'بسرعة بسرعة!'), praise: L('07', 'عاشت الأيادي!'), low: L('08', 'شوية بعد وتضبط!'),
    stamp: L('lulu-stamp', 'ختم جديد! يا سلام!'), win: L('lulu-win', 'مبروك! هالكوب علينا!'), champ: L('lulu-champ', 'إجانا بطل جديد!'), miss: L('lulu-miss', 'وين هالغيبة؟ مشتاقيلكم!'), chat: L('lulu-chat', 'شلونكم اليوم؟'), play: L('lulu-play', 'يلا نلعب سوية!') },
  noor: { hello: L('13', 'هلا وميّة هلا!'), laugh: L('14', 'هههه!'), praise: L('noor-praise', 'عاشت إيدكم! ذوق!'), win: L('noor-win', 'مبروك! فرّحتوا گلبي!'), chat: L('noor-chat', 'شلونكم اليوم؟ زينين؟'), play: L('noor-play', 'تعالوا نلعب سوية!') },
  lin: { hello: L('lin-hello', 'هلو! شكو ماكو؟'), laugh: L('18', 'هههه!'), praise: L('19', 'حلو هواي!'), win: L('lin-win', 'مبروك! فرّحتونا والله!'), chat: L('lin-chat', 'ها، شنو الأخبار؟'), play: L('lin-play', 'يلا نلعب! نشوف منو يفوز!') },
  mom: { hello: L('21', 'هلا يمّه!'), laugh: L('22', 'هههه!'), praise: L('mom-praise', 'عاشت إيدكم يمّه!'), win: L('24', 'ألف مبروك يمّه!'), chat: L('mom-chat', 'شلونكم يمّه؟ مرتاحين؟'), play: L('mom-play', 'يلا يمّه، خل نشوف شطارتكم!') },
  mimi: { hello: L('25', 'هلا بالحلوين!'), laugh: L('26', 'هههه!'), praise: L('27', 'هاي تخبّل!'), win: L('mimi-win', 'مبروك! تستاهلون كل خير!'), chat: L('mimi-chat', 'ها، شراح نسوّي اليوم؟'), play: L('mimi-play', 'يلا عالمطبخ!') },
  teta: { hello: L('teta-hello', 'هلا بيكم، هلا يا بعد گلبي!'), laugh: L('30', 'هههه!'), praise: L('teta-praise', 'تسلم هالإيدين!'), win: L('teta-win', 'ألف مبروك حبايبي!'), chat: L('teta-chat', 'شلونكم حبايبي؟ زينين؟') },
  // عمر: لحد ما ينسجل صوته الحقيقي، يستعمل نفس مقاطع يونس
  dad: { hello: L('33', 'هلا بالغوالي! نورتونا!'), laugh: L('34', 'هههه!'), praise: L('35', 'شغل مرتّب!'), win: L('dad-win', 'ألف مبروك!') },
  leo: { hello: L('37', 'يلا يا أبطال!'), laugh: L('38', 'هههه!'), praise: L('40', 'فزنا!'), win: L('40', 'فزنا!'), play: L('37', 'يلا يا أبطال!') },
  zain: { hello: L('41', 'هلا والله!'), laugh: L('42', 'هههه!'), praise: L('43', 'شغل نظيف!'), win: L('44', 'مبروك! تستاهلون!') },
  bao: { hello: L('45', 'أهلاً بمطبخي!'), laugh: L('46', 'هههه!'), praise: L('48', 'مبروك يا شيف!'), win: L('48', 'مبروك يا شيف!') },
  jiddo: { hello: L('49', 'هلا بالأحباب!'), laugh: L('50', 'هههه!'), praise: L('jiddo-praise', 'على كيفكم، تمام!'), win: L('52', 'ألف مبروك يا أولادي!') },
};
VOICES.omar = VOICES.dad;
export const lineOf = (char, kind) => { const v = VOICES[char]?.[kind]; return v ? { id: v[0], text: v[1] } : null; };
export const clipsOf = (char, kinds) => [...new Set((kinds || Object.keys(VOICES[char] || {})).map((k) => VOICES[char]?.[k]?.[0]).filter(Boolean))];
