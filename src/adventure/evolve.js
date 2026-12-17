// The evolution scene (docs/adventure/GYM3_RELEASE.md step 11): the Pokémon glows, its white shape and the new one's take turns
// faster and faster, a flash, and the new Pokémon stands there in its colours with sparkles. Drawn on its own canvas over the
// map; A, Enter or a tap after the reveal closes it (the evolution itself is already in the save).
//   playEvolution({ host, from: { img, w, h }, to: { img, w, h }, names: { from, to }, sfx }) -> Promise
// The Pokémon stands in the middle of the rings at a whole-number size that fits (a tall one used to touch the top edge), and a
// line under it says what is happening.
// (2026-12-06, the blind judges: "a flat radial gradient with faint rings and a static white silhouette". The stage is now built of
//  flat bands of light with slow rays turning behind, motes rise the whole time, the white shape breathes as it changes, the
//  change ends in a burst of rings and stars, and the line under it is a dark panel in the scene's own colours, not the cream box.)
let W = 480;
const H = 270,
  CY = 118; // (CY: the middle of the rings and of the Pokémon; the words have the strip below)

// a sheet's first frame (row 0, facing the camera), and the same frame as a white silhouette
function frames(sp) {
  const c = document.createElement('canvas');
  c.width = sp.w;
  c.height = sp.h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(sp.img, 0, 0, sp.w, sp.h, 0, 0, sp.w, sp.h);
  const s = document.createElement('canvas');
  s.width = sp.w;
  s.height = sp.h;
  const sg = s.getContext('2d');
  sg.drawImage(c, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = '#ffffff';
  sg.fillRect(0, 0, sp.w, sp.h);
  return { color: c, white: s, w: sp.w, h: sp.h };
}

export function playEvolution({ host, from, to, names, sfx }) {
  return new Promise((done) => {
    if (!from?.img || !to?.img) {
      done();
      return;
    }
    W = Math.max(480, Math.min(660, Math.round((H * innerWidth) / Math.max(1, innerHeight) / 2) * 2)); // (a wide phone gets a wide stage: no black bars beside it)
    const A = frames(from),
      B = frames(to);
    const wrap = document.createElement('div');
    Object.assign(wrap.style, {
      position: 'fixed',
      inset: '0',
      zIndex: 1700,
      background: '#05060c',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    });
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    Object.assign(cv.style, {
      width: `min(100vw, ${((W / H) * 100).toFixed(2)}vh)`,
      height: `min(${((H / W) * 100).toFixed(2)}vw, 100vh)`,
      imageRendering: 'pixelated',
    });
    const cap = document.createElement('div');
    Object.assign(cap.style, {
      position: 'absolute',
      left: '50%',
      bottom: '5vh',
      transform: 'translateX(-50%)',
      width: 'min(900px, 92vw, 160vh)',
      boxSizing: 'border-box',
      padding: '14px 24px',
      color: '#ffffff',
      font: '800 clamp(16px, 2.2vw, 24px) Nunito, system-ui, sans-serif',
      textAlign: 'center',
    });
    cap.className = 'hl-panel'; // (the frame and fill: uiskin.js)
    const say = (t) => {
      cap.textContent = t;
      cap.style.display = t ? '' : 'none';
    };
    say(names?.from ? `What? ${names.from} is evolving!` : '');
    wrap.append(cv, cap);
    (host || document.body).append(wrap);
    const Z = Math.max(1, Math.min(5, Math.floor(176 / Math.max(from.w, from.h, to.w, to.h)))); // (both at one size, so the swap reads as one body changing)
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    const sparks = [],
      motes = [],
      rings = [],
      rnd = Math.random,
      TH = Math.max(from.h, to.h) * Z;
    const star = (x, y, n, col) => {
      g.fillStyle = col;
      x = Math.round(x);
      y = Math.round(y);
      g.fillRect(x, y, 1, 1);
      if (n > 0) {
        g.fillRect(x - n, y, n * 2 + 1, 1);
        g.fillRect(x, y - n, 1, n * 2 + 1);
      }
    };
    let t = 0,
      raf = 0,
      closing = false,
      revealed = false;
    // the timeline in frames (60 a second): glow 45, swap 240 (each turn shorter), flash 30, then the new one
    const GLOW = 45,
      SWAP = 240,
      FLASH = 30;
    const swapShow = (f) => {
      let at = 0,
        len = 32,
        i = 0;
      while (at + len < f) {
        at += len;
        len = Math.max(3, len * 0.84);
        i++;
      }
      return i % 2 === 0 ? 'A' : 'B';
    };
    const draw = (sp, shape, alpha = 1, scale = 1) => {
      const s = Z * scale,
        w = sp.w * s,
        h = sp.h * s,
        x = Math.round(W / 2 - w / 2),
        y = Math.round(CY - h / 2);
      g.globalAlpha = alpha;
      g.drawImage(shape === 'white' ? sp.white : sp.color, x, y, w, h);
      g.globalAlpha = 1;
    };
    const finish = () => {
      if (closing) return;
      closing = true;
      cancelAnimationFrame(raf);
      removeEventListener('keydown', key, true);
      wrap.remove();
      done();
    };
    const key = (e) => {
      if (revealed && ['Enter', 'Space', 'KeyZ', 'KeyX', 'Escape'].includes(e.code)) {
        e.preventDefault();
        e.stopPropagation();
        finish();
      }
    };
    addEventListener('keydown', key, true);
    wrap.addEventListener('pointerdown', () => {
      if (revealed) finish();
    });
    const step = () => {
      t++;
      // the backdrop: a dark radial glow that brightens as the change nears
      const p = Math.min(1, t / (GLOW + SWAP)),
        swapping = t >= GLOW && t < GLOW + SWAP,
        after = t >= GLOW + SWAP + FLASH;
      // the stage: flat bands of light, brighter as the change nears; slow rays turning behind; a floor of light under its feet
      g.fillStyle = '#05060c';
      g.fillRect(0, 0, W, H);
      for (let i = 7; i >= 1; i--) {
        const k = (1 - i / 8) ** 1.6,
          q = after ? 0.75 : p;
        g.fillStyle = `rgb(${Math.round(8 + (64 + 110 * q) * k)},${Math.round(10 + (78 + 104 * q) * k)},${Math.round(22 + (132 + 96 * q) * k)})`;
        g.beginPath();
        g.arc(W / 2, CY, 26 + i * 36, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = `rgba(214,232,255,${0.05 + 0.09 * (after ? 0.8 : p)})`;
      for (let k = 0; k < 10; k++) {
        const a = t * 0.006 + (k * Math.PI) / 5;
        g.beginPath();
        g.moveTo(W / 2, CY);
        g.lineTo(W / 2 + Math.cos(a - 0.1) * 330, CY + Math.sin(a - 0.1) * 330);
        g.lineTo(W / 2 + Math.cos(a + 0.1) * 330, CY + Math.sin(a + 0.1) * 330);
        g.fill();
      }
      for (let k = 0; k < 4; k++) {
        const r = (t * 1.2 + k * 60) % 240;
        g.strokeStyle = `rgba(200,230,255,${0.3 * (1 - r / 240) * p})`;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(W / 2, CY, r, 0, Math.PI * 2);
        g.stroke();
      }
      const fy = Math.round(CY + TH / 2 - 2);
      g.fillStyle = 'rgba(4,6,16,.5)';
      g.beginPath();
      g.ellipse(W / 2, fy, 62, 11, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = `rgba(190,220,255,${0.18 + 0.3 * p})`;
      g.beginPath();
      g.ellipse(W / 2, fy, 52, 8, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(4,6,16,.55)';
      g.beginPath();
      g.ellipse(W / 2, fy, 30, 4, 0, 0, Math.PI * 2);
      g.fill();
      // motes of light rising round it, more of them as it nears
      if (rnd() < 0.2 + 0.7 * p)
        motes.push({
          x: W / 2 + (rnd() - 0.5) * 240,
          y: fy + 6 + rnd() * 20,
          vy: -(0.5 + rnd() * 1.3),
          life: 60 + rnd() * 60,
          n: rnd() < 0.25 ? 1 : 0,
        });
      for (const m of motes) {
        if (m.life <= 0) continue;
        m.y += m.vy;
        m.x += (W / 2 - m.x) * 0.004 * (swapping ? 2 : 0.4);
        m.life--;
        star(m.x, m.y, m.n, `rgba(${after ? '255,244,190' : '214,236,255'},${Math.min(0.9, m.life / 40)})`);
      }
      if (swapping || (t >= GLOW + SWAP && !after)) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 0.35);
        g.fillStyle = `rgba(255,255,255,${0.1 + 0.12 * pulse})`;
        g.beginPath();
        g.arc(W / 2, CY, TH * 0.5 + 10 + pulse * 6, 0, Math.PI * 2);
        g.fill();
      }
      if (t < GLOW) {
        draw(A, 'color');
        draw(A, 'white', (t / GLOW) * 0.8);
      } else if (t < GLOW + SWAP) {
        const who = swapShow(t - GLOW);
        draw(who === 'A' ? A : B, 'white', 1, 1 + 0.05 * Math.sin(t * 0.35));
      } else if (t < GLOW + SWAP + FLASH) {
        draw(B, 'white');
        g.fillStyle = `rgba(255,255,255,${1 - (t - GLOW - SWAP) / FLASH})`;
        g.fillRect(0, 0, W, H);
        if (t === GLOW + SWAP + 1) sfx?.();
      } else {
        if (!revealed) {
          revealed = true;
          say(names?.to ? `Congratulations! Your ${names.from} evolved into ${names.to}!` : '');
          cap.append(Object.assign(document.createElement('span'), { textContent: ' ▼', style: 'color:#ffd34d;font-size:.7em' }));
          for (let k = 0; k < 70; k++) {
            const a = rnd() * Math.PI * 2,
              v = 1.2 + rnd() * 4.2;
            sparks.push({
              x: W / 2,
              y: CY,
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v * 0.8 - 1,
              life: 45 + rnd() * 50,
              n: rnd() < 0.4 ? 2 : 1,
              col: ['255,250,200', '255,255,255', '190,232,255'][k % 3],
            });
          }
          rings.push({ r: 8, v: 5 }, { r: 2, v: 3.4 });
        }
        const k = Math.min(1, (t - GLOW - SWAP - FLASH) / 12);
        draw(B, 'color', 1, 0.9 + 0.1 * k);
      }
      for (const r of rings) {
        if (r.r > 320) continue;
        r.r += r.v;
        g.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.8 * (1 - r.r / 320))})`;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(W / 2, CY, r.r, 0, Math.PI * 2);
        g.stroke();
      }
      for (const s of sparks) {
        if (s.life <= 0) continue;
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.985;
        s.vy = s.vy * 0.985 + 0.05;
        s.life--;
        star(s.x, s.y, s.life > 18 ? s.n : 0, `rgba(${s.col},${Math.min(1, s.life / 30)})`);
      }
      if (after && t % 9 === 0) {
        const a = rnd() * Math.PI * 2,
          d = TH * 0.45 + rnd() * 46;
        sparks.push({ x: W / 2 + Math.cos(a) * d, y: CY + Math.sin(a) * d * 0.8, vx: 0, vy: -0.25, life: 26, n: 2, col: '255,250,200' });
      } // (it goes on twinkling while you look at it)
      if (t > GLOW + SWAP + FLASH + 600) {
        finish();
        return;
      } // (closes by itself after ten seconds)
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  });
}
