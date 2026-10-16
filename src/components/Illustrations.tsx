import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { EASE } from "@/lib/motion";

/**
 * Soft premium illustrations: flat ink (`currentColor`) + indigo accent
 * (`--primary`) on paper (`--card`), rounded sheets, no gradients. All art
 * is decorative, so it is `aria-hidden` unless a label is passed. Colours
 * come from theme tokens, so dark mode works untouched.
 */

type ArtProps = {
  className?: string;
  viewBox?: string;
  /** Screen-reader label. Omit for pure decoration (the default). */
  label?: string;
  children: ReactNode;
};

/** Soft premium frame: tinted echo block, rounded paper sheet, indigo band. */
function Sheet({
  children,
  x = 42,
  y = 26,
  w = 200,
  h = 240,
  band = true,
  bandH = 30,
}: {
  children: ReactNode;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  band?: boolean;
  bandH?: number;
}) {
  return (
    <>
      <rect x={x + 8} y={y + 8} width={w} height={h} rx={12} fill="var(--primary)" opacity={0.18} />
      <rect x={x} y={y} width={w} height={h} rx={12} fill="var(--card)" stroke="currentColor" strokeWidth={2} />
      {band ? (
        <path
          d={`M ${x} ${y + 12} a 12 12 0 0 1 12 -12 h ${w - 24} a 12 12 0 0 1 12 12 v ${bandH - 12} H ${x} Z`}
          fill="var(--primary)"
        />
      ) : null}
      {children}
    </>
  );
}

/** Wraps every art in a single shared entrance so the family moves together. */
function Art({ className = "", viewBox = "0 0 300 300", label, children }: ArtProps) {
  const reduce = useReducedMotion();
  return (
    <motion.svg
      viewBox={viewBox}
      className={className}
      role="img"
      aria-hidden={label ? undefined : true}
      aria-label={label}
      initial={reduce ? false : { opacity: 0, scale: 0.94 }}
      whileInView={reduce ? undefined : { opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={reduce ? undefined : { duration: 0.6, ease: EASE }}
    >
      {children}
    </motion.svg>
  );
}

/** Thin ink copy-rules used as stand-in text. */
function Bars({ y, widths, h = 8, x = 62, gap = 18 }: { y: number; widths: number[]; h?: number; x?: number; gap?: number }) {
  return (
    <>
      {widths.map((w, i) => (
        <rect key={i} x={x} y={y + i * gap} width={w} height={h} fill="currentColor" opacity={0.7} />
      ))}
    </>
  );
}

export function AnswerSheetArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className}>
      <Sheet>
        {/* title rules set in the ink band */}
        <rect x="58" y="36" width="94" height="6" fill="var(--card)" />
        <rect x="58" y="46" width="56" height="5" fill="var(--card)" opacity={0.6} />
        {[0, 1, 2, 3].map((i) => {
          const cy = 98 + i * 38;
          return (
            <g key={i}>
              <circle
                cx="74"
                cy={cy}
                r="10"
                fill={i < 2 ? "var(--primary)" : "none"}
                stroke="currentColor"
                strokeWidth={3}
              />
              <rect x="96" y={cy - 4} width={i % 2 === 0 ? 92 : 122} height="8" fill="currentColor" opacity={0.75} />
            </g>
          );
        })}
        <circle cx="206" cy="228" r="32" fill="var(--primary)" stroke="currentColor" strokeWidth={3} />
        <path
          d="m190 228 11 11 21-23"
          fill="none"
          stroke="var(--card)"
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Sheet>
    </Art>
  );
}

export function NotFoundArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className}>
      <Sheet>
        <Bars y={84} widths={[96, 62]} h={7} />
        <circle cx="150" cy="182" r="46" fill="var(--primary)" stroke="currentColor" strokeWidth={7} />
        <path d="M183 215l32 32" fill="none" stroke="currentColor" strokeWidth={14} strokeLinecap="round" />
      </Sheet>
    </Art>
  );
}

