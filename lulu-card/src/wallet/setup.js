// تفعيل Apple Wallet و Google Wallet من لوحة صاحب المحل، بدون Mac وبدون ما تمر المفاتيح بالشات.
//
// Apple: السيرفر يولّد المفتاح الخاص وطلب الشهادة (CSR). المفتاح يبقى بقاعدة البيانات على القرص (/data)
//        وما يطلع أبداً. صاحب المحل يرفع الـ CSR بموقع Apple، ينزّل pass.cer ويرفعه هنا،
//        والسيرفر يتأكد إنها شهادة Pass Type ID، وإنها من نفس المفتاح، وإن Apple موقعتها، ويجرب يوقّع كارت.
// Google: صاحب المحل يكتب Issuer ID ويرفع ملف مفتاح الـ Service Account (JSON)، والسيرفر يجرب الاتصال
//        ويسوي كلاس الكارت. ما يتفعّل إلا إذا نجح الفحص.
// إذا متغيرات البيئة (APPLE_* أو GOOGLE_WALLET_*) كاملة، هي تبقى الأساس واللوحة تعرض حالتها بس.
import crypto from 'node:crypto';
import forge from 'node-forge';
import { config, appleConfigured, googleConfigured } from '../config.js';
import { getDb, nowIso } from '../db.js';
import { resetApnsSession } from './apns.js';
import { resetGoogleToken, checkGoogleAccess, googleSaves } from './google.js';
import { buildPass } from './pass.js';

// شهادة Apple الوسيطة (WWDR) اللي توقّع شهادات الكروت. السيرفر ينزلها من Apple (https) ويتأكد إنها هي اللي وقّعت الشهادة.
export const WWDR_URLS = [
  'https://www.apple.com/certificateauthority/AppleWWDRCAG4.cer',
  'https://www.apple.com/certificateauthority/AppleWWDRCAG3.cer',
];

const source = { apple: null, google: null }; // 'env' | 'dashboard' | null
let fetchWwdr = defaultFetchWwdr;
export function setWwdrFetchForTests(fn) { fetchWwdr = fn || defaultFetchWwdr; }

export class SetupError extends Error {
  constructor(code, message, status = 400) { super(message); this.code = code; this.status = status; }
}

// ---------- التخزين ----------
function getSecret(key) {
  return getDb().prepare('SELECT value FROM wallet_secrets WHERE key = ?').get(key)?.value ?? null;
}
function setSecret(key, value) {
  getDb().prepare('INSERT INTO wallet_secrets (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at')
    .run(key, value, nowIso());
}
function delSecret(...keys) {
  for (const k of keys) getDb().prepare('DELETE FROM wallet_secrets WHERE key = ?').run(k);
}
function getJson(key) { try { return JSON.parse(getSecret(key) || 'null'); } catch { return null; } }
const secretAt = (key) => getDb().prepare('SELECT updated_at FROM wallet_secrets WHERE key = ?').get(key)?.updated_at ?? null;

// ---------- تشغيل ----------
// تنادى مرة وحدة بعد فتح قاعدة البيانات: تشوف إذا البيئة مفعّلة، وإلا تحمّل اللي انرفع من اللوحة.
export function initWallets() {
  source.apple = appleConfigured() ? 'env' : null;
  source.google = googleConfigured() ? 'env' : null;
  if (!source.apple) {
    const a = storedApple();
    if (a) { applyApple(a); source.apple = 'dashboard'; }
  }
  if (!source.google) {
    const g = getJson('google');
    if (g?.active) { applyGoogle(g); source.google = 'dashboard'; }
  }
  return { ...source };
}

function storedApple() {
  const key = getSecret('apple_key'); const cert = getSecret('apple_cert'); const wwdr = getSecret('apple_wwdr');
  const meta = getJson('apple_meta');
  if (!key || !cert || !wwdr || !meta?.passTypeId || !meta?.teamId) return null;
  return { key, cert, wwdr, passTypeId: meta.passTypeId, teamId: meta.teamId };
}

