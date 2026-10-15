import { motion } from "framer-motion";
import type { ReactNode } from "react";

/**
 * Hand-drawn style inline SVG illustrations.
 * No new dependencies, theme-aware (uses currentColor + token classes).
 */

export function EmptyShelfArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 180" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="es-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.9" />
          <stop offset="100%" stopColor="var(--chart-4)" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id="es-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--chart-3)" stopOpacity="0.9" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.6" />
        </linearGradient>
      </defs>
      <motion.rect
        x="28"
        y="40"
        width="26"
        height="70"
        rx="5"
        fill="url(#es-a)"
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
      />
      <motion.rect
        x="58"
        y="26"
        width="22"
        height="84"
        rx="5"
        fill="url(#es-b)"
        initial={{ y: 14, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5, delay: 0.08 }}
      />
      <motion.rect
        x="84"
        y="52"
        width="28"
        height="58"
        rx="5"
        fill="url(#es-a)"
        opacity="0.75"
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 0.75 }}
        transition={{ duration: 0.5, delay: 0.16 }}
      />
      <motion.g
        initial={{ rotate: -8, opacity: 0 }}
        animate={{ rotate: 6, opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.25, type: "spring", stiffness: 120 }}
      >
        <rect x="132" y="52" width="72" height="58" rx="10" fill="url(#es-b)" />
        <rect x="142" y="66" width="34" height="6" rx="3" fill="white" opacity="0.85" />
        <rect x="142" y="79" width="48" height="6" rx="3" fill="white" opacity="0.6" />
        <rect x="142" y="92" width="26" height="6" rx="3" fill="white" opacity="0.45" />
      </motion.g>
      <rect x="20" y="110" width="200" height="10" rx="5" className="fill-border" />
      <motion.circle
        cx="196"
        cy="36"
        r="6"
        className="fill-primary"
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle
        cx="18"
        cy="66"
        r="4"
        className="fill-chart-3"
        animate={{ y: [0, 7, 0] }}
        transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
      />
    </svg>
  );
}

export function TrophyArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="tr-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--chart-3)" />
          <stop offset="100%" stopColor="var(--primary)" />
        </linearGradient>
      </defs>
      <motion.g
        initial={{ scale: 0.7, opacity: 0, rotate: -8 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 14 }}
        style={{ transformOrigin: "100px 100px" }}
      >
        <path
          d="M70 34h60v34a30 30 0 0 1-60 0V34Z"
          fill="url(#tr-a)"
          className="drop-shadow-sm"
        />
        <path d="M70 42H56a14 14 0 0 0 14 14M130 42h14a14 14 0 0 1-14 14" fill="none" stroke="url(#tr-a)" strokeWidth="6" strokeLinecap="round" />
        <rect x="92" y="96" width="16" height="24" rx="5" fill="url(#tr-a)" />
        <rect x="66" y="120" width="68" height="14" rx="7" fill="url(#tr-a)" />
        <rect x="54" y="134" width="92" height="16" rx="8" className="fill-primary/70" />
        <path d="m100 46 5.5 11 12 1.8-8.7 8.5 2 12-10.8-5.7-10.8 5.7 2-12-8.7-8.5 12-1.8L100 46Z" fill="white" opacity="0.9" />
      </motion.g>
      <motion.circle cx="36" cy="52" r="5" className="fill-chart-4" animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 2.4, repeat: Infinity }} />
      <motion.circle cx="166" cy="70" r="4" className="fill-chart-2" animate={{ opacity: [1, 0.3, 1] }} transition={{ duration: 2.8, repeat: Infinity }} />
      <motion.circle cx="158" cy="30" r="3" className="fill-chart-3" animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 3.2, repeat: Infinity }} />
    </svg>
  );
}

export function LockArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 160" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="lk-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--chart-4)" />
        </linearGradient>
      </defs>
      <motion.div
        className="h-full w-full"
        initial={{ y: 10, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <rect x="40" y="68" width="120" height="76" rx="18" fill="url(#lk-a)" />
        <path d="M66 68V50a34 34 0 0 1 68 0v18" fill="none" stroke="url(#lk-a)" strokeWidth="14" strokeLinecap="round" />
        <circle cx="100" cy="102" r="11" fill="white" opacity="0.92" />
        <rect x="95" y="106" width="10" height="22" rx="5" fill="white" opacity="0.92" />
      </motion.div>
    </svg>
  );
}

