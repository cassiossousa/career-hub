/** Shared jsdom setup for the fill-engine specs. */

/** jsdom does not implement CSS.escape; test ids are escape-safe. */
export function installCssEscape(): void {
  if (typeof CSS === 'undefined') {
    Object.defineProperty(globalThis, 'CSS', {
      value: { escape: (value: string) => value },
      configurable: true,
    });
  }
}

/** jsdom reports zero-size rects; the engine's visibility gate needs
 * non-zero dimensions to treat elements as rendered. */
export function mockVisibleRects(): void {
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 10,
    bottom: 10,
    width: 10,
    height: 10,
    toJSON: () => ({}),
  });
}