export function EmptyShelfArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className}>
      <Sheet>
        {[58, 116, 174].map((x) => (
          <rect
            key={x}
            x={x}
            y="88"
            width="44"
            height="126"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeDasharray="8 7"
            opacity={0.55}
          />
        ))}
        <rect x="42" y="220" width="200" height="12" fill="currentColor" />
      </Sheet>
    </Art>
  );
}

export function TrophyArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className}>
      <Sheet band={false}>
        <path d="M112 78h76v50a38 38 0 0 1-76 0z" fill="var(--primary)" stroke="currentColor" strokeWidth={3} strokeLinejoin="round" />
        <path d="M112 92h-14a18 18 0 0 0 0 36h14" fill="none" stroke="currentColor" strokeWidth={6} />
        <path d="M188 92h14a18 18 0 0 1 0 36h-14" fill="none" stroke="currentColor" strokeWidth={6} />
        <path
          d="m133 100 10 10 20-22"
          fill="none"
          stroke="var(--card)"
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="142" y="166" width="16" height="34" fill="currentColor" />
        <rect x="110" y="200" width="80" height="15" fill="currentColor" />
      </Sheet>
    </Art>
  );
}

export function LockArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className}>
      <Sheet band={false}>
        <path d="M114 132v-18a36 36 0 0 1 72 0v18" fill="none" stroke="currentColor" strokeWidth={11} strokeLinecap="round" />
        <rect x="96" y="132" width="108" height="88" fill="var(--primary)" stroke="currentColor" strokeWidth={3} />
        <circle cx="150" cy="166" r="12" fill="currentColor" />
        <rect x="145" y="170" width="10" height="28" fill="currentColor" />
      </Sheet>
    </Art>
  );
}

export function SupportArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className}>
      <Sheet band={false}>
        <path d="M104 178v-24a46 46 0 0 1 92 0v24" fill="none" stroke="currentColor" strokeWidth={11} strokeLinecap="round" />
        <rect x="86" y="170" width="28" height="50" fill="var(--primary)" stroke="currentColor" strokeWidth={3} />
        <rect x="186" y="170" width="28" height="50" fill="var(--primary)" stroke="currentColor" strokeWidth={3} />
        <path d="M200 220v8a22 22 0 0 1-22 22h-18" fill="none" stroke="currentColor" strokeWidth={7} strokeLinecap="round" />
        <circle cx="152" cy="250" r="9" fill="var(--primary)" stroke="currentColor" strokeWidth={3} />
      </Sheet>
    </Art>
  );
}

export function FlashcardsArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className}>
      <Sheet band={false}>
        <rect x="102" y="102" width="150" height="150" fill="var(--card)" stroke="currentColor" strokeWidth={3} />
        <rect x="82" y="82" width="150" height="150" fill="var(--primary)" stroke="currentColor" strokeWidth={3} />
        <rect x="62" y="62" width="150" height="150" fill="var(--card)" stroke="currentColor" strokeWidth={3} />
        <Bars y={92} widths={[96, 70, 84]} h={9} x={80} gap={18} />
      </Sheet>
    </Art>
  );
}

export function MissedArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className}>
      <Sheet>
        <Bars y={80} widths={[88, 60]} h={7} />
        <circle cx="150" cy="182" r="58" fill="var(--primary)" stroke="currentColor" strokeWidth={3} />
        <path d="M124 156l52 52M176 156l-52 52" fill="none" stroke="currentColor" strokeWidth={15} strokeLinecap="round" />
      </Sheet>
    </Art>
  );
}

