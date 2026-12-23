// node docs/smash/tools/xep-tu-the.js <folder in public/baked2, e.g. 0249s or shiny/0249s> <out.png> <Pose,Pose,...> [rows=2,3]
// The given rows (0 Down, 1 DownRight, 2 Right ... 7 DownLeft) of baked pose sheets, stacked on a green field, to check cut and colours.
const ROOT=require('node:path').resolve(__dirname,'../../..');
const {readPng,writePng}=require('../../../tools/sprites/png');
const [,,dir,out,names,rows='2,3']=process.argv;const T={...require('../../../public/assets/sprites/anims.json'),...require('../../../public/adventure/anims.json')};
const strips=[];for(const n of names.split(',')){const s=readPng(ROOT+'/public/baked2/'+dir+'/'+n+'.png');const a=T[dir.replace('shiny/','')].anims[n];for(const r of rows.split(',').map(Number))strips.push({s,y:r*a.h,h:a.h,w:a.w*a.durations.length});}
const W=Math.max(...strips.map(s=>s.w)),H=strips.reduce((t,s)=>t+s.h+2,0);const img={width:W,height:H,data:new Uint8Array(W*H*4)};for(let i=0;i<W*H;i++)img.data.set([104,140,96,255],i*4);
let Y=0;for(const t of strips){for(let y=0;y<t.h;y++)for(let x=0;x<t.w;x++){const o=((t.y+y)*t.s.width+x)*4;if(t.s.data[o+3])img.data.set(t.s.data.subarray(o,o+4),((Y+y)*W+x)*4)}Y+=t.h+2}
writePng(out,img);console.log(W,H);