function applyApple(a) {
  config.apple.passTypeId = a?.passTypeId || null;
  config.apple.teamId = a?.teamId || null;
  config.apple.signerCert = a ? Buffer.from(a.cert) : null;
  config.apple.signerKey = a ? Buffer.from(a.key) : null;
  config.apple.signerKeyPassphrase = undefined;
  config.apple.wwdr = a ? Buffer.from(a.wwdr) : null;
  resetApnsSession();
}

function applyGoogle(g) {
  config.google.issuerId = g?.issuerId || null;
  config.google.serviceAccountEmail = g?.email || null;
  config.google.privateKey = g?.privateKey || null;
  resetGoogleToken();
}

// ---------- قراءة الشهادات ----------
const subjectMap = (s) => Object.fromEntries(String(s || '').split('\n').map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1)]; }));
const pemCert = (text) => text.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/)?.[0] || null;

function x509(buf) {
  try { return new crypto.X509Certificate(buf); } catch { return null; }
}

function certInfo(cert) {
  const sub = subjectMap(cert.subject);
  const iss = subjectMap(cert.issuer);
  return {
    passTypeId: sub.UID || null,
    teamId: sub.OU || null,
    name: sub.O || null,
    issuer: iss.CN || null,
    issuerOu: iss.OU || null,
    validTo: new Date(cert.validTo).toISOString(),
    validFrom: new Date(cert.validFrom).toISOString(),
  };
}

// يقرأ الملف المرفوع: .cer (DER) أو PEM، أو .p12 (شهادة ومفتاح من Mac) بكلمة سرها
function readUpload(buf, password) {
  const text = buf.toString('latin1');
  if (/-----BEGIN CERTIFICATE-----/.test(text)) {
    const c = x509(Buffer.from(pemCert(text)));
    if (c) return { cert: c, keyPem: null };
  }
  const der = x509(buf);
  if (der) return { cert: der, keyPem: null };
  // PKCS#12
  let p12;
  try {
    const asn1 = forge.asn1.fromDer(forge.util.createBuffer(buf.toString('binary')));
    p12 = forge.pkcs12.pkcs12FromAsn1(asn1, password || '');
  } catch (e) {
    if (/password|MAC|Invalid/i.test(String(e.message)) && buf[0] === 0x30) {
      throw new SetupError('p12_password', 'كلمة سر ملف .p12 غلط، أو الملف مو شهادة. اكتبوا كلمة السر اللي حطيتوها وقت التصدير من Mac.');
    }
    throw new SetupError('bad_file', 'هذا الملف مو شهادة. ارفعوا pass.cer اللي نزلتوه من موقع Apple (أو ملف .p12 من Mac).');
  }
  const certBag = Object.values(p12.getBags({ bagType: forge.pki.oids.certBag })).flat()[0];
  const keyBag = Object.values(p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })).flat()[0]
    || Object.values(p12.getBags({ bagType: forge.pki.oids.keyBag })).flat()[0];
  if (!certBag?.cert || !keyBag?.key) throw new SetupError('bad_file', 'ملف .p12 ما بيه شهادة ومفتاح سوا. صدّروه من Keychain ويا المفتاح الخاص.');
  return { cert: x509(Buffer.from(forge.pki.certificateToPem(certBag.cert))), keyPem: forge.pki.privateKeyToPem(keyBag.key) };
}

const matches = (cert, keyPem) => {
  try { return cert.checkPrivateKey(crypto.createPrivateKey(keyPem)); } catch { return false; }
};

// ---------- Apple: طلب الشهادة ----------
function newKeyPem() {
  return crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
  }).privateKey;
}

