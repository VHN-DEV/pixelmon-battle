# The review preview: Rayquaza's Dragon Ascent (its form: forms.py) in one side-view scene, every frame composed from the cached poses
# (flight.py) and pixel effects drawn here, as in the anime:
#   coil   it tightens its coils, green motes gather to it
#   climb  it shoots up weaving, speed lines and wind
#   aura   it slows at the top; the aura runs down its body from head to tail: bright green body, a lime outline, flames rising
#   loop   it turns over the top, its body following its head
#   dive   straight as a spear inside a huge green flame cocoon, its body a see-through silhouette outlined in gold with a white
#          core along its spine (the anime's dive shot), a long trail left across the sky
#   impact a white flash and an orange orb where it meets the target, it goes straight through; an orange explosion, smoke
#   pull   it pulls out and climbs, the flames falling away, rolls over and arches its neck to look down at the target
#   hover  it hangs there looking down, breathing
# Run: python scene.py [out.gif] [--shiny]   (render_all.py first fills the pose cache)
import os
import sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # its modules, also under python -I
import flight
from forms import FORM
from pixel import PAL, FAMILY_OF, OUTLINE, RAMPS

W, H, GROUND = 500, 300, 275
ZOOM = 2
COS = np.cos(np.radians(flight.ELEV))
SPRITES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'public', 'assets', 'sprites', '')
S_BODY = 1250  # the body's length behind the nose, model units (the aura runs down it)

# ---------- palettes for the sprite's states ----------

LEVEL = np.zeros(len(PAL), int)  # each palette index's place in its ramp
for fam, ramp in RAMPS.items():
    for lvl, i in enumerate(ramp):
        LEVEL[i] = lvl


def state_palette(base, table, outer, inner):
    """RGB per palette index: base's, but table[family] = colours by ramp level; outer / inner: the outline's colours on the
    silhouette and inside it. Returns (palette, inner colour) - the inner outline is told apart at blit time."""
    pal = base.copy()
    for i, fam in enumerate(FAMILY_OF):
        if fam in table:
            ramp = table[fam]
            pal[i] = ramp[min(LEVEL[i], len(ramp) - 1)]
    pal[OUTLINE] = outer
    return pal, np.array(inner)


def palettes(shiny=False):
    """The sprite's palettes (normal, aura, dive), on its own colours or its shiny sheets' (forms.py): the aura's and the dive's
    light cover the same parts either way."""
    base = np.array([FORM['shiny'].get(c, c) if shiny else c for c in map(tuple, PAL.tolist())])
    return (base, np.array([0, 0, 0])), state_palette(base, *AURA_LIGHT), state_palette(base, *DIVE_LIGHT)


# the aura's and the dive's light on the body: (colours by family, outline outside, outline inside)
AURA_LIGHT = ({
    'green': [(34, 160, 52), (72, 206, 64), (150, 240, 96), (226, 255, 160)],
    'cream': [(236, 255, 110), (255, 255, 160), (255, 255, 220)], 'gold': [(255, 255, 140), (255, 255, 230)],
    'dark': [(22, 100, 44), (22, 100, 44), (40, 130, 50)], 'pink': [(255, 180, 60), (255, 220, 120)],
    'white': [(230, 255, 200), (255, 255, 255)], 'ribbon': [(200, 255, 90), (236, 255, 110), (255, 255, 180)],
}, (200, 255, 80), (20, 96, 36))
DIVE_LIGHT = ({
    'green': [(60, 170, 50), (96, 200, 60), (150, 228, 80), (210, 250, 140)],
    'cream': [(255, 240, 120), (255, 255, 190), (255, 255, 230)], 'gold': [(255, 240, 120), (255, 255, 220)],
    'dark': [(40, 140, 50), (40, 140, 50), (70, 170, 60)], 'pink': [(255, 230, 120), (255, 250, 190)],
    'white': [(255, 255, 220), (255, 255, 255)], 'mouth': [(200, 120, 40), (230, 160, 60)], 'eye': [(255, 90, 30), (255, 240, 120)],
    'ribbon': [(255, 230, 90), (255, 250, 150), (255, 255, 210)],
}, (255, 214, 64), (226, 170, 36))

