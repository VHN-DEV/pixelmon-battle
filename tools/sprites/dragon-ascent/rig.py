# Rayquaza's rig for Dragon Ascent: the XY model of the form (forms.py: Rayquaza.SMD or RayquazaMega.SMD), posed from a few
# readable controls.
#   curve(s)  the body's pitch (radians, nose-up positive) at s units behind the nose tip: the body lies along that curve, as a
#             snake following its head's path; the tail's feelers lie along it too
#   arms      0 = bind pose (held out), 1 = reaching forward beside the head, claws ahead (the dive)
#   jaw       0..1 open
#   twist(s)  the body's roll about its own length (radians) at s: it rolls over along the path (None: none)
#   heading   the whole body's turn on screen (degrees, 0 = facing right)
# Mega Rayquaza's streamer files are left out: their ribbons are not rigged along the body (the game bends them its own way); they are drawn
# as pixel lines instead (scene.py), as the PMD sheets draw them.
import os
import re
import numpy as np
from forms import FORM
from smd import Model, axis_angle
from render import MODEL_TO_WORLD

FILE = os.path.join(os.environ.get('POKEMON_XY', ''), 'Rayquaza', FORM['model'])  # POKEMON_XY: the X / Y model rips
THICK = 1.6  # the body made fuller across, and the head bigger, as sprites draw them
R0 = 40  # the body tube's radius
HEAD = 1.4
HEAD_BONES = {'Head', 'Jaw', 'EndHead', 'EndJaw', 'LFeelerA01', 'RFeelerA01', 'EndLFeelerA01', 'EndRFeelerA01'}
CHAIN = re.compile(r'^(Waist|Hips|Spine\d|Neck\d|Head|Tail\d+|[LR]Feeler[BC]\d\d)$')
RIBBON = 3  # part id of Mega Rayquaza's tail feelers
LATERAL = np.array([1.0, 0, 0])  # pitching turns about the model's left

_model = None


def model():
    global _model
    if _model is None:
        m = _model = Model(FILE)
        m.nose_y = m.bind_world[m.index['EndHead']][1, 3]  # the nose tip, in the model's frame (forward is -Y, up +Z, left +X)
        head = np.array([n in HEAD_BONES for n in m.names])
        centre = m.bind_world[m.index['Head']][:3, 3]
        for d in m.mats.values():
            w_head = (d['weights'] * head[d['bones']]).sum(1)[:, None]  # how much each vertex follows the head
            p = d['pos']
            p[:] = centre + (p - centre) * (1 + (HEAD - 1) * w_head)
            # fuller across: the body's tube (within R0 of its axis) widened, what stands out beyond it (fins) only moved out
            r = np.hypot(p[:, 0], p[:, 2])[:, None] + 1e-9
            k = np.where(r < R0, THICK, 1 + R0 * (THICK - 1) / r)
            p[:, [0, 2]] *= 1 + (k - 1) * (1 - w_head)
            d['s'] = p[:, 1] - m.nose_y  # each corner's place along the body, behind the nose (for effects that run along it)
            # the tail's long feelers: drawn as thin ribbons (part RIBBON), as the PMD sheets draw them
            d['ribbon'] = np.repeat([m.names[b].removeprefix('End').startswith(('LFeelerC', 'RFeelerC')) for b in d['bones'][::3, 0]], 3)
    return _model


def _mid_s(m, k):
    """Arclength behind the nose of the middle of bone k (its start and its first child's start), in the bind pose."""
    kids = [c for c, p in enumerate(m.parent) if p == k]
    a = m.bind_world[k][:3, 3]
    b = m.bind_world[kids[0]][:3, 3] if kids else a
    return ((a[1] + b[1]) / 2) - m.nose_y


def _towards(a, b):
    """The smallest rotation taking direction a to direction b."""
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b)
    axis = np.cross(a, b)
    if np.linalg.norm(axis) < 1e-9:
        return np.eye(3)
    return axis_angle(axis, np.arccos(np.clip(a @ b, -1, 1)))


def pose(curve, arms=1.0, jaw=0.3, heading=0.0, twist=None):
    """Returns meshes [(part id, material, positions, normals, uvs, places along the body)] in the picture's world (x right,
    y away, z up), the Waist at the origin, and every bone's world place."""
    m = model()
    place = axis_angle([0, 0, 1], np.radians(heading)) @ MODEL_TO_WORLD
    turn = {}
    for k, name in enumerate(m.names):
        if CHAIN.match(name):
            s = _mid_s(m, k)
            # rolled about its own length (the model's Y), then pitched along the curve
            turn[name] = axis_angle(LATERAL, -curve(s)) @ (axis_angle([0, 1, 0], twist(s)) if twist else np.eye(3))
    turn['Jaw'] = turn['Head'] @ axis_angle(LATERAL, 0.5 * jaw)
    for side, sgn in (('L', 1), ('R', -1)):
        # reaching forward (as the user's reference): the upper arm out to the side and a little forward, the forearm bent
        # forward along the head, claws ahead; arms blends from the bind pose to that
        for bone, child, aim in (('Arm', 'ForeArm', (sgn * 1.0, -0.3, -0.25)), ('ForeArm', 'Hand', (sgn * -0.05, -1.0, -0.1))):
            a, b = (m.bind_world[m.index[side + n]][:3, 3] for n in (bone, child))
            q = _towards(b - a, np.array(aim))
            angle = np.arccos(np.clip((np.trace(q) - 1) / 2, -1, 1))
            axis = np.array([q[2, 1] - q[1, 2], q[0, 2] - q[2, 0], q[1, 0] - q[0, 1]])
            turn[side + bone] = turn['Spine2'] @ (axis_angle(axis, angle * arms) if angle > 1e-6 else np.eye(3))
    posed, world = m.pose({}, None, turn)
    waist = world[m.index['Waist']][:3, 3]
    out = []
    for mat, (p, n) in posed.items():
        rib = m.mats[mat]['ribbon']
        body = 1 if 'Eye1' in mat else 2 if 'DiaEnv' in mat else 0  # pixel.shade's parts: body, eye, Mega's diamond lines
        for part, sel in ((body, ~rib), (RIBBON, rib)):
            if sel.any():
                out.append((part, mat, (p[sel] - waist) @ place.T, n[sel] @ place.T, m.mats[mat]['uv'][sel], m.mats[mat]['s'][sel]))
    return out, {n: (world[k][:3, 3] - waist) @ place.T for k, n in enumerate(m.names)}