// يرجّع نص الـ CSR. المفتاح ينحفظ كـ "pending" لحد ما تنرفع الشهادة اللي تخصه.
// نفس المفتاح يبقى إذا نزّلوا الطلب مرة ثانية (حتى ما تخرب شهادة سووها بالطلب الأول)، إلا إذا طلبوا جديد.
export function appleCsr({ fresh = false } = {}) {
  let pem = getSecret('apple_key_pending');
  if (!pem || fresh) { pem = newKeyPem(); setSecret('apple_key_pending', pem); }
  const key = forge.pki.privateKeyFromPem(pem);
  const csr = forge.pki.createCertificationRequest();
  csr.publicKey = forge.pki.setRsaPublicKey(key.n, key.e);
  csr.setSubject([
    { name: 'commonName', value: 'CHA i ENJOY Pass' },
    { name: 'organizationName', value: 'CHA i ENJOY' },
    { name: 'countryName', value: 'IQ' },
  ]);
  csr.sign(key, forge.md.sha256.create());
  return forge.pki.certificationRequestToPem(csr);
}

async function defaultFetchWwdr() {
  const out = [];
  for (const url of WWDR_URLS) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (r.ok) out.push(Buffer.from(await r.arrayBuffer()));
    } catch { /* نجرب اللي بعده */ }
  }
  return out;
}

// يلكى شهادة WWDR اللي وقّعت شهادة الكارت: المرفوعة، أو المحفوظة، أو من البيئة، أو ينزلها من Apple
async function findWwdr(cert, uploaded) {
  const tryOne = (buf) => {
    if (!buf) return null;
    const text = Buffer.isBuffer(buf) ? buf.toString('latin1') : String(buf);
    const w = x509(/BEGIN CERTIFICATE/.test(text) ? Buffer.from(pemCert(text)) : buf);
    if (!w) return null;
    try { return cert.verify(w.publicKey) ? w : null; } catch { return null; }
  };
  if (uploaded) {
    const w = tryOne(uploaded);
    if (!w) throw new SetupError('wwdr_mismatch', 'ملف WWDR اللي رفعتوه مو هو اللي موقّع شهادتكم. نزّلوا «Worldwide Developer Relations - G4» من صفحة Apple PKI.');
    return w;
  }
  for (const b of [getSecret('apple_wwdr'), config.apple.wwdr]) { const w = tryOne(b); if (w) return w; }
  const downloaded = await fetchWwdr();
  for (const b of downloaded) { const w = tryOne(b); if (w) return w; }
  throw new SetupError('wwdr_needed', 'ما گدرنا ننزل شهادة Apple الوسيطة (WWDR) لوحدنا. نزّلوها من apple.com/certificateauthority (ملف Worldwide Developer Relations - G4) وارفعوها ويا الشهادة.');
}

