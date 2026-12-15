# A small software renderer: posed SMD meshes -> an orthographic picture with per-pixel colour, depth, normal and part id.
import os
import numpy as np
from PIL import Image

TEX_DIR = os.path.join(os.environ.get('POKEMON_XY', ''), 'Rayquaza', 'images', '')  # POKEMON_XY: the X / Y model rips (not in the repo)
_tex = {}


def texture(name):
    if name not in _tex:
        _tex[name] = np.asarray(Image.open(TEX_DIR + name).convert('RGB'), float) / 255
    return _tex[name]


# The model's frame (forward -Y, up +Z, left +X) turned to the picture's world (x right, y away from the viewer, z up), facing right.
MODEL_TO_WORLD = np.array([[0, -1, 0], [1, 0, 0], [0, 0, 1]], float)


def camera(elev_deg):
    """World -> view: x right, y up on screen, z depth (bigger = farther). Looking along +y, tilted down by elev."""
    e = np.radians(elev_deg)
    return np.array([[1, 0, 0], [0, np.sin(e), np.cos(e)], [0, np.cos(e), -np.sin(e)]])


def raster(meshes, view, scale, size, centre):
    """meshes: list of (part id, material, positions (3n,3) world, normals, uvs, s (a scalar per corner)). Returns per-pixel
    buffers of a (h, w) image, the world point `centre` at the picture's middle."""
    w, h = size
    depth = np.full((h, w), np.inf)
    tri_of = np.full((h, w), -1, int)
    bary = np.zeros((h, w, 3))
    flat = []  # (part, material, uv corners, normal corners, s corners) per triangle
    c = view @ centre
    for part, mat, pos, nor, uv, sv in meshes:
        v = pos @ view.T
        sx = (v[:, 0] - c[0]) * scale + w / 2
        sy = -(v[:, 1] - c[1]) * scale + h / 2
        sz = v[:, 2]
        for t in range(len(pos) // 3):
            i = 3 * t
            xs, ys, zs = sx[i:i + 3], sy[i:i + 3], sz[i:i + 3]
            x0, x1 = max(0, int(np.floor(xs.min()))), min(w - 1, int(np.ceil(xs.max())))
            y0, y1 = max(0, int(np.floor(ys.min()))), min(h - 1, int(np.ceil(ys.max())))
            if x0 > x1 or y0 > y1:
                continue
            den = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
            if abs(den) < 1e-9:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            b0 = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / den
            b1 = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / den
            b2 = 1 - b0 - b1
            inside = (b0 >= -1e-6) & (b1 >= -1e-6) & (b2 >= -1e-6)
            z = b0 * zs[0] + b1 * zs[1] + b2 * zs[2]
            win = inside & (z < depth[y0:y1 + 1, x0:x1 + 1])
            if not win.any():
                continue
            k = len(flat)
            flat.append((part, mat, uv[i:i + 3], nor[i:i + 3], sv[i:i + 3]))
            depth[y0:y1 + 1, x0:x1 + 1][win] = z[win]
            tri_of[y0:y1 + 1, x0:x1 + 1][win] = k
            bary[y0:y1 + 1, x0:x1 + 1][win] = np.stack([b0, b1, b2], -1)[win]
    # attributes per pixel
    covered = tri_of >= 0
    idx = tri_of[covered]
    uvs = np.array([f[2] for f in flat]) if flat else np.zeros((0, 3, 2))
    nors = np.array([f[3] for f in flat]) if flat else np.zeros((0, 3, 3))
    b = bary[covered]
    uv = np.einsum('pk,pkc->pc', b, uvs[idx])
    n = np.einsum('pk,pkc->pc', b, nors[idx])
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    svals = np.array([f[4] for f in flat]) if flat else np.zeros((0, 3))
    s = np.zeros((h, w))
    s[covered] = np.einsum('pk,pk->p', b, svals[idx])
    part = np.full((h, w), -1, int)
    part[covered] = np.array([f[0] for f in flat])[idx]
    colour = np.zeros((h, w, 3))
    mats = np.array([f[1] for f in flat], dtype=object)[idx] if flat else np.array([])
    col = np.zeros((len(idx), 3))
    for mat in set(mats):
        sel = mats == mat
        tex = texture(mat)
        th, tw = tex.shape[:2]
        u = np.mod(uv[sel, 0], 1) * tw
        vv = np.mod(1 - uv[sel, 1], 1) * th
        col[sel] = tex[np.clip(vv.astype(int), 0, th - 1), np.clip(u.astype(int), 0, tw - 1)]
    colour[covered] = col
    normal = np.zeros((h, w, 3))
    normal[covered] = n
    return dict(covered=covered, depth=depth, colour=colour, normal=normal, part=part, s=s)


def project(points, view, scale, size, centre):
    """World points (n, 3) -> picture coordinates (n, 2), as raster() places them."""
    v = np.asarray(points, float) @ view.T
    c = view @ np.asarray(centre, float)
    return np.stack([(v[:, 0] - c[0]) * scale + size[0] / 2, -(v[:, 1] - c[1]) * scale + size[1] / 2], 1)
