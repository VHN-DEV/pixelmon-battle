// Engine patch 13-collab-portraits: the faces (portrait expressions) ranked species gained when SpriteCollab's portraits were
// fetched into public/assets/portraits (2026-12-16). The engine loads only the faces its roster lists for a dex (its table IE0,
// built from the roster), so pbAddCollabFaces adds these to that table right after the engine builds it (edits.js). The engine's
// own species that no roster file lists (Kyogre, Groudon, Dialga, Reshiram, ...) have no entry there at all and so showed only
// their Normal face; they get one here. Gigantamax forms have a Normal portrait only: their Pain and Determined faces are their
// base form's (pbGmaxFace, edits.js), and their Normal face is their portrait, not the engine's crop of their sprite.
// dex code -> faces to add (their files, <dex>_<Face>.png, are in public/assets/portraits)
var PB_COLLAB_FACES = {
  '0015': ['Determined', 'Pain'], // Beedrill
  '0024': ['Determined', 'Pain'], // Arbok
  '0028': ['Determined', 'Pain'], // Sandslash
  '0038': ['Determined', 'Pain'], // Ninetales
  '0049': ['Determined', 'Pain'], // Venomoth
  '0062': ['Determined', 'Pain'], // Poliwrath
  '0068': ['Determined', 'Pain'], // Machamp (its Alternate set, PB_FACE_SET)
  '0080': ['Determined'], // Slowbro
  '0082': ['Pain'], // Magneton
  '0095': ['Pain'], // Onix
  '0097': ['Determined', 'Pain'], // Hypno
  '0101': ['Determined', 'Pain'], // Electrode
  '0106': ['Determined', 'Pain'], // Hitmonlee
  '0130': ['Determined', 'Pain'], // Gyarados
  '0141': ['Determined', 'Pain'], // Kabutops
  '0151': ['Determined', 'Pain'], // Mew
  '0153': ['Determined', 'Pain'], // Bayleef
  '0164': ['Determined', 'Pain'], // Noctowl
  '0168': ['Pain'], // Ariados
  '0171': ['Determined', 'Pain'], // Lanturn
  '0178': ['Determined', 'Pain'], // Xatu
  '0195': ['Determined', 'Pain'], // Quagsire
  '0202': ['Determined', 'Pain'], // Wobbuffet
  '0219': ['Determined', 'Pain'], // Magcargo
  '0233': ['Determined', 'Pain'], // Porygon2
  '0275': ['Determined', 'Pain'], // Shiftry
  '0286': ['Determined', 'Pain'], // Breloom
  '0292': ['Determined', 'Pain'], // Shedinja
  '0302': ['Determined', 'Pain'], // Sableye
  '0303': ['Determined', 'Pain'], // Mawile
  '0308': ['Determined', 'Pain'], // Medicham
  '0330': ['Determined', 'Pain'], // Flygon
  '0340': ['Determined', 'Pain'], // Whiscash
  '0354': ['Determined', 'Pain'], // Banette
  '0356': ['Determined', 'Pain'], // Dusclops
  '0359': ['Determined', 'Pain'], // Absol
  '0362': ['Determined', 'Pain'], // Glalie
  '0382': ['Determined', 'Pain'], // Kyogre
  '0383': ['Determined', 'Pain'], // Groudon
  '0384': ['Determined', 'Pain'], // Rayquaza
  '0388': ['Determined', 'Pain'], // Grotle
  '0413': ['Determined', 'Pain'], // Wormadam
  '0418': ['Determined', 'Pain'], // Buizel
  '0423': ['Determined', 'Pain'], // Gastrodon
  '0426': ['Determined', 'Pain'], // Drifblim
  '0429': ['Determined', 'Pain'], // Mismagius
  '0432': ['Determined', 'Pain'], // Purugly
  '0435': ['Determined', 'Pain'], // Skuntank
  '0443': ['Determined', 'Pain'], // Gible
  '0450': ['Determined', 'Pain'], // Hippowdon
  '0455': ['Determined', 'Pain'], // Carnivine
  '0460': ['Determined', 'Pain'], // Abomasnow
  '0469': ['Determined', 'Pain'], // Yanmega
  '0476': ['Pain'], // Probopass
  '0477': ['Determined', 'Pain'], // Dusknoir
  '0483': ['Determined', 'Pain'], // Dialga
  '0484': ['Determined', 'Pain'], // Palkia
  '0487': ['Determined', 'Pain'], // Giratina
  '0493': ['Determined', 'Pain'], // Arceus
  '0497': ['Determined', 'Pain'], // Serperior
  '0503': ['Determined', 'Pain'], // Samurott
  '0528': ['Determined', 'Pain'], // Swoobat
  '0531': ['Determined', 'Pain'], // Audino
  '0549': ['Determined', 'Pain'], // Lilligant
  '0581': ['Determined', 'Pain'], // Swanna
  '0587': ['Determined', 'Pain'], // Emolga
  '0589': ['Determined', 'Pain'], // Escavalier
  '0609': ['Determined', 'Pain'], // Chandelure
  '0612': ['Determined', 'Pain'], // Haxorus
  '0617': ['Determined', 'Pain'], // Accelgor
  '0637': ['Determined', 'Pain'], // Volcarona
  '0643': ['Determined', 'Pain'], // Reshiram
  '0644': ['Determined', 'Pain'], // Zekrom
  '0655': ['Determined', 'Pain'], // Delphox
  '0666': ['Determined', 'Pain'], // Vivillon
  '0673': ['Determined', 'Pain'], // Gogoat
  '0675': ['Determined', 'Pain'], // Pangoro
  '0689': ['Determined', 'Pain'], // Barbaracle
  '0695': ['Determined', 'Pain'], // Heliolisk
  '0721': ['Determined', 'Pain'], // Volcanion
  '0746': ['Determined', 'Pain'], // Wishiwashi
  '0768': ['Determined', 'Pain'], // Golisopod
  '0773': ['Determined', 'Pain'], // Silvally
  '0794': ['Pain'], // Buzzwole
  '0795': ['Determined', 'Pain'], // Pheromosa
  '0805': ['Determined', 'Pain'], // Stakataka
  '0865': ['Determined', 'Pain'], // Sirfetch’d
  '0885': ['Determined', 'Pain'], // Dreepy
  '0900': ['Determined', 'Pain'], // Kleavor
  '0908': ['Determined', 'Pain'], // Meowscarada
  '0918': ['Determined', 'Pain'], // Spidops
  '0937': ['Determined', 'Pain'], // Ceruledge
  '0959': ['Determined', 'Pain'], // Tinkaton
  '0968': ['Determined', 'Pain'], // Orthworm
  '0970': ['Determined', 'Pain'], // Glimmora
  '0983': ['Determined', 'Pain'], // Kingambit
};

