// Engine patch 68-lively-hp-bar: pbHpBar (prelude.js) draws the HP bars of the top panels, the big one and the small ones of battles with
// more fighters, and the numbers go over all panels. The HP shown runs after the real HP at 0.12 a tick, it was 0.3: too quick to be seen.
module.exports = [
  {
    find:
      ',C=Math.max(0,Math.min(1,e.hpChip/e.maxHp)),E=p>.5?"#3fd06a":p>.2?"#f3c63a":"#f04a3a",D=N=>{a.beginPath(),a.roundRect(I,H,Math.max(0,R*N),L,L/2),a.fill()};' +
      'if(a.fillStyle=Uqa,D(1),a.fillStyle="#ff7a8a",D(C),a.fillStyle=E,D(p),a.fillStyle="rgba(255,255,255,.35)",a.fillRect(I+6,H+3,Math.max(0,R*p-12),4),t.teamMode&&l)',
    replace: ';if(pbHpBar(a,t,e,I,H,R,L),t.teamMode&&l)',
  },
  {
    find:
      ',N=Math.max(0,Math.min(1,d.hpChip/d.maxHp)),b=$=>{a.beginPath(),a.roundRect(C,D,Math.max(0,E*$),W,W/2),a.fill()};' +
      'a.fillStyle=Uqa,b(1),a.fillStyle="#ff7a8a",b(N),a.fillStyle=S>.5?"#3fd06a":S>.2?"#f3c63a":"#f04a3a",b(S),a.fillStyle="rgba(255,255,255,.35)",a.fillRect(C+5,D+2,Math.max(0,E*S-10),3)}',
    replace: ';pbHpBar(a,e,d,C,D,E,W)}',
  },
  { find: '!this.b.videoHud?Cwt.call(this,a,e):', replace: '!this.b.videoHud?(Cwt.call(this,a,e),pbHpDrawNumbers(a)):' },
  { find: 'Ewt(a,e),this.drawTimer(a)', replace: 'Ewt(a,e),pbHpDrawNumbers(a),this.drawTimer(a)' },
  { find: 's.hpShown=T(s.hpShown,s.hp,.3)', replace: 's.hpShown=T(s.hpShown,s.hp,.12)' },
  { find: 't.hpShown=T(t.hpShown,t.hp,.3)', replace: 't.hpShown=T(t.hpShown,t.hp,.12)' },
];
