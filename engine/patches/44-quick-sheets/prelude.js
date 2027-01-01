// Engine patch 44-quick-sheets: the sheets of a Pokémon that has no ready-made ones (public/baked2 holds the ranked species only) are
// prepared in workers, several at once: outlined, their markers read, kept as a PNG. The engine prepares them on the page's own thread
// and one after another, some fifty files a Pokémon: with two teams of such Pokémon the battle came about ten seconds after its last
// card had turned (src/offline/js/main.js, startBattle), and the page stood still meanwhile.

/** Workers at most: each keeps a processor core busy while sheets are prepared. */
const PB_SHEET_WORKERS = 4;
/** Sheets under way at once: enough to feed the workers, few enough that the page's other files are not left waiting behind them. */
const PB_SHEETS_AT_ONCE = 12;
/** The workers, made for the first sheet; the last sheet of each row (each waits for the one before it); how many were asked for. */
let pbSheetWorkers = null;
const pbSheetRows = Array.from({ length: PB_SHEETS_AT_ONCE }, () => Promise.resolve());
let pbSheetCount = 0;

/**
 * A worker that prepares sheets with the engine's own functions, sent to it as source text: lVa draws the outline, in the colour A35, and
 * hte reads the markers, both through yte (the pixels of an image). The canvases they ask the document for are kept in plain memory
 * there, where reading them back is quick.
 */
function pbSheetWorker() {
  const source = `
    const A35 = ${JSON.stringify(A35)};
    const document = {
      createElement() {
        const canvas = new OffscreenCanvas(1, 1), getContext = canvas.getContext.bind(canvas);
        canvas.getContext = (kind) => getContext(kind, { willReadFrequently: true });
        return canvas;
      },
    };
    ${yte}
    ${lVa}
    ${hte}
    onmessage = async ({ data: { files, w, h }, ports: [reply] }) => {
      try {
        const [anim, offsets, shadow] = await Promise.all(files.map((file) => file && createImageBitmap(file)));
        const cols = anim.width / w, rows = anim.height / h, png = await lVa(anim, w, h).convertToBlob();
        reply.postMessage({ png, offs: hte(offsets, w, h, cols, rows), shad: hte(shadow, w, h, cols, rows), cols, rows });
      } catch {
        reply.postMessage(null);
      }
    };`;
  return new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
}

/** One sheet as the engine keeps it, { sheet, offs, shad, cols, rows }; null if a worker could not prepare it. w, h: a frame's size. */
async function pbPrepareSheet(worker, folder, name, w, h) {
  const load = (part) => fetch(`${folder}/${name}-${part}.png`).then((response) => (response.ok ? response.blob() : null));
  const files = await Promise.all(['Anim', 'Offsets', 'Shadow'].map(load));
  const made = await new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = ({ data }) => {
      port1.close();
      resolve(data);
    };
    worker.postMessage({ files, w, h }, [port2]);
  });
  if (!made) return null;
  const { png, ...markers } = made,
    url = URL.createObjectURL(png),
    sheet = cNa(await NJ(url));
  URL.revokeObjectURL(url);
  return { sheet, ...markers };
}

/**
 * The sheets of a Pokémon's folder, by name. One that is null or missing here the engine prepares its own way (tO0).
 * @param {string} folder
 * @param {Object<string, { file?: string, w: number, h: number }>} anims  its table of animations; several may share a sheet
 */
async function pbPrepareSheets(folder, anims) {
  const sheets = {};
  try {
    pbSheetWorkers ||= Array.from({ length: Math.min(PB_SHEET_WORKERS, navigator.hardwareConcurrency || 1) }, pbSheetWorker);
  } catch {
    return sheets; // (no workers in this browser)
  }
  for (const { file, w, h } of Object.values(anims)) {
    const name = file?.replace('-Anim.png', '');
    if (!name || name in sheets) continue;
    const row = pbSheetCount++ % PB_SHEETS_AT_ONCE,
      prepare = () => pbPrepareSheet(pbSheetWorkers[row % pbSheetWorkers.length], folder, name, w, h);
    sheets[name] = pbSheetRows[row] = pbSheetRows[row].then(prepare, prepare);
  }
  await Promise.all(Object.entries(sheets).map(async ([name, sheet]) => (sheets[name] = await sheet)));
  return sheets;
}
