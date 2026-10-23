/** Cross-fade the entire document through theme and palette changes: the old
 *  and new renders never appear as mismatched hybrid frames. Reduced-motion
 *  and browsers without the View Transitions API update directly. Rapid
 *  re-toggles coalesce: the running cross-fade completes untouched, then a
 *  single follow-up fade to the latest state runs — no skipped hard cuts. */

let active = false;
let queued: (() => void) | null = null;

export function themeTransition(update: () => void) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  const start = (document as Document & {
    startViewTransition?: (
      cb: () => void,
    ) => { finished?: Promise<unknown> } | undefined;
  }).startViewTransition;
  if (typeof start !== "function") {
    update();
    return;
  }
  if (active) {
    queued = update; // coalesce: the latest state wins once the fade settles
    return;
  }
  const finished = start.call(document, update)?.finished;
  if (!finished) return;
  active = true;
  const settle = () => {
    active = false;
    if (queued) {
      const next = queued;
      queued = null;
      themeTransition(next);
    }
  };
  void finished.then(settle, settle);
}
