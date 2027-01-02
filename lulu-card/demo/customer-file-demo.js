// ملف الزبون بلوحة المالك داخل النسخة التجريبية: نفس قواعد src/customers.js بدون سيرفر
import { birthYearOf, prettyPhone } from '../src/shared/program.js';
import { historyRows, linkWhatsApp, checkFix, fixNotice } from '../src/shared/customer-file.js';

export function createCustomerFile({ S, linkOf, staffCard, updateProfile, addStamps, storyAward, sendToCard, expireGiftCups, cleanText, renderFor, removeCard, nowIso, normalizeBirthday, Err }) {
  const view = (card) => {
    const url = linkOf(card);
    const messages = S.cardMessages.filter((m) => m.card_id === card.id).slice(-40).map((m) => { const x = S.messages.find((y) => y.id === m.message_id); return { kind: m.kind, at: m.at, body: x?.segment === 'auto' ? null : x?.body }; });
    return {
      card: staffCard(card), hasPhoto: Boolean(card.photo_data), birthday: card.birthday, birthYear: card.birth_year || null, createdAt: card.created_at, phoneLocal: prettyPhone(card.phone),
      link: url, whatsappLink: linkWhatsApp(card, url), totals: { redeemed: card.total_redeemed, points: card.total_points },
      reach: { devices: card.push || card.notify_ok ? 1 : 0, notify: Boolean(card.notify_ok && !card.notify_off), location: Boolean(card.location_ok && !card.location_off), offSince: card.notify_off || card.location_off || null, apple: false, google: Boolean(card.google_saved || card.wallet) },
      mute: { greetings: card.greet_off || 0, whatsapp: Number(card.wa_opt_out) || 0 }, permsFree: Boolean(card.perms_free), paused: card.paused_at ? { at: card.paused_at, why: card.paused_why || '' } : null,
      history: historyRows(S.events.filter((e) => e.card_id === card.id).slice(-80), messages, card),
    };
  };
  function edit(card, b) {
    if (b.phone !== undefined && String(b.phone).trim() !== prettyPhone(card.phone)) updateProfile(card, { phone: b.phone });
    if (b.gender !== undefined && b.gender !== card.gender) updateProfile(card, { gender: b.gender });
    if (b.birthday !== undefined) {
      const raw = String(b.birthday || '').trim(); const now = card.birthday ? (card.birth_year ? `${card.birth_year}-${card.birthday}` : card.birthday) : '';
      if (raw !== now) { const x = raw ? normalizeBirthday(raw) : null; if (raw && !x) throw new Err('bad_birthday', 'تاريخ الميلاد مو صحيح'); card.birthday = x; card.birth_year = raw ? birthYearOf(raw) : null; }
    }
    if (b.name !== undefined && String(b.name).trim() !== (card.name || '')) updateProfile(card, { name: b.name });
    if (b.occupation !== undefined) card.occupation = b.occupation || null;
    if (b.instagram !== undefined) card.instagram = String(b.instagram || '').trim().replace(/^@/, '') || null;
    if (b.isStaff !== undefined) card.is_staff = b.isStaff ? 1 : 0;
    if (b.permsFree !== undefined) card.perms_free = b.permsFree ? 1 : 0;
    for (const [key, col, word] of [['greetings', 'greet_off', 'التهاني'], ['whatsapp', 'wa_opt_out', 'الواتساب']]) {
      if (b[key] === undefined || Boolean(b[key]) === !card[col]) continue;
      if (b[key] && Number(card[col]) === 1) throw new Err('customer_choice', `الزبون وقّف ${word} بنفسه، وبس هو يكدر يرجعها`, 409);
      card[col] = b[key] ? 0 : 2;
    }
  }
  function fix(card, b) {
    expireGiftCups({ cardId: card.id }); const f = checkFix(card, b); if (f.error) throw new Err('bad_fix', f.error);
    card[f.k.col] -= f.n;
    if (f.k.col === 'stamps') card.total_stamps = Math.max(0, card.total_stamps - f.n);
    if (f.k.col === 'points') card.total_points = Math.max(0, (card.total_points || 0) - f.n);
    if (f.k.col === 'rewards') S.giftCups.filter((g) => g.card_id === card.id && !g.used_at && !g.expired_at).slice(-f.n).forEach((g) => { g.expired_at = nowIso(); });
    S.events.push({ id: S.seq.event++, card_id: card.id, type: f.k.event, amount: -f.n, staff: 'owner', at: nowIso(), note: f.why });
    if (b.tell) sendToCard(card, 'fix', fixNotice(card, f), { setOffer: false, whatsapp: false });
    return f.n;
  }
  // يرجع null إذا المسار مو إلنا
  return function route(card, action, M, b = {}) {
    if (!action && M === 'GET') return [200, view(card)];
    if (!action && M === 'PATCH') { edit(card, b); return [200, view(card)]; }
    if (!action && M === 'DELETE') { if (String(b.confirm || '').toUpperCase() !== card.code) throw new Err('confirm', 'اكتبوا كود الكارت للتأكيد'); removeCard(card); return [200, { ok: true }]; }
    if (action === 'link') return [204, null];
    if (action === 'link.svg') return [200, { link: linkOf(card) }];
    if (action === 'photo.jpg') return card.photo_data ? [200, { dataUrl: card.photo_data }] : [404, { error: 'not_found', message: 'ماكو صورة' }];
    if (action === 'photo' && M === 'DELETE') { card.photo_data = null; card.styled_data = null; if (/photo|styled/.test(card.avatar || '')) card.avatar = null; return [200, { card: staffCard(card) }]; }
    if (action === 'fix') { const taken = fix(card, b); return [200, { taken, ...view(card) }]; }
    if (action === 'pause') {
      const why = cleanText(b.why, 80); if (b.on && (!why || why.length < 3)) throw new Err('why', 'اكتبوا سبب الإيقاف، حتى يبقى بالسجل');
      card.paused_at = b.on ? nowIso() : null; card.paused_why = b.on ? why : null; return [200, view(card)];
    }
    if (action === 'stamps') { const r = addStamps(card, b); return [200, { card: staffCard(card), earned: r.earned }]; }
    if (action === 'story') { const points = storyAward(card); return [200, { card: staffCard(card), points }]; }
    if (action === 'notify') { const t = cleanText(b.text, 400); if (!t) throw new Err('empty', 'اكتب الرسالة أول'); const r = sendToCard(card, 'direct', renderFor(card, t), { whatsapp: false }); return [200, { delivered: r.web || r.apple || r.google }]; }
    return null;
  };
}