export function NotFoundArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 200" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="nf-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--chart-3)" />
        </linearGradient>
      </defs>
      <motion.g
        initial={{ rotate: -10, opacity: 0 }}
        animate={{ rotate: -6, opacity: 1 }}
        transition={{ type: "spring", stiffness: 120, damping: 12 }}
        style={{ transformOrigin: "90px 130px" }}
      >
        <rect x="46" y="60" width="90" height="76" rx="10" fill="url(#nf-a)" opacity="0.9" />
        <rect x="60" y="80" width="46" height="7" rx="3.5" fill="white" opacity="0.8" />
        <rect x="60" y="94" width="60" height="7" rx="3.5" fill="white" opacity="0.55" />
        <rect x="60" y="108" width="34" height="7" rx="3.5" fill="white" opacity="0.4" />
      </motion.g>
      <motion.circle cx="186" cy="72" r="30" className="fill-chart-4/25 stroke-chart-4" strokeWidth="5" animate={{ y: [0, -10, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} />
      <motion.path d="M186 46v30" stroke="var(--chart-4)" strokeWidth="7" strokeLinecap="round" />
      <circle cx="186" cy="88" r="4.5" fill="var(--chart-4)" />
      <rect x="30" y="140" width="200" height="10" rx="5" className="fill-border" />
    </svg>
  );
}

/** Floating question-mark / answer-sheet motif used behind hero sections. */
export function AnswerSheetArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 300" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="as-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.95" />
          <stop offset="100%" stopColor="var(--chart-4)" stopOpacity="0.8" />
        </linearGradient>
      </defs>
      <g className="animate-float-slow" style={{ transformOrigin: "150px 150px" }}>
        <rect x="50" y="30" width="200" height="240" rx="22" fill="url(#as-a)" />
        <rect x="70" y="62" width="80" height="12" rx="6" fill="white" opacity="0.9" />
        <rect x="70" y="88" width="150" height="8" rx="4" fill="white" opacity="0.4" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <circle cx="86" cy={126 + i * 34} r="11" fill="white" opacity={i < 2 ? 0.95 : 0.35} />
            <rect x="108" y={120 + i * 34} width={i % 2 ? 92 : 118} height="12" rx="6" fill="white" opacity={i < 2 ? 0.5 : 0.25} />
          </g>
        ))}
        <circle cx="222" cy="66" r="26" fill="var(--chart-3)" />
        <path d="m211 66 8 8 15-16" stroke="white" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** Chat-bubble + capsule motif for the feedback / support panel. */
export function SupportArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 150" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="fb-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--chart-4)" />
        </linearGradient>
        <linearGradient id="fb-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--chart-2)" />
          <stop offset="100%" stopColor="var(--chart-3)" />
        </linearGradient>
      </defs>
      <motion.g
        initial={{ scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 150, damping: 14 }}
        style={{ transformOrigin: "110px 75px" }}
      >
        {/* big chat bubble */}
        <rect x="34" y="26" width="104" height="64" rx="20" fill="url(#fb-a)" />
        <path d="M60 88l-4 18 22-18Z" fill="url(#fb-a)" />
        {[58, 82, 106].map((cx) => (
          <motion.circle
            key={cx}
            cx={cx}
            cy="58"
            r="6"
            fill="white"
            opacity="0.9"
            animate={{ opacity: [0.35, 0.95, 0.35] }}
            transition={{
              duration: 1.6,
              repeat: Infinity,
              delay: cx === 58 ? 0 : cx === 82 ? 0.3 : 0.6,
            }}
          />
        ))}
        {/* reply bubble */}
        <motion.g
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
        >
          <rect x="126" y="76" width="68" height="44" rx="14" fill="url(#fb-b)" />
          <path d="M140 118l-16 16 2-16Z" fill="url(#fb-b)" />
          <rect x="140" y="90" width="32" height="6" rx="3" fill="white" opacity="0.85" />
          <rect x="140" y="102" width="42" height="6" rx="3" fill="white" opacity="0.5" />
        </motion.g>
        {/* capsule pill */}
        <motion.g
          animate={{ rotate: [-10, 6, -10] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "182px 36px" }}
        >
          <g transform="rotate(-24 182 36)">
            <rect x="158" y="27" width="48" height="19" rx="9.5" fill="url(#fb-a)" />
            <rect x="158" y="27" width="24" height="19" rx="9.5" fill="var(--chart-2)" opacity="0.95" />
            <rect x="180" y="33.5" width="5" height="6" rx="2.5" fill="white" opacity="0.9" />
          </g>
        </motion.g>
      </motion.g>
      <motion.circle
        cx="16"
        cy="112"
        r="5"
        className="fill-chart-3"
        animate={{ y: [0, 8, 0] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle
        cx="206"
        cy="118"
        r="4"
        className="fill-chart-4"
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
      />
    </svg>
  );
}

