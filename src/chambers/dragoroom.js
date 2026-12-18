// Floor plan of the dragon chamber, one string per row of tiles (top row first). dragochamber.js reads the tiles; lroom.js opens
// the chamber with it. RETRY is the smaller room lroom.js opens instead when the player tries again.
const ROWS = [
    '#######E#######',
    '#  #  q  ######',
    '#q *# #*# ## ##',
    '#   f *   #  ##',
    '#     # p     #',
    '############g##',
    '# # #  * # #  #',
    '# # #    #*   #',
    '#  *#   #   # #',
    '# #    @ p #  #',
    '# f   #1# # * #',
    '#     #2 ##   #',
    '###############',
  ],
  // tile kinds the team may pass with the right Pokémon type: kind → FNV-1a hashes of the type names, so the answer is not
  // written in the code (dragorules.js passKinds)
  KEYS = {
    f: [3442736254],
  },
  RETRY = ['#######', '###E###', '###f###', '#     #', '#  @  #', '#  1  #', '#  2  #', '#######'];
export { KEYS, RETRY, ROWS };
