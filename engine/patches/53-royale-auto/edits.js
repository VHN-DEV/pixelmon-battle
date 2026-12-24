// Engine patch 53-royale-auto: on Auto your Pokémon plays a Battle Royale as a bot's does: back inside the ring, after the pickups, and
// after the others in the last circles. It stands aside while you steer (the seat's `manual`), so the page's Auto / Manual button works
// at any time. And the tint outside the ring covers a canvas of any shape: the page gives it the screen's (royale.js fitCanvas).
module.exports = [
  // The arena: the engine lets only the bots do so
  {
    find: 'if(a.rk.seats[x.fi]?.bot)for(let M of x.mons){let k=M.think;M.think=function(){let v=this.x,w=this.y,S=k.call(this);if(this.action||',
    replace:
      'if(a.rk.seats[x.fi]?.bot||x===a.royaleOrder?.[e.me])for(let M of x.mons){let k=M.think;M.think=function(){let v=this.x,w=this.y,S=k.call(this);if(a.rk.seats[x.fi]?.manual||this.action||',
  },
  // The island: createRoyale's autoMe does so, from the start of the match to its end. The way it was going is dropped while you steer, and
  // Auto plans a new one from where you left it
  {
    find: 'x=y.call(this);if(this.action||this.hidden||this.fainted||e.over)return x;',
    replace:
      'x=y.call(this);if(a.rk.seats[u.fi]?.manual)return this.rkGoal=null,x;if(this.action||this.hidden||this.fainted||e.over)return x;',
  },
  { find: 's.rect(-50,-50,2020,1180)', replace: 's.rect(-50,-50,F0.W+100,F0.H+100)' },
];
