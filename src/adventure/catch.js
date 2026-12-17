// Catching a wild Pokémon in an adventure battle (docs/ADVENTURE.md "Catching"), as close to the main games as a real-time
// battle allows: the battle pauses, the ball flies, the Pokémon is drawn in, the ball drops and shakes up to three times, then
// "Gotcha!" or it breaks free and the battle goes on. The server rolls it (server/adventure.mjs advCatch, the games' formula
// in web/adventure/data.js). Draw-only over the battle: its own canvas on top of the battle's, the only touch on the battle is
// the wild Pokémon's alpha while it is in the ball (put back after; nothing it decides reads alpha).

import { catchSound, playSfx, areaJingle } from '/audio.js';

const BALL_COL = {
  pokeball: ['#e8341c', '#f4f4f6'],
  greatball: ['#3a6ae8', '#f4f4f6', '#e8341c'],
  ultraball: ['#2a2a33', '#f4f4f6', '#f3c63a'],
  masterball: ['#8a3ad0', '#f4f4f6', '#f05aa0'],
  premierball: ['#f4f4f6', '#f4f4f6', '#e8341c'],
  netball: ['#2fb8c8', '#f4f4f6'],
  diveball: ['#3a8ae8', '#f4f4f6', '#9ad0ff'],
  duskball: ['#2a3a2a', '#f4f4f6', '#f08030'],
  quickball: ['#4a9ae8', '#f3c63a'],
  timerball: ['#f4f4f6', '#f4f4f6', '#e8341c'],
  repeatball: ['#f3c63a', '#e8341c'],
};

