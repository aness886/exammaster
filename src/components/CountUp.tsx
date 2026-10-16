import { useEffect, useRef, useState } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";
import { EASE } from "@/lib/motion";

/** Numeric stat values count up when scrolled into view; non-numeric ones render as-is. */
export function CountUp({ value }: { value: string }) {
  const m = /^(\d+)(.*)$/.exec(value);
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();
  const to = m ? parseInt(m[1], 10) : 0;
  const [n, setN] = useState(reduce ? to : 0);
  useEffect(() => {
    if (!inView || reduce || !/^(\d+)/.test(value)) return;
    const controls = animate(0, to, {
      duration: 1.5,
      ease: EASE,
      onUpdate: (v) => setN(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, reduce, value, to]);
  if (!m) return <span className="tabular-nums">{value}</span>;
  return (
    <span ref={ref} className="tabular-nums">
      {n}
      {m[2]}
    </span>
  );
}
