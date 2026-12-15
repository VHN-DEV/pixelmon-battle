# Dragon Ascent as one flight path: Rayquaza's head travels along it and its body lies on the stretch the head has just covered,
# as a snake follows its head. The path is a "turtle" walk of arcs in the side-view plane (x right, z up), in pixels at the
# sprite's scale: the coiled rest pose behind the start, then the swoop up, the weaving climb, the slow top where the aura runs
# down its body, the loop over the top, the dive straight as a spear through the target, the pull-out up past it, a climb on
# which it rolls over (so that its head comes round upright), and its neck arching over to look down at the target.
import hashlib
import os
import tempfile
import numpy as np
import forms
import rig
from pixel import pixelate, outline
from render import camera, project

SCALE = 0.11  # pixels per model unit (body ~150 px nose to tail fin, the PMD sheets' size for it)
ELEV = 20  # camera tilt, degrees: the side view a little from above, as the PMD sheets
FRAME = 360  # each pose is rendered on a FRAME x FRAME canvas, the Waist at its middle
CACHE = os.path.join(tempfile.gettempdir(), 'dragon-ascent-poses')
DIVE_DEG = -40  # the dive's slant
MS = 30  # one frame, milliseconds

REST = [(30, 10), (40, 130), (45, -160), (40, 115)]  # (length px, turn degrees): the coiled body behind the start, tail first
REST_HEADING = -70  # the tail end's heading, so the head ends raised 25 degrees
# (phase, length px, turn degrees, roll at its end in degrees or None to keep it): the flight from the start
FLIGHT = [
    ('swoop', 30, 65, None),
    ('climb', 14, 25, None), ('climb', 28, -50, None), ('climb', 28, 50, None), ('climb', 14, -25, None),
    ('top', 20, 0, None),
    ('loop', 55, DIVE_DEG - 90, None),
    ('dive', None, 0, None),  # its length: to the target and PAST px beyond it
    ('pull', 40, 75, None), ('pull', 40, 55, None),  # out of the dive and straight up
    # climbing clear of the ground in an S, it rolls over: its back to the right, so that it can bend over to the left head up
    ('rise', 45, 35, 60), ('rise', 65, -70, 130), ('rise', 40, 35, 180),
    ('look', 45, None, None),  # its neck arches over to the left: the turn is worked out to end looking at the target
]
TARGET_HEIGHT = 26  # px above the ground: where the dive meets the target's body
PAST = 8
START = (125.0, 42.0)  # px: the head's place at rest (x, height above the ground)


def _walk(segments, x, z, heading, roll=0.0):
    """Points one px apart along arcs from (x, z) heading (degrees): arrays x, z, heading and roll (radians), each segment's end.
    segments: (length, turn degrees, roll at the end in degrees or None)."""
    xs, zs, hs, rs, ends = [x], [z], [np.radians(heading)], [np.radians(roll)], []
    h, r = np.radians(heading), np.radians(roll)
    for length, turn, roll_end in segments:
        n = max(1, int(round(length)))
        k = np.radians(turn) / n
        dr = 0.0 if roll_end is None else (np.radians(roll_end) - r) / n
        for _ in range(n):
            h += k / 2
            x, z = x + np.cos(h) * length / n, z + np.sin(h) * length / n
            h += k / 2
            r += dr
            xs.append(x)
            zs.append(z)
            hs.append(h)
            rs.append(r)
        ends.append(len(xs) - 1)
    return np.array(xs), np.array(zs), np.array(hs), np.array(rs), ends


class Path:
    def __init__(self):
        # the rest pose backwards from the start: walk it reversed from the head, then flip
        back = [(l, -t, None) for l, t in reversed(REST)]
        rx, rz, rh, rr, _ = _walk(back, *START, REST_HEADING + sum(t for _, t in REST) + 180)
        rx, rz, rh, rr = rx[::-1], rz[::-1], rh[::-1] - np.pi, rr[::-1]
        self.rest_len = len(rx) - 1
        names = [f[0] for f in FLIGHT]
        segs = [list(f[1:]) for f in FLIGHT]
        i_dive = names.index('dive')
        walk = lambda s: _walk(s, rx[-1], rz[-1], np.degrees(rh[-1]))
        # the dive aimed through the target
        fx, fz, *_ = walk(segs[:i_dive])
        dive_len = (fz[-1] - TARGET_HEIGHT) / -np.sin(np.radians(DIVE_DEG))
        self.target = (fx[-1] + dive_len * np.cos(np.radians(DIVE_DEG)), TARGET_HEIGHT)
        segs[i_dive][0] = dive_len + PAST
        # the look: the turn that ends with its head pointing at the target
        i_look = names.index('look')
        best = None
        for turn in range(60, 200, 2):
            segs[i_look][1] = turn
            fx, fz, fh, *_ = walk(segs)
            aim = np.arctan2(self.target[1] - fz[-1], self.target[0] - fx[-1])
            miss = abs(np.angle(np.exp(1j * (fh[-1] - aim))))
            if best is None or miss < best[0]:
                best = (miss, turn)
        segs[i_look][1] = best[1]
        fx, fz, fh, fr, ends = walk(segs)
        self.x = np.concatenate([rx, fx[1:]])
        self.z = np.concatenate([rz, fz[1:]])
        self.h = np.concatenate([rh, fh[1:]])
        self.r = np.concatenate([rr, fr[1:]])
        self.start = self.rest_len  # the head's place at rest, as a distance along the path
        self.marks = {}  # each phase's end, as a distance along the path
        for name, e in zip(names, ends):
            self.marks[name] = self.rest_len + e
        self.impact = self.rest_len + ends[i_dive - 1] + dive_len

    def at(self, d):
        """(x, z, heading, roll) at distance d along the path (px), clamped to it."""
        d = np.clip(d, 0, len(self.x) - 1)
        i = np.minimum(np.floor(d).astype(int), len(self.x) - 2)
        f = d - i
        lerp = lambda a: a[i] * (1 - f) + a[i + 1] * f
        return lerp(self.x), lerp(self.z), lerp(self.h), lerp(self.r)


