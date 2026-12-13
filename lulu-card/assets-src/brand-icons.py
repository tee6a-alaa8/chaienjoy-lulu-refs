# CHA i ENJOY brand symbols, traced from the owner's reference (4 icons), on a 100x100 grid.
import math
f = lambda v: f"{v:.2f}".rstrip('0').rstrip('.')

def rounded_diamond(cx, cy, reach, r):
    # square rotated 45deg whose rounded corners reach `reach` from the centre
    h = reach + r * (math.sqrt(2) - 1)          # half-diagonal of the sharp square
    V = [(cx, cy - h), (cx + h, cy), (cx, cy + h), (cx - h, cy)]
    d = r  # tangent distance for 90deg corners
    pts = []
    for i in range(4):
        P, N = V[i], V[(i + 1) % 4]
        ux, uy = (N[0] - P[0]) / math.dist(P, N), (N[1] - P[1]) / math.dist(P, N)
        pts.append(((P[0] + ux * d, P[1] + uy * d), (N[0] - ux * d, N[1] - uy * d)))
    s = f"M{f(pts[0][0][0])} {f(pts[0][0][1])}"
    for i in range(4):
        a, b = pts[i]
        nxt = pts[(i + 1) % 4][0]
        s += f"L{f(b[0])} {f(b[1])}A{f(r)} {f(r)} 0 0 1 {f(nxt[0])} {f(nxt[1])}"
    return s + "Z"

def star4(cx, cy, tip, shoulder_ratio=0.39):
    # union of a vertical and a horizontal lens (circular arcs) -> 4-point star with soft shoulders
    # solve arc circle from tip and shoulder at 45deg: shoulder s on the diagonal
    s = tip * shoulder_ratio
    # circle through (0,-tip) and (s,-s) with centre on the x axis (c,0): c^2+tip^2 = (s-c)^2+s^2
    c = (2 * s * s - tip * tip) / (2 * s)
    R = math.sqrt(c * c + tip * tip)
    P = [(0, -tip), (s, -s), (tip, 0), (s, s), (0, tip), (-s, s), (-tip, 0), (-s, -s)]
    d = f"M{f(cx + P[0][0])} {f(cy + P[0][1])}"
    for x, y in P[1:] + P[:1]:
        d += f"A{f(R)} {f(R)} 0 0 1 {f(cx + x)} {f(cy + y)}"
    return d + "Z"

def lens(cx, cy, angle_deg, length, w, start=0.0):
    # pointed petal from distance `start` to start+length along angle, sagitta w
    a = math.radians(angle_deg)
    x0, y0 = cx + math.cos(a) * start, cy + math.sin(a) * start
    x1, y1 = cx + math.cos(a) * (start + length), cy + math.sin(a) * (start + length)
    half = length / 2
    R = (half * half + w * w) / (2 * w)
    return f"M{f(x0)} {f(y0)}A{f(R)} {f(R)} 0 0 1 {f(x1)} {f(y1)}A{f(R)} {f(R)} 0 0 1 {f(x0)} {f(y0)}Z"

def squircle(cx, cy, reach, n=2.6, steps=120):
    # superellipse rotated 45deg (bulging sides, soft corners), normalised so its corners reach `reach`
    pts = []
    for i in range(steps):
        t = 2 * math.pi * i / steps
        c, s_ = math.cos(t), math.sin(t)
        x = math.copysign(abs(c) ** (2 / n), c); y = math.copysign(abs(s_) ** (2 / n), s_)
        pts.append(((x - y) / math.sqrt(2), (x + y) / math.sqrt(2)))
    m = max(max(abs(x), abs(y)) for x, y in pts)
    return 'M' + 'L'.join(f"{f(cx + x / m * reach)} {f(cy + y / m * reach)}" for x, y in pts) + 'Z'

def petal(cx, cy, angle_deg, L, a0=34, a1=36, k1=0.70, k2=0.50):
    # teardrop petal: thin at the centre, full near the outer third, pointed tip
    A = math.radians(angle_deg)
    rot = lambda x, y: (cx + x * math.cos(A) - y * math.sin(A), cy + x * math.sin(A) + y * math.cos(A))
    r0, r1 = math.radians(a0), math.radians(a1)
    up = [(k1 * L * math.cos(r0), -k1 * L * math.sin(r0)), (L - k2 * L * math.cos(r1), -k2 * L * math.sin(r1))]
    dn = [(x, -y) for x, y in up]
    P = lambda p: f"{f(rot(*p)[0])} {f(rot(*p)[1])}"
    return f"M{P((0,0))}C{P(up[0])} {P(up[1])} {P((L,0))}C{P(dn[1])} {P(dn[0])} {P((0,0))}Z"

ICONS = {
    # 1: rounded diamond with a 4-point star cut out
    'gem': rounded_diamond(50, 50, 50, 21) + star4(50, 50, 46.5),
    # 2: 4-point star with a rounded-diamond hole
    'star': star4(50, 50, 50) + rounded_diamond(50, 50, 14.5, 6.5),
    # 3: six overlapping petals (overlaps show through: evenodd)
    'flower': ''.join(petal(50, 50, a, 50, a0=56, a1=47, k1=0.52, k2=0.50) for a in range(0, 360, 60)),
    # 4: rounded diamond with six thin petals cut out
    'bloom': rounded_diamond(50, 50, 50, 29) + ''.join(lens(50, 50, a, 44, 5.8) for a in range(30, 390, 60)),
}
import json
json.dump(ICONS, open('icons.json', 'w'), indent=1)
cells = ''.join(f'<g transform="translate({(i%2)*120+10},{(i//2)*120+10})"><path fill="#111" fill-rule="evenodd" d="{d}"/></g>' for i, d in enumerate(ICONS.values()))
open('preview.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" fill="#fff"/>{cells}</svg>')
print({k: len(v) for k, v in ICONS.items()})
