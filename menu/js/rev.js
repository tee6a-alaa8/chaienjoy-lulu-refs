// رقم نسخة الصور والصفحة، يحطه السيرفر على <html>. كل ما تتغير صورة يتغير رقمها، فالموبايل يجيبها جديدة بدل القديمة المحفوظة عنده.
const D = globalThis.document?.documentElement.dataset ?? {};
export const v = (u) => (D.img ? `${u}?v=${D.img}` : u);
/** رقم إصدار المنيو (من package.json) ووقت نزوله، يحطهم السيرفر هم. فارغ إذا الصفحة شغالة بدون السيرفر */
export const release = D.ver && D.built ? { ver: D.ver, at: new Date(D.built) } : null;
/** صفحة بقت مفتوحة من قبل: إذا نزل تحديث، تتجدد وحدها من يرجعلها الزبون وما عنده شي مفتوح */
export function fresh(idle, every = 60000) {
  if (!D.app) return; let last = Date.now();
  const look = async () => {
    if (document.visibilityState !== 'visible' || Date.now() - last < every) return; last = Date.now();
    try {
      const n = /data-app="(\w+)"/.exec(await (await fetch(location.pathname, { cache: 'no-store' })).text())?.[1]; if (!n || n === D.app) return;
      if (!idle()) { last = 0; return; } if (sessionStorage.getItem('chai.rev') === n) return; sessionStorage.setItem('chai.rev', n); location.reload();
    } catch { /* بدون نت: يبقى على اللي عنده */ }
  };
  document.addEventListener('visibilitychange', look); addEventListener('pageshow', look);
}
