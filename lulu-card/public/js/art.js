// رسومات كارت لولو: كوب البوبل (الختم) وأيقونات البراند الأربعة.
// نفس الملف يستخدمه سكربت رسم صور Apple Wallet (scripts/render-assets.js).

// كوب CHA i ENJOY: كوب شفاف، غطاء قبة، قصبة بسدادة قلب، ولؤلؤ البوبل
// state: 'full' | 'empty' | 'next'  — tone: 'light' (على كريمي) | 'dark' (على بني محروق)
export function cupSvg(state = 'full', tone = 'light', size = 44) {
  const ink = tone === 'dark' ? '#FFF8EE' : '#4A2A17';
  const h = Math.round(size * 46 / 38);
  if (state !== 'full') {
    const op = state === 'next' ? 0.9 : (tone === 'dark' ? 0.55 : 0.4);
    return `<svg viewBox="0 0 38 46" width="${size}" height="${h}" aria-hidden="true">
      <g fill="none" stroke="${ink}" stroke-opacity="${op}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${state === 'next' ? '0' : '2.6 2.4'}">
        <path d="M23 3.5 21 14"/>
        <path d="M6.5 16.5c0-4.6 5.6-7 12.5-7s12.5 2.4 12.5 7z"/>
        <path d="M7.5 16.5h23L27 41.2a3 3 0 0 1-3 2.6H14a3 3 0 0 1-3-2.6z"/>
      </g>
      ${state === 'next' ? `<path d="M19 33.6s-4.2-2.6-4.2-5.4a2.3 2.3 0 0 1 4.2-1.3 2.3 2.3 0 0 1 4.2 1.3c0 2.8-4.2 5.4-4.2 5.4z" fill="${ink}" fill-opacity=".35"/>` : ''}
    </svg>`;
  }
  return `<svg viewBox="0 0 38 46" width="${size}" height="${h}" aria-hidden="true">
    <defs>
      <linearGradient id="tea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3C38F"/><stop offset="1" stop-color="#D98A4E"/></linearGradient>
    </defs>
    <path d="M23.2 1.5 21.2 15" stroke="#4A2A17" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M23.2 1.5 21.2 15" stroke="#FFC46B" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M23.9 6.1s-3.6-2.1-3.6-4.5a1.95 1.95 0 0 1 3.6-1.1 1.95 1.95 0 0 1 3.6 1.1c0 2.4-3.6 4.5-3.6 4.5z" fill="#F07A8C" stroke="#4A2A17" stroke-width=".7"/>
    <path d="M6.5 16.5c0-4.6 5.6-7 12.5-7s12.5 2.4 12.5 7z" fill="#FFFDF8" stroke="#4A2A17" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M7.5 16.5h23L27 41.2a3 3 0 0 1-3 2.6H14a3 3 0 0 1-3-2.6z" fill="#FFFDF8" stroke="#4A2A17" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M9.1 21h19.8l-2.8 20a2 2 0 0 1-2 1.7h-10.2a2 2 0 0 1-2-1.7z" fill="url(#tea)"/>
    <g fill="#4A2A17"><circle cx="14.6" cy="39.4" r="1.6"/><circle cx="18.6" cy="40.2" r="1.6"/><circle cx="22.7" cy="39.3" r="1.6"/><circle cx="16.6" cy="36.6" r="1.5"/><circle cx="20.8" cy="36.5" r="1.5"/></g>
    <path d="M12 23.5l1.6 13" stroke="#fff" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round"/>
    <rect x="7.2" y="16" width="23.6" height="2" rx="1" fill="#A4471B"/>
  </svg>`;
}

// أيقونات البراند الأربعة (من الكنبة المطبوعة بالفرع): معيّن، نجمة رباعية، وردة سداسية، معيّن مدوّر
export function brandIcon(kind, color = 'currentColor', size = 24) {
  const s = `width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"`;
  switch (kind) {
    case 'diamond':
      return `<svg ${s}><path d="M12 2.5 21.5 12 12 21.5 2.5 12z" fill="none" stroke="${color}" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
    case 'star':
      return `<svg ${s}><path d="M12 1.5c.9 5.4 3.6 8.6 10.5 10.5-6.9 1.9-9.6 5.1-10.5 10.5-.9-5.4-3.6-8.6-10.5-10.5C8.4 10.1 11.1 6.9 12 1.5z" fill="${color}"/></svg>`;
    case 'flower': {
      let petals = '';
      for (let i = 0; i < 6; i++) petals += `<ellipse cx="12" cy="6.4" rx="3" ry="4.6" transform="rotate(${i * 60} 12 12)" fill="${color}"/>`;
      return `<svg ${s}>${petals}</svg>`;
    }
    default: // rounded diamond
      return `<svg ${s}><rect x="5.2" y="5.2" width="13.6" height="13.6" rx="3.6" transform="rotate(45 12 12)" fill="${color}"/></svg>`;
  }
}

export const BRAND_ICONS = ['diamond', 'star', 'flower', 'rounded'];

// خلفية خفيفة من أيقونات البراند (data URL) للأشرطة والبطاقات
export function patternDataUrl(color = '#FFF8EE', opacity = 0.08) {
  const cells = [
    [10, 10, 'star'], [46, 26, 'diamond'], [16, 46, 'flower'], [52, 60, 'rounded'],
  ].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(.55)" opacity="${opacity}">${brandIcon(k, color, 24).replace(/<\/?svg[^>]*>/g, '')}</g>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="80" viewBox="0 0 72 80">${cells}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
