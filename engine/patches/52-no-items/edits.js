// Engine patch 52-no-items: the engine gives every Pikachu a Light Ball (its attacks twice as strong), whatever its team holds. In a battle
// without items (b.pbNoItems: the builder's "Vật phẩm bổ trợ" off) it does nothing, for Pikachu, its forms and what copies it alike.
module.exports = [
  {
    find: 'o=e.spec?.rkItem==="Light Ball"&&t.cat!=="status"?2:1',
    replace: 'o=e.spec?.rkItem==="Light Ball"&&!a.pbNoItems&&t.cat!=="status"?2:1',
  },
];