// ---------- Apple: رفع الشهادة وتفعيلها ----------
export async function installAppleCert({ file, password, wwdrFile } = {}) {
  if (source.apple === 'env') throw new SetupError('env', 'Apple Wallet مفعّل من متغيرات Railway. غيّروه من هناك.', 409);
  if (!file?.length) throw new SetupError('no_file', 'اختاروا ملف الشهادة أول.');
  if (file.length > 64 * 1024) throw new SetupError('bad_file', 'الملف كبير هواية، هذا مو ملف شهادة.');
  const { cert, keyPem: p12Key } = readUpload(file, password);
  const info = certInfo(cert);
  if (!info.passTypeId?.startsWith('pass.')) {
    throw new SetupError('not_pass_cert', 'هذي مو شهادة Pass Type ID. بموقع Apple اختاروا Certificates ← + ← «Pass Type ID Certificate».');
  }
  if (!/^[A-Z0-9]{10}$/.test(info.teamId || '')) throw new SetupError('not_pass_cert', 'الشهادة ما بيها Team ID. تأكدوا إنها من حساب Apple Developer مالتكم.');
  if (new Date(info.validTo) <= new Date()) throw new SetupError('expired', `الشهادة منتهية من ${info.validTo.slice(0, 10)}. سوّوا شهادة جديدة بطلب جديد.`);

  // المفتاح: من .p12، أو المفتاح اللي ولّدناه للطلب، أو المفتاح الشغّال (إذا رفعوا نفس الشهادة مرة ثانية)
  let keyPem = null; let usedPending = false;
  if (p12Key) { if (matches(cert, p12Key)) keyPem = p12Key; }
  else {
    const pending = getSecret('apple_key_pending');
    if (pending && matches(cert, pending)) { keyPem = pending; usedPending = true; }
    else { const active = getSecret('apple_key'); if (active && matches(cert, active)) keyPem = active; }
  }
  if (!keyPem) {
    throw new SetupError('key_mismatch', 'هذي الشهادة مو من طلب الشهادة (CSR) اللي نزلتوه من هنا. نزّلوا الطلب من هذي الصفحة، وسوّوا بيه شهادة جديدة بموقع Apple.');
  }
  const wwdr = await findWwdr(cert, wwdrFile);

  // نجرب نوقّع كارت قبل ما نحفظ: إذا فشل نرجّع الإعداد القديم
  const next = { key: keyPem, cert: cert.toString(), wwdr: wwdr.toString(), passTypeId: info.passTypeId, teamId: info.teamId };
  const before = { ...config.apple };
  applyApple(next);
  try {
    const buf = buildPass(sampleCard());
    if (!buf?.length) throw new Error('empty');
  } catch (e) {
    Object.assign(config.apple, before); resetApnsSession();
    throw new SetupError('sign_failed', `ما گدرنا نوقّع كارت بهذي الشهادة (${String(e.message).slice(0, 120)}).`);
  }
  setSecret('apple_key', keyPem);
  setSecret('apple_cert', next.cert);
  setSecret('apple_wwdr', next.wwdr);
  setSecret('apple_meta', JSON.stringify({ ...info, wwdrCn: subjectMap(wwdr.subject).CN || null, wwdrOu: subjectMap(wwdr.subject).OU || null, installedAt: nowIso() }));
  if (usedPending) delSecret('apple_key_pending');
  source.apple = 'dashboard';
  return walletStatus();
}

export function removeApple() {
  if (source.apple === 'env') throw new SetupError('env', 'Apple Wallet مفعّل من متغيرات Railway. شيلوه من هناك.', 409);
  delSecret('apple_key', 'apple_cert', 'apple_meta');
  if (source.apple === 'dashboard') applyApple(null);
  source.apple = null;
  return walletStatus();
}

// كارت وهمي حتى نجرب التوقيع (ما ينحفظ)
function sampleCard() {
  return {
    id: 'setup-check', token: crypto.randomBytes(18).toString('base64url'), code: 'TEST', name: 'تجربة', gender: 'm', stamps: 3, rewards: 0, cards_done: 0, points: 0,
    updated_ms: Date.now(), notice_text: null, offer_text: null, birthday: null, avatar: null, character: null,
  };
}

// ---------- Google ----------
// 'google' = الإعداد الشغّال (ينحفظ بس إذا نجح الفحص). 'google_pending' = آخر محاولة ما نجح فحصها،
// تبقى حتى يصلحون السبب ويضغطون «افحص مرة ثانية». هيچ غلطة بملف جديد ما تطفي إعداد شغّال.
function parseGoogle({ issuerId, keyJson }) {
  const id = String(issuerId ?? '').replace(/\s/g, '');
  if (!/^\d{10,25}$/.test(id)) throw new SetupError('bad_issuer', 'الـ Issuer ID رقم طويل (حوالي 19 رقم) تلكونه بـ Google Pay & Wallet Console، بصفحة Google Wallet API.');
  let j;
  try { j = JSON.parse(String(keyJson ?? '')); } catch { throw new SetupError('bad_json', 'هذا مو ملف مفتاح JSON. من Google Cloud: Service Accounts ← Keys ← Add key ← JSON.'); }
  if (j?.type !== 'service_account' || !j.client_email || !j.private_key) {
    throw new SetupError('bad_json', 'الملف مو مفتاح Service Account. لازم يكون بيه client_email و private_key.');
  }
  try { crypto.createPrivateKey(j.private_key); } catch { throw new SetupError('bad_json', 'المفتاح اللي داخل الملف مو صحيح. نزّلوا مفتاح JSON جديد.'); }
  return { issuerId: id, email: String(j.client_email), privateKey: String(j.private_key), projectId: j.project_id || null, savedAt: nowIso() };
}

