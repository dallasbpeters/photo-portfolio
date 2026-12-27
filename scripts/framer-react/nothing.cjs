"use strict";
/** Stands in for a stylesheet or a shader while components render to HTML. */
const Nothing = () => null;

module.exports = new Proxy(
  {},
  { get: (_, name) => (name === "__esModule" ? true : Nothing) }
);
