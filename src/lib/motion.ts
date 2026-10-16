import type { Transition, Variants } from "framer-motion";

/**
 * Shared motion vocabulary. Every entrance in the app uses one of these so the
 * whole product moves with a single signature instead of per-file one-offs.
 * All consumers must degrade under `prefers-reduced-motion` (see `useReducedMotion`).
 */

/** Fast, decisive ease-out — the house curve. */
export const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** Duration language: short micro, moderate panels, longer decorative. */
export const DUR_SHORT = 0.15;
export const DUR_MID = 0.25;
export const DUR_LARGE = 0.5;

export const spring: Transition = { type: "spring", stiffness: 320, damping: 28 };
export const springSnap: Transition = { type: "spring", stiffness: 520, damping: 26 };

/** Micro-interaction: buttons, chips, toggles — tactile but instant. */
export const micro: Transition = { duration: DUR_SHORT, ease: EASE };
/** Panel/dialog transitions. */
export const panel: Transition = { duration: DUR_MID, ease: EASE };

/** `whileInView` config — fire once, a little before the element is fully on screen. */
export const viewport = { once: true, amount: 0.2 } as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.7, ease: EASE } },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.92 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.55, ease: EASE } },
};

/** Parent for staggered lists. Pair with `fadeUp` / `scaleIn` children. */
export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

/** Oversized display type wipes up from behind an overflow-hidden mask. */
export const lineMask: Variants = {
  hidden: { y: "115%" },
  show: { y: "0%", transition: { duration: 0.8, ease: EASE } },
};

/** Heavy rule that draws itself in from one edge. */
export const drawRule: Variants = {
  hidden: { scaleX: 0 },
  show: { scaleX: 1, transition: { duration: 0.7, ease: EASE } },
};
