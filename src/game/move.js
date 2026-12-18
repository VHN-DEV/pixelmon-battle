// The move to a new address. On the old host, a notice offers to move: moveNow() uploads the saved data (localStorage keys
// pbr.*) and opens the new address with a one-time code; moveIn() there claims the code and restores the data. From the
// server's autoAt time the old address moves by itself. sessionStorage pbr.moveTest = { old, to } overrides the hosts, to try it.

const moveTest = (() => {
    try {
      return JSON.parse(sessionStorage.getItem('pbr.moveTest')) || null;
    } catch {
      return null;
    }
  })(),
  OLD_HOST = moveTest?.old || 'ranked.pokemonbattlegrounds.com',
  NEW_ORIGIN = moveTest?.to || location.origin,
  onOldAddress = location.hostname === OLD_HOST,
  startHash = location.hash,
  // links to a room, a cup, a replay or Discord linking survive the move
  KEPT_HASH = /^#(room|cup)=[A-Za-z0-9]{6}$|^#replay=\d{1,9}$|^#link-discord$/;
/** Uploads the saved data and goes to the new address (never resolves: the page is leaving). */
async function moveNow() {
  const saved = {};
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      key?.startsWith('pbr.') && (saved[key] = localStorage.getItem(key));
    }
  } catch {}
  const keptHash = KEPT_HASH.test(startHash) ? startHash.slice(1) : '';
  let code = null;
  if (Object.keys(saved).length)
    try {
      const response = await fetch('/api/move', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          data: saved,
        }),
      });
      response.ok && (code = (await response.json()).code);
    } catch {}
  const hash = code ? `#move=${code}${keptHash ? `&then=${encodeURIComponent(keptHash)}` : ''}` : keptHash ? `#${keptHash}` : '';
  return (location.replace(`${NEW_ORIGIN}/${hash}`), new Promise(() => {}));
}
/** At the new address: claims the move code, asks before replacing a different account, then reloads. */
async function moveIn() {
  const match = location.hash.match(/^#move=([\w-]{20,64})(?:&then=(.*))?$/);
  if (!match) return;
  const keptHash = (() => {
    try {
      const then = decodeURIComponent(match[2] || '');
      return KEPT_HASH.test('#' + then) ? '#' + then : '';
    } catch {
      return '';
    }
  })();
  history.replaceState(null, '', location.pathname + location.search);
  let data = null;
  try {
    const response = await fetch('/api/move/claim', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        code: match[1],
      }),
    });
    response.ok && (data = (await response.json()).data);
  } catch {}
  if (data && typeof data == 'object') {
    const parseJson = (text) => {
        try {
          return JSON.parse(text);
        } catch {
          return null;
        }
      },
      tokenHere = (() => {
        try {
          return parseJson(localStorage.getItem('pbr.token'));
        } catch {
          return null;
        }
      })(),
      tokenMoved = parseJson(data['pbr.token']);
    if (
      !tokenHere ||
      !tokenMoved ||
      tokenHere === tokenMoved ||
      confirm(`You already have a Pixelmon Battle account at the new address${namePart(localStorage.getItem('pbr.name'))}.

Switch to the account from the old address${namePart(data['pbr.name'])}?

OK: switch to it. Cancel: keep the one here.`)
    )
      try {
        for (const [key, value] of Object.entries(data)) key.startsWith('pbr.') && localStorage.setItem(key, value);
      } catch {}
    try {
      sessionStorage.setItem('pbr.moved', '1');
    } catch {}
  }
  return (history.replaceState(null, '', location.pathname + location.search + keptHash), location.reload(), new Promise(() => {}));
}
const namePart = (json) => {
  try {
    const name = JSON.parse(json);
    return name ? ` (${name})` : '';
  } catch {
    return '';
  }
};
/** On the old address: the notice with "Go" and "Later", or the move itself once autoAt has passed. */
async function moveNotice() {
  if (!onOldAddress) return;
  let autoAt = null;
  try {
    autoAt = (await (await fetch('/api/move')).json()).autoAt || null;
  } catch {}
  if (autoAt && Date.now() >= autoAt) return (showMoving(), moveNow());
  const modal = document.createElement('div');
  ((modal.className = 'modal'),
    (modal.id = 'moveModal'),
    modal.setAttribute('role', 'dialog'),
    modal.setAttribute('aria-labelledby', 'moveTitle'),
    (modal.innerHTML = `<div class="sheet movesheet">
    <h1 id="moveTitle">Pixelmon Battle has a new address</h1>
    <p class="movenew">${new URL(NEW_ORIGIN).host}</p>
    <p>Your account, rank, teams and settings come with you, just press the button.</p>
    ${
      autoAt
        ? `<p class="muted small">From ${new Date(autoAt).toLocaleString([], {
            weekday: 'long',
            hour: '2-digit',
            minute: '2-digit',
          })} this address takes you there by itself.</p>`
        : ''
    }
    <div class="row center-row"><button type="button" class="primary" id="moveGo">Go to the new address</button><button type="button" class="ghost" id="moveLater">Later</button></div>
  </div>`),
    document.body.append(modal),
    (modal.querySelector('#moveGo').onclick = () => {
      (showMoving(), moveNow());
    }),
    (modal.querySelector('#moveLater').onclick = () => {
      (modal.remove(), showMoveBar());
    }),
    modal.querySelector('#moveGo').focus());
}
function showMoveBar() {
  const bar = document.createElement('div');
  ((bar.id = 'moveBar'), bar.setAttribute('role', 'status'));
  const button = document.createElement('button');
  ((button.className = 'primary small'),
    (button.textContent = 'Move to the new address'),
    (button.onclick = () => {
      (showMoving(), moveNow());
    }),
    bar.append(document.createTextNode('Pixelmon Battle is moving to a new address'), button),
    document.body.append(bar));
}
function showMoving() {
  document.getElementById('moveModal')?.remove();
  const modal = document.createElement('div');
  ((modal.className = 'modal'),
    (modal.id = 'moveModal'),
    (modal.innerHTML =
      '<div class="sheet movesheet"><h1>Moving you to the new address…</h1><p class="muted">Your account and teams come along.</p></div>'),
    document.body.append(modal));
}
/** Whether this page load comes right after a move (asked once). */
const justMoved = () => {
  try {
    const moved = sessionStorage.getItem('pbr.moved');
    return (sessionStorage.removeItem('pbr.moved'), !!moved);
  } catch {
    return false;
  }
};
export { NEW_ORIGIN, OLD_HOST, justMoved, moveIn, moveNotice, moveNow, onOldAddress };