/** Flashcard-stack motif for the flashcards empty state. */
export function FlashcardsArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 180" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="fc-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--chart-4)" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="fc-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--chart-3)" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      {/* back card, tilted left */}
      <motion.g
        initial={{ x: -14, y: 10, rotate: -12, opacity: 0 }}
        animate={{ x: 0, y: 0, rotate: -10, opacity: 1 }}
        transition={{ type: "spring", stiffness: 130, damping: 14 }}
        style={{ transformOrigin: "110px 100px" }}
      >
        <rect x="46" y="34" width="128" height="96" rx="16" fill="url(#fc-b)" opacity="0.7" />
      </motion.g>
      {/* middle card, tilted right */}
      <motion.g
        initial={{ x: 14, y: 6, rotate: 12, opacity: 0 }}
        animate={{ x: 0, y: 0, rotate: 8, opacity: 1 }}
        transition={{ type: "spring", stiffness: 130, damping: 14, delay: 0.08 }}
        style={{ transformOrigin: "110px 100px" }}
      >
        <rect x="46" y="40" width="128" height="96" rx="16" fill="url(#fc-a)" opacity="0.85" />
        <rect x="62" y="60" width="70" height="7" rx="3.5" fill="white" opacity="0.5" />
        <rect x="62" y="76" width="48" height="7" rx="3.5" fill="white" opacity="0.32" />
      </motion.g>
      {/* front card with Q / A flip cue */}
      <motion.g
        initial={{ y: 16, opacity: 0, scale: 0.94 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 150, damping: 13, delay: 0.16 }}
        style={{ transformOrigin: "110px 100px" }}
      >
        <rect x="42" y="30" width="136" height="104" rx="18" fill="url(#fc-a)" />
        <rect x="42" y="30" width="136" height="104" rx="18" className="fill-primary/10" />
        <rect x="60" y="48" width="100" height="9" rx="4.5" fill="white" opacity="0.85" />
        <rect x="60" y="68" width="64" height="8" rx="4" fill="white" opacity="0.45" />
        <rect x="60" y="86" width="78" height="8" rx="4" fill="white" opacity="0.3" />
        <g transform="translate(126 96)">
          <motion.g
            animate={{ rotateY: [0, 180, 360] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "16px 16px" }}
          >
            <rect x="0" y="0" width="32" height="32" rx="9" fill="white" opacity="0.92" />
            <path
              d="M13 11a4 4 0 0 1 6 0c1.6 1.8 0 3.6-1.4 4.8-1.1 1-1.6 1.6-1.6 2.7"
              fill="none"
              stroke="var(--primary)"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="16" cy="23" r="1.9" fill="var(--primary)" />
          </motion.g>
        </g>
      </motion.g>
      <motion.circle
        cx="28"
        cy="34"
        r="5"
        className="fill-chart-3"
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle
        cx="196"
        cy="52"
        r="4"
        className="fill-chart-4"
        animate={{ y: [0, 8, 0] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
      />
    </svg>
  );
}