WAVE_LENGTH = 700  # model units: one swell of the hovering body's wave


def body_curves(path, head_d, breathe=0.0, wave=(0.0, 0.0)):
    """The rig's curve(s) and twist(s): pitch and roll at s model units behind the nose = the path's heading and roll where that
    point of the body is (past the path's start: on along its first heading). breathe: a standing S along the body; wave
    (amplitude, phase): a swell running from the neck down to the tail, none at the head (it keeps looking where it looks)."""
    amp, phase = wave

    def curve(s):
        d = head_d - s * SCALE
        h = float(path.h[0]) if d < 0 else float(path.at(d)[2])
        k = np.clip((s - 200) / 400, 0, 1)
        return h + breathe * np.sin(s / 160.0) + amp * k * k * (3 - 2 * k) * np.sin(2 * np.pi * s / WAVE_LENGTH - phase)

    def twist(s):
        d = head_d - s * SCALE
        return float(path.r[0]) if d < 0 else float(path.at(d)[3])
    return curve, twist


def render_pose(path, head_d, arms, jaw, breathe=0.0, wave=(0.0, 0.0)):
    """The pose with its head at head_d: pixel image, depth, place along the body, every bone's place on the FRAME canvas
    (Waist at the middle), cached on disk by the form, the body's shape (its pitch and roll along it) and the rig's and renderer's code."""
    curve, twist = body_curves(path, head_d, breathe, wave)
    shape = np.round([(curve(s), twist(s)) for s in range(0, 1700, 10)], 4).tobytes()
    here = os.path.dirname(__file__)
    code = ''.join(open(os.path.join(here, f)).read() for f in ('rig.py', 'pixel.py', 'render.py', 'smd.py', 'forms.py'))
    key = hashlib.md5(shape + repr((round(arms, 3), round(jaw, 3), SCALE, ELEV, FRAME, forms.NAME, code)).encode()).hexdigest()[:16]
    file = os.path.join(CACHE, key + '.npz')
    if os.path.exists(file):
        z = np.load(file, allow_pickle=True)
        return z['img'], z['depth'], z['along'], z['bones'].item()
    meshes, bones = rig.pose(curve, arms=arms, jaw=jaw, twist=twist)
    img, depth, along = pixelate(meshes, SCALE, (FRAME, FRAME), (0, 0, 0), elev=ELEV)
    img = outline(img, depth)
    names = list(bones)
    pts = project(np.array([bones[n] for n in names]), camera(ELEV), SCALE, (FRAME, FRAME), (0, 0, 0))
    bones2d = {n: (pts[i], bones[n]) for i, n in enumerate(names)}
    os.makedirs(CACHE, exist_ok=True)
    np.savez_compressed(file, img=img, depth=depth, along=along, bones=np.array(bones2d, dtype=object))
    return img, depth, along, bones2d


# The frames (MS each): (phase, frames, head from, head to (distances along the path, or phase names), easing, arms, jaw)
PHASES = [
    ('coil', 14, 'start', 'start', 'none', 0.4, 0.0),
    ('climb', 16, 'start', 'climb', 'in', 0.6, 0.2),
    ('aura', 20, 'climb', 'top', 'out', 0.8, 0.3),
    ('loop', 14, 'top', 'loop', 'smooth', 0.9, 0.5),
    ('dive', 12, 'loop', 'impact', 'dive', 1.0, 0.7),
    ('hitstop', 4, 'impact', 'impact', 'none', 1.0, 0.7),
    ('pull', 48, 'impact', 'look', 'brake', 0.8, 0.4),  # out of the dive, up, the roll and the look down, slowing all the way
    ('hover', 34, 'look', 'look', 'none', 0.6, 0.3),  # one swell is 33 frames: the GIF loops on it
]
EASE = {
    'none': lambda f: 0.0, 'in': lambda f: f * f, 'out': lambda f: 1 - (1 - f) ** 2, 'smooth': lambda f: f * f * (3 - 2 * f),
    'dive': lambda f: f ** 1.7, 'brake': lambda f: 1 - (1 - f) ** 4,  # its start speed about the dive's end speed
}


def timeline(path):
    """One dict a frame: phase, its index in the phase and fraction done, head distance, arms, jaw, breathe."""
    where = lambda k: {'start': path.start, 'impact': path.impact}.get(k, path.marks.get(k))
    frames = []
    for phase, n, a, b, ease, arms, jaw in PHASES:
        for i in range(n):
            f = (i + 1) / n
            head = where(a) + (where(b) - where(a)) * EASE[ease](f)
            breathe, jaw_now, wave = 0.0, jaw, (0.0, 0.0)
            if phase == 'coil':
                breathe, jaw_now = 0.08 + 0.14 * f, jaw + 0.3 * f  # it tightens its coils and opens its jaw
            # hovering: the swell running down its body, from late in the climb on (so it never stops dead), one swell a second
            phase_now = len(frames) * 2 * np.pi * MS / 1000
            if phase == 'pull' and f > 0.55:
                wave = (round(0.28 * (f - 0.55) / 0.45, 3), round(phase_now, 3))
            elif phase == 'hover':
                wave = (0.28, round(phase_now, 3))
                jaw_now = jaw + 0.1 * np.sin(phase_now)
            frames.append(dict(phase=phase, i=i, f=f, head=float(head), arms=arms, jaw=jaw_now, breathe=breathe, wave=wave))
    return frames
