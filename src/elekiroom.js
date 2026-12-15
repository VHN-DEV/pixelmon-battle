// Floor plan of the electric chamber, one string per row of tiles (top row first). elekichamber.js reads the tiles; lroom.js opens
// the chamber with it.
const ROWS = [
    '#######E#######',
    '# k  ##  #   ##',
    '###d a#e #    #',
    '#  cb#  lj    #',
    '#  #m  i## ## #',
    '## #  #    ####',
    '#   ##  #g# ###',
    '# #     ### ###',
    '# # # # #   ###',
    '#    hn      ##',
    '#####f ##    ##',
    '#####  @##  ###',
    '###############',
  ],
  // the wiring between the room's letters: elekichamber.js reads each "a=b" and "a>b" link
  WIRES = ['c=m', 'm=l', 'j>b', 'm>i', 'c>d', 'd>e', 'e>a', 'l>j', 'l>i', 'h>n'];
export { ROWS, WIRES };
