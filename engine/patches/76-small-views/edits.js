// Engine patch 76-small-views: what takes a piece of the screen and puts it back bent (the shimmer of heat, the rings of a shock, lenses)
// lands where it was taken from in a small view too.
//
// These effects count in the canvas's own pixels, so they first undo its transform: setTransform(1, 0, 0, 1, 0, 0). In a view drawn at less
// than full size (the move previews, Battle Royale on a phone) makeView multiplies those numbers by the view's scale, and the piece landed
// nearer the corner and smaller: a second, cut-off picture of the fire. It leaves a matrix as it is, so they give it one.
const PIXELS = 'setTransform(new DOMMatrix())';
const inPixels = (find) => ({ find, replace: find.replace('setTransform(1,0,0,1,0,0)', PIXELS) });

module.exports = [
  // the shimmer of heat
  inPixels('S.drawImage(h,p,g,k,v,0,0,k,v),a.save(),a.setTransform(1,0,0,1,0,0);'),
  // the ring of a shock, and the flash inside it
  inPixels('i.setTransform(1,0,0,1,0,0);try{i.beginPath(),i.arc(u,c,g,0,q)'),
  inPixels('i.setTransform(1,0,0,1,0,0);try{i.beginPath(),i.arc(u,c,70*r*d,0,q)'),
  // lenses of single moves: Earthquake, Lava Plume, Earth Power, Shadow Force, Spacial Rend
  inPixels('if(r<4)return;a.save(),a.setTransform(1,0,0,1,0,0),a.beginPath(),a.arc(o.x'),
  inPixels('a.setTransform(1,0,0,1,0,0),a.globalAlpha=.9,a.drawImage(c,0,0,c.width'),
  inPixels('a.setTransform(1,0,0,1,0,0),a.imageSmoothingEnabled=!1;for(let p=0;p<d;p+=y){let g=p/d'),
  inPixels('a.setTransform(1,0,0,1,0,0),a.beginPath(),a.moveTo(f-c*g'),
  inPixels('a.setTransform(1,0,0,1,0,0),a.globalAlpha=L1(l)*S'),
];