/** Notebook-with-wrong-answers motif for the missed-questions empty state. */
export function MissedArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 180" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="ms-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--chart-3)" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id="ms-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--chart-4)" />
          <stop offset="100%" stopColor="var(--chart-2)" stopOpacity="0.8" />
        </linearGradient>
      </defs>
      <motion.g
        initial={{ rotate: -6, opacity: 0, y: 12 }}
        animate={{ rotate: -4, opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 130, damping: 14 }}
        style={{ transformOrigin: "104px 120px" }}
      >
        {/* back page */}
        <rect x="52" y="22" width="120" height="140" rx="14" fill="url(#ms-b)" opacity="0.45" />
        {/* front page */}
        <rect x="44" y="16" width="120" height="140" rx="14" fill="url(#ms-a)" />
        {/* spine rings */}
        {[42, 66, 90, 114, 138].map((cy) => (
          <rect key={cy} x="36" y={cy} width="18" height="7" rx="3.5" fill="white" opacity="0.55" />
        ))}
        {/* answer lines: two right, one wrong */}
        <rect x="62" y="44" width="66" height="8" rx="4" fill="white" opacity="0.7" />
        <rect x="62" y="72" width="48" height="8" rx="4" fill="white" opacity="0.45" />
        <rect x="62" y="100" width="58" height="8" rx="4" fill="white" opacity="0.45" />
        <motion.g
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.2 }}
          style={{ transformOrigin: "96px 74px" }}
        >
          <circle cx="96" cy="74" r="15" fill="var(--chart-4)" />
          <path d="M90 68l12 12M102 68l-12 12" stroke="white" strokeWidth="4.5" strokeLinecap="round" />
        </motion.g>
        {/* pencil */}
        <motion.g
          animate={{ rotate: [0, -6, 0] }}
          transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "176px 84px" }}
        >
          <g transform="rotate(28 176 84)">
            <rect x="168" y="30" width="16" height="70" rx="4" fill="url(#ms-b)" />
            <rect x="168" y="30" width="8" height="70" rx="4" fill="white" opacity="0.28" />
            <path d="M168 100h16l-8 16Z" fill="var(--chart-2)" />
            <path d="M172.5 110h7l-3.5 6Z" fill="var(--chart-4)" />
          </g>
        </motion.g>
      </motion.g>
      <motion.circle
        cx="30"
        cy="120"
        r="4"
        className="fill-chart-3"
        animate={{ y: [0, 7, 0] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle
        cx="196"
        cy="140"
        r="5"
        className="fill-chart-4"
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
      />
    </svg>
  );
}

/** Ribbon bookmark + star motif for the bookmarks empty state. */
export function BookmarkArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 190" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="bm-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--chart-4)" stopOpacity="0.8" />
        </linearGradient>
        <linearGradient id="bm-b" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--chart-3)" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0.6" />
        </linearGradient>
      </defs>
      {/* second bookmark peeking behind */}
      <motion.rect
        x="52"
        y="28"
        width="76"
        height="118"
        rx="12"
        fill="url(#bm-b)"
        opacity="0.55"
        initial={{ rotate: 0, opacity: 0 }}
        animate={{ rotate: 10, opacity: 0.55 }}
        transition={{ type: "spring", stiffness: 130, damping: 14 }}
        style={{ transformOrigin: "90px 90px" }}
      />
      {/* front bookmark */}
      <motion.g
        initial={{ y: 14, opacity: 0, scale: 0.94 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 150, damping: 13, delay: 0.08 }}
        style={{ transformOrigin: "80px 90px" }}
      >
        <path
          d="M50 26h60a10 10 0 0 1 10 10v124l-40-30-40 30V36a10 10 0 0 1 10-10Z"
          fill="url(#bm-a)"
        />
        <path d="M70 62h40" stroke="white" strokeWidth="7" strokeLinecap="round" opacity="0.7" />
        <path d="M70 82h26" stroke="white" strokeWidth="7" strokeLinecap="round" opacity="0.4" />
      </motion.g>
      {/* floating star */}
      <motion.g
        initial={{ scale: 0.5, opacity: 0, rotate: -20 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 180, damping: 12, delay: 0.2 }}
        style={{ transformOrigin: "150px 52px" }}
      >
        <motion.path
          d="m150 32 6.4 13 14.3 2.1-10.4 10.1 2.5 14.3L150 64.6l-12.8 6.9 2.5-14.3-10.4-10.1 14.3-2.1L150 32Z"
          fill="var(--chart-3)"
          animate={{ y: [0, -7, 0], rotate: [0, 6, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
        />
      </motion.g>
      <motion.circle
        cx="30"
        cy="76"
        r="5"
        className="fill-chart-4"
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 2.6, repeat: Infinity }}
      />
      <motion.circle
        cx="176"
        cy="120"
        r="4"
        className="fill-chart-2"
        animate={{ opacity: [1, 0.3, 1] }}
        transition={{ duration: 3, repeat: Infinity, delay: 0.4 }}
      />
    </svg>
  );
}