function drawBall(g, x, y, r, rot, id, open = 0) {
  const [top, bottom, band] = BALL_COL[id] || BALL_COL.pokeball;
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.beginPath();
  g.arc(r * 0.12, r * 0.12, r, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = bottom;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI);
  g.fill();
  g.save();
  g.translate(0, -open * r * 0.8);
  g.rotate(-open * 0.6);
  g.fillStyle = top;
  g.beginPath();
  g.arc(0, 0, r, Math.PI, 0);
  g.fill();
  if (band) {
    g.fillStyle = band;
    g.fillRect(-r * 0.75, -r * 0.62, r * 0.4, r * 0.3);
    g.fillRect(r * 0.35, -r * 0.62, r * 0.4, r * 0.3);
  }
  g.restore();
  g.lineWidth = r * 0.14;
  g.strokeStyle = '#15151b';
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(-r, 0);
  g.lineTo(r, 0);
  g.stroke();
  g.fillStyle = '#15151b';
  g.beginPath();
  g.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f4f4f6';
  g.beginPath();
  g.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

// throwBall({ canvas: the battle canvas, b: the battle, foe: the wild fighter, W: the drawn picture's width (1920), ball: item id,
//   name: the Pokémon's name, ask: () => Promise<{ shakes, caught }> }) -> Promise<{ shakes, caught }>
export function throwBall({ canvas, b, foe, W = 1920, ball = 'pokeball', name = 'It', ask, redraw = () => {}, side = 0 }) {
  const rect = canvas.getBoundingClientRect(),
    k = rect.width / W;
  const ov = document.createElement('canvas'),
    dpr = Math.min(2, devicePixelRatio || 1);
  ov.width = Math.round(rect.width * dpr);
  ov.height = Math.round(rect.height * dpr);
  Object.assign(ov.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    zIndex: 2000,
    pointerEvents: 'none',
  });
  document.body.append(ov);
  const g = ov.getContext('2d');
  g.scale(dpr, dpr);
  const z = b.viewCam?.().z || b.cam.z || 4,
    p = b.toScreen(foe.x, foe.y - (foe.z || 0)),
    tx = p.x * k,
    ty = (p.y - (foe.bodyH || 30) * 0.5 * z) * k,
    gy = p.y * k;
  // thrown by the player's own trainer standing in the arena (Sondre 2026-11-30: "should be thrown by the actual trainer"), from
  // the hand at about chest height; the corner of the screen if the trainer can't be found
  const me = (b.teams || []).find((t) => (t.side ?? 0) === side && t.tr),
    hp = me ? b.toScreen(me.tr.x, me.tr.y - 22) : null;
  const sx = hp ? hp.x * k : rect.width * 0.12,
    sy = hp ? hp.y * k : rect.height * 0.92,
    R = Math.max(10, 13 * z * k),
    keepA = foe.alpha ?? 1;
  const arc = Math.min(rect.height * 0.35, Math.max(rect.height * 0.12, Math.hypot(tx - sx, ty - sy) * 0.45));
  let t = 0,
    phase = 'fly',
    result = null,
    asked = false,
    shake = 0,
    done = null,
    spark = [];
  const text = (s, y) => {
    g.font = `900 ${Math.round(46 * k * 1.6)}px Nunito, sans-serif`;
    g.textAlign = 'center';
    g.lineWidth = 8;
    g.strokeStyle = '#0b0a15';
    g.strokeText(s, rect.width / 2, y);
    g.fillStyle = '#fff';
    g.fillText(s, rect.width / 2, y);
  };
  return new Promise((resolve) => {
    done = resolve;
    const step = () => {
      t++;
      g.clearRect(0, 0, rect.width, rect.height);
      if (phase === 'fly') {
        // an arc to the Pokémon, spinning
        if (t === 1)
          try {
            playSfx('e18_whoosh', 0.5);
          } catch {}
        const u = Math.min(1, t / 34),
          x = sx + (tx - sx) * u,
          y = sy + (ty - sy) * u - Math.sin(u * Math.PI) * arc;
        drawBall(g, x, y, R, t * 0.5, ball);
        if (u >= 1) {
          phase = 'draw';
          t = 0;
        }
      } else if (phase === 'draw') {
        // it opens, a flash pulls the Pokémon in
        const u = Math.min(1, t / 22);
        drawBall(g, tx, ty, R, 0, ball, Math.sin(u * Math.PI) * 0.9);
        g.fillStyle = `rgba(255,255,255,${0.8 * Math.sin(u * Math.PI)})`;
        g.beginPath();
        g.arc(tx, ty, R * 4 * u, 0, Math.PI * 2);
        g.fill();
        if (t === 11) {
          foe.alpha = 0;
          redraw();
        }
        if (u >= 1) {
          phase = 'drop';
          t = 0;
        }
      } else if (phase === 'drop') {
        // it falls to the ground and bounces
        const u = Math.min(1, t / 20),
          y = ty + (gy - R - ty) * (u * u) - (u > 0.8 ? Math.sin(((u - 0.8) / 0.2) * Math.PI) * R * 0.6 : 0);
        drawBall(g, tx, y, R, 0, ball);
        if (u >= 1) {
          phase = 'wait';
          t = 0;
        }
      } else if (phase === 'wait') {
        // the server's roll
        drawBall(g, tx, gy - R, R, 0, ball);
        if (!asked) {
          asked = true;
          Promise.resolve(ask())
            .then((r) => {
              result = r || { shakes: 0, caught: false };
            })
            .catch(() => {
              result = { shakes: 0, caught: false };
            });
        }
        if (result && t > 20) {
          phase = 'shake';
          t = 0;
        }
      } else if (phase === 'shake') {
        // up to three wobbles, a pause between
        const n = result.shakes,
          u = (t % 46) / 46,
          rot = u < 0.6 ? Math.sin((u / 0.6) * Math.PI * 2) * 0.45 : 0;
        drawBall(g, tx + rot * R * 0.4, gy - R, R, rot, ball);
        if (t % 46 === 1 && n > 0)
          try {
            catchSound('wobble');
          } catch {}
        if (t % 46 === 45) {
          shake++;
          if (shake >= n) {
            phase = result.caught ? 'caught' : 'free';
            t = 0;
          }
        }
        if (n === 0) {
          phase = 'free';
          t = 0;
        }
      } else if (phase === 'caught') {
        // the click, stars, "Gotcha!"
        drawBall(g, tx, gy - R, R, 0, ball);
        if (t === 1) {
          try {
            catchSound('lock');
          } catch {}
          setTimeout(() => {
            try {
              areaJingle('catch');
            } catch {}
          }, 450);
        } // (the click as it seals, then the catch tune: it never played, the map's call was commented out)
        if (t === 1) for (let i = 0; i < 9; i++) spark.push({ a: -Math.PI / 2 + (i - 4) * 0.32, v: 3 + (i % 3) });
        for (const s of spark) {
          const d = s.v * Math.min(t, 30);
          g.fillStyle = '#ffe680';
          g.save();
          g.translate(tx + Math.cos(s.a) * d, gy - R + Math.sin(s.a) * d);
          g.rotate(t * 0.2);
          g.fillRect(-4, -4, 8, 8);
          g.restore();
        }
        text('Gotcha!', rect.height * 0.3);
        g.font = `800 ${Math.round(26 * k * 1.6)}px Nunito, sans-serif`;
        g.fillStyle = '#fff';
        g.fillText(`${name} was caught!`, rect.width / 2, rect.height * 0.3 + 46 * k * 1.4);
        if (t > 110) finish();
      } else if (phase === 'free') {
        // it bursts out
        const u = Math.min(1, t / 18);
        if (t === 2) {
          foe.alpha = keepA;
          redraw();
        }
        drawBall(g, tx, gy - R - u * R, R, 0, ball, u);
        g.fillStyle = `rgba(255,255,255,${0.7 * (1 - u)})`;
        g.beginPath();
        g.arc(tx, ty, R * 3, 0, Math.PI * 2);
        g.fill();
        text(
          ['Oh no! It broke free!', 'Aww! It appeared to be caught!', 'Aargh! Almost had it!', 'Gah! It was so close, too!'][
            Math.min(3, result.shakes)
          ],
          rect.height * 0.3,
        );
        if (t > 70) finish();
      }
      if (phase) requestAnimationFrame(step);
    };
    const finish = () => {
      phase = null;
      if (!result.caught) {
        foe.alpha = keepA;
        redraw();
      }
      ov.remove();
      done(result);
    };
    requestAnimationFrame(step);
  });
}

