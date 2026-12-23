// تقييمات Google اللي أكدها الزبائن: المحل يلگي الاسم على Google، وإذا ماكو تقييم تنسحب النقاط
import { $, api, esc, toast, relTime, confirmDialog } from './common.js';

let shown = '';
function draw(items) {
  const box = $('#rvcBox'); if (!box) return;
  const html = items.length ? `<div class="card stack rvc"><h3 class="fbqtitle">✍️ تقييمات Google تحتاج نظرة <span class="pill tnum">${items.length}</span></h3>
    <p class="muted small" style="margin:0">النقاط انضافت للزبون. دوّروا اسمه بتقييمات المحل على Google، وإذا ما موجود اسحبوها.</p>
    <ul class="list">${items.map((r) => `<li><span><b><bdi>${esc(r.googleName)}</bdi></b> على Google<br><small class="muted"><bdi>${esc(r.name || 'زبون')}</bdi> · <span class="num">${esc(r.code)}</span> · ${esc(relTime(r.at))}</small></span>
      <span class="row" style="gap:6px;flex-wrap:nowrap"><button type="button" class="btn small" data-rvc="${r.id}" data-found="1">✓ موجود</button><button type="button" class="btn small ghost" data-rvc="${r.id}">ما موجود</button></span></li>`).join('')}</ul></div>` : '';
  if (html === shown && box.innerHTML) return; shown = html; box.innerHTML = html;
}
export async function loadClaims() { try { draw((await api('/staff/review-claims')).items); } catch { /* المرة الجاية */ } }
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-rvc]'); if (!b) return; const found = b.dataset.found === '1';
  if (!found && !(await confirmDialog('نسحب نقاط التقييم؟', 'ما لگيتوا التقييم على Google. النقاط تنسحب ويوصل الزبون خبر، وإذا ورّى الكاشير تقييمه ترجع إله.', { ok: 'إي، اسحبوها', cancel: 'لا' }))) return;
  b.disabled = true;
  try { const r = await api(`/staff/review-claims/${b.dataset.rvc}`, { method: 'POST', body: { found } }); draw(r.items); toast(found ? 'تمام ✓' : `انسحبت ${r.removed} نقطة ووصله خبر`, 'ok'); } catch (err) { b.disabled = false; toast(err.message, 'err'); }
});
