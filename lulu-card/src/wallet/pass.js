// يبني ملف .pkpass لكارت الوفاء (Apple Wallet، نوع storeCard) بالطابع الصيني.
// كل النصوص بصيغة الزبون: مؤنث للبنات ومذكر للولد.
import fs from 'node:fs';
import path from 'node:path';
import { PKPass } from 'passkit-generator';
import { config, BRAND, ROOT } from '../config.js';
import { getSettings, activeGiftCupRows } from '../db.js';
import { stripPng } from './face.js';
import { cardUrl } from '../home.js';
import {
  tierInfo, progressLine, tierLine, nearbyPhrase, nearRadius, renderText, textContext, firstName, rewardName, stampsWord, pointsInfo, MAKER, birthdayGiftOf,
  giftCupView,
} from '../shared/program.js';
import { localParts } from '../time.js';

const DIR = path.join(ROOT, 'pass-assets');
export const APPLE_MIN_RADIUS = 100;
const STATIC = ['icon.png', 'icon@2x.png', 'icon@3x.png', 'logo.png', 'logo@2x.png', 'logo@3x.png'];
let staticFiles = null;

function staticBuffers() {
  if (!staticFiles) staticFiles = Object.fromEntries(STATIC.map((f) => [f, fs.readFileSync(path.join(DIR, f))]));
  return staticFiles;
}