# energy colours, darkest to brightest
FLAME = [(16, 96, 40), (30, 150, 56), (60, 210, 80), (168, 255, 112), (236, 255, 170), (255, 255, 255)]
FIRE = [(150, 40, 10), (215, 63, 0), (255, 140, 30), (255, 200, 60), (255, 245, 170), (255, 255, 255)]
SMOKE = [(40, 36, 40), (61, 56, 56), (96, 90, 88)]
RIBBON_NORMAL = [(251, 226, 126), (246, 136, 107)]
RIBBON_GLOW = [(255, 255, 150), (200, 255, 90)]


# ---------- small drawing helpers (canvas: H x W x 3 uint8) ----------

def put(c, x, y, rgb, where=None):
    x, y = int(round(x)), int(round(y))
    if 0 <= x < W and 0 <= y < H and (where is None or where[y, x]):
        c[y, x] = rgb


def line(c, x0, y0, x1, y1, rgb, where=None):
    n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
    for t in np.linspace(0, 1, n):
        put(c, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rgb, where)


def disc_mask(cx, cy, r, squash=1.0):
    yy, xx = np.mgrid[0:H, 0:W]
    return ((xx - cx) ** 2 + ((yy - cy) / squash) ** 2) <= r * r


def grow(mask, n=1):
    for _ in range(n):
        p = np.pad(mask, 1)
        mask = mask | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return mask


def hash01(*v):
    """A fixed pseudo-random number in 0..1 from integers (the same every run)."""
    x = 0
    for k in v:
        x = (x * 1103515245 + int(k) * 2654435761 + 12345) & 0xFFFFFFFF
    x ^= x >> 13
    return ((x * 2246822519) & 0xFFFFFFFF) / 0xFFFFFFFF


# ---------- the scene ----------

def background():
    c = np.zeros((H, W, 3), np.uint8)
    yy, xx = np.mgrid[0:H, 0:W]
    t = np.clip(yy / (GROUND - 30), 0, 1)
    bands = [(10, 14, 34), (16, 22, 48), (24, 32, 64), (34, 44, 82), (44, 54, 96)]
    k = np.clip((t * len(bands) + ((xx + yy) % 2) * 0.5).astype(int), 0, len(bands) - 1)  # dithered steps
    c[:] = np.array(bands)[k]
    cloud = np.sin(xx / 23 + np.sin(yy / 11) * 2) + np.sin(xx / 41 - yy / 17) + 0.6 * np.sin(yy / 6 + xx / 70)
    for thr, rgb in ((1.3, (40, 50, 92)), (1.85, (58, 68, 112))):
        c[(cloud > thr) & (yy < GROUND - 40) & ((xx + yy) % 2 == 0)] = rgb
    for i in range(70):
        x, y = int(hash01(i, 1) * W), int(hash01(i, 2) * (GROUND - 90))
        c[y, x] = (200, 210, 255) if hash01(i, 3) > 0.3 else (255, 240, 200)
    hills = GROUND - 14 - 10 * np.sin(xx[0] / 37) - 6 * np.sin(xx[0] / 13 + 1) - 4 * np.sin(xx[0] / 5.3)
    c[yy >= hills[None, :].repeat(H, 0)] = (18, 30, 36)
    c[yy >= GROUND] = (26, 40, 30)
    c[GROUND] = (44, 64, 44)
    return c


def screen(x, z):
    return x, GROUND - z * COS


