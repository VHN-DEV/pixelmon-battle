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

// And these read the whole sheet, up to 13 million pixels, from the graphics card at a move's first picture, to look at one frame of it: they
// read that frame now. [what reads the sheet, what it goes over, the place of a pixel in the sheet, and in the frame]; `in the engine`: to1, F6s, R8s,
// eHs, ZFs, tnt and ros.
const HEAD =
  'u=Math.cos(%[s]),c=Math.sin(%[s])*.8,d=-1e9;for(let y=Math.max(0,l.y-13);y<Math.min(e.h,l.y+14);y++)for(let p=Math.max(0,l.x-13);p<Math.min(e.w,l.x+14);p++){let g=';
const ALL = 'i=[];for(let h=0;h<e.h;h++)for(let f=0;f<e.w;f++){let u=';
const FRAME = 'e.sheet,t*e.w,s*e.h,e.w,e.h';
const WHOLE_SHEETS = [
  [
    'S6s(n.sheet)',
    'n.sheet,o*n.w,l*n.h,n.w,n.h',
    ',g=p.data;for(let x=0;x<n.h;x++)for(let m=0;m<n.w;m++){let M=',
    '((l*n.h+x)*p.width+o*n.w+m)*4',
    '(x*p.width+m)*4',
  ],
  ['F6s(e.sheet)', FRAME, ',' + HEAD.replaceAll('%', 'k7e'), '((s*e.h+y)*f.width+t*e.w+p)*4', '(y*f.width+p)*4'],
  ['R8s(e.sheet)', FRAME, ',' + ALL, '((s*e.h+h)*r.width+t*e.w+f)*4', '(h*r.width+f)*4'],
  ['eHs(e.sheet)', FRAME, ',' + HEAD.replaceAll('%', 'GFe'), '((s*e.h+y)*f.width+t*e.w+p)*4', '(y*f.width+p)*4'],
  ['ZFs(e.sheet)', FRAME, ',' + ALL, '((s*e.h+h)*r.width+t*e.w+f)*4', '(h*r.width+f)*4'],
  [
    'tnt(e.sheet)',
    FRAME,
    ',p=y.data;for(let g=0;g<e.h;g++)for(let x=0;x<e.w;x++){let m=',
    '((s*e.h+g)*y.width+t*e.w+x)*4',
    '(g*y.width+x)*4',
  ],
  [
    'D4e.get(e.sheet);if(!r){let u=e.sheet.getContext?e.sheet:(()=>{let c=document.createElement("canvas");return c.width=e.sheet.width,c.height=e.sheet.height,' +
      'c.getContext("2d").drawImage(e.sheet,0,0),c})();r=u.getContext("2d").getImageData(0,0,u.width,u.height),D4e.set(e.sheet,r)}',
    FRAME,
    'let i=e.offs?.[s]?.[t]?.head,h=[];for(let u=0;u<e.h;u++)for(let c=0;c<e.w;c++){let d=',
    '((s*e.h+u)*r.width+t*e.w+c)*4',
    '(u*r.width+c)*4',
  ],
];

module.exports = [
  ...READERS.map((find) => ({ find, replace: find.replace('getContext("2d")', () => 'getContext("2d",{willReadFrequently:!0})') })),
  ...WHOLE_SHEETS.map(([read, frame, loop, inSheet, inFrame]) => ({
    find: read + loop + inSheet,
    replace: `pbReadPixels(${frame})${loop.startsWith('let') ? ';' : ''}${loop}${inFrame}`,
  })),
];
