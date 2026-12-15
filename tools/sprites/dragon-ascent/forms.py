# The forms the film is made for, and what differs between them: the model, the colours of its PMD sheets (each texture colour
# family's ramp, dark to light), the shiny sheets' colours for those, and the bones the scene draws along.
# The form is picked by DRAGON_ASCENT_FORM (mega by default), for every module and every worker process alike.
import os

# the shiny sheets (public/baked2/shiny/<dex>) recolour these of the sheets' colours, pixel for pixel; the rest stay
_SHINY_GREENS = {(39, 135, 0): (40, 49, 40), (95, 183, 39): (74, 82, 74), (159, 207, 111): (115, 123, 115), (215, 239, 167): (148, 164, 156)}
_GREENS = [(39, 135, 0), (95, 183, 39), (159, 207, 111), (215, 239, 167)]

FORMS = {
    'mega': dict(
        model='RayquazaMega.SMD',
        # texture colour families: (anchor colour in the texture, 0..1; the sheets' ramp)
        families={
            'green': ((0.29, 0.55, 0.40), _GREENS),
            'cream': ((0.95, 0.87, 0.55), [(223, 183, 0), (255, 247, 0), (251, 226, 126)]),
            'dark': ((0.20, 0.20, 0.20), [(61, 56, 56), (61, 56, 56), (96, 90, 88)]),
            'pink': ((0.94, 0.64, 0.68), [(215, 63, 0), (246, 136, 107)]),
            'white': ((0.85, 0.88, 0.95), [(183, 207, 255), (255, 255, 255)]),
            'mouth': ((0.55, 0.25, 0.28), [(167, 40, 30), (215, 63, 0)]),
        },
        shiny={**_SHINY_GREENS, (255, 247, 0): (229, 120, 40), (223, 183, 0): (207, 75, 44), (167, 111, 0): (164, 20, 20),
               (215, 63, 0): (215, 0, 68), (61, 56, 56): (60, 56, 55)},
        streamers=['Head', 'Neck2', 'Neck1', 'Spine2', 'Waist', 'Tail01', 'Tail02', 'Tail03', 'Tail04', 'Tail05', 'Tail06', 'Tail07',
                   'Tail08', 'Tail09', 'Tail10', 'Tail11', 'EndTail11'],  # its two long streamers lie along these
        core=['Neck1', 'Spine2', 'Waist', 'Tail02', 'Tail04', 'Tail06', 'Tail08'],  # the dive's white-hot line along its spine
    ),
    'normal': dict(
        model='Rayquaza.SMD',
        families={
            'green': ((0.44, 0.69, 0.44), _GREENS),
            'cream': ((0.82, 0.69, 0.31), [(167, 111, 0), (223, 183, 0), (255, 247, 0)]),  # the yellow rings
            'dark': ((0.19, 0.19, 0.19), [(39, 135, 0), (39, 135, 0), (95, 183, 39)]),
            'pink': ((0.94, 0.56, 0.56), [(159, 0, 0), (215, 63, 0), (255, 135, 95)]),  # the fins' red edges
            'white': ((0.94, 0.94, 0.94), [(183, 207, 255), (255, 255, 255)]),
            'mouth': ((0.44, 0.31, 0.31), [(159, 0, 0), (215, 63, 0)]),
        },
        shiny=_SHINY_GREENS,
        streamers=None,
        core=['Neck1', 'Spine2', 'Waist', 'Tail3', 'Tail6', 'Tail9', 'Tail12'],
    ),
}

NAME = os.environ.get('DRAGON_ASCENT_FORM', 'mega')
FORM = FORMS[NAME]