/** Receipt + coin motif for the billing / payment-history empty state. */
export function ReceiptArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 190" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="rc-a" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--primary)" />
          <stop offset="100%" stopColor="var(--chart-4)" stopOpacity="0.75" />
        </linearGradient>
      </defs>
      <motion.g
        initial={{ y: 12, opacity: 0, rotate: -3 }}
        animate={{ y: 0, opacity: 1, rotate: -2 }}
        transition={{ type: "spring", stiffness: 140, damping: 14 }}
        style={{ transformOrigin: "88px 100px" }}
      >
        <path
          d="M44 26h88a8 8 0 0 1 8 8v128l-13-9-13 9-13-9-13 9-13-9-13 9-13-9-14 9V34a8 8 0 0 1 8-8Z"
          fill="url(#rc-a)"
        />
        <rect x="62" y="48" width="60" height="9" rx="4.5" fill="white" opacity="0.85" />
        <rect x="62" y="70" width="40" height="7" rx="3.5" fill="white" opacity="0.5" />
        <rect x="62" y="86" width="52" height="7" rx="3.5" fill="white" opacity="0.35" />
        <path d="M62 106h60" stroke="white" strokeWidth="3" opacity="0.3" strokeLinecap="round" />
        <rect x="62" y="116" width="34" height="9" rx="4.5" fill="white" opacity="0.7" />
      </motion.g>
      <motion.g
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 190, damping: 12, delay: 0.2 }}
        style={{ transformOrigin: "146px 128px" }}
      >
        <motion.g
          animate={{ y: [0, -5, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        >
          <circle cx="146" cy="128" r="28" fill="var(--chart-3)" />
          <circle cx="146" cy="128" r="21" fill="none" stroke="white" strokeWidth="3" opacity="0.6" />
          <path d="M137 121h18M137 129h18M137 137h11" stroke="white" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
        </motion.g>
      </motion.g>
      <motion.circle
        cx="28"
        cy="66"
        r="4"
        className="fill-chart-3"
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.circle
        cx="180"
        cy="42"
        r="5"
        className="fill-chart-4"
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 2.6, repeat: Infinity, delay: 0.4 }}
      />
    </svg>
  );
}

/** Illustrated empty state wrapper with a soft glow behind the art. */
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
  return (
    <div
      className={`card-soft relative overflow-hidden border-dashed text-center ${
        compact ? "p-8" : "px-6 py-14"
      }`}
    >
      <div
        aria-hidden
        className="blob -top-24 start-1/2 size-72 -translate-x-1/2 bg-primary/20 rtl:translate-x-1/2"
      />
      {art && (
        <motion.div
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.21, 0.47, 0.32, 0.98] }}
          className="relative mx-auto w-full max-w-[15rem]"
        >
          {art}
        </motion.div>
      )}
      <h3 className="relative mt-5 text-lg font-bold">{title}</h3>
      {body && <p className="relative mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">{body}</p>}
      {action && <div className="relative mt-6 flex justify-center gap-2">{action}</div>}
    </div>
  );
}

/** Empty-state art for the question search page. */
export function SearchArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 160" className={className} role="img" aria-label="Search">
      <circle cx="104" cy="72" r="38" fill="none" stroke="#37C48F" strokeWidth="7" />
      <line x1="132" y1="100" x2="162" y2="130" stroke="#0E4633" strokeWidth="10" strokeLinecap="round" />
      <rect x="78" y="62" width="52" height="7" rx="3.5" fill="#9FD9C4" />
      <rect x="78" y="78" width="34" height="7" rx="3.5" fill="#C9E9DC" />
    </svg>
  );
}
