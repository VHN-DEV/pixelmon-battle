// Engine patch 94-quick-readers: the engine finds a Pokémon's eyes, horns, flames and so on, for many moves, in the pixels of the frame that is
// shown. It drew each new frame on a canvas on the graphics card and read it back, for which the game waited 3 to 8 ms on a computer, longer
// on a phone, at every new frame of a move: it stuttered. On a canvas for reading it takes a twentieth of a ms. The pixels are the same.
//
// Each text below has the one `getContext("2d")` of one of those functions (its name in the engine beside it) and must occur exactly once in
// the engine as patches 01-93 leave it (engine/build.js).
const READERS = [
  'i.height=r;let h=i.getContext("2d");h.drawImage', // _O
  'N7e.set(a.sheet,l=new Map);let o=t+"|"+e+"|"+s,r=l.get(o);if(r)return r;let i=document.createElement("canvas");i.width=a.w,i.height=a.h;let h=i.getContext("2d")', // $7e
  'h.getContext("2d");f.drawImage(a.sheet', // r9e
  'cRe.set(a.sheet,l=new Map);let o=t+"|"+e+"|"+s,r=l.get(o);if(r)return r;let i=document.createElement("canvas");i.width=a.w,i.height=a.h;let h=i.getContext("2d")', // fRe
  '$Re.set(a.sheet,l=new Map);let o=t+"|"+e+"|"+s,r=l.get(o);if(r)return r;let i=document.createElement("canvas");i.width=a.w,i.height=a.h;let h=i.getContext("2d")', // CSs
  'l.getContext("2d");o.drawImage(a.sheet', // WIs
  'i.getContext("2d");h.drawImage(e.sheet,s*e.w,t*e.h,e.w,e.h,0,0,e.w,e.h);let f=h.getImageData(0,0,e.w,e.h).data,u=new', // vX
  'o=hVe.get(l);if(o)return{m:o,a:s,i:t,r:n};let r=new OffscreenCanvas(s.w,s.h),i=r.getContext("2d")', // FNs
  'o=kVe.get(l);if(o)return{m:o,a:s,i:t,r:n};let r=new OffscreenCanvas(s.w,s.h),i=r.getContext("2d")', // ubs
  'o=$Ze.get(l);if(o)return{m:o,a:s,i:t,r:n};let r=new OffscreenCanvas(s.w,s.h),i=r.getContext("2d")', // sYs
  'o=QZe.get(l);if(o)return{m:o,a:s,i:t,r:n};let r=new OffscreenCanvas(s.w,s.h),i=r.getContext("2d")', // xYs
  'i.getContext("2d");h.drawImage(t.sheet', // IYs
  'i.getContext("2d");h.drawImage(e.sheet,s*e.w,t*e.h,e.w,e.h,0,0,e.w,e.h);let f=h.getImageData(0,0,e.w,e.h).data;for', // fO5
  'a.h})).getContext("2d");h.drawImage(a.sheet', // Dst
  'r.getContext("2d");i.drawImage(e.sheet', // Qga
  'o.getContext("2d");r.drawImage(a.sheet', // QY5
  'o,r),h=i.getContext("2d");h.drawImage(a.sheet', // L$5
  'l,o),h=i.getContext("2d");h.drawImage', // JRa
];

module.exports = READERS.map((find) => ({ find, replace: find.replace('getContext("2d")', () => 'getContext("2d",{willReadFrequently:!0})') }));
