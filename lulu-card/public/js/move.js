// الانتقال الهادئ من الرابط القديم للدومين الرسمي: نفس الكارت ونفس السيرفر، والزبون ما يسوي شي.
// السيرفر يحط window.LULU_MOVE = { to, id } بس بصفحات الرابط القديم (src/server.js)، فالدومين الجديد ما ينتظر شي.
// ما ننقل اللي راح يخسر شي: الموافقات (إشعارات وموقع) والأيقونة وطلبات المنيو محفوظة بالمتصفح لكل رابط وحده.
const M = globalThis.LULU_MOVE;
const q = new URLSearchParams(location.search);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* تصفح خاص */ } } };
// أشياء صغيرة تنتقل وياه حتى ما تنعاد عليه الجولة و«شنو الجديد»: علامات وأرقام بس، وما بيها نص ينعرض بالصفحة
const PLAIN = ['tour', 'seen_news', 'sound', 'heart', 'kitchen_how', 'intro_i', 'intro_d']; const OF_CARD = ['wa', 'stage', 'gain', 'day', 'wnudge'];
const keysOf = (t) => [...PLAIN.map((k) => `lulu_${k}`), ...OF_CARD.map((k) => `lulu_${k}_${t}`)];
const SAFE = /^[\w .:,{}"-]{0,200}$/;

const pack = (t) => `#mv=${encodeURIComponent(JSON.stringify(Object.fromEntries(keysOf(t).map((k) => [k, store.get(k)]).filter(([, v]) => v !== null && SAFE.test(v)))))}`;

// وصل للدومين الجديد: نرجّع علاماته، ونشيلها من الرابط
function unpack() {
  const t = q.get('t'); if (M || !t || !location.hash.startsWith('#mv=')) return;
  try { const o = JSON.parse(decodeURIComponent(location.hash.slice(4))); for (const k of keysOf(t)) if (typeof o[k] === 'string' && SAFE.test(o[k]) && store.get(k) === null) store.set(k, o[k]); } catch { /* رابط ناقص */ }
  history.replaceState(null, '', location.pathname + location.search);
  fetch(`/api/card/${encodeURIComponent(t)}/home`, { method: 'POST' }).catch(() => {});
}

const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const filled = (k) => { try { return JSON.parse(store.get(k)).length > 0; } catch { return false; } };
async function settled(t) {
  if (standalone() || store.get(`lulu_push_${t}`) || filled('chai.cart') || filled('chai.orders')) return true;
  if ('Notification' in window && Notification.permission === 'granted') return true;
  try { return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted'; } catch { return false; }
}

// الدومين الجديد شغّال، ونفس قاعدة البيانات؟ إذا لا (أو تأخر)، يبقى على الرابط القديم وكل شي يشتغل عادي
async function ready() {
  try { if (sessionStorage.getItem('lulu_stay')) return false; } catch { /* تصفح خاص */ }
  const c = new AbortController(); const timer = setTimeout(() => c.abort(), 2500);
  try { const r = await fetch(`${M.to}/api/site`, { cache: 'no-store', credentials: 'omit', signal: c.signal }); if (r.ok && (await r.json()).id === M.id) return true; } catch { /* مو جاهز */ } finally { clearTimeout(timer); }
  try { sessionStorage.setItem('lulu_stay', '1'); } catch { /* تصفح خاص */ }
  return false;
}

const go = async (hash = '') => { location.replace(M.to + location.pathname.replace(/^\/card\.html$/, '/card') + location.search + hash); await new Promise(() => {}); }; // الصفحة رايحة، فما نكمل تشغيلها

unpack();
if (M) {
  const t = q.get('t');
  if (t) { if (!(await settled(t)) && await ready()) await go(pack(t)); }
  // صفحة التسجيل (الـ QR المطبوع): الزبون الجديد يسجل بالدومين الجديد. اللي كارته محفوظ هنا، أو جاي يدوّر عليه، يبقى
  else if (!store.get('lulu_card') && !q.has('mine') && !standalone() && await ready()) await go();
}
