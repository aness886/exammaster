/** Reveal the whole document through theme and palette changes: the old
 *  render stays crisp underneath while the new one expands as a circle from
 *  the control that was touched — no global dim, no hybrid frames.
 *  Reduced-motion and browsers without the View Transitions API update
 *  directly. Rapid re-toggles coalesce: the running reveal completes
 *  untouched, then a single follow-up reveal to the latest state runs — no
 *  skipped hard cuts. */

let active = false;
let queued: (() => void) | null = null;

/** Capture the reveal origin for the ::view-transition clip-path circle in
 *  index.css: the center of the focused control, falling back to the viewport
 *  center when the element is unfocused (BODY/HTML) or offscreen — an origin
 *  outside the viewport would start a circle the user cannot see. */
function setRevealOrigin() {
  const rect = document.activeElement?.getBoundingClientRect?.();
  const cx = rect ? rect.left + rect.width / 2 : NaN;
  const cy = rect ? rect.top + rect.height / 2 : NaN;
  const visible =
    cx >= 0 && cx <= window.innerWidth && cy >= 0 && cy <= window.innerHeight;
  const x = visible ? Math.round(cx) : Math.round(window.innerWidth / 2);
  const y = visible ? Math.round(cy) : Math.round(window.innerHeight / 2);
  document.documentElement.style.setProperty("--vt-x", String(x));
  document.documentElement.style.setProperty("--vt-y", String(y));
}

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
  const finished = start.call(document, () => {
    setRevealOrigin();
    update();
  })?.finished;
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
