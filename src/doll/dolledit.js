// The trainer doll editor and doll pictures for the page. openDollEditor() runs the editor in the page's #dollEd dialog: a tab
// per part (face, eyes, mouth, hair, outfit, pose, hat, extras) with picture buttons for its options and rows of colour
// swatches, a big preview, a walking preview, a random button, and Save, Remove and Cancel. dollUrl() and dollFaceOn() turn a
// doll into an image for the rest of the page. app.js imports this module; the dolls themselves are painted by doll.js.
// Some doll.js exports (POSES, paintDollStrip, HEAD_BOX, supOf) are read through the namespace and may be missing.

import * as dollModule from './doll.js';
import {
  W as DOLL_SIZE,
  FACES,
  HAIR,
  EYES,
  MOUTHS,
  TOPS,
  HATS,
  EXTRAS,
  SKINS,
  PALETTE,
  PART,
  MAX_EXTRAS,
  DEFAULT_DOLL,
  cleanDoll,
  paintDoll,
} from './doll.js';
// Short DOM helpers: an element by id, and a new element with an optional class and text.
const byId = (id) => document.getElementById(id),
  makeElement = (tag, className, text) =>
    Object.assign(
      document.createElement(tag),
      className
        ? {
            className: className,
          }
        : {},
      text != null
        ? {
            textContent: text,
          }
        : {},
    );
/** The doll painted on a DOLL_SIZE square canvas (a new one unless given), on a background colour if given. */
function dollCanvas(doll, background = null, canvas = document.createElement('canvas')) {
  return (
    (canvas.width = canvas.height = DOLL_SIZE),
    canvas.getContext('2d').putImageData(new ImageData(paintDoll(doll, background), DOLL_SIZE, DOLL_SIZE), 0, 0),
    canvas
  );
}
/** Only the doll's head: the square HEAD_BOX ([x, y, size]) cut from the doll picture. */
function headCanvas(doll, background) {
  const [headX, headY, headSize] = dollModule.HEAD_BOX,
    canvas = document.createElement('canvas');
  return (
    (canvas.width = canvas.height = headSize),
    canvas.getContext('2d').putImageData(new ImageData(paintDoll(doll, background), DOLL_SIZE, DOLL_SIZE), -headX, -headY),
    canvas
  );
}
// Data URLs of dolls already drawn, by the cleaned doll's JSON; cleared when it grows past 200.
const urlCache = new Map();
/** An image URL for the doll: a supporter's menu picture for supporter dolls, else a cached data URL of its picture. */
function dollUrl(doll) {
  if (dollModule.supOf?.(doll)) return dollModule.supUrl(doll.sup, 'menu');
  const key = JSON.stringify(cleanDoll(doll));
  return (
    urlCache.has(key) || (urlCache.size > 200 && urlCache.clear(), urlCache.set(key, dollCanvas(doll).toDataURL())),
    urlCache.get(key)
  );
}
/** Shows the doll in an img element (when there is a doll); failures are ignored. */
function dollFaceOn(image, doll) {
  if (doll)
    try {
      image.src = dollUrl(doll);
    } catch {}
}
// The editor's tabs: id, name (its label), key (the doll field its options set), list (the options), head (option pictures
// show the head only) and colors: [field, label, swatches (PALETTE if not given), whether "none" is allowed]. The pose tab is
// there only when doll.js has POSES; extras are handled apart (several at once, each with its colour).
const TABS = [
  {
    id: 'face',
    name: 'Face',
    key: 'face',
    list: FACES,
    head: true,
    colors: [['skin', 'Skin tone', SKINS]],
  },
  {
    id: 'eyes',
    name: 'Eyes',
    key: 'eyes',
    list: EYES,
    head: true,
    colors: [
      ['eyeColor', 'Eye colour'],
      ['eye2Color', 'Other eye (two colours)', PALETTE, true],
    ],
  },
  {
    id: 'mouth',
    name: 'Mouth',
    key: 'mouth',
    list: MOUTHS,
    head: true,
  },
  {
    id: 'hair',
    name: 'Hair',
    key: 'hair',
    list: HAIR,
    head: true,
    colors: [
      ['hairColor', 'Hair colour'],
      ['hair2Color', 'Tips colour', PALETTE, true],
    ],
  },
  {
    id: 'top',
    name: 'Outfit',
    key: 'top',
    list: TOPS,
    colors: [
      ['topColor', 'Main colour'],
      ['top2Color', 'Second colour'],
    ],
  },
  ...(dollModule.POSES
    ? [
        {
          id: 'pose',
          name: 'Pose',
          key: 'pose',
          list: dollModule.POSES,
        },
      ]
    : []),
  {
    id: 'hat',
    name: 'Hat',
    key: 'hat',
    list: HATS,
    head: true,
    colors: [
      ['hatColor', 'Main colour'],
      ['hat2Color', 'Second colour'],
    ],
  },
  {
    id: 'extras',
    name: 'Extras',
    list: EXTRAS,
  },
];
// Closes the open editor; null when none is open.
let closeCurrent = null;
/**
 * Opens the doll editor on a copy of doll (cleaned; the default doll when there is none), switched on. Save calls
 * onSave(cleaned doll), Remove (shown only when a doll was given) calls onSave(null); Cancel and Escape just close.
 * toast(text) shows a message (alert by default).
 */
