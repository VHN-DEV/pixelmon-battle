// Engine patch 72-battle-header: the panels, the teams and the clock at the top of a ranked battle are drawn by prelude.js. The engine's
// own (Cwt, one on one, and Ewt, battles with more fighters) are not called any more.
module.exports = [
  { find: '!this.b.videoHud?Cwt.call(this,a,e):', replace: '!this.b.videoHud?pbDrawHeaderSide(a,this.b,e):' },
  { find: 'Ewt(a,e),this.drawTimer(a)', replace: 'pbDrawHeaderTeams(a,e),this.drawTimer(a)' },
  { find: 'drawTimer(e){let s=this.b,', replace: 'drawTimer(e){if(pbDrawHeaderClock(e,this.b))return;let s=this.b,' },
  // Regigigas' SLOW START count goes under the panels and the teams, wherever they end
  { find: '(Mr5+l*(SJ+mr5))*(!F0.landscape&&l>2?.66:1)+36', replace: 'pbHeadFoot(l)+60+(F0.landscape?0:36*(l-1))' },
];