export function BookmarkArt({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <Art className={className}>
      <Sheet band={false}>
        {/* open book */}
        <rect x="64" y="92" width="172" height="140" fill="var(--card)" stroke="currentColor" strokeWidth={3} />
        <line x1="150" y1="92" x2="150" y2="232" stroke="currentColor" strokeWidth={3} />
        <Bars y={118} widths={[52, 40, 48]} h={7} x={80} gap={17} />
        <Bars y={118} widths={[56, 44]} h={7} x={162} gap={17} />
        {/* bookmark ribbon drops in, then sways */}
        <motion.g
          initial={reduce ? false : { y: -64, opacity: 0 }}
          animate={reduce ? undefined : { y: 0, opacity: 1 }}
          transition={reduce ? undefined : { type: "spring", stiffness: 260, damping: 17 }}
        >
          <motion.path
            d="M176 92h30v64l-15-12-15 12z"
            fill="var(--primary)"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinejoin="round"
            style={{ transformOrigin: "191px 92px" }}
            animate={reduce ? undefined : { rotate: [0, 2.5, -2.5, 0] }}
            transition={reduce ? undefined : { duration: 4, repeat: Infinity, ease: EASE }}
          />
        </motion.g>
      </Sheet>
    </Art>
  );
}

export function ReceiptArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className}>
      <Sheet band={false}>
        <rect x="98" y="74" width="120" height="164" fill="var(--primary)" />
        <rect x="90" y="66" width="120" height="164" fill="var(--card)" stroke="currentColor" strokeWidth={3} />
        <rect x="90" y="66" width="120" height="26" fill="var(--primary)" />
        <Bars y={112} widths={[88, 64, 80, 56]} h={8} x={106} gap={20} />
        <rect x="106" y="196" width="88" height="13" fill="currentColor" />
        <path
          d="M90 230l15 10 15-10 15 10 15-10 15 10 15-10 15 10 15-10"
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
        />
      </Sheet>
    </Art>
  );
}

export function AdminArt({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <Art className={className}>
      {/* gear, slow-rotating behind the console */}
      <motion.g
        animate={reduce ? undefined : { rotate: 360 }}
        transition={reduce ? undefined : { duration: 26, ease: "linear", repeat: Infinity }}
        style={{ transformOrigin: "150px 112px" }}
      >
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <rect key={i} x="141" y="52" width="18" height="28" fill="currentColor" transform={`rotate(${i * 45} 150 112)`} />
        ))}
        <circle cx="150" cy="112" r="46" fill="var(--card)" stroke="currentColor" strokeWidth={10} />
        <circle cx="150" cy="112" r="15" fill="var(--primary)" stroke="currentColor" strokeWidth={3} />
      </motion.g>
      {/* monitor console in front */}
      <rect x="98" y="150" width="104" height="70" fill="var(--card)" stroke="currentColor" strokeWidth={3} />
      <rect x="108" y="160" width="84" height="34" fill="var(--primary)" />
      <Bars y={204} widths={[60]} h={6} x={108} gap={0} />
      <rect x="142" y="220" width="16" height="18" fill="currentColor" />
      <rect x="118" y="238" width="64" height="10" fill="currentColor" />
      {/* node dots */}
      {[[56, 66], [244, 82], [250, 222]].map(([cx, cy], i) => (
        <motion.circle
          key={i}
          cx={cx}
          cy={cy}
          r="6"
          fill="var(--primary)"
          stroke="currentColor"
          strokeWidth={3}
          animate={reduce ? undefined : { opacity: [1, 0.35, 1] }}
          transition={reduce ? undefined : { duration: 2.6, repeat: Infinity, delay: i * 0.5 }}
        />
      ))}
    </Art>
  );
}

export function SearchArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className}>
      <circle cx="136" cy="134" r="52" fill="var(--primary)" stroke="currentColor" strokeWidth={11} />
      <path d="M174 172l38 38" fill="none" stroke="currentColor" strokeWidth={17} strokeLinecap="round" />
      <Bars y={118} widths={[54, 34]} h={8} x={110} gap={18} />
    </Art>
  );
}

/** Hero composition: layered exam sheets, floating question card, progress
 * ring, result chip, and small science motifs. Floats gently unless the
 * visitor prefers reduced motion. */