class Target:
    """The placeholder target: Charizard's PMD Idle facing left, its feet on the ground under the dive's meeting point."""

    def __init__(self, x):
        self.x = x
        self.idle = self._frames('Idle', 56, 72)
        self.hurt = self.idle[:1]  # its folder has no Hurt sheet: held still, flashing, knocked back

    def _frames(self, anim, fw, fh):
        sheet = np.asarray(Image.open(f'{SPRITES}0006/{anim}-Anim.png').convert('RGBA'))
        return [sheet[6 * fh:7 * fh, i * fw:(i + 1) * fw] for i in range(sheet.shape[1] // fw)]

    def draw(self, c, k, hit_k, shake):
        if hit_k is None:
            img, dx = self.idle[(k // 4) % len(self.idle)], 0
        else:
            img, dx = self.hurt[min(len(self.hurt) - 1, hit_k // 4)], min(14, hit_k * 2.5)
        flash = hit_k is not None and hit_k < 3
        a = img[..., 3] > 0
        ys, xs = np.nonzero(a)
        ox, oy = int(self.x + dx - (xs.min() + xs.max()) / 2 + shake[0]), int(GROUND - ys.max() + shake[1])
        for y, x in zip(ys, xs):
            put(c, ox + x, oy + y, (255, 255, 255) if flash else img[y, x, :3])


def palette_for(st, f, pals):
    NORMAL, AURA, DIVE = pals
    if st in ('dive', 'hitstop'):
        return DIVE
    if st == 'pull':
        return DIVE if f < 0.12 else AURA if f < 0.5 else NORMAL
    if st in ('aura', 'loop'):
        return AURA
    return NORMAL


def blit_sprite(c, img, along, off, pal, sweep=None, rest=None):
    """Draws the pose in pal (palette, inner outline colour): outline pixels on the silhouette in the palette's outline colour,
    inside it in the inner one. sweep (model units): only the
    body nearer the nose than that takes pal (the rest stays in rest, its normal palette), the aura running down it. Returns its mask on the canvas."""
    h, w = img.shape
    ox, oy = int(round(off[0])), int(round(off[1]))
    x0, y0, x1, y1 = max(0, ox), max(0, oy), min(W, ox + w), min(H, oy + h)
    sub = img[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    sa = along[y0 - oy:y1 - oy, x0 - ox:x1 - ox]
    filled = sub > 0
    p = np.pad(filled, 1)
    edge = (sub == OUTLINE) & ~(p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:])
    rgb = pal[0][sub]
    rgb[(sub == OUTLINE) & ~edge] = pal[1]
    if sweep is not None:
        # an outline pixel has no place along the body: it takes the nearest body pixel's (a pixel's neighbours)
        sa2 = sa.copy()
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            sa2 = np.where(sa2 == 0, np.roll(np.roll(sa, dy, 0), dx, 1), sa2)
        normal = rest[0][sub]
        normal[(sub == OUTLINE)] = rest[1]
        rgb = np.where((sa2 > sweep)[..., None], normal, rgb)
    region = c[y0:y1, x0:x1]
    region[filled] = rgb[filled]
    mask = np.zeros((H, W), bool)
    mask[y0:y1, x0:x1] = filled
    lit = np.zeros((H, W), bool)
    lit[y0:y1, x0:x1] = filled & ((sa > 0) & (sa <= (sweep if sweep is not None else 1e9)) | (sub == OUTLINE))
    return mask, lit


def glow(c, mask, k, rise, strength=1.0):
    """The aura round the lit body: a lime ring, a flickering green ring, flame tongues rising (rise: their direction)."""
    r1 = grow(mask) & ~mask
    r2 = grow(mask, 2) & ~grow(mask)
    c[r1] = FLAME[3]
    ys, xs = np.nonzero(r2)
    for y, x in zip(ys, xs):
        if hash01(x, y, k) < 0.7 * strength:
            c[y, x] = FLAME[2]
        if hash01(x, y, k, 7) < 0.06 * strength:  # a tongue of flame
            n = 2 + int(hash01(x, y, k, 8) * 5)
            for j in range(1, n):
                put(c, x + rise[0] * j, y + rise[1] * j, FLAME[2] if j < n / 2 else FLAME[1], ~mask)


def cocoon(c, nose, u, length, k, width=24.0):
    """The dive's flame cocoon: round at the nose, widest just behind it, a long taper; bands from a white core out to dark green,
    flickering ragged edges, light wisps streaming back."""
    n = np.array([-u[1], u[0]])
    yy, xx = np.mgrid[0:H, 0:W]
    px, py = xx - nose[0], yy - nose[1]
    a = px * u[0] + py * u[1]  # ahead of the nose (+) / behind (-)
    cr = px * n[0] + py * n[1]
    front = 7.0
    t = (front - a) / (front + length)
    prof = np.where(t < 0.14, np.sqrt(np.clip(t / 0.14, 0, 1)), np.clip(1 - (t - 0.14) / 0.86, 0, 1) ** 0.75)
    side = np.sign(cr)
    wob = 1 + 0.16 * np.sin(a * 0.31 + k * 1.9 + side * 1.3) + 0.09 * np.sin(a * 0.83 - k * 2.7 + side * 2.1)
    w = width * prof * wob + 0.01
    r = np.abs(cr) / w
    inside = (t >= 0) & (t <= 1) & (r < 1)
    band = np.select([r < 0.1, r < 0.26, r < 0.5, r < 0.74, r < 0.9], [5, 4, 3, 2, 1], 0)
    band = np.where(t > 0.75, np.minimum(band, 3), band)  # the far tail cooler
    wisp = (np.sin(cr * 0.8 + a * 0.06 - k * 1.3) > 0.82) & (band <= 3) & (band >= 1)
    band = np.where(wisp, band + 1, band)
    dither = (r > 0.9) & ((xx + yy + k) % 2 == 0)  # the outermost band broken up
    draw = inside & ~dither
    c[draw] = np.array(FLAME)[band[draw]]


def ribbons(c, pts, k, colours, body, amp):
    """Mega Rayquaza's two long streamers from the back of its head, lying along its body (straight when it is straight), with
    ring beads; behind the body."""
    pts = np.asarray(pts, float)
    seg = np.diff(pts, axis=0)
    lens = np.hypot(seg[:, 0], seg[:, 1])
    dist = np.concatenate([[0], np.cumsum(lens)])
    total = dist[-1] * 0.86
    for side, col in ((1, colours[0]), (-1, colours[1])):
        prev = None
        for d in np.arange(0, total, 1.0):
            i = min(np.searchsorted(dist, d, side='right') - 1, len(seg) - 1)
            f = (d - dist[i]) / (lens[i] or 1)
            p = pts[i] + seg[i] * f
            nrm = np.array([-seg[i][1], seg[i][0]]) / (lens[i] or 1)
            off = side * (5 + 5 * d / total) + amp * np.sin(d * 0.21 - k * 0.9 + side)
            q = p + nrm * off
            if prev is not None:
                line(c, prev[0], prev[1], q[0], q[1], col, ~body)
            if int(d) % 13 == 6:  # a ring bead
                for ex, ey in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    put(c, q[0] + ex, q[1] + ey, col, ~body)
            prev = q
        for ex, ey in ((0, 0), (1, 0), (0, 1), (1, 1)):  # the end orb
            put(c, prev[0] + ex, prev[1] + ey, col, ~body)


def explosion(c, cx, cy, t, k):
    """The anime's orange blast: a fireball of overlapping blobs with curling tendrils, breaking into smoke as it ages (t 0..1)."""
    yy, xx = np.mgrid[0:H, 0:W]
    grow_t = 1 - (1 - min(1.0, t / 0.45)) ** 2
    blobs = [(0, 0, 1.0), (-9, -5, 0.75), (8, -7, 0.7), (-5, 7, 0.6), (10, 5, 0.65), (0, -12, 0.55)]
    heat = np.zeros((H, W))
    for i, (bx, by, s) in enumerate(blobs):
        r = (7 + 24 * grow_t) * s
        bx2, by2 = cx + bx * (0.4 + grow_t), cy + by * (0.4 + grow_t) - 10 * max(0, t - 0.4)
        d = np.hypot(xx - bx2, (yy - by2) * 1.1) / r
        heat = np.maximum(heat, 1 - d)
    if t < 0.55:
        lvl = np.select([heat > 0.62, heat > 0.42, heat > 0.24, heat > 0.1, heat > 0], [5, 4, 3, 2, 1], 0)
        lvl = np.where((heat > 0) & (heat < 0.06) & ((xx + yy) % 2 == 0), 0, lvl)
        cool = int(t / 0.55 * 2)  # it cools from white-hot
        lvl = np.where(lvl > 0, np.maximum(1, lvl - cool), 0)
        c[lvl > 0] = np.array(FIRE)[lvl[lvl > 0]]
        for j in range(7):  # tendrils curling out from the fireball's edge, outside it
            a0 = j / 7 * 2 * np.pi + 0.4
            r0 = (7 + 24 * grow_t) * 0.8
            for s in np.linspace(0, 1, 30):
                rr = r0 + (6 + 22 * grow_t) * s
                ang = a0 + 0.7 * s * s * (1 if j % 2 else -1)
                x, y = cx + np.cos(ang) * rr, cy + np.sin(ang) * rr * 0.8
                if 0 <= int(y) < H and 0 <= int(x) < W and heat[int(y), int(x)] <= 0:
                    put(c, x, y, FIRE[3] if s < 0.5 else FIRE[2])
    else:
        f = (t - 0.55) / 0.45
        smoke = heat > 0.05 + 0.5 * f
        keep = smoke & ((xx * 3 + yy * 5 + k) % 7 > 6 * f)  # thinning out
        lvl = np.where(heat > 0.5, 2, np.where(heat > 0.25, 1, 0))
        c[keep] = np.array(SMOKE)[lvl[keep]]
        ember = keep & (heat > 0.35) & (((xx + yy * 3 + k * 2) % 11) == 0)
        c[ember] = FIRE[2] if f < 0.5 else FIRE[1]


KEY = (255, 0, 255)  # the keyed export's background: a colour nothing in the scene uses


def compose(keyed=False, meta=None, shiny=False):
    """The scene's frames. keyed: for the game instead (export.py): each frame as two layers on KEY, Rayquaza with what it
    carries and the blast at the target, without the background, the target, the trail, the white flash and the shake (the game
    draws or does those itself); meta (a dict) gets each frame's phase, head (its distance along the path) and body centre, the
    trail's points and the hit frame. shiny: in its shiny colours."""
    pals = NORMAL, AURA, DIVE = palettes(shiny)
    path = flight.Path()
    frames = flight.timeline(path)
    bg = np.full((H, W, 3), KEY, np.uint8) if keyed else background()
    tx, tz = path.target
    target = Target(tx)
    T = screen(tx, tz)
    out = []
    trail = []  # the sky trail: the nose's places through the dive
    hit_at = None
    sprites = []
    for k, fr in enumerate(frames):
        st, f = fr['phase'], fr['f']
        img, depth, along, bones = flight.render_pose(path, fr['head'], fr['arms'], fr['jaw'], fr['breathe'], fr['wave'])
        nx, nz, heading, _ = path.at(fr['head'])
        nose = np.array(screen(nx, nz))
        if fr['wave'][0]:  # hovering: its head bobs a little with the swell
            nose[1] += round(1.5 * fr['wave'][0] / 0.28 * np.sin(fr['wave'][1] + 1.0))
        off = nose - bones['EndHead'][0]
        u = np.array([np.cos(heading), -np.sin(heading) * COS])
        u /= np.linalg.norm(u)
        if st == 'hitstop' and hit_at is None:
            hit_at = k
        since = None if hit_at is None else k - hit_at
        shake = (0, 0)
        if since is not None and since < 12:
            shake = (int(round((hash01(k, 1) - 0.5) * 6 * (1 - since / 12))), int(round((hash01(k, 2) - 0.5) * 4 * (1 - since / 12))))
        c = bg.copy()
        # the sky trail: a thin green line along the dive, left behind it, fading after the hit
        if st == 'dive':
            trail.append(nose.copy())
        if not keyed and (st in ('dive', 'hitstop') or (since is not None and since < 34)):
            pts = trail[:]
            fade = 0 if since is None else since / 34
            for i in range(1, len(pts)):
                a, b = pts[i - 1], pts[i]
                n_ = np.hypot(*(b - a))
                for s in np.arange(0, n_, 1.0):
                    p = a + (b - a) * s / n_
                    if hash01(int(p[0]), int(p[1]), k) >= fade:
                        put(c, p[0], p[1], FLAME[3])
                        put(c, p[0], p[1] + 1, FLAME[2])
        # wind and motes
        if st == 'coil':
            waist = bones['Waist'][0] + off
            for i in range(14):
                a, r = hash01(i, 5) * 2 * np.pi, 60 * (1 - (f + hash01(i, 6)) % 1)
                put(c, waist[0] + np.cos(a + f * 3) * r, waist[1] + np.sin(a + f * 3) * r * 0.6, FLAME[3 if i % 3 else 4])
        if st in ('climb', 'dive'):
            for i in range(9 if st == 'dive' else 6):
                back = 10 + hash01(k, i, 1) * 70
                side = (hash01(k, i, 2) - 0.5) * 60
                p = nose - u * back + np.array([-u[1], u[0]]) * side
                ln = 6 + hash01(k, i, 3) * 14
                line(c, p[0], p[1], p[0] - u[0] * ln, p[1] - u[1] * ln, (210, 255, 210) if i % 3 == 0 else FLAME[3])
        # the target (behind Rayquaza, which goes straight through it)
        if not keyed:
            target.draw(c, k, since, shake)
        # the flame cocoon
        if st in ('dive', 'hitstop') or (st == 'pull' and f < 0.12):
            out_f = f / 0.12 if st == 'pull' else 0  # falling away after the hit
            length = (70 + 150 * (f if st == 'dive' else 1)) * (1 - out_f)
            width = 24 * (1 - out_f * 0.8)
            cocoon(c, nose, u, length, k, width)
        # the streamers, then the body
        pal = palette_for(st, f, pals)
        body_mask = np.zeros((H, W), bool)
        h_, w_ = img.shape
        ox, oy = int(round(off[0])), int(round(off[1]))
        ys, xs = np.nonzero(img > 0)
        ok = (ys + oy >= 0) & (ys + oy < H) & (xs + ox >= 0) & (xs + ox < W)
        body_mask[ys[ok] + oy, xs[ok] + ox] = True
        glowing = pal is not NORMAL
        if FORM['streamers']:  # Mega Rayquaza's
            pts = [bones[n][0] + off for n in FORM['streamers']]
            ribbons(c, pts, k, RIBBON_GLOW if glowing else RIBBON_NORMAL, body_mask, 0.4 if st in ('dive', 'hitstop') else 1.6)
        sweep = S_BODY * 1.3 * f if st == 'aura' else None
        if st == 'pull' and 0.3 < f < 0.5:  # the aura draining away, from the tail up to the head
            g = (f - 0.3) / 0.2
            sweep = S_BODY * 1.3 * (1 - g * g * (3 - 2 * g))
        if st == 'aura':
            pal = AURA
        mask, lit = blit_sprite(c, img, along, off, pal, sweep, NORMAL)
        if st in ('aura', 'loop') or (st == 'pull' and 0.12 <= f < 0.5):
            glow(c, lit, k, (0, -1), 1.0 if st != 'pull' else 0.6)
            # paint the body again over the glow's tongues that crossed it
            blit_sprite(c, img, along, off, pal, sweep, NORMAL)
        if pal is DIVE:  # the white-hot core along its spine
            core = [bones[n][0] + off for n in FORM['core']]
            for a, b in zip(core, core[1:]):
                line(c, a[0], a[1], b[0], b[1], (255, 255, 225), mask)
        # the meeting point: a glint growing as it closes in, then the white flash and the orange orb, then the blast
        fx = bg.copy() if keyed else c
        if st == 'dive' and f > 0.5:
            g = (f - 0.5) / 0.5
            cm = disc_mask(T[0], T[1], 2 + 5 * g)
            fx[cm] = FIRE[4]
        if since is not None:
            if since < 4 and not keyed:
                c[:] = (c.astype(int) + (np.array([255, 255, 255]) - c) * (0.6 - 0.15 * since)).astype(np.uint8)
            if since < 12:
                r = 9 + since * 0.6
                for lv, rr in ((2, r), (3, r * 0.8), (4, r * 0.55), (5, r * 0.3)):
                    fx[disc_mask(T[0], T[1], rr)] = FIRE[lv]
                for j in range(8):
                    a = j * np.pi / 4 + since * 0.08
                    ln = (34 if j % 2 == 0 else 18) * (1 - since / 13)
                    line(fx, T[0], T[1], T[0] + np.cos(a) * ln, T[1] + np.sin(a) * ln * 0.8, FIRE[5] if j % 2 == 0 else FIRE[4])
            if 4 <= since < 4 + 46:
                explosion(fx, T[0] + 4, T[1] - 2, (since - 4) / 46, k)
            if since < 18:  # the ground's shock ring
                rr = 8 + since * 4
                ring = disc_mask(T[0], GROUND + 1, rr, 0.25) & ~disc_mask(T[0], GROUND + 1, rr - 2, 0.25)
                fx[ring & ((np.mgrid[0:H, 0:W][1] + since) % 3 > 0)] = FLAME[2]
        if shake != (0, 0) and not keyed:
            c = np.roll(np.roll(c, shake[1], 0), shake[0], 1)
        out.append((c, fx) if keyed else c)
        if meta is not None:
            ys, xs = np.nonzero(body_mask)
            meta.setdefault('frames', []).append(dict(phase=st, head=fr['head'], centre=((xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2)))
        sprites.append((st, img, pal))
    if meta is not None:
        meta.update(trail=[tuple(p) for p in trail], hit=hit_at, target=tuple(T), ground=GROUND)
    return out, sprites


def save(frames, file):
    ims = [Image.fromarray(f).resize((W * ZOOM, H * ZOOM), Image.NEAREST) for f in frames]
    ims[0].save(file, save_all=True, append_images=ims[1:], duration=flight.MS, loop=0, disposal=1)


if __name__ == '__main__':
    frames, _ = compose(shiny='--shiny' in sys.argv)
    save(frames, next((a for a in sys.argv[1:] if not a.startswith('--')), 'dragon_ascent_preview.gif'))
    print(len(frames), 'frames')
