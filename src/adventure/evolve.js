// The evolution scene (docs/adventure/GYM3_RELEASE.md step 11): the Pokémon glows, its white shape and the new one's take turns
// faster and faster, a flash, and the new Pokémon stands there in its colours with sparkles. Drawn on its own canvas over the
// map; A, Enter or a tap after the reveal closes it (the evolution itself is already in the save).
//   playEvolution({ host, from: { img, w, h }, to: { img, w, h }, names: { from, to }, sfx }) -> Promise
// The Pokémon stands in the middle of the rings at a whole-number size that fits (a tall one used to touch the top edge), and a
// line under it says what is happening.
// (2026-12-06, the blind judges: "a flat radial gradient with faint rings and a static white silhouette". The stage is now built of
//  flat bands of light with slow rays turning behind, motes rise the whole time, the white shape breathes as it changes, the
//  change ends in a burst of rings and stars, and the line under it is a dark panel in the scene's own colours, not the cream box.)
// the stage canvas: 270 tall, 480 to 660 wide (set to the window's shape on each play)
let stageWidth = 480;
const STAGE_HEIGHT = 270,
  CY = 118; // (CY: the middle of the rings and of the Pokémon; the words have the strip below)

// a sheet's first frame (row 0, facing the camera), and the same frame as a white silhouette
function frames(sheet) {
  const canvas = document.createElement('canvas');
  canvas.width = sheet.w;
  canvas.height = sheet.h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet.img, 0, 0, sheet.w, sheet.h, 0, 0, sheet.w, sheet.h);
  const silhouette = document.createElement('canvas');
  silhouette.width = sheet.w;
  silhouette.height = sheet.h;
  const silhouetteCtx = silhouette.getContext('2d');
  silhouetteCtx.drawImage(canvas, 0, 0);
  silhouetteCtx.globalCompositeOperation = 'source-in';
  silhouetteCtx.fillStyle = '#ffffff';
  silhouetteCtx.fillRect(0, 0, sheet.w, sheet.h);
  return { color: canvas, white: silhouette, w: sheet.w, h: sheet.h };
}

