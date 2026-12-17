// Fighting moves' gathering orbs (patch 18-charge-growth, see edits.js): Aura Sphere and Focus Blast.
module.exports = [
  {
    // Aura Sphere (Lucario, lucario:Aura Sphere): the sphere reached half its size in its first 8 ticks, then grew on slowly; it
    // now grows evenly from a dot to the same full size (2.3 times its base) on the charge's last tick.
    find: '(1+1.3*f)*Math.min(1,p/8)',
    replace: '2.3*Math.min(1,(p+1)/o)',
  },
  {
    // Aura Sphere (Blastoise, blastoiseB:Aura Sphere): the sphere eased out over its 40-tick charge; now evenly.
    find: 'h.r=r1(M)*r*.85',
    replace: 'h.r=(m+1)/40*r*.85',
  },
  {
    // Aura Sphere (Armarouge, armarouge:Aura Sphere): from radius 1 to 11.5 evenly, where it started at 4.5 and eased out.
    find: 'r.r=(4.5+7*U(x))*l',
    replace: 'r.r=(1+10.5*x)*l',
  },
  {
    // Focus Blast (Alakazam, alakazam:Focus Blast): the ball between its spoons eased out over the 44-tick charge; now evenly.
    find: 'o.y=m.y,o.r=r1(x)*8',
    replace: 'o.y=m.y,o.r=8*(g+1)/44',
  },
  {
    // Focus Blast (Typhlosion, typhlosionD:Focus Blast): from radius 1 to 9 evenly, where it started at 1.5 and eased out.
    find: 'o.r=1.5+7.5*r1(I)',
    replace: 'o.r=1+8*I',
  },
  {
    // Focus Blast (Ursaring, ursaring:Focus Blast): the ball from radius 1 to 9 evenly, where it started at 2 and eased out ...
    find: 'o.r=(2+7*U(R))*t*(1+.05*Math.sin(I*.9))',
    replace: 'o.r=(1+8*R)*t*(1+.05*Math.sin(I*.9))',
  },
  {
    // ... and its ring with it.
    find: 'o.ringK=1.3*U(R)',
    replace: 'o.ringK=1.3*R',
  },
  {
    // Focus Blast (Sceptile, sceptileM8:Focus Blast): the ball appeared at radius 17, larger than when gathered, and shrank to 10.5;
    // it now grows from a dot to 10.5, its bands with it.
    find: 'o.k=u0(g),o.draw=Math.min(1,g*2),o.r=T(17,10.5,U(g))*n',
    replace: 'o.k=g,o.draw=Math.min(1,g*2),o.r=10.5*g*n',
  },
  {
    // Focus Blast (Accelgor, accelgorJJ:Focus Blast): from radius 1 to 7 evenly, where it started at 1.6 and eased out.
    find: 'o.r=(1.6+5.4*U(w))*n',
    replace: 'o.r=(1+6*w)*n',
  },
  {
    // Focus Blast (Zoroark, zoroark:Focus Blast; Druddigon, druddigonI:Focus Blast): it jumped to radius 3 in 6 ticks, then grew
    // to 13; now from a dot to 13 evenly.
    find: 'l.r=(3+10*w)*Math.min(1,v/6)',
    replace: 'l.r=13*(v+1)/h',
  },
  {
    // Focus Blast (Bisharp, bisharpA:Focus Blast): the same.
    find: 'u.r=(3+10*R)*Math.min(1,I/6)',
    replace: 'u.r=13*(I+1)/g',
  },
  {
    // Focus Blast (Politoed, politoedMM:Focus Blast): the orb eased out over the 44-tick charge; now evenly, to the same size.
    find: 'o.r=U(x)*6.5*n',
    replace: 'o.r=(g+1)/44*6.5*n',
  },
];
