// Floor plan of the steel (mirror) chamber, one string per row of tiles (top row first). mirrorchamber.js reads the tiles; lroom.js opens
// the chamber with it.
const ROWS = [
    '#A###a#########',
    '#        #    #',
    '#2 6 2        #',
    '#      #      #',
    '#    # ##7    d',
    '##         30 #',
    '##  #  #    2 B',
    '#   # # # #   #',
    '#    ##       #',
    '# #  ### 5  1 #',
    '#          2  b',
    '#3  # @  #  # #',
    '###c###E#######',
  ],
  // a second layer of the same size: the group letter of each tile, "." for none (read by mirrorchamber.js)
  GROUPS = [
    '...............',
    '...............',
    '.r.g.g.........',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '...............',
    '.r.............',
    '...............',
  ];
export { GROUPS, ROWS };