export function playEvolution({ host, from, to, names, sfx }) {
  return new Promise((done) => {
    if (!from?.img || !to?.img) {
      done();
      return;
    }
    stageWidth = Math.max(480, Math.min(660, Math.round((STAGE_HEIGHT * innerWidth) / Math.max(1, innerHeight) / 2) * 2)); // (a wide phone gets a wide stage: no black bars beside it)
    const fromArt = frames(from),
      toArt = frames(to);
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
    const canvas = document.createElement('canvas');
    canvas.width = stageWidth;
    canvas.height = STAGE_HEIGHT;
    Object.assign(canvas.style, {
      width: `min(100vw, ${((stageWidth / STAGE_HEIGHT) * 100).toFixed(2)}vh)`,
      height: `min(${((STAGE_HEIGHT / stageWidth) * 100).toFixed(2)}vw, 100vh)`,
      imageRendering: 'pixelated',
    });
    const caption = document.createElement('div');
    Object.assign(caption.style, {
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
    caption.className = 'hl-panel'; // (the frame and fill: uiskin.js)
    const say = (text) => {
      caption.textContent = text;
      caption.style.display = text ? '' : 'none';
    };
    say(names?.from ? `What? ${names.from} is evolving!` : '');
    wrap.append(canvas, caption);
    (host || document.body).append(wrap);
    const zoom = Math.max(1, Math.min(5, Math.floor(176 / Math.max(from.w, from.h, to.w, to.h)))); // (both at one size, so the swap reads as one body changing)
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const sparks = [],
      motes = [],
      rings = [],
      random = Math.random,
      bodyHeight = Math.max(from.h, to.h) * zoom;
    // a star of light: one pixel with arms armLength long (0: the pixel alone)
    const star = (x, y, armLength, color) => {
      ctx.fillStyle = color;
      x = Math.round(x);
      y = Math.round(y);
      ctx.fillRect(x, y, 1, 1);
      if (armLength > 0) {
        ctx.fillRect(x - armLength, y, armLength * 2 + 1, 1);
        ctx.fillRect(x, y - armLength, 1, armLength * 2 + 1);
      }
    };
    let tick = 0,
      raf = 0,
      closing = false,
      revealed = false;
    // the timeline in frames (60 a second): glow 45, swap 240 (each turn shorter), flash 30, then the new one
    const GLOW = 45,
      SWAP = 240,
      FLASH = 30;
    // which one shows swapTick frames into the swap: the turns start 32 frames long and shrink by 0.84 each (3 at least)
    const swapShow = (swapTick) => {
      let turnStart = 0,
        turnLength = 32,
        turn = 0;
      while (turnStart + turnLength < swapTick) {
        turnStart += turnLength;
        turnLength = Math.max(3, turnLength * 0.84);
        turn++;
      }
      return turn % 2 === 0 ? 'A' : 'B';
    };
    // one of the two pictures, centred on the rings, in colour or as its white shape
    const draw = (art, shape, alpha = 1, scale = 1) => {
      const pixelScale = zoom * scale,
        w = art.w * pixelScale,
        h = art.h * pixelScale,
        x = Math.round(stageWidth / 2 - w / 2),
        y = Math.round(CY - h / 2);
      ctx.globalAlpha = alpha;
      ctx.drawImage(shape === 'white' ? art.white : art.color, x, y, w, h);
      ctx.globalAlpha = 1;
    };
    const finish = () => {
      if (closing) return;
      closing = true;
      cancelAnimationFrame(raf);
      removeEventListener('keydown', onKey, true);
      wrap.remove();
      done();
    };
    const onKey = (event) => {
      if (revealed && ['Enter', 'Space', 'KeyZ', 'KeyX', 'Escape'].includes(event.code)) {
        event.preventDefault();
        event.stopPropagation();
        finish();
      }
    };
    addEventListener('keydown', onKey, true);
    wrap.addEventListener('pointerdown', () => {
      if (revealed) finish();
    });
    const step = () => {
      tick++;
      // the backdrop: a dark radial glow that brightens as the change nears
      const progress = Math.min(1, tick / (GLOW + SWAP)),
        swapping = tick >= GLOW && tick < GLOW + SWAP,
        isAfterFlash = tick >= GLOW + SWAP + FLASH;
      // the stage: flat bands of light, brighter as the change nears; slow rays turning behind; a floor of light under its feet
      ctx.fillStyle = '#05060c';
      ctx.fillRect(0, 0, stageWidth, STAGE_HEIGHT);
      for (let i = 7; i >= 1; i--) {
        const bandWeight = (1 - i / 8) ** 1.6,
          brightness = isAfterFlash ? 0.75 : progress;
        ctx.fillStyle = `rgb(${Math.round(8 + (64 + 110 * brightness) * bandWeight)},${Math.round(10 + (78 + 104 * brightness) * bandWeight)},${Math.round(22 + (132 + 96 * brightness) * bandWeight)})`;
        ctx.beginPath();
        ctx.arc(stageWidth / 2, CY, 26 + i * 36, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(214,232,255,${0.05 + 0.09 * (isAfterFlash ? 0.8 : progress)})`;
      for (let k = 0; k < 10; k++) {
        const angle = tick * 0.006 + (k * Math.PI) / 5;
        ctx.beginPath();
        ctx.moveTo(stageWidth / 2, CY);
        ctx.lineTo(stageWidth / 2 + Math.cos(angle - 0.1) * 330, CY + Math.sin(angle - 0.1) * 330);
        ctx.lineTo(stageWidth / 2 + Math.cos(angle + 0.1) * 330, CY + Math.sin(angle + 0.1) * 330);
        ctx.fill();
      }
      for (let k = 0; k < 4; k++) {
        const radius = (tick * 1.2 + k * 60) % 240;
        ctx.strokeStyle = `rgba(200,230,255,${0.3 * (1 - radius / 240) * progress})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(stageWidth / 2, CY, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      const floorY = Math.round(CY + bodyHeight / 2 - 2);
      ctx.fillStyle = 'rgba(4,6,16,.5)';
      ctx.beginPath();
      ctx.ellipse(stageWidth / 2, floorY, 62, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(190,220,255,${0.18 + 0.3 * progress})`;
      ctx.beginPath();
      ctx.ellipse(stageWidth / 2, floorY, 52, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(4,6,16,.55)';
      ctx.beginPath();
      ctx.ellipse(stageWidth / 2, floorY, 30, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // motes of light rising round it, more of them as it nears
      if (random() < 0.2 + 0.7 * progress)
        motes.push({
          x: stageWidth / 2 + (random() - 0.5) * 240,
          y: floorY + 6 + random() * 20,
          vy: -(0.5 + random() * 1.3),
          life: 60 + random() * 60,
          n: random() < 0.25 ? 1 : 0,
        });
      for (const mote of motes) {
        if (mote.life <= 0) continue;
        mote.y += mote.vy;
        mote.x += (stageWidth / 2 - mote.x) * 0.004 * (swapping ? 2 : 0.4);
        mote.life--;
        star(mote.x, mote.y, mote.n, `rgba(${isAfterFlash ? '255,244,190' : '214,236,255'},${Math.min(0.9, mote.life / 40)})`);
      }
      if (swapping || (tick >= GLOW + SWAP && !isAfterFlash)) {
        const pulse = 0.5 + 0.5 * Math.sin(tick * 0.35);
        ctx.fillStyle = `rgba(255,255,255,${0.1 + 0.12 * pulse})`;
        ctx.beginPath();
        ctx.arc(stageWidth / 2, CY, bodyHeight * 0.5 + 10 + pulse * 6, 0, Math.PI * 2);
        ctx.fill();
      }
      if (tick < GLOW) {
        draw(fromArt, 'color');
        draw(fromArt, 'white', (tick / GLOW) * 0.8);
      } else if (tick < GLOW + SWAP) {
        const who = swapShow(tick - GLOW);
        draw(who === 'A' ? fromArt : toArt, 'white', 1, 1 + 0.05 * Math.sin(tick * 0.35));
      } else if (tick < GLOW + SWAP + FLASH) {
        draw(toArt, 'white');
        ctx.fillStyle = `rgba(255,255,255,${1 - (tick - GLOW - SWAP) / FLASH})`;
        ctx.fillRect(0, 0, stageWidth, STAGE_HEIGHT);
        if (tick === GLOW + SWAP + 1) sfx?.();
      } else {
        if (!revealed) {
          revealed = true;
          say(names?.to ? `Congratulations! Your ${names.from} evolved into ${names.to}!` : '');
          caption.append(Object.assign(document.createElement('span'), { textContent: ' ▼', style: 'color:#ffd34d;font-size:.7em' }));
          for (let k = 0; k < 70; k++) {
            const angle = random() * Math.PI * 2,
              speed = 1.2 + random() * 4.2;
            sparks.push({
              x: stageWidth / 2,
              y: CY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed * 0.8 - 1,
              life: 45 + random() * 50,
              n: random() < 0.4 ? 2 : 1,
              col: ['255,250,200', '255,255,255', '190,232,255'][k % 3],
            });
          }
          rings.push({ r: 8, v: 5 }, { r: 2, v: 3.4 });
        }
        const growth = Math.min(1, (tick - GLOW - SWAP - FLASH) / 12);
        draw(toArt, 'color', 1, 0.9 + 0.1 * growth);
      }
      for (const ring of rings) {
        if (ring.r > 320) continue;
        ring.r += ring.v;
        ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, 0.8 * (1 - ring.r / 320))})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(stageWidth / 2, CY, ring.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const spark of sparks) {
        if (spark.life <= 0) continue;
        spark.x += spark.vx;
        spark.y += spark.vy;
        spark.vx *= 0.985;
        spark.vy = spark.vy * 0.985 + 0.05;
        spark.life--;
        star(spark.x, spark.y, spark.life > 18 ? spark.n : 0, `rgba(${spark.col},${Math.min(1, spark.life / 30)})`);
      }
      if (isAfterFlash && tick % 9 === 0) {
        const angle = random() * Math.PI * 2,
          distance = bodyHeight * 0.45 + random() * 46;
        sparks.push({
          x: stageWidth / 2 + Math.cos(angle) * distance,
          y: CY + Math.sin(angle) * distance * 0.8,
          vx: 0,
          vy: -0.25,
          life: 26,
          n: 2,
          col: '255,250,200',
        });
      } // (it goes on twinkling while you look at it)
      if (tick > GLOW + SWAP + FLASH + 600) {
        finish();
        return;
      } // (closes by itself after ten seconds)
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  });
}
