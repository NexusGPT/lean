// An event handled once per element: the element that handled the event marks it under the module's own symbol
// key, and a listener above it reads the mark (a member of the world's event a symbol names)
export const handled = Symbol('handled');

/**
 * @param {Event} event
 * @returns {number}
 */
export function depthOf(event) {
  var at = event[handled];
  if (!at) return 0;
  if (at.depth <= 1) return 1;
  return 2;
}