export function HeroArt({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  const float = (delay = 0) =>
    reduce
      ? undefined
      : { y: [0, -8, 0], transition: { duration: 6, repeat: Infinity, ease: EASE, delay } };
  const ringC = 2 * Math.PI * 34;
  return (
    <Art className={className} viewBox="0 0 320 300">
      {/* layered exam sheets */}
      <rect x="40" y="72" width="150" height="180" rx="12" fill="var(--primary)" opacity={0.16} />
      <rect
        x="30"
        y="60"
        width="150"
        height="180"
        rx="12"
        fill="var(--card)"
        stroke="currentColor"
        strokeWidth={3}
      />
      <rect x="30" y="60" width="150" height="30" fill="var(--primary)" />
      <Bars y={112} widths={[96, 70]} h={8} x={50} gap={20} />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <circle
            cx="62"
            cy={162 + i * 26}
            r="8"
            fill={i === 0 ? "var(--primary)" : "none"}
            stroke="currentColor"
            strokeWidth={3}
          />
          <rect x="78" y={158 + i * 26} width={i === 1 ? 84 : 64} height="8" fill="currentColor" opacity={0.7} />
        </g>
      ))}
      {/* floating question card */}
      <motion.g animate={float(0.6)}>
        <rect
          x="176"
          y="36"
          width="118"
          height="88"
          rx="12"
          fill="var(--card)"
          stroke="currentColor"
          strokeWidth={3}
        />
        <rect x="176" y="36" width="118" height="20" fill="var(--primary)" />
        <rect x="190" y="68" width="72" height="8" fill="currentColor" opacity={0.75} />
        <rect x="190" y="84" width="48" height="8" fill="currentColor" opacity={0.45} />
        <rect x="190" y="100" width="90" height="12" rx="6" fill="var(--primary)" opacity={0.85} />
      </motion.g>
      {/* progress ring */}
      <motion.g animate={float(1.4)}>
        <circle cx="234" cy="188" r="34" fill="var(--card)" stroke="currentColor" strokeWidth={3} />
        <circle
          cx="234"
          cy="188"
          r="34"
          fill="none"
          stroke="var(--primary)"
          strokeWidth={9}
          strokeLinecap="round"
          strokeDasharray={`${ringC * 0.72} ${ringC}`}
          transform="rotate(-90 234 188)"
        />
        <text x="234" y="193" textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor">
          72%
        </text>
      </motion.g>
      {/* result chip */}
      <motion.g animate={float(2.1)}>
        <rect x="168" y="238" width="112" height="32" rx="16" fill="var(--primary)" />
        <path d="M186 254l7 7 13-14" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <text x="208" y="261" fontSize="14" fontWeight="700" fill="#fff">
          18/20
        </text>
      </motion.g>
      {/* science motifs: flask + atom */}
      <g stroke="currentColor" strokeWidth={3} fill="none" strokeLinecap="round">
        <path d="M52 252h28l-6-16 10-18h-36l10 18z" />
        <ellipse cx="272" cy="70" rx="20" ry="8" />
        <ellipse cx="272" cy="70" rx="20" ry="8" transform="rotate(60 272 70)" />
        <ellipse cx="272" cy="70" rx="20" ry="8" transform="rotate(120 272 70)" />
      </g>
      <circle cx="272" cy="70" r="3.5" fill="var(--primary)" />
    </Art>
  );
}

/** Empty-state panel. Shared by every list screen in the app. */
export function EmptyState({
  art,
  title,
  body,
  action,
  compact = false,
}: {
  art?: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <div
      className={`surface-premium relative overflow-hidden text-center ${
        compact ? "p-8" : "px-6 py-14"
      }`}
    >
      {/* gradient accent hairline */}
      <span aria-hidden className="absolute left-0 top-0 h-1 w-full bg-[image:var(--gradient-primary)]" />
      {art ? (
        <motion.div
          className="coupon-cut mx-auto max-w-[15rem] bg-background p-4"
          initial={reduce ? false : { opacity: 0, y: 14 }}
          animate={reduce ? undefined : { opacity: 1, y: 0 }}
          transition={reduce ? undefined : { duration: 0.5, ease: EASE }}
        >
          {art}
        </motion.div>
      ) : null}
      <h3 className="mt-5 font-display text-lg font-bold">{title}</h3>
      {body ? <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">{body}</p> : null}
      {action ? <div className="mt-6 flex justify-center gap-2">{action}</div> : null}
    </div>
  );
}
