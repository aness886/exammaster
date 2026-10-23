/** Cross-fade the entire document through theme and palette changes: the old
 *  and new renders never appear as mismatched hybrid frames. Reduced-motion
 *  and browsers without the View Transitions API update directly. */
export function themeTransition(update: () => void) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  const start = (document as Document & {
    startViewTransition?: (cb: () => void) => void;
  }).startViewTransition;
  if (typeof start === "function") {
    start.call(document, update);
  } else {
    update();
  }
}