// يجرب إعداد Google: إذا نجح يصير هو الشغّال، وإذا فشل يبقى الشغّال القديم (إذا أكو) ويتسجل سبب الفشل
async function tryGoogle(g) {
  const before = { ...config.google };
  applyGoogle(g);
  const test = await checkGoogleAccess();
  g.lastTest = { ...test, at: nowIso() };
  if (test.ok) {
    g.active = true;
    setSecret('google', JSON.stringify(g));
    delSecret('google_pending');
    source.google = 'dashboard';
  } else {
    g.active = false;
    setSecret('google_pending', JSON.stringify(g));
    Object.assign(config.google, before); resetGoogleToken();
  }
  return walletStatus();
}

export async function installGoogle(input = {}) {
  if (source.google === 'env') throw new SetupError('env', 'Google Wallet مفعّل من متغيرات Railway. غيّروه من هناك.', 409);
  return tryGoogle(parseGoogle(input));
}

// فحص مرة ثانية: الإعداد اللي ما نجح (بعد ما يصلحون السبب)، أو الشغّال حتى يتأكدون منه
export async function retestGoogle() {
  if (source.google === 'env') {
    const test = await checkGoogleAccess();
    setSecret('google_env_test', JSON.stringify({ ...test, at: nowIso() }));
    return walletStatus();
  }
  const pending = getJson('google_pending');
  if (pending) return tryGoogle(pending);
  const g = getJson('google');
  if (!g) throw new SetupError('no_google', 'بعد ما رفعتوا مفتاح Google.');
  const test = await checkGoogleAccess();
  g.lastTest = { ...test, at: nowIso() };
  setSecret('google', JSON.stringify(g)); // الفشل هنا ما يطفيه (ممكن يكون انقطاع مؤقت)، بس يبين باللوحة
  return walletStatus();
}

export function removeGoogle() {
  if (source.google === 'env') throw new SetupError('env', 'Google Wallet مفعّل من متغيرات Railway. شيلوه من هناك.', 409);
  delSecret('google', 'google_pending');
  if (source.google === 'dashboard') applyGoogle(null);
  source.google = null;
  return walletStatus();
}

// ---------- الحالة (بدون أي سر) ----------
export function walletStatus() {
  const meta = getJson('apple_meta');
  let appleInfo = null;
  if (source.apple === 'env') {
    const c = x509(config.apple.signerCert);
    appleInfo = c ? certInfo(c) : { passTypeId: config.apple.passTypeId, teamId: config.apple.teamId };
  } else if (source.apple === 'dashboard' && meta) appleInfo = meta;
  const daysLeft = appleInfo?.validTo ? Math.floor((new Date(appleInfo.validTo) - Date.now()) / 86400000) : null;
  const g = getJson('google');
  const pending = getJson('google_pending');
  const envTest = getJson('google_env_test');
  return {
    https: config.baseUrl.startsWith('https://'),
    apple: {
      enabled: appleConfigured(),
      source: source.apple,
      passTypeId: appleInfo?.passTypeId || null,
      teamId: appleInfo?.teamId || null,
      name: appleInfo?.name || null,
      validTo: appleInfo?.validTo || null,
      daysLeft,
      installedAt: meta?.installedAt || null,
      csrPending: Boolean(getSecret('apple_key_pending')),
      csrAt: secretAt('apple_key_pending'),
    },
    google: {
      enabled: googleConfigured(),
      saves: googleSaves(),
      source: source.google,
      issuerId: source.google === 'env' ? config.google.issuerId : (g?.issuerId || null),
      email: source.google === 'env' ? config.google.serviceAccountEmail : (g?.email || null),
      lastTest: source.google === 'env' ? envTest : (g?.lastTest || null),
      pending: pending ? { issuerId: pending.issuerId, email: pending.email, lastTest: pending.lastTest || null, savedAt: pending.savedAt } : null,
    },
  };
}