function openDollEditor({ doll: savedDoll, toast = alert, onSave: onSave }) {
  const draft = structuredClone(cleanDoll(savedDoll) || DEFAULT_DOLL);
  draft.on = true;
  let activeTab = 'face',
    colorExtra = draft.extras.at(-1)?.id || null;
  const editor = byId('dollEd'),
    bigCanvas = byId('dollBig'),
    walkCanvas = byId('dollWalk');
  let strip = null,
    frameId = 0;
  walkCanvas.hidden = !dollModule.paintDollStrip;
  // The walking preview: the strip's front, side, back and mirrored side views (frames 6, 0, 9 and 3) in turn every 1.6 s, each
  // stepping stand, walk, stand, walk every 200 ms.
  const animateWalk = (time) => {
    const ctx = walkCanvas.getContext('2d');
    ((ctx.imageSmoothingEnabled = false), ctx.clearRect(0, 0, walkCanvas.width, walkCanvas.height));
    const facingFrame = [6, 0, 9, 3][Math.floor(time / 1600) % 4],
      frame = facingFrame + [0, 1, 0, 2][Math.floor(time / 200) % 4];
    (strip && ctx.drawImage(strip, frame * 32, 0, 32, 32, 0, 0, walkCanvas.width, walkCanvas.height),
      (frameId = requestAnimationFrame(animateWalk)));
  };
  /** Redraws the editor: the big preview, the walking strip, the tabs, the options of the active tab and its colour rows. */
  function render() {
    (dollCanvas(draft, '#93bbec', bigCanvas),
      dollModule.paintDollStrip &&
        ((strip ||= document.createElement('canvas')),
        (strip.width = dollModule.STRIP_W),
        (strip.height = dollModule.STRIP_H),
        strip.getContext('2d').putImageData(new ImageData(dollModule.paintDollStrip(draft), dollModule.STRIP_W, dollModule.STRIP_H), 0, 0)),
      byId('dollTabs').replaceChildren(
        ...TABS.map((tab) => {
          const button = makeElement('button', 'dolltab', tab.name);
          return (
            (button.type = 'button'),
            button.setAttribute('role', 'tab'),
            button.setAttribute('aria-selected', String(tab.id === activeTab)),
            (button.onclick = () => {
              ((activeTab = tab.id), render());
            }),
            button
          );
        }),
      ));
    const currentTab = TABS.find((tab) => tab.id === activeTab),
      optionsBox = byId('dollOpts'),
      colorsBox = byId('dollCols');
    if (
      (optionsBox.replaceChildren(),
      colorsBox.replaceChildren(),
      (optionsBox.hidden = !currentTab.list),
      currentTab.list &&
        currentTab.id !== 'extras' &&
        optionsBox.append(
          ...currentTab.list.map((option) =>
            optionButton(
              option.name,
              {
                ...draft,
                [currentTab.key]: option.id,
              },
              draft[currentTab.key] === option.id,
              () => {
                ((draft[currentTab.key] = option.id), render());
              },
              false,
              currentTab.head && !!dollModule.HEAD_BOX,
            ),
          ),
        ),
      currentTab.id === 'extras')
    ) {
      optionsBox.append(
        ...EXTRAS.map((extra) => {
          const worn = draft.extras.find((entry) => entry.id === extra.id);
          return optionButton(
            extra.name,
            {
              ...draft,
              extras: worn
                ? draft.extras
                : [
                    ...draft.extras,
                    {
                      id: extra.id,
                      color: extra.color,
                    },
                  ].slice(-MAX_EXTRAS),
            },
            !!worn,
            () => {
              if (worn && colorExtra !== extra.id) return ((colorExtra = extra.id), render());
              if (worn) ((draft.extras = draft.extras.filter((entry) => entry !== worn)), (colorExtra = draft.extras.at(-1)?.id || null));
              else if (draft.extras.length >= MAX_EXTRAS) {
                toast(`Up to ${MAX_EXTRAS} extras. Tap one you have on to pick it, again to take it off.`);
                return;
              } else
                (draft.extras.push({
                  id: extra.id,
                  color: extra.color,
                }),
                  (colorExtra = extra.id));
              render();
            },
            worn && colorExtra === extra.id,
          );
        }),
      );
      // Extras: an option adds or picks an extra (up to MAX_EXTRAS); the picked one (colorExtra) gets a colour row.
      const colored = draft.extras.find((entry) => entry.id === colorExtra);
      colored
        ? colorRow(colorsBox, `${PART.extra[colored.id].name} colour`, colored.color, PALETTE, (color) => {
            ((colored.color = color), render());
          })
        : colorsBox.append(
            makeElement(
              'p',
              'muted small',
              `Pick up to ${MAX_EXTRAS}. Tap one you have on to change its colour, tap again to take it off.`,
            ),
          );
    }
    for (const [field, label, swatches, allowNone] of currentTab.colors || [])
      colorRow(
        colorsBox,
        label,
        draft[field],
        swatches || PALETTE,
        (color) => {
          ((draft[field] = color), render());
        },
        allowNone,
      );
  }
  /** A picture button for one option: preview is the doll with that option, shown whole or head only. */
  function optionButton(label, preview, pressed, onClick, focused = false, headOnly = false) {
    const button = makeElement('button', 'dollopt' + (focused ? ' focus' : ''));
    return (
      (button.type = 'button'),
      button.setAttribute('aria-pressed', String(pressed)),
      (button.title = label),
      button.append(headOnly ? headCanvas(preview, '#93bbec') : dollCanvas(preview, '#93bbec'), makeElement('span', '', label)),
      (button.onclick = onClick),
      button
    );
  }
  /** A row of colour swatches under label: an optional "none", each swatch, then any colour from a colour input. */
  function colorRow(parent, label, value, swatches, onPick, allowNone = false) {
    const row = makeElement('div', 'dollcolrow');
    row.append(makeElement('span', 'small', label));
    const swatchBox = makeElement('div', 'dollsws');
    if (allowNone) {
      const noneButton = makeElement('button', 'dollsw none');
      ((noneButton.type = 'button'),
        (noneButton.title = 'None'),
        noneButton.setAttribute('aria-label', `${label}: none`),
        noneButton.setAttribute('aria-pressed', String(!value)),
        (noneButton.onclick = () => onPick('')),
        swatchBox.append(noneButton));
    }
    for (const swatchColor of swatches) {
      const swatch = makeElement('button', 'dollsw');
      ((swatch.type = 'button'),
        (swatch.style.background = swatchColor),
        (swatch.title = swatchColor),
        swatch.setAttribute('aria-label', `${label} ${swatchColor}`),
        swatch.setAttribute('aria-pressed', String(swatchColor === value)),
        (swatch.onclick = () => onPick(swatchColor)),
        swatchBox.append(swatch));
    }
    const ownColor = makeElement('label', 'dollsw own');
    ownColor.title = 'Any colour';
    const colorInput = makeElement('input');
    ((colorInput.type = 'color'),
      (colorInput.value = value || '#ffffff'),
      colorInput.setAttribute('aria-label', `${label}: any colour`),
      (colorInput.oninput = () => onPick(colorInput.value)),
      ownColor.append(colorInput),
      value && !swatches.includes(value) && ((ownColor.style.background = value), ownColor.setAttribute('aria-pressed', 'true')),
      swatchBox.append(ownColor),
      row.append(swatchBox),
      parent.append(row));
  }
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  // A random doll: any pose, face, eyes, mouth and top, any hair but the last option, no hat half the time, up to 2 extras,
  // and a second hair colour (15%) or eye colour (8%) now and then.
  byId('dollRandom').onclick = () => {
    (Object.assign(draft, {
      ...(dollModule.POSES
        ? {
            pose: pick(dollModule.POSES).id,
          }
        : {}),
      face: pick(FACES).id,
      hair2Color: Math.random() < 0.15 ? pick(PALETTE) : '',
      eye2Color: Math.random() < 0.08 ? pick(PALETTE) : '',
      skin: pick(SKINS),
      eyes: pick(EYES).id,
      eyeColor: pick(PALETTE),
      mouth: pick(MOUTHS).id,
      hair: pick(HAIR.slice(0, -1)).id,
      hairColor: pick(PALETTE),
      top: pick(TOPS).id,
      topColor: pick(PALETTE),
      top2Color: pick(PALETTE),
      hat: Math.random() < 0.5 ? 'none' : pick(HATS).id,
      hatColor: pick(PALETTE),
      hat2Color: pick(PALETTE),
      extras: [...EXTRAS]
        .sort(() => Math.random() - 0.5)
        .slice(0, Math.floor(Math.random() * 3))
        .map((extra) => ({
          id: extra.id,
          color: pick(PALETTE),
        })),
    }),
      (colorExtra = draft.extras.at(-1)?.id || null),
      render());
  };
  const close = () => {
    (cancelAnimationFrame(frameId), (editor.hidden = true), (closeCurrent = null));
  };
  ((byId('dollCancel').onclick = close),
    (byId('dollSave').onclick = () => {
      (close(), onSave(cleanDoll(draft)));
    }),
    (byId('dollRemove').hidden = !savedDoll),
    (byId('dollRemove').onclick = () => {
      (close(), onSave(null));
    }),
    (editor.onkeydown = (event) => {
      event.key === 'Escape' && close();
    }),
    (closeCurrent = close),
    (editor.hidden = false),
    render(),
    dollModule.paintDollStrip && (frameId = requestAnimationFrame(animateWalk)),
    byId('dollSave').focus());
}
/** Closes the doll editor if it is open. */
const closeDollEditor = () => closeCurrent?.();
export { closeDollEditor, dollFaceOn, dollUrl, openDollEditor };