// A shiny wild Pokémon's sparkle as it comes in (the main games' star burst), drawn over the battle on its own canvas.
export function shinySparkle({ canvas, b, foe, W = 1920 }) {
  const rect = canvas.getBoundingClientRect(),
    k = rect.width / W,
    dpr = Math.min(2, devicePixelRatio || 1);
  const ov = document.createElement('canvas');
  ov.width = Math.round(rect.width * dpr);
  ov.height = Math.round(rect.height * dpr);
  Object.assign(ov.style, {
    position: 'fixed',
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    zIndex: 1990,
    pointerEvents: 'none',
  });
  document.body.append(ov);
  const g = ov.getContext('2d');
  g.scale(dpr, dpr);
  const z = b.viewCam?.().z || b.cam?.z || 4;
  const star = (x, y, r, a, col) => {
    g.save();
    g.translate(x, y);
    g.globalAlpha = a;
    g.fillStyle = col;
    g.shadowColor = '#ffe680';
    g.shadowBlur = r * 0.8;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const rr = i % 2 ? r * 0.28 : r,
        an = (i * Math.PI) / 4;
      g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
    }
    g.closePath();
    g.fill();
    g.restore();
  };
  let t = 0;
  return new Promise((res) => {
    const step = () => {
      t++;
      g.clearRect(0, 0, rect.width, rect.height);
      const p = b.toScreen(foe.x, foe.y - (foe.z || 0)),
        cx = p.x * k,
        cy = (p.y - (foe.bodyH || 30) * 0.55 * z) * k,
        R = Math.max((foe.bodyH || 30) * z * k, 150 * k);
      for (const wave of [0, 22]) {
        const u = (t - wave) / 50;
        if (u <= 0 || u >= 1) continue;
        for (let i = 0; i < 8; i++) {
          const an = (i * Math.PI) / 4 + wave + u * 1.2,
            d = R * (0.25 + u * 0.9);
          star(cx + Math.cos(an) * d, cy + Math.sin(an) * d * 0.8, R * 0.24 * (1 - u * 0.5), 1 - u, i % 2 ? '#fff6b0' : '#ffffff');
        }
      }
      if (t < 30) star(cx, cy, R * 0.5 * Math.sin((t / 30) * Math.PI), 0.85, '#ffffff');
      if (t < 80) requestAnimationFrame(step);
      else {
        ov.remove();
        res();
      }
    };
    requestAnimationFrame(step);
  });
}
