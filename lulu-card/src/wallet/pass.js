// يبني ملف .pkpass لكارت لولو (Apple Wallet، نوع storeCard).
import fs from 'node:fs';
import path from 'node:path';
import { PKPass } from 'passkit-generator';
import { config, BRAND, ROOT } from '../config.js';
import { getSettings } from '../db.js';
import { stripPng } from './strip.js';

const DIR = path.join(ROOT, 'pass-assets');
const STATIC = ['icon.png', 'icon@2x.png', 'icon@3x.png', 'logo.png', 'logo@2x.png', 'logo@3x.png'];
let staticFiles = null;

function staticBuffers() {
  if (!staticFiles) staticFiles = Object.fromEntries(STATIC.map((f) => [f, fs.readFileSync(path.join(DIR, f))]));
  return staticFiles;
}

export function passJson(card, settings = getSettings()) {
  const per = Number(settings.stamps_per_reward);
  const lat = parseFloat(settings.latitude); const lng = parseFloat(settings.longitude);
  const https = config.baseUrl.startsWith('https://');
  const json = {
    formatVersion: 1,
    passTypeIdentifier: config.apple.passTypeId,
    teamIdentifier: config.apple.teamId,
    organizationName: BRAND.name,
    description: `${settings.program_name} – ${BRAND.name}`,
    serialNumber: card.id,
    foregroundColor: 'rgb(255, 248, 238)',
    backgroundColor: 'rgb(164, 71, 27)',
    labelColor: 'rgb(255, 196, 107)',
    sharingProhibited: true,
    storeCard: {
      headerFields: [
        { key: 'rewards', label: 'مجاني', value: card.rewards, textAlignment: 'PKTextAlignmentRight' },
      ],
      secondaryFields: [
        { key: 'stamps', label: 'الأختام', value: `${card.stamps} من ${per}` },
        { key: 'name', label: settings.program_name, value: card.name || 'صديق لولو', textAlignment: 'PKTextAlignmentRight' },
      ],
      auxiliaryFields: card.offer_text ? [{ key: 'offer', label: 'عرض لولو', value: card.offer_text }] : [],
      backFields: [
        // تغيّر هذا الحقل = إشعار على الآيفون بنفس النص
        { key: 'notice', label: 'آخر خبر', value: card.notice_text || 'أهلاً بيك بكارت لولو 💛', changeMessage: '%@' },
        { key: 'how', label: 'شلون يشتغل', value: `كل مشروب = ختم. ${per} أختام = ${settings.reward_name}. ورّي الكود للكاشير قبل ما تدفع.` },
        { key: 'card', label: 'كارتك', value: `${config.baseUrl}/c/${card.token}` },
        { key: 'menu', label: 'المنيو والطلب أونلاين', value: BRAND.menuUrl },
        { key: 'address', label: 'العنوان', value: `${BRAND.address} – ${BRAND.hours}` },
        { key: 'phone', label: 'رقمنا', value: BRAND.phone },
        { key: 'instagram', label: 'إنستغرام', value: `@${BRAND.instagram}` },
      ],
    },
    barcodes: [{ format: 'PKBarcodeFormatQR', message: card.code, messageEncoding: 'iso-8859-1', altText: card.code }],
  };
  if (https) {
    json.webServiceURL = `${config.baseUrl}/wallet`;
    json.authenticationToken = card.token;
  }
  if (settings.nearby_enabled && Number.isFinite(lat) && Number.isFinite(lng)) {
    json.locations = [{ latitude: lat, longitude: lng, relevantText: settings.nearby_text }];
  }
  return json;
}

export function buildPass(card, settings = getSettings()) {
  const per = Number(settings.stamps_per_reward);
  const files = {
    ...staticBuffers(),
    'strip.png': stripPng(1, per, card.stamps),
    'strip@2x.png': stripPng(2, per, card.stamps),
    'strip@3x.png': stripPng(3, per, card.stamps),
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
