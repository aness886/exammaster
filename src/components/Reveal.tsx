import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { fadeUp, stagger, viewport } from "@/lib/motion";

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Stagger offset in seconds, for a row of siblings revealed together. */
  delay?: number;
};

/** Scroll-triggered fade-up. Collapses to a plain div under reduced motion. */
export function Reveal({ children, className = "", delay = 0 }: RevealProps) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="show"
      viewport={viewport}
      variants={{
        hidden: { opacity: 0, y: 24 },
        show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1], delay } },
      }}
    >
      {children}
    </motion.div>
  );
}

/** Stagger container. Wrap it around `RevealItem` children. */
export function RevealGroup({ children, className = "" }: Omit<RevealProps, "delay">) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div className={className} initial="hidden" whileInView="show" viewport={viewport} variants={stagger}>
      {children}
    </motion.div>
  );
}

/** A single child of `RevealGroup`. Inherits the parent's stagger timing. */
export function RevealItem({ children, className = "" }: Omit<RevealProps, "delay">) {
  return (
    <motion.div className={className} variants={fadeUp}>
      {children}
    </motion.div>
  );
}
