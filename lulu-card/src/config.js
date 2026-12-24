// كل الإعدادات اللي تجي من البيئة (.env) + معلومات البراند الثابتة.
import path from 'node:path';
import fs from 'node:fs';

const env = process.env;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

// الشهادة من ملف (APPLE_CERT_PATH) أو من متغير base64 (APPLE_CERT_BASE64) — الثاني أسهل بالاستضافات
function readMaybe(p, b64) {
  if (b64) return Buffer.from(b64, 'base64');
  if (!p) return null;
  const full = path.isAbsolute(p) ? p : path.join(root, p);
  return fs.existsSync(full) ? fs.readFileSync(full) : null;
}

export const ROOT = root;

// المنيو الإلكتروني (مجلد menu): بالسيرفر ينسخ جوّه مجلد الكارت، وبالمشروع يكون جنبه
export const MENU_DIR = [env.MENU_DIR, path.join(root, 'menu'), path.join(root, '..', 'menu')]
  .find((d) => d && fs.existsSync(path.join(d, 'js/flow.js'))) || null;

const port = Number(env.PORT || 3000);

export const config = {
  port,
  // الرابط العام للسيرفر (لازم https حتى يشتغل Apple Wallet والإشعارات)
  baseUrl: (env.BASE_URL || `http://localhost:${port}`).replace(/\/$/, ''),
  // روابط قديمة بعدها شغالة على نفس السيرفر (بعد ما ننتقل لدومين رسمي): الزبائن القدامى يبقون عليها
  oldUrls: String(env.OLD_URLS || '').split(/[\s,]+/).filter((u) => /^https?:\/\/[^/]+\/?$/.test(u)).map((u) => u.replace(/\/$/, '').toLowerCase()),
  dataDir: env.DATA_DIR || path.join(root, 'data'),
  timeZone: env.TZ_NAME || 'Asia/Baghdad',
  sessionSecret: env.SESSION_SECRET || null, // إذا فارغ ينولد واحد ويتخزن بقاعدة البيانات
  staffPin: env.STAFF_PIN || null,
  ownerPin: env.OWNER_PIN || null,
  vapid: {
    publicKey: env.VAPID_PUBLIC_KEY || null,
    privateKey: env.VAPID_PRIVATE_KEY || null,
    subject: env.VAPID_SUBJECT || 'https://www.instagram.com/chaienjoy_mosul/',
  },
  apple: {
    passTypeId: env.APPLE_PASS_TYPE_ID || null,
    teamId: env.APPLE_TEAM_ID || null,
    signerCert: readMaybe(env.APPLE_CERT_PATH, env.APPLE_CERT_BASE64),
    signerKey: readMaybe(env.APPLE_KEY_PATH, env.APPLE_KEY_BASE64),
    signerKeyPassphrase: env.APPLE_KEY_PASSPHRASE || undefined,
    wwdr: readMaybe(env.APPLE_WWDR_PATH, env.APPLE_WWDR_BASE64),
    apnsHost: env.APNS_HOST || 'https://api.push.apple.com',
  },
  // Google Wallet (أندرويد): حساب Issuer + Service Account من Google Pay & Wallet Console
  google: {
    issuerId: env.GOOGLE_WALLET_ISSUER_ID || null,
    serviceAccountEmail: env.GOOGLE_WALLET_SA_EMAIL || null,
    privateKey: (readMaybe(env.GOOGLE_WALLET_SA_KEY_PATH, env.GOOGLE_WALLET_SA_KEY_BASE64)?.toString('utf8')) || null,
    classSuffix: env.GOOGLE_WALLET_CLASS || 'chaienjoy_loyalty',
  },
  // واتساب المحل (WhatsApp Business Cloud API من Meta): الرسائل تطلع من رقم المحل نفسه
  whatsapp: {
    token: env.WHATSAPP_TOKEN || null,                  // System User access token
    phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID || null, // رقم المعرّف (مو رقم التلفون)
    verifyToken: env.WHATSAPP_VERIFY_TOKEN || null,      // كلمة نختارها لتأكيد الـ Webhook
    appSecret: env.WHATSAPP_APP_SECRET || null,          // حتى نتأكد إن الرسائل الواصلة من Meta فعلاً
    template: env.WHATSAPP_TEMPLATE || 'lulu_card_update', // قالب تسويقي بصورة + {{1}} الاسم + {{2}} الرسالة + زر رابط
    templateLang: env.WHATSAPP_TEMPLATE_LANG || 'ar',
    wabaId: env.WHATSAPP_WABA_ID || null,               // رقم حساب الواتساب عند Meta (حتى نشوف حالة القالب)
    apiVersion: env.WHATSAPP_API_VERSION || 'v27.0',
  },
  // تحويل الصورة الشخصية لطابع صيني ثلاثي الأبعاد (fal.ai)
  falKey: env.FAL_KEY || null,
  automationsEnabled: env.AUTOMATIONS !== 'off',
};

export function googleConfigured() {
  const g = config.google;
  return Boolean(g.issuerId && g.serviceAccountEmail && g.privateKey);
}

export function whatsappConfigured() {
  return Boolean(config.whatsapp.token && config.whatsapp.phoneNumberId);
}

export function appleConfigured() {
  const a = config.apple;
  return Boolean(a.passTypeId && a.teamId && a.signerCert && a.signerKey && a.wwdr);
}

// معلومات البراند (من مرجع CHA i ENJOY، لا تتغير بدون ما نتأكد ويا طيبة)
export const BRAND = {
  name: 'CHA i ENJOY',
  chinese: '茶乙己',
  instagram: 'chaienjoy_mosul',
  instagramUrl: 'https://www.instagram.com/chaienjoy_mosul/',
  phone: '07775997700',
  phoneIntl: '+9647775997700',
  whatsapp: '+9647775997700', // واتساب المحل: منه تطلع الرسائل للزبائن
  mapsUrl: 'https://maps.app.goo.gl/xkquB5N1zC4NjrH79',
  address: 'الموصل – سايدين الصديق، مقابل باب طب الأسنان',
  hours: 'مفتحين 24 ساعة',
  menuUrl: MENU_DIR ? `${config.baseUrl}/menu/` : 'https://chaienjoymosul.specter-iq.com',
  colors: { rust: '#A4471B', cream: '#FFF8EE', brown: '#4A2A17', gold: '#FFC46B' },
};
