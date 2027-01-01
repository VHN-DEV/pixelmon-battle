// What a 2.5D picture sends to the graphics card (src/view3d/patches.js), in headless Chrome: the tiles that changed and no more, and they arrive
// as drawn. Which those are, the boxes of a drawing's calls tell (recorder.js).
const test = require('node:test');
const assert = require('node:assert');
const { launchChrome } = require('../browser/chrome');
const { startTestServer } = require('../browser/test-server');

let server, chrome, page;
test.before(async () => {
  server = await startTestServer();
  chrome = await launchChrome();
  page = await chrome.newPage();
  await page.goto(server.url + '/manifest.json');
});
test.after(async () => {
  await chrome?.close();
  server?.stop();
});

// Runs inside the page (sent as source text): four pictures on a canvas of 1000 x 700, 4 x 3 tiles; after each, what of the texture on the card
// is not as on the canvas, and how much was sent.
async function drawInPage() {
  const THREE = await import('/vendor/three/three.bundle.js'),
    { Patches } = await import('/view3d/patches.js');
  const [width, height] = [1000, 700],
    canvas = Object.assign(document.createElement('canvas'), { width, height }),
    context = canvas.getContext('2d'),
    renderer = new THREE.WebGLRenderer(),
    gl = renderer.getContext(),
    texture = Object.assign(new THREE.CanvasTexture(canvas), {
      premultiplyAlpha: true,
      generateMipmaps: false,
      minFilter: THREE.LinearFilter,
    }),
    patches = new Patches(renderer, texture);
  let sent = 0;
  const { copyTextureToTexture } = renderer;
  renderer.copyTextureToTexture = (from, to, { min, max }, at) => {
    sent += (max.x - min.x) * (max.y - min.y);
    copyTextureToTexture(from, to, { min, max }, at);
  };
  /** Pixels the card shows otherwise than the canvas. */
  const unlike = () => {
    const onCard = new Uint8Array(width * height * 4),
      drawn = canvas.getContext('2d').getImageData(0, 0, width, height).data,
      frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, renderer.properties.get(texture).__webglTexture, 0);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, onCard);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return onCard.reduce((n, value, i) => n + (value !== drawn[i]), 0);
  };
  const pictures = [
    [[20, 30, 60, 50]],
    [[980, 690, 20, 10], [250, 10, 20, 20]], // (at the last corner, and over the edge of two tiles)
    [[20, 30, 60, 50]],
    [],
  ]; // prettier-ignore
  return pictures.map((boxes) => {
    sent = 0;
    patches.begin();
    context.fillStyle = '#c84';
    for (const [x, y, w, h] of boxes) {
      patches.mark(x, y, x + w, y + h);
      context.fillRect(x, y, w, h);
    }
    patches.send();
    return { unlike: unlike(), sent, isBlank: patches.isBlank };
  });
}

test('only the tiles that changed are sent, and the card has the canvas as it is', async () => {
  const pictures = await page.evaluate(`(${drawInPage})()`),
    tile = 256 * 256,
    corner = (1000 - 768) * (700 - 512);
  assert.deepStrictEqual(pictures.map((picture) => picture.unlike), [0, 0, 0, 0]); // prettier-ignore
  assert.deepStrictEqual(
    pictures.map((picture) => picture.sent),
    [tile, 2 * tile + corner, 2 * tile + corner, tile], // (what the last picture drew goes too)
  );
  assert.deepStrictEqual(pictures.map((picture) => picture.isBlank), [false, false, false, true]); // prettier-ignore
});

// Runs inside the page (sent as source text)
async function recordInPage() {
  const { createRecorder } = await import('/view3d/recorder.js'),
    { box, boxes, unknown } = createRecorder().record((context) => {
      context.fillRect(10, 20, 30, 40);
      context.save();
      context.translate(100, 200);
      context.scale(2, 3);
      context.fillRect(1, 1, 10, 10);
      context.restore();
      context.beginPath();
      context.rect(5, 6, 7, 8);
      context.fill();
      context.clearRect(900, 900, 50, 50);
    });
  return { box, boxes, unknown };
}

test('the recorder tells where each call of a drawing lands, whatever turns it', async () => {
  const { box, boxes, unknown } = await page.evaluate(`(${recordInPage})()`);
  assert.deepStrictEqual(boxes, [10, 20, 40, 60, 102, 203, 122, 233, 5, 6, 12, 14]);
  assert.deepStrictEqual(box, [5, 6, 122, 233]);
  assert.strictEqual(unknown, false);
});