/**
 * Adds PB_COLLAB_FACES to the engine's faces table, keeping the faces already listed there; a dex the table lacks (the engine
 * then loaded its Normal portrait only) starts from Normal.
 * @param {Record<string, string[]>} facesByDex the engine's table (IE0): dex code -> the faces whose portraits it loads
 */
function pbAddCollabFaces(facesByDex) {
  for (const [dex, faces] of Object.entries(PB_COLLAB_FACES))
    facesByDex[dex] = [...new Set([...(facesByDex[dex] || ['Normal']), ...faces])];
}

/** Species whose HUD portraits are another of SpriteCollab's sets, for the expressions only that set has: dex -> the set's file
 *  prefix in public/assets/portraits. Machamp's own set is its Normal face alone; its Alternate set (0068/0002) has them all,
 *  and the whole set is used so its faces are one artist's. Portraits only (patch 03's PB_DEX_DIR also moves sprites). */
var PB_FACE_SET = { '0068': '0068-0002' };

/** A Gigantamax form's dex ("0012g", and patch 79's) gives its base form's ("0012"); any other dex, null. */
const pbGmaxBase = (dex) => (/^\d{4}g$/.test(dex) ? dex.slice(0, 4) : pbGxBase(dex));

/** The faces whose portraits the engine loads for a dex: those its table lists, and for a Gigantamax form the HUD's Pain and
 *  Determined too (it has a Normal portrait only; pbGmaxFace lends it its base form's). */
const pbFacesToLoad = (dex, facesByDex) =>
  pbGmaxBase(dex) ? [...new Set([...(facesByDex[dex] || ['Normal']), 'Pain', 'Determined'])] : facesByDex[dex] || ['Normal'];

/** A face a dex has no portrait of: for a Gigantamax form its base form's (G-Max Butterfree in pain shows Butterfree's face in
 *  pain, rather than never changing; G-Max Gengar, with no portrait of its own, Gengar's Normal face); otherwise none. `load` is
 *  the engine's portrait loader (null for a missing file). */
const pbGmaxFace = (dex, face, load) => {
  const base = pbGmaxBase(dex);
  return base ? load(`assets/portraits/${PB_FACE_SET[base] || base}_${face}.png`) : null;
};
