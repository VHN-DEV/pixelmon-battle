# Rayquaza's Dragon Ascent for the game, in one form (forms.py): the review scene's frames (scene.py, keyed) as two layers each,
# Rayquaza with what it carries (its aura, flame cocoon, streamers, speed lines) and the blast at the target, cropped and packed into
# an atlas, in its colours (dragon-ascent-<form>.png) and its shiny ones (dragon-ascent-<form>-shiny.png, packed the same), with a
# JSON beside them: the frame time, the phases, the hit frame, the meeting point, the trail's points and each frame's crops, head
# (its distance along the flight path) and body centre, all in the scene's pixels (x right, y down). The game draws them
# (engine/patches/05-dragon-ascent/prelude.js).
# Made from the Pokemon X / Y model rips, not in the repo: set POKEMON_XY to their folder (Rayquaza/Rayquaza.SMD,
# Rayquaza/RayquazaMega.SMD, Rayquaza/images/). Needs Python 3 with numpy and Pillow. In this folder, for each form
# (DRAGON_ASCENT_FORM=normal or mega):
#   python render_all.py                   every pose, rendered and cached (a few minutes)
#   python scene.py preview.gif [--shiny]  the review preview (the scene with a sky and a target)
#   python export.py ../../../public/assets/fx
import json
import os
import sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # its modules, also under python -I
import flight
import forms
import scene

ATLAS_WIDTH = 2048
NAME = 'dragon-ascent-' + forms.NAME


def crop(layer):
    """The layer's pixels that are not the key colour: (RGBA crop, its top-left x, y) or None when there are none."""
    solid = np.any(layer != scene.KEY, axis=2)
    if not solid.any():
        return None
    ys, xs = np.nonzero(solid)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    rgba = np.dstack([layer[y0:y1, x0:x1], solid[y0:y1, x0:x1] * np.uint8(255)])
    return rgba, int(x0), int(y0)


def pack(images):
    """Shelf packing, tallest first: each image's (x, y) in an atlas ATLAS_WIDTH wide, and the atlas height."""
    order = sorted(range(len(images)), key=lambda i: -images[i].shape[0])
    places, x, y, shelf = [None] * len(images), 0, 0, 0
    for i in order:
        h, w = images[i].shape[:2]
        if x + w > ATLAS_WIDTH:
            x, y, shelf = 0, y + shelf, 0
        places[i] = (x, y)
        x, shelf = x + w, max(shelf, h)
    return places, y + shelf


def main(out_dir):
    meta = {}
    layers, _ = scene.compose(keyed=True, meta=meta)
    shiny, _ = scene.compose(keyed=True, shiny=True)
    crops = [[crop(body), crop(blast)] for body, blast in layers]
    shiny_crops = [[crop(body), crop(blast)] for body, blast in shiny]
    images = [c[0] for pair in crops for c in pair if c]
    places, height = pack(images)
    atlas = np.zeros((height, ATLAS_WIDTH, 4), np.uint8)
    shiny_atlas = atlas.copy()
    frames, placed = [], []
    for (body, blast), (shiny_body, shiny_blast), fm in zip(crops, shiny_crops, meta['frames']):
        entry = {'head': round(float(fm['head']), 1), 'centre': [round(float(v), 1) for v in fm['centre']]}
        for key, c, s in (('body', body, shiny_body), ('blast', blast, shiny_blast)):
            if not c:
                continue
            img, ox, oy = c
            assert s and s[1:] == (ox, oy) and (s[0][..., 3] == img[..., 3]).all(), 'the shiny frame is not the same shape'
            ax, ay = places[len(placed)]
            placed.append((img, ax, ay))
            atlas[ay:ay + img.shape[0], ax:ax + img.shape[1]] = img
            shiny_atlas[ay:ay + img.shape[0], ax:ax + img.shape[1]] = s[0]
            entry[key] = [ax, ay, img.shape[1], img.shape[0], ox, oy]  # atlas x, y, width, height; its place in the scene
        frames.append(entry)
    assert all((atlas[y:y + i.shape[0], x:x + i.shape[1]] == i).all() for i, x, y in placed), 'crops packed over each other'
    phases = []
    for i, fm in enumerate(meta['frames']):
        if not phases or phases[-1][0] != fm['phase']:
            phases.append([fm['phase'], i, 0])
        phases[-1][2] += 1
    data = {
        'ms': flight.MS,
        'phases': phases,  # [name, first frame, frames]
        'hit': meta['hit'],  # the frame it meets the target on
        'target': [round(float(v), 1) for v in meta['target']],  # where it meets the target's body
        'ground': meta['ground'],
        'trail': [[round(float(x), 1), round(float(y), 1)] for x, y in meta['trail']],  # its nose through the dive
        'frames': frames,
    }
    os.makedirs(out_dir, exist_ok=True)
    Image.fromarray(atlas).save(os.path.join(out_dir, NAME + '.png'), optimize=True)
    Image.fromarray(shiny_atlas).save(os.path.join(out_dir, NAME + '-shiny.png'), optimize=True)
    with open(os.path.join(out_dir, NAME + '.json'), 'w') as f:
        json.dump(data, f, separators=(',', ':'))
    print(len(frames), 'frames, atlas', atlas.shape[1], 'x', atlas.shape[0], 'phases', phases, 'hit', meta['hit'])


if __name__ == '__main__':
    main(sys.argv[1])
