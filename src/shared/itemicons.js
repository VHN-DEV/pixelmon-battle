// Pictures of the items, pixel art of 24 × 24: public/assets/items, made by tools/sprites/item-icons.js.

/** @param {string} item its name or key ('Thunder Stone', 'choiceband') @returns {string} the address of its picture */
export const itemIconURL = (item) => `/assets/items/${String(item).toLowerCase().replace(/[^a-z0-9]/g, '')}.png`;
