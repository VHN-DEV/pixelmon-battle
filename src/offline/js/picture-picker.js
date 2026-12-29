// A dialog of pictures to pick one from, with a search over their names: a team's trainer, the arena of a Custom battle. Used by
// main.js, whose buttons show the picked one the same way (showPicture); styles: main.css (#picker, .picbtn).

/**
 * @typedef {object} PictureOption
 * @property {string} key
 * @property {string} name
 * @property {string} [note]     a smaller line under the name
 * @property {string} [picture]  its URL; none: left to chance, a die is shown
 */

/** The history entry the dialog adds, so that a phone's Back closes it; this page load's own (a reload keeps an entry's state). */
const HISTORY_ENTRY = `picker-${Math.random()}`;

/** A text as it is searched: "san bang" finds "Sân băng". */
const searchable = text => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

/** Shows an option on a button: its picture, its name and its note. @param {HTMLButtonElement} button @param {PictureOption} option */
export function showPicture(button, { name, note, picture }) {
  const art = document.createElement(picture ? 'img' : 'i'), text = document.createElement('span');
  if (picture) Object.assign(art, { loading: 'lazy', src: picture, alt: '' });
  else art.textContent = '🎲';
  text.textContent = name;
  if (note) text.append(Object.assign(document.createElement('small'), { textContent: note }));
  button.replaceChildren(art, text);
}

/**
 * Opens the dialog. ✕, Esc, Back and a press outside it close it with nothing picked.
 * @param {string} title
 * @param {PictureOption[]} options
 * @param {string} picked    the key of the one picked now
 * @param {boolean} [wide]   landscapes instead of faces
 * @returns {Promise<string | null>} the picked one's key, or null
 */
export function pickPicture(title, options, picked, wide = false) {
  const dialog = document.createElement('dialog');
  dialog.id = 'picker';
  dialog.className = wide ? 'wide' : '';
  dialog.setAttribute('aria-label', title);
  dialog.innerHTML = `<div class="box"><h2></h2><button type="button" class="flat close" aria-label="Đóng">✕</button>
    <input type="search" placeholder="Tìm theo tên" aria-label="Tìm theo tên" autocomplete="off" enterkeyhint="search">
    <div class="pictures"></div><p class="muted" role="status"></p></div>`;
  const [heading, search, pictures, none] = ['h2', 'input', '.pictures', 'p'].map(part => dialog.querySelector(part));
  let chosen = null;
  heading.textContent = title;
  const cards = options.map(option => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'flat';
    card.autofocus = option.key === picked;   // (not the search: a phone's keyboard would cover the pictures)
    card.setAttribute('aria-pressed', String(option.key === picked));
    card.onclick = () => { chosen = option.key; dialog.close(); };
    showPicture(card, option);
    return card;
  });
  pictures.append(...cards);
  search.oninput = () => {
    const wanted = searchable(search.value.trim());
    cards.forEach((card, i) => { card.hidden = !searchable(`${options[i].name} ${options[i].note || ''}`).includes(wanted); });
    none.textContent = cards.every(card => card.hidden) ? 'Không có tên nào khớp.' : '';
    pictures.scrollTop = 0;
  };
  search.onkeydown = event => { if (event.key === 'Enter') search.blur(); };   // (puts a phone's keyboard away)
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
  document.body.append(dialog);
  dialog.showModal();
  cards.find(card => card.autofocus)?.scrollIntoView({ block: 'center' });
  history.pushState({ picker: HISTORY_ENTRY }, '');
  return new Promise(done => {
    const goneBack = () => dialog.close();
    addEventListener('popstate', goneBack);
    dialog.onclose = () => {
      removeEventListener('popstate', goneBack);
      if (history.state?.picker === HISTORY_ENTRY) history.back();
      dialog.remove();
      done(chosen);
    };
  });
}
