# التشغيل: python3 assets-src/shop-gen.py  ثم ارسم shop.svg إلى public/img/shop.webp (1600×1067)
# رسمة واجهة CHA i ENJOY بالليل: نفس أسلوب الرسمة الأولى (vector دافي، قمر، فوانيس)
# بس بشكل المحل الحقيقي وخطوطه (من صور وفيديوهات المحل):
#   الحروف المضيئة فوك المظلة الخشبية المايلة (شريط LED + جبال حجرية + 3 أعمدة)،
#   الطابق الأول ورا زجاج صافي (جدار خشب بخطوط سودة، حروف CHA i ENJOY البيضة، طاولات خشب وكراسي سودة، فانوس نحاسي)،
#   لوحة الجبل المضيئة بالحروف، المظلة السودة العريضة، والمدخل: عمودين خشب، باب زجاج بإطار برونزي، وشباك الكاونتر.
import os

W, H = 1200, 800
o = []
a = o.append
FONT = "Quicksand"          # أقرب خط لحروف لوحة المحل
ZH = "WenQuanYi Zen Hei"

a(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
a('''<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120a07"/><stop offset=".55" stop-color="#2a150c"/><stop offset="1" stop-color="#43210f"/></linearGradient>
<radialGradient id="moonGlow"><stop offset="0" stop-color="#ffd48a" stop-opacity=".5"/><stop offset="1" stop-color="#ffd48a" stop-opacity="0"/></radialGradient>
<radialGradient id="lantern" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="#ffb35c"/><stop offset=".45" stop-color="#e4461d"/><stop offset="1" stop-color="#9c1d0c"/></radialGradient>
<radialGradient id="lanternGlow"><stop offset="0" stop-color="#ff8a3d" stop-opacity=".5"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient>
<pattern id="slats" width="16" height="40" patternUnits="userSpaceOnUse"><rect width="16" height="40" fill="#8d5b35"/><rect width="7" height="40" fill="#9c6840"/><rect x="14.6" width="1.4" height="40" fill="#5e3a20"/></pattern>
<pattern id="planks" width="80" height="13" patternUnits="userSpaceOnUse"><rect width="80" height="13" fill="#6e4426"/><rect width="80" height="6" fill="#7a4d2c"/><rect y="12" width="80" height="1" fill="#4a2c18"/><rect x="52" width="1" height="13" fill="#4a2c18"/></pattern>
<pattern id="pillar" width="46" height="90" patternUnits="userSpaceOnUse"><rect width="46" height="90" fill="#c9965f"/>
  <path d="M7 0c3 30-3 60 0 90M18 0c-3 34 4 56 0 90M30 0c2 26-3 64 1 90M40 0c-2 30 2 60-1 90" stroke="#ad7a46" stroke-width="1.5" fill="none"/>
  <ellipse cx="24" cy="48" rx="2.4" ry="6" fill="none" stroke="#94643a" stroke-width="1.2"/></pattern>
<linearGradient id="pillarShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
<linearGradient id="woodShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".3"/><stop offset=".3" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
<linearGradient id="inside" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe6b4"/><stop offset=".6" stop-color="#f6b46a"/><stop offset="1" stop-color="#d8884a"/></linearGradient>
<linearGradient id="upWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9a26a"/><stop offset="1" stop-color="#b9824f"/></linearGradient>
<linearGradient id="ceil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf4e8"/><stop offset="1" stop-color="#efe0c8"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".28" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#fff" stop-opacity=".1"/><stop offset=".78" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfc6ba"/><stop offset="1" stop-color="#8c8279"/></linearGradient>
<linearGradient id="ridgeGlow" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd987"/><stop offset=".45" stop-color="#ffa547" stop-opacity=".8"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></linearGradient>
<linearGradient id="nightStone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7b6e64"/><stop offset="1" stop-color="#4a3a2e" stop-opacity="0"/></linearGradient>
<linearGradient id="led" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff9a33"/><stop offset=".86" stop-color="#ffbe55"/><stop offset=".9" stop-color="#6dff8a"/><stop offset="1" stop-color="#6dff8a"/></linearGradient>
<filter id="glow" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
<radialGradient id="spill" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffc977" stop-opacity=".55"/><stop offset="1" stop-color="#ffc977" stop-opacity="0"/></radialGradient>
<radialGradient id="lamp"><stop offset="0" stop-color="#fff1c9"/><stop offset=".45" stop-color="#ffc56e" stop-opacity=".55"/><stop offset="1" stop-color="#ffc56e" stop-opacity="0"/></radialGradient>
<pattern id="herring" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="scale(1.6 .7) rotate(45)">
  <rect width="36" height="36" fill="#8f6a4c"/><rect width="18" height="8.6" fill="#9b7556"/><rect x="18" y="9" width="18" height="8.6" fill="#94704f"/>
  <rect x="9" y="18" width="8.6" height="18" fill="#99735a"/><rect x="27" width="8.6" height="9" fill="#a07a5c"/><rect x="27" y="27" width="8.6" height="9" fill="#a07a5c"/>
  <path d="M0 8.8h18M18 17.8h18M17.8 18v18M8.8 18v18M26.8 0v9M26.8 27v9" stroke="#6f4f36" stroke-width=".7"/></pattern>
<linearGradient id="floorFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a150c" stop-opacity=".55"/><stop offset=".4" stop-color="#2a150c" stop-opacity=".1"/><stop offset="1" stop-color="#1a0d07" stop-opacity=".45"/></linearGradient>
<linearGradient id="marble" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3f1ee"/><stop offset="1" stop-color="#cfcac4"/></linearGradient>
</defs>''')

# ---------- السما ----------
a(f'<rect width="{W}" height="{H}" fill="url(#sky)"/>')
for x, y, r in [(90, 60, 1.2), (210, 150, .9), (330, 40, 1), (880, 60, 1.1), (1150, 190, .9), (260, 260, .8), (980, 300, .8), (60, 330, .9), (1120, 40, 1)]:
    a(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff3d6" opacity=".8"/>')
a('<circle cx="1010" cy="110" r="70" fill="url(#moonGlow)"/><path d="M1032 82a32 32 0 1 0 0 56a26 26 0 1 1 0-56z" fill="#ffe2a3"/>')

# ---------- الأرضية (تراس) ----------
a(f'<rect x="0" y="640" width="{W}" height="{H-640}" fill="url(#herring)"/><rect x="0" y="640" width="{W}" height="{H-640}" fill="url(#floorFade)"/>')
a('<clipPath id="floorClip"><rect x="0" y="640" width="1200" height="160"/></clipPath>')
a('<ellipse cx="600" cy="642" rx="300" ry="110" fill="url(#spill)" clip-path="url(#floorClip)"/>')

# ---------- البناية ----------
L, R = 390, 810

# ظل جانبي (عمق)
a(f'<path d="M{L-12} 642V112l12-8v538z" fill="#2a170c"/><path d="M{R} 642V140l14 8v494z" fill="#1f1108"/>')

# --- 1) المظلة العلوية المايلة: خشب + جبال حجرية + أعمدة + شريط LED ---
TOPL, TOPR, CB = 104, 136, 198
a(f'<path d="M{L} {TOPL}L{R} {TOPR}V{CB}H{L}z" fill="url(#slats)"/><path d="M{L} {TOPL}L{R} {TOPR}V{CB}H{L}z" fill="url(#woodShade)"/>')
peaks = [(L, 192), (L+40, 170), (L+78, 154), (L+112, 168), (L+150, 146), (L+196, 172), (L+236, 158), (L+268, 170), (L+316, 150), (L+360, 168), (L+392, 160), (R, 176)]
mp = 'M' + ' L'.join(f'{x} {y}' for x, y in peaks) + f' L{R} {CB} L{L} {CB}z'
a(f'<path d="{mp}" fill="url(#stone)" opacity=".92"/>')
a('<path d="' + 'M' + ' L'.join(f'{x} {y}' for x, y in peaks) + '" stroke="#ece4d8" stroke-width="1.6" fill="none" opacity=".7"/>')
for x in (L+70, L+190, L+330):
    yt = TOPL + (TOPR - TOPL) * (x - L) / (R - L)
    a(f'<rect x="{x}" y="{yt-26:.0f}" width="6" height="{CB-yt+20:.0f}" fill="#2a1a10"/>')
a(f'<path d="M{L+40} 80H{R-10}" stroke="#2a1a10" stroke-width="4"/>')  # سكة الحروف
a(f'<path d="M{L} {TOPL}L{R} {TOPR}" stroke="url(#led)" stroke-width="4" filter="url(#glow)"/>')
# الطوف السفلي ويا شريط LED
a(f'<rect x="{L-10}" y="{CB}" width="{R-L+20}" height="15" fill="#6b4428"/><rect x="{L-10}" y="{CB}" width="{R-L+20}" height="3" fill="#8a5a36"/>')
a(f'<path d="M{L-10} {CB+12}H{R+10}" stroke="#ffb04a" stroke-width="3.4" filter="url(#glow)"/>')

# --- الحروف المضيئة (نفس خط اللوحة) ---
def sign(y, size):
    lw, gap, zw = 5.9 * size, 0.3 * size, 2.5 * size
    x0 = 600 - (lw + gap + zw) / 2
    a(f'<g filter="url(#glow)" fill="#fbf8ff"><text x="{x0:.1f}" y="{y}" textLength="{lw:.1f}" lengthAdjust="spacingAndGlyphs" font-family="{FONT}" font-weight="700" font-size="{size}">CHA i ENJOY</text>'
      f'<text x="{x0+lw+gap:.1f}" y="{y}" textLength="{zw:.1f}" lengthAdjust="spacing" font-family="{ZH}" font-size="{size*.8:.1f}">茶之己</text></g>')
sign(74, 36)

# --- 2) الطابق الأول ورا زجاج صافي ---
GY0, GY1 = 213, 372
a(f'<rect x="{L}" y="{GY0}" width="{R-L}" height="{GY1-GY0}" fill="url(#slats)"/><rect x="{L}" y="{GY0}" width="{R-L}" height="{GY1-GY0}" fill="url(#woodShade)"/>')
X0, X1, Y0, Y1 = L + 18, R - 18, GY0 + 10, GY1 - 8
a(f'<svg x="{X0}" y="{Y0}" width="{X1-X0}" height="{Y1-Y0}" viewBox="0 0 {X1-X0} {Y1-Y0}">')
iw, ih = X1 - X0, Y1 - Y0
a(f'<rect width="{iw}" height="{ih}" fill="url(#upWall)"/>')
for x in range(0, iw, 64):  # فواصل ألواح الخشب (خطوط سودة)
    a(f'<path d="M{x+28} 22V{ih}" stroke="#2b1c12" stroke-width="1.2" opacity=".75"/>')
a(f'<path d="M0 96H{iw}" stroke="#2b1c12" stroke-width="1.2" opacity=".75"/>')
a(f'<rect width="{iw}" height="22" fill="url(#ceil)"/><path d="M0 22H{iw}" stroke="#fff" stroke-width="2.4" opacity=".9" filter="url(#glow)"/>')
for x in (60, 150, 240, 330):
    a(f'<circle cx="{x}" cy="11" r="3.2" fill="#fffbe9"/><circle cx="{x}" cy="11" r="9" fill="url(#lamp)" opacity=".7"/>')
# حروف الجدار البيضة (مفرغة مثل الحقيقية)
a(f'<g fill="none" stroke="#fffaf0" stroke-width="1.5" stroke-linejoin="round"><text x="{iw*0.12:.0f}" y="64" textLength="{iw*0.44:.0f}" lengthAdjust="spacingAndGlyphs" font-family="{FONT}" font-weight="700" font-size="30">CHA i ENJOY</text>'
  f'<text x="{iw*0.58:.0f}" y="64" font-family="{ZH}" font-size="21" letter-spacing="2">茶之己</text></g>')
# أيقونات البراند على الجدار الجانبي
def flower(cx, cy, r, col='#fffaf0'):
    return ''.join(f'<ellipse cx="{cx}" cy="{cy-r*.55:.1f}" rx="{r*.32:.1f}" ry="{r*.5:.1f}" transform="rotate({i*60} {cx} {cy})" fill="{col}"/>' for i in range(6))
a(f'<path d="M{iw-58} 22V{ih-26}" stroke="#2b1c12" stroke-width="1.6"/>')  # زاوية الجدار
a(f'<rect x="{iw-44}" y="40" width="11" height="11" rx="3" transform="rotate(45 {iw-38.5} 45.5)" fill="#fffaf0" opacity=".95"/>' + flower(iw-18, 46, 8))
a(flower(iw-38, 72, 8) + f'<path d="M{iw-18} 64l7 7-7 7-7-7z" fill="#fffaf0" opacity=".95"/>')
# الأرضية الرمادية والطاولات والكراسي
a(f'<rect y="{ih-26}" width="{iw}" height="26" fill="#4a4441"/><rect y="{ih-26}" width="{iw}" height="3" fill="#2f2a28"/>')
def chair_back(x, y, s=1, flip=1):
    # كرسي أسود بظهر مدوّر (مثل كراسي الطابق الأول)
    a(f'<g transform="translate({x} {y}) scale({s*flip} {s})"><path d="M-12 -2c-2-14 0-24 6-28 4-2 7 0 6 4-2 6-4 12-3 20z" fill="#141010"/>'
      '<rect x="-13" y="-4" width="24" height="6" rx="3" fill="#141010"/><path d="M-10 2l-2 26M8 2l2 26" stroke="#141010" stroke-width="2.6" stroke-linecap="round"/></g>')
def wtable(x, y, s=1):
    chair_back(x - 28*s, y + 2*s, s, 1); chair_back(x + 28*s, y + 2*s, s, -1)
    a(f'<path d="M{x-2*s} {y}h{4*s}v{30*s}h{-4*s}z" fill="#141010"/><ellipse cx="{x}" cy="{y}" rx="{24*s}" ry="{6*s}" fill="#c58c55"/><ellipse cx="{x}" cy="{y-1*s}" rx="{24*s}" ry="{5*s}" fill="#d6a26b"/>')
wtable(110, ih - 40, 1.05)
wtable(250, ih - 42, 0.95)
a(f'<circle cx="104" cy="{ih-54}" r="22" fill="url(#lamp)"/><path d="M100 {ih-46}h8l-1-8h-6z" fill="#b8693a"/><path d="M98 {ih-54}h12a6 4 0 0 0-12 0z" fill="#d07a43"/>')  # فانوس نحاسي
a(f'<rect width="{iw}" height="{ih}" fill="#ffd9a0" opacity=".1"/></svg>')
a(f'<rect x="{X0}" y="{Y0}" width="{X1-X0}" height="{Y1-Y0}" fill="url(#glass)"/>')
a(f'<rect x="{X0}" y="{Y0}" width="{X1-X0}" height="{Y1-Y0}" fill="none" stroke="#2a1a10" stroke-width="4"/>')
a(f'<rect x="{X0-10}" y="{Y0-40}" width="{X1-X0+20}" height="{Y1-Y0+80}" fill="url(#spill)" opacity=".18"/>')

# --- 3) لوحة الجبل المضيئة ---
BY0, BY1 = 372, 450
a(f'<rect x="{L-14}" y="{BY0}" width="{R-L+28}" height="{BY1-BY0}" fill="url(#planks)"/><rect x="{L-14}" y="{BY0}" width="{R-L+28}" height="{BY1-BY0}" fill="url(#woodShade)"/>')
ridge = [(L-14, 404), (L+30, 400), (L+66, 386), (L+96, 396), (L+132, 380), (L+170, 392), (L+196, 384), (L+224, 394), (L+262, 378), (L+300, 392), (L+340, 384), (L+376, 396), (R+14, 400)]
rp = 'M' + ' L'.join(f'{x} {y}' for x, y in ridge)
a(f'<path d="{rp} V{BY0} H{L-14}z" fill="url(#ridgeGlow)"/>')
a(f'<path d="{rp} V{BY1} H{L-14}z" fill="url(#planks)"/>')
a(f'<path d="{rp} L{R+14} 424 H{L-14}z" fill="url(#nightStone)" opacity=".85"/>')
a(f'<path d="{rp} V{BY0} H{L-14}z" fill="#ffc46b" opacity=".25" filter="url(#soft)"/>')
a(f'<path d="{rp}" stroke="#ffe0a0" stroke-width="2.2" fill="none" filter="url(#glow)"/>')
sign(438, 40)

# --- المظلة السودة العريضة ---
a(f'<rect x="{L-62}" y="{BY1}" width="{R-L+124}" height="12" rx="2" fill="#171211"/><rect x="{L-62}" y="{BY1}" width="{R-L+124}" height="2" fill="#3a302b"/>')

# --- 4) المدخل ---
EY0, EY1 = 462, 634
a(f'<rect x="{L}" y="{EY0}" width="{R-L}" height="{EY1-EY0}" fill="#3a2414"/>')
a(f'<rect x="{L}" y="{EY0}" width="{R-L}" height="14" fill="#ffd08a"/><path d="M{L} {EY0+12}H{R}" stroke="#ff9d3a" stroke-width="3" filter="url(#glow)"/>')
for x in range(L + 70, R - 40, 70):
    a(f'<circle cx="{x}" cy="{EY0+5}" r="2" fill="#fffbe9"/>')
IX0, IX1, IY0, IY1 = L + 46, R - 46, EY0 + 14, EY1 - 6
a(f'<rect x="{IX0}" y="{IY0}" width="{IX1-IX0}" height="{IY1-IY0}" fill="url(#inside)"/>')
P1, D1, D2 = IX0 + 34, IX0 + 154, IX0 + 164   # لوح ثابت | بابين | عمود
# جوه: جدار خشب، شاشة، درج أسود، زهر الكرز، هودي أحمر، كنبة جلد
a(f'<rect x="{IX0}" y="{IY0}" width="{D1-IX0}" height="{IY1-IY0}" fill="#c8915a" opacity=".55"/>')
a(f'<rect x="{IX0+7}" y="{IY0+34}" width="18" height="30" rx="2" fill="#2a3f5c"/><rect x="{IX0+9}" y="{IY0+36}" width="14" height="26" fill="#7fb0dd" opacity=".75"/>')
for i in range(7):
    a(f'<rect x="{P1+56+i*7}" y="{IY1-18-i*13}" width="{44-i*5}" height="5" fill="#2a1d16"/>')
a(f'<path d="M{P1+52} {IY1-14}L{P1+104} {IY1-104}" stroke="#141010" stroke-width="2.4"/>')
a(f'<path d="M{P1+16} {IY1-30}c6-26 2-50 14-74M{P1+22} {IY1-70}c8-6 14-6 18-14" stroke="#7a4a2a" stroke-width="2" fill="none"/>')
for cx, cy in [(P1+30, IY1-104), (P1+40, IY1-86), (P1+20, IY1-80), (P1+36, IY1-64), (P1+26, IY1-96), (P1+44, IY1-100)]:
    a(f'<circle cx="{cx}" cy="{cy}" r="4.2" fill="#f6a7bd"/><circle cx="{cx}" cy="{cy}" r="1.4" fill="#fff"/>')
a(f'<path d="M{P1+76} {IY0+40}h14l4 34h-22z" fill="#c4302a"/>')
a(f'<rect x="{IX0+4}" y="{IY1-24}" width="{P1-IX0+20}" height="18" rx="4" fill="#9a5a2e"/>')
# الشباك: شاشات المنيو، المكائن، الموظف، أكواب
WX0 = D2
a(f'<rect x="{WX0}" y="{IY0}" width="{IX1-WX0}" height="38" fill="#f0d2a6"/>')
for x in (WX0 + 70, WX0 + 112):
    a(f'<g transform="rotate(-5 {x+18} {IY0+19})"><rect x="{x}" y="{IY0+6}" width="38" height="25" rx="2" fill="#1d1a1c"/>'
      f'<path d="M{x+5} {IY0+13}h24M{x+5} {IY0+19}h18M{x+5} {IY0+25}h22" stroke="#f6e7cf" stroke-width="2"/></g>')
a(f'<rect x="{WX0+8}" y="{IY0+50}" width="40" height="42" rx="3" fill="#8f8e90"/><rect x="{WX0+13}" y="{IY0+56}" width="14" height="12" fill="#2b2b2d"/><circle cx="{WX0+38}" cy="{IY0+62}" r="4" fill="#d7d6d8"/>')
a(f'<circle cx="{WX0+92}" cy="{IY0+66}" r="8.5" fill="#e0ad84"/><path d="M{WX0+83} {IY0+61}q9-11 18 0z" fill="#fafafa"/>')
a(f'<path d="M{WX0+77} {IY0+110}q-2-28 15-34q17 6 15 34z" fill="#eef2f6"/><path d="M{WX0+85} {IY0+82}h14v30h-14z" fill="#16161a"/>')
for i in range(3):
    a(f'<rect x="{WX0+124+i*9}" y="{IY0+86-i*5}" width="7" height="{16+i*5}" rx="1" fill="{["#f4dce2", "#fff", "#f4dce2"][i]}"/>')
a(f'<rect x="{WX0}" y="{IY0+104}" width="{IX1-WX0}" height="9" fill="#151213"/><rect x="{WX0}" y="{IY0+113}" width="{IX1-WX0}" height="{IY1-IY0-113}" fill="#2a1d15"/>')
# إطارات برونزية + مقابض + لمعة الزجاج
B = '#8a6a3c'
a(f'<g fill="none" stroke="{B}" stroke-width="4.5"><rect x="{IX0}" y="{IY0}" width="{IX1-IX0}" height="{IY1-IY0}"/>'
  f'<path d="M{P1} {IY0}V{IY1}M{(P1+D1)/2} {IY0}V{IY1}M{D1} {IY0}V{IY1}M{D2} {IY0}V{IY1}M{WX0} {IY0+40}H{IX1}M{WX0} {IY0+113}H{IX1}M{P1} {IY0+22}H{D1}"/></g>')
a(f'<rect x="{D1}" y="{IY0}" width="{D2-D1}" height="{IY1-IY0}" fill="{B}"/>')
mid = (P1 + D1) / 2
a(f'<path d="M{mid-7} {IY0+62}v44M{mid+7} {IY0+62}v44" stroke="#d8b47a" stroke-width="3" stroke-linecap="round"/>')
a(f'<rect x="{IX0}" y="{IY0}" width="{IX1-IX0}" height="{IY1-IY0}" fill="url(#glass)"/>')
# عمودين الخشب
a(f'<rect x="{L}" y="{EY0+14}" width="46" height="{EY1-EY0-14}" fill="url(#pillar)"/><rect x="{L}" y="{EY0+14}" width="46" height="{EY1-EY0-14}" fill="url(#pillarShade)"/>')
a(f'<rect x="{R-46}" y="{EY0+14}" width="46" height="{EY1-EY0-14}" fill="url(#pillar)"/><rect x="{R-46}" y="{EY0+14}" width="46" height="{EY1-EY0-14}" fill="url(#pillarShade)"/>')
a(f'<rect x="{L-8}" y="{EY1}" width="{R-L+16}" height="9" fill="#2b2522"/>')

# ---------- فوانيس صينية معلّقة (من الرسمة الأولى) ----------
def red_lantern(x, y, s=1):
    a(f'<path d="M{x} 0V{y-40*s}" stroke="#2b1a10" stroke-width="2"/>')
    a(f'<circle cx="{x}" cy="{y}" r="{90*s}" fill="url(#lanternGlow)"/>')
    a(f'<rect x="{x-14*s}" y="{y-44*s}" width="{28*s}" height="{8*s}" rx="2" fill="#f2b84b"/><rect x="{x-14*s}" y="{y+36*s}" width="{28*s}" height="{8*s}" rx="2" fill="#f2b84b"/>')
    a(f'<ellipse cx="{x}" cy="{y}" rx="{34*s}" ry="{38*s}" fill="url(#lantern)"/>')
    a(f'<path d="M{x-22*s} {y-30*s}q-10 30 0 60M{x} {y-38*s}v76M{x+22*s} {y-30*s}q10 30 0 60" stroke="#8c1a0b" stroke-width="{1.4*s}" fill="none" opacity=".6"/>')
    a(f'<path d="M{x} {y+44*s}v{22*s}" stroke="#f2b84b" stroke-width="{3*s}"/><path d="M{x-4*s} {y+66*s}h{8*s}l-2 {14*s}h{-4*s}z" fill="#c4302a"/>')
red_lantern(150, 150, 1)
red_lantern(1050, 250, .85)

# ---------- فوانيس الأعمدة والطاولات بالتراس ----------
def post_lamp(x, y, s=1):
    a(f'<circle cx="{x}" cy="{y-30*s}" r="{56*s}" fill="url(#lamp)" opacity=".8"/>')
    a(f'<rect x="{x-9*s}" y="{y}" width="{18*s}" height="{70*s}" fill="#1b1614"/><rect x="{x-13*s}" y="{y-3*s}" width="{26*s}" height="{6*s}" fill="#141010"/>')
    a(f'<path d="M{x-11*s} {y-3*s}h{22*s}l-3 {-32*s}h{-16*s}z" fill="#ffe2a4"/><path d="M{x} {y-3*s}v{-32*s}" stroke="#141010" stroke-width="{2*s}"/>')
    a(f'<path d="M{x-15*s} {y-35*s}h{30*s}l-15 {-13*s}z" fill="#141010"/>')
post_lamp(318, 620, .9)
post_lamp(882, 620, .9)
def chair(x, y, s, flip=1):
    a(f'<g transform="translate({x} {y}) scale({s*flip} {s})"><path d="M-14 2l-3 42M14 2l4 42" stroke="#161214" stroke-width="3.4" stroke-linecap="round"/>'
      '<path d="M-17 -42q17-9 34 0l-2 42h-30z" fill="#161214"/><path d="M-12 -32q12-4 24 0M-12 -22q12-4 24 0M-12 -12q12-4 24 0" stroke="#3a3436" stroke-width="2.2" fill="none"/>'
      '<path d="M-17 0h34" stroke="#161214" stroke-width="5" stroke-linecap="round"/></g>')
def table(x, y, s):
    chair(x - 50*s, y + 28*s, s, 1); chair(x + 50*s, y + 28*s, s, -1)
    a(f'<ellipse cx="{x}" cy="{y+84*s}" rx="{42*s}" ry="{7*s}" fill="#000" opacity=".3"/>')
    a(f'<rect x="{x-3*s}" y="{y}" width="{6*s}" height="{78*s}" fill="#161214"/><ellipse cx="{x}" cy="{y+80*s}" rx="{18*s}" ry="{4.5*s}" fill="#161214"/>')
    a(f'<ellipse cx="{x}" cy="{y+3*s}" rx="{48*s}" ry="{11*s}" fill="#9d9993"/><ellipse cx="{x}" cy="{y}" rx="{48*s}" ry="{11*s}" fill="url(#marble)"/>')
    a(f'<path d="M{x-28*s} {y-2*s}q12 5 24 0t22 2" stroke="#b7b2ab" stroke-width="{1*s}" fill="none"/>')
table(170, 660, 1.0)
table(1030, 660, 1.0)

a('</svg>')
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shop.svg'), 'w').write('\n'.join(o))
print('shop.svg', len('\n'.join(o)))
