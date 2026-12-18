// Object.hasOwn for browsers that lack it (it is recent: older Safari and Android WebViews). app.js imports this.
typeof Object.hasOwn != 'function' &&
  Object.defineProperty(Object, 'hasOwn', {
    value: (value, key) => Object.prototype.hasOwnProperty.call(Object(value), key),
    configurable: true,
    writable: true,
  });
