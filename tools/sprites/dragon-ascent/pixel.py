# Turns a high-resolution render into PMD-style pixel art: each surface sorted into a colour family by its texture colour, given a
# shade of that family's ramp by its light (the form's own PMD palette, forms.py), one colour per pixel by majority, black outlines.
import numpy as np
from forms import FORM
from render import raster, camera

SS = 4  # rendered at SS x SS subpixels a pixel

FAMILIES = FORM['families']  # texture colour families (anchors, 0..1) -> ramps dark to light, from the form's PMD sheets
RIBBON = [(246, 136, 107), (234, 194, 107), (251, 226, 126)]  # Mega Rayquaza's tail feelers
GOLD = [(223, 183, 0), (255, 247, 0)]  # Mega Rayquaza's diamond lines
EYE = [(215, 63, 0), (255, 247, 0)]
THIN = {'ribbon', 'gold'}  # no outline, kept even when thinner than a pixel
# lit brightness (texture x light) where a ramp steps up, by ramp length: top of the back lit, flanks mid, belly dark, highlights rare
STEPS = {2: [0.6], 3: [0.55, 0.9], 4: [0.5, 0.8, 1.02]}
LIGHT = np.array([-0.55, -0.55, 0.65]) / np.linalg.norm([-0.55, -0.55, 0.65])  # from up-left, in front

PALETTE = []  # every colour used, index = position (0 = transparent)
FAMILY_OF = []


def _ramp_ids(colours, family):
    ids = []
    for c in colours:
        if (c, family) not in zip(PALETTE, FAMILY_OF):
            PALETTE.append(c)
            FAMILY_OF.append(family)
        ids.append([i for i, (p, f) in enumerate(zip(PALETTE, FAMILY_OF)) if p == c and f == family][0])
    return np.array(ids)


PALETTE.append((0, 0, 0))
FAMILY_OF.append('none')
RAMPS = {name: _ramp_ids(r, name) for name, (_, r) in FAMILIES.items()}
RAMPS['ribbon'] = _ramp_ids(RIBBON, 'ribbon')
RAMPS['gold'] = _ramp_ids(GOLD, 'gold')
RAMPS['eye'] = _ramp_ids(EYE, 'eye')
OUTLINE = len(PALETTE)
PALETTE.append((0, 0, 0))
FAMILY_OF.append('outline')
PAL = np.array(PALETTE, np.uint8)
THIN_IDS = np.array([f in THIN for f in FAMILY_OF])


def shade(r):
    """Palette index per subpixel (0 = empty)."""
    cov, tex, nor, part = r['covered'], r['colour'], r['normal'], r['part']
    lam = np.clip(nor @ LIGHT, 0, 1)
    out = np.zeros(cov.shape, int)
    names = list(FAMILIES)
    anchors = np.array([FAMILIES[n][0] for n in names])
    dist = ((tex[..., None, :] - anchors) ** 2).sum(-1)
    fam = np.argmin(dist, -1)
    lum = tex @ np.array([0.3, 0.59, 0.11])
    for i, name in enumerate(names):
        a_lum = np.dot(anchors[i], [0.3, 0.59, 0.11])
        sel = cov & (fam == i) & (part == 0)
        b = (lum / a_lum) * (0.3 + 0.7 * lam)  # the texture's own darker lines stay darker
        ramp = RAMPS[name]
        out[sel] = ramp[np.digitize(b, STEPS[len(ramp)])[sel]]
    eye = cov & (part == 1)  # the eye texture: dark socket, pink eye
    out[eye & (fam == names.index('dark'))] = RAMPS['dark'][0]
    out[eye & (fam != names.index('dark'))] = RAMPS['eye'][(lam[eye & (fam != names.index('dark'))] > 0.5).astype(int)]
    gold = cov & (part == 2)  # DiaEnv: the diamonds and their lines
    out[gold] = RAMPS['gold'][(lam[gold] > 0.45).astype(int)]
    ribbon = cov & (part == 3)  # the tail's feelers
    out[ribbon] = RAMPS['ribbon'][np.clip((lam[ribbon] * 3).astype(int), 0, 2)]
    return out


def pixelate(meshes, scale, size, centre, elev=20):
    """meshes in world units; scale: pixels per unit at the final size; size (w, h) final; centre: world point at the middle.
    Returns (index image (h, w), depth (h, w), place along the body behind the nose (h, w))."""
    w, h = size
    r = raster(meshes, camera(elev), scale * SS, (w * SS, h * SS), np.asarray(centre, float))
    idx = shade(r)
    depth = r['depth']
    # one colour per pixel: the commonest among its covered subpixels; a pixel is filled when enough of it is covered
    blocks = idx.reshape(h, SS, w, SS).transpose(0, 2, 1, 3).reshape(h, w, SS * SS)
    dblocks = depth.reshape(h, SS, w, SS).transpose(0, 2, 1, 3).reshape(h, w, SS * SS)
    n = len(PALETTE)
    counts = np.zeros((h, w, n), int)
    for k in range(SS * SS):
        np.add.at(counts, (np.arange(h)[:, None], np.arange(w)[None, :], blocks[..., k]), 1)
    counts[..., 0] = 0
    covered = counts.sum(-1)
    thin = (counts * THIN_IDS).sum(-1)
    best = counts.argmax(-1)
    # thin ribbons survive at lower coverage; the body needs about a third of the pixel
    solid = covered - thin
    best_solid = (counts * ~THIN_IDS).argmax(-1)
    out = np.where(solid >= SS * SS * 0.34, best_solid, np.where(thin >= SS * SS * 0.12, (counts * THIN_IDS).argmax(-1), 0))
    pdepth = np.where(out > 0, np.min(np.where(blocks > 0, dblocks, np.inf), -1), np.inf)
    sblocks = r['s'].reshape(h, SS, w, SS).transpose(0, 2, 1, 3).reshape(h, w, SS * SS)
    filled = blocks > 0
    along = np.where(out > 0, (sblocks * filled).sum(-1) / np.maximum(1, filled.sum(-1)), 0)
    return out, pdepth, along


def outline(img, depth, depth_edge=18.0):
    """Black outline: empty pixels touching the body (4 neighbours), and inside, the farther of two neighbours whose depths
    jump (one part in front of another). Ribbons get none and do not cause any."""
    h, w = img.shape
    body = (img > 0) & ~THIN_IDS[img]
    out = img.copy()
    pad = np.pad(body, 1)
    near = pad[:-2, 1:-1] | pad[2:, 1:-1] | pad[1:-1, :-2] | pad[1:-1, 2:]
    out[~body & near] = OUTLINE
    d = np.where(body, depth, np.inf)
    dp = np.pad(d, 1, constant_values=np.inf)
    for sl in ((slice(0, -2), slice(1, -1)), (slice(2, None), slice(1, -1)), (slice(1, -1), slice(0, -2)), (slice(1, -1), slice(2, None))):
        nb = dp[sl]
        edge = body & np.isfinite(nb) & (d - nb > depth_edge)
        out[edge] = OUTLINE
    return out


def to_rgba(img):
    rgba = np.zeros(img.shape + (4,), np.uint8)
    rgba[..., :3] = PAL[img]
    rgba[..., 3] = np.where(img > 0, 255, 0)
    return rgba