export function passJson(card, settings = getSettings()) {
  const per = Number(settings.stamps_per_reward);
  const f = card.gender === 'f';
  const today = localParts().ymd;
  const bday = birthdayGiftOf(card, today);
  const cups = activeGiftCupRows(card.id, today).map((r) => giftCupView(r, today, card.gender)).filter(Boolean);
  const t = tierInfo(card.cards_done, card.stamps, per, settings, card.gender);
  const left = per - card.stamps;
  const lat = parseFloat(settings.latitude); const lng = parseFloat(settings.longitude);
  const https = config.baseUrl.startsWith('https://');
  const pts = pointsInfo({ points: card.points, gender: card.gender, settings });
  const json = {
    formatVersion: 1,
    passTypeIdentifier: config.apple.passTypeId,
    teamIdentifier: config.apple.teamId,
    organizationName: BRAND.name,
    description: `${settings.program_name} – ${BRAND.name}`,
    serialNumber: card.id,
    foregroundColor: 'rgb(255, 248, 238)',
    backgroundColor: 'rgb(110, 23, 16)',
    labelColor: 'rgb(233, 180, 76)',
    sharingProhibited: true,
    storeCard: {
      headerFields: [
        { key: 'tier', label: f ? 'رتبتچ' : 'رتبتك', value: `${t.emoji} ${t.name}`, textAlignment: 'PKTextAlignmentRight' },
      ],
      secondaryFields: [
        { key: 'stamps', label: 'الأختام', value: `${card.stamps} من ${per}` },
        { key: 'rewards', label: 'مجاني', value: card.rewards },
        { key: 'name', label: settings.program_name, value: firstName(card.name) || (f ? 'صديقة لولو' : 'صديق لولو'), textAlignment: 'PKTextAlignmentRight' },
      ],
      auxiliaryFields: [
        { key: 'left', label: 'الكوب المجاني', value: card.rewards > 0 ? `${f ? 'عندچ' : 'عندك'} ${card.rewards > 1 ? `${card.rewards} أكواب` : 'كوب'} جاهز 🎁` : `باقي ${stampsWord(left)}` },
        ...(settings.points_enabled ? [{ key: 'points', label: 'النقاط ⭐', value: `${card.points || 0} من ${pts.per}` }] : []),
        ...(t.next ? [{ key: 'next', label: 'الرتبة الجاية', value: `${t.next.emoji} ${t.next.name}`, textAlignment: 'PKTextAlignmentRight' }] : []),
      ],
      backFields: [
        // تغيّر هذا الحقل = إشعار على الآيفون بنفس النص
        { key: 'notice', label: 'آخر خبر', value: card.notice_text || (f ? `أهلاً بيچ بـ${settings.program_name} 💛` : `أهلاً بيك بـ${settings.program_name} 💛`), changeMessage: '%@' },
        { key: 'progress', label: 'الكوب المجاني', value: progressLine({ stamps: card.stamps, per, rewards: card.rewards, gender: card.gender, reward: rewardName(settings, card.gender) }) },
        { key: 'rank', label: `${f ? 'رتبتچ' : 'رتبتك'}: ${t.emoji} ${t.name} ${t.zh}`, value: `${tierLine(t, card.gender)}\n\n${f ? 'مميزاتچ' : 'مميزاتك'}:\n• ${t.perks.join('\n• ')}` },
        ...(settings.points_enabled ? [{ key: 'pointsinfo', label: `⭐ ${f ? 'نقاطچ' : 'نقاطك'}`, value: pts.line }] : []),
        ...(card.offer_text ? [{ key: 'offer', label: 'عرض عائلة لولو', value: card.offer_text }] : []),
        ...(bday ? [{ key: 'bdaygift', label: `🎂 ${f ? 'هدية ميلادچ' : 'هدية ميلادك'}`, value: `${bday.text}\nصالحة لحد ${bday.untilLabel} · ${bday.left}` }] : []),
        ...(cups.length ? [{ key: 'giftcups', label: `🎁 ${f ? 'أكواب هديتچ' : 'أكواب هديتك'}`, value: cups.map((c) => `${c.label}: صالح لحد ${c.untilLabel} · ${c.left}`).join('\n') }] : []),
        { key: 'how', label: 'شلون يشتغل', value: `كل مشروب = ختم ☕ ${f ? 'اجمعي' : 'اجمع'} ${stampsWord(per)} وبعدها الكوب المجاني علينا ${f ? 'وتختارينه' : 'وتختاره'} من المنيو 🎁 ${f ? 'ورّي الكود للكاشير قبل ما تدفعين' : 'ورّي الكود للكاشير قبل ما تدفع'}، وكل كارت ${f ? 'تكملينه يرفع رتبتچ وتتطور شخصيتچ' : 'تكمله يرفع رتبتك وتتطور شخصيتك'} ✨${settings.points_enabled ? ` وكل ${pts.per} نقطة ${f ? 'تعبّيلچ' : 'تعبّيلك'} كوب وينضاف ختم هدية ⭐` : ''}` },
        { key: 'card', label: f ? 'كارتچ' : 'كارتك', value: cardUrl(card) },
        { key: 'menu', label: 'المنيو والطلب أونلاين', value: BRAND.menuUrl },
        { key: 'address', label: 'العنوان', value: `${BRAND.address} – ${BRAND.hours}` },
        { key: 'phone', label: 'رقمنا وواتساب المحل', value: BRAND.phone },
        { key: 'instagram', label: 'إنستغرام', value: `@${BRAND.instagram}` },
        ...(settings.review_url ? [{ key: 'review', label: f ? 'رأيچ يهمنا' : 'رأيك يهمنا', value: `${f ? 'قيّمينا' : 'قيّمنا'} على Google: ${settings.review_url}` }] : []),
        { key: 'maker', label: 'تصميم وتطوير', value: `${MAKER.name} · instagram.com/${MAKER.handle}` },
      ],
    },
    barcodes: [{ format: 'PKBarcodeFormatQR', message: card.code, messageEncoding: 'iso-8859-1', altText: card.code }],
  };
  if (https) {
    json.webServiceURL = `${config.baseUrl}/wallet`;
    json.authenticationToken = card.token;
  }
  // رسالة القرب من المحل: تطلع على شاشة القفل لما يكون قريب (iOS يقرر الوقت). العبارة تتبدل كل كم يوم.
  if (settings.nearby_enabled && Number.isFinite(lat) && Number.isFinite(lng)) {
    const phrase = renderText(nearbyPhrase(settings, Date.now(), card.gender), textContext(card, settings));
    if (phrase) {
      json.locations = [{ latitude: lat, longitude: lng, relevantText: phrase }];
      // Apple ياخذ الأصغر بين هذا ومسافته الافتراضية (حوالي 100 متر لكروت المحلات).
      // ما ننزل تحت 100 متر: كشف الموقع بالخلفية بالآيفون ما يميّز أقل من هيچ، فالتذكير راح يضيع.
      // مسافة صاحب المحل (50 متر افتراضياً) تبقى لكارت الويب اللي يقيس بالـ GPS وهو مفتوح.
      json.maxDistance = Math.max(nearRadius(settings), APPLE_MIN_RADIUS);
    }
  }
  return json;
}

export function buildPass(card, settings = getSettings()) {
  const per = Number(settings.stamps_per_reward);
  const files = {
    ...staticBuffers(),
    'strip.png': stripPng(1, per, card),
    'strip@2x.png': stripPng(2, per, card),
    'strip@3x.png': stripPng(3, per, card),
    'pass.json': Buffer.from(JSON.stringify(passJson(card, settings))),
  };
  const pass = new PKPass(files, {
    wwdr: config.apple.wwdr,
    signerCert: config.apple.signerCert,
    signerKey: config.apple.signerKey,
    signerKeyPassphrase: config.apple.signerKeyPassphrase,
  });
  return pass.getAsBuffer();
}
