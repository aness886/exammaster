import { motion, useReducedMotion } from "framer-motion";
import { useState, type ReactNode } from "react";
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

/** Purchase scene: monitor with a shopping cart on screen, stand, and an
 * overlapping phone with a dollar sign. Ink (currentColor) + card fills keep
 * it theme-safe; teal/orange accents use chart tokens, the cart basket keeps
 * its product green. */
export function TrophyArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className} viewBox="0 0 512 512">
      {/* teal band in the screen bottom */}
      <path d="M48 268 H414 V320 A36 36 0 0 1 378 356 H84 A36 36 0 0 1 48 320 Z" fill="var(--chart-2)" />
      {/* monitor screen + frame */}
      <rect x="48" y="56" width="366" height="300" rx="36" fill="var(--card)" />
      <rect x="48" y="56" width="366" height="300" rx="36" fill="none" stroke="currentColor" strokeWidth={26} />
      {/* shopping cart */}
      <path d="M132 148h46l28 92" fill="none" stroke="currentColor" strokeWidth={26} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M206 240 H348 L322 306 H232 Z" fill="#A5CD39" stroke="currentColor" strokeWidth={26} strokeLinejoin="round" />
      <circle cx="226" cy="336" r="30" fill="var(--chart-2)" stroke="currentColor" strokeWidth={26} />
      <circle cx="294" cy="336" r="30" fill="var(--chart-2)" stroke="currentColor" strokeWidth={26} />
      {/* stand + base */}
      <path d="M226 356 H286 L270 430 H242 Z" fill="var(--chart-2)" stroke="currentColor" strokeWidth={26} strokeLinejoin="round" />
      <rect x="188" y="438" width="210" height="20" rx="10" fill="currentColor" />
      {/* phone with $ */}
      <rect x="352" y="268" width="116" height="212" rx="28" fill="var(--chart-5)" stroke="currentColor" strokeWidth={26} />
      <text x="410" y="375" textAnchor="middle" fontSize="92" fontWeight="800" fill="#fff">
        $
      </text>
      <rect x="392" y="456" width="33" height="12" rx="6" fill="currentColor" />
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

/** Floating feedback tab: faithful support icon — headset over a speech
 * bubble with three dots and a boom mic. Ink-only line art replica; the
 * fills use the panel colour so it stays black & white in both themes. */
export function SupportArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className} viewBox="0 0 512 512">
      <g fill="none" stroke="currentColor" strokeWidth={26} strokeLinecap="round" strokeLinejoin="round">
        {/* headband */}
        <path d="M45 214A213 213 0 0 1 467 214" strokeWidth={30} />
        {/* earcups */}
        <rect x="14" y="205" width="78" height="183" rx="39" fill="var(--card)" />
        <rect x="420" y="205" width="78" height="183" rx="39" fill="var(--card)" />
        {/* boom mic + capsule */}
        <path d="M459 388V432C459 451 445 462 426 462H352" />
        <rect x="268" y="432" width="84" height="60" rx="30" fill="var(--card)" />
        {/* speech bubble with tail */}
        <path
          d="M170 128H340A40 40 0 0 1 380 168V305A40 40 0 0 1 340 345H235L207 398L179 345H170A40 40 0 0 1 130 305V168A40 40 0 0 1 170 128Z"
          fill="var(--card)"
        />
        {/* three dots */}
        <g fill="currentColor" stroke="none">
          <circle cx="196" cy="237" r="19" />
          <circle cx="256" cy="237" r="19" />
          <circle cx="316" cy="237" r="19" />
        </g>
      </g>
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

const MISSED_PAGE =
  "M800 4947 c-49 -16 -133 -102 -148 -153 -7 -23 -12 -67 -12 -98 l0 -56 -136 0 c-78 0 -154 -5 -178 -12 -55 -16 -138 -99 -154 -154 -18 -60 -18 -3928 0 -3988 17 -58 100 -138 158 -154 35 -10 311 -12 1210 -10 1127 3 1166 4 1202 22 l38 19 117 -55 c224 -107 382 -142 633 -141 130 0 186 4 266 21 297 64 539 195 749 406 434 437 537 1107 256 1665 -60 118 -155 246 -266 356 -213 214 -467 348 -757 400 l-98 17 0 462 0 461 -503 502 -502 503 -920 -1 c-640 -1 -931 -4 -955 -12z m1760 -523 c0 -267 4 -389 12 -418 16 -55 99 -138 154 -154 29 -8 151 -12 418 -12 l376 0 0 -400 0 -400 -47 0 c-120 0 -346 -48 -478 -102 -38 -15 -79 -28 -90 -28 -11 0 -186 30 -388 67 -340 62 -371 66 -395 52 -49 -27 -49 -39 20 -453 l65 -388 -29 -71 c-16 -40 -40 -115 -53 -167 -81 -323 -53 -625 89 -952 l16 -38 -690 0 -691 0 -24 25 -25 24 0 1871 0 1871 25 24 24 25 856 0 855 0 0 -376z m536 -422 c-184 -1 -314 2 -330 8 -15 5 -31 21 -36 35 -6 15 -10 157 -10 333 l0 307 340 -340 340 -340 -304 -3z m-2456 -1261 c0 -1942 -6 -1789 72 -1868 74 -76 40 -73 872 -73 l741 -1 40 -57 c22 -31 86 -103 141 -159 l102 -103 -1120 0 -1119 0 -24 25 -25 24 0 1951 0 1951 25 24 c23 24 29 25 160 25 l135 0 0 -1739z m3025 128 c476 -58 872 -363 1044 -804 62 -157 84 -281 84 -465 0 -123 -4 -177 -22 -260 -107 -501 -491 -884 -992 -991 -135 -29 -361 -32 -491 -6 -527 105 -920 498 -1025 1025 -23 118 -23 346 0 464 10 49 34 132 53 185 63 174 63 131 1 503 -31 184 -55 335 -54 336 1 1 151 -25 332 -58 l330 -60 45 17 c301 115 464 142 695 114z";

const MISSED_LINES = [
  "M985 3655 c-16 -15 -25 -36 -25 -55 0 -19 9 -40 25 -55 l24 -25 231 0 231 0 24 25 c16 15 25 36 25 55 0 19 -9 40 -25 55 l-24 25 -231 0 -231 0 -24 -25z",
  "M1705 3655 c-16 -15 -25 -36 -25 -55 0 -19 9 -40 25 -55 l24 -25 791 0 791 0 24 25 c16 15 25 36 25 55 0 19 -9 40 -25 55 l-24 25 -791 0 -791 0 -24 -25z",
  "M985 3335 c-16 -15 -25 -36 -25 -55 0 -19 9 -40 25 -55 l24 -25 391 0 391 0 24 25 c16 15 25 36 25 55 0 19 -9 40 -25 55 l-24 25 -391 0 -391 0 -24 -25z",
  "M2025 3335 c-16 -15 -25 -36 -25 -55 0 -19 9 -40 25 -55 l24 -25 631 0 631 0 24 25 c16 15 25 36 25 55 0 19 -9 40 -25 55 l-24 25 -631 0 -631 0 -24 -25z",
  "M985 3015 c-16 -15 -25 -36 -25 -55 0 -19 9 -40 25 -55 l24 -25 431 0 431 0 24 25 c16 15 25 36 25 55 0 19 -9 40 -25 55 l-24 25 -431 0 -431 0 -24 -25z",
  "M985 2695 c-16 -15 -25 -36 -25 -55 0 -19 9 -40 25 -55 l24 -25 431 0 431 0 24 25 c16 15 25 36 25 55 0 19 -9 40 -25 55 l-24 25 -431 0 -431 0 -24 -25z",
  "M985 2375 c-16 -15 -25 -36 -25 -55 0 -19 9 -40 25 -55 l24 -25 471 0 471 0 24 25 c33 32 33 78 0 110 l-24 25 -471 0 -471 0 -24 -25z",
  "M985 2055 c-16 -15 -25 -36 -25 -55 0 -19 9 -40 25 -55 l24 -25 471 0 471 0 24 25 c33 32 33 78 0 110 l-24 25 -471 0 -471 0 -24 -25z",
  "M985 1735 c-16 -15 -25 -36 -25 -55 0 -19 9 -40 25 -55 l24 -25 431 0 431 0 24 25 c16 15 25 36 25 55 0 19 -9 40 -25 55 l-24 25 -431 0 -431 0 -24 -25z",
  "M985 1415 c-16 -15 -25 -36 -25 -55 0 -19 9 -40 25 -55 l24 -25 431 0 431 0 24 25 c16 15 25 36 25 55 0 19 -9 40 -25 55 l-24 25 -431 0 -431 0 -24 -25z",
];

const MISSED_X =
  "M2902 2324 c-84 -42 -132 -121 -132 -216 1 -90 25 -125 222 -325 l182 -183 -186 -187 c-164 -167 -187 -194 -203 -242 -63 -191 115 -369 306 -306 48 16 75 39 242 203 l187 186 183 -181 c100 -99 197 -188 216 -197 94 -49 212 -26 284 54 70 77 86 185 41 272 -9 18 -98 115 -197 215 l-181 183 185 187 c209 212 225 237 217 342 -9 120 -99 210 -219 219 -105 8 -130 -8 -342 -217 l-187 -185 -183 182 c-124 122 -198 188 -228 202 -64 29 -142 27 -207 -6z";

export function MissedArt({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  const [replay, setReplay] = useState(0);
  const again = () => setReplay((r) => r + 1);
  return (
    <Art className={className} viewBox="0 0 512 512">
      <motion.g
        transform="translate(0,512) scale(0.1,-0.1)"
        style={{ cursor: reduce ? undefined : "pointer" }}
        onHoverStart={reduce ? undefined : again}
        onTap={reduce ? undefined : again}
      >
        {/* exam sheet draws its outline, then the answer lines stagger in */}
        <motion.path
          d={MISSED_PAGE}
          fill="var(--card)"
          stroke="currentColor"
          strokeWidth={70}
          strokeLinejoin="round"
          initial={reduce ? false : { pathLength: 0, opacity: 0 }}
          whileInView={reduce ? undefined : { pathLength: 1, opacity: 1 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={reduce ? undefined : { duration: 0.9, ease: EASE }}
        />
        {MISSED_LINES.map((d, i) => (
          <motion.path
            key={i}
            d={d}
            fill={i % 3 === 0 ? "var(--primary)" : "currentColor"}
            opacity={0.75}
            initial={reduce ? false : { opacity: 0 }}
            whileInView={reduce ? undefined : { opacity: 0.75 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={reduce ? undefined : { delay: 0.5 + i * 0.09, duration: 0.3 }}
          />
        ))}
        {/* the X pops in with a spring; hover/tap replays it */}
        <motion.path
          key={replay}
          d={MISSED_X}
          fill="var(--destructive)"
          stroke="none"
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
          initial={reduce ? false : { scale: 0, rotate: -12 }}
          whileInView={reduce ? undefined : { scale: 1, rotate: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={reduce ? undefined : { delay: 1.1, type: "spring", stiffness: 320, damping: 14 }}
        />
      </motion.g>
    </Art>
  );
}

/** Faithful open-book icon ("this in bookmarks"): yellow back cover slab,
 * periwinkle pages with a center fold dip, green tile + purple lines on the
 * left page, purple pill stack on the right, and a pink swallowtail ribbon
 * hanging past the bottom. Icon colours are kept literal; outlines follow
 * the theme ink (currentColor). */
export function BookmarkArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className} viewBox="0 0 512 512">
      {/* yellow back cover slab */}
      <rect x="64" y="190" width="384" height="292" rx="24" fill="#F9C23C" stroke="currentColor" strokeWidth={22} />
      {/* pages with a center fold dip */}
      <path
        d="M132 130 H380 A24 24 0 0 1 404 154 V318 L256 358 L108 318 V154 A24 24 0 0 1 132 130 Z"
        fill="#D9E0FF"
        stroke="currentColor"
        strokeWidth={22}
        strokeLinejoin="round"
      />
      {/* left page: green tile + purple lines */}
      <rect x="142" y="196" width="104" height="94" fill="#9FD939" />
      <rect x="142" y="272" width="118" height="24" rx="12" fill="#8F7BF6" />
      <rect x="142" y="306" width="92" height="24" rx="12" fill="#8F7BF6" />
      {/* right page: pill stack */}
      {[168, 202, 236, 270, 304].map((y) => (
        <rect key={y} x="344" y={y} width="48" height="24" rx="12" fill="#8F7BF6" />
      ))}
      {/* pink swallowtail ribbon */}
      <path d="M272 118 H336 V500 L304 468 L272 500 Z" fill="#F1828D" />
    </Art>
  );
}

/** Faithful receipt icon: torn bill with a dollar badge — ink-only, so it
 * stays black & white in both themes. */
export function ReceiptArt({ className = "" }: { className?: string }) {
  return (
    <Art className={className} viewBox="0 0 512 512">
      {/* torn top tab (bleeds off the top edge) */}
      <rect x="28" y="-24" width="64" height="176" rx="30" fill="currentColor" />
      {/* bill body with a zigzag tear */}
      <path
        d="M156 16 H436 A28 28 0 0 1 464 44 V424 L435 452 L377 424 L348 452 L290 424 L261 452 L203 424 L174 452 L116 424 V56 A40 40 0 0 1 156 16 Z"
        fill="currentColor"
      />
      {/* punched-out rows */}
      <g fill="var(--card)">
        {[64, 124, 184, 244, 304, 364].map((y) => (
          <rect key={y} x="168" y={y} width="152" height="30" rx="15" />
        ))}
        <rect x="352" y="64" width="44" height="30" rx="15" />
        <rect x="352" y="124" width="44" height="30" rx="15" />
      </g>
      {/* dollar badge with a panel-coloured sticker gap */}
      <circle cx="380" cy="320" r="130" fill="var(--card)" />
      <circle cx="380" cy="320" r="118" fill="currentColor" />
      <text x="380" y="372" textAnchor="middle" fontSize="150" fontWeight="800" fill="var(--card)">
        $
      </text>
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

/** Hero composition: layered exam sheet, floating question window, accuracy
 * ring, result chip, sparkle ticks and the bowl-of-Hygieia mark. Ink-only —
 * black & white in both themes. The checklist rows are playful toggles
 * (decorative, same pointer pattern as MissedArt). */
export function HeroArt({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  const [checked, setChecked] = useState([true, false, false]);
  const float = (delay = 0) =>
    reduce
      ? undefined
      : { y: [0, -8, 0], transition: { duration: 6, repeat: Infinity, ease: EASE, delay } };
  const ringC = 2 * Math.PI * 30;
  return (
    <Art className={className} viewBox="0 0 320 300">
      {/* sparkle ticks */}
      <motion.g
        animate={reduce ? undefined : { opacity: [1, 0.25, 1] }}
        transition={reduce ? undefined : { duration: 2.2, repeat: Infinity }}
      >
        <g stroke="currentColor" strokeWidth={5} strokeLinecap="round">
          <path d="M34 44l14 -10" />
          <path d="M26 64l10 -4" />
          <path d="M46 26l6 -12" />
        </g>
      </motion.g>
      {/* layered exam sheets */}
      <rect x="40" y="72" width="150" height="180" rx="12" fill="currentColor" opacity={0.08} />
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
      <rect x="30" y="60" width="150" height="30" fill="currentColor" />
      <Bars y={112} widths={[96, 70]} h={8} x={50} gap={20} />
      {/* playful checklist rows — tap to flip the check (decorative) */}
      {[0, 1, 2].map((i) => (
        <motion.g
          key={i}
          style={{ cursor: reduce ? undefined : "pointer" }}
          onClick={reduce ? undefined : () => setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
          whileHover={reduce ? undefined : { scale: 1.12 }}
          whileTap={reduce ? undefined : { scale: 0.82 }}
        >
          <circle
            cx="62"
            cy={162 + i * 26}
            r="8"
            fill={checked[i] ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth={3}
          />
          {checked[i] && (
            <motion.path
              d={`m57.5 ${162 + i * 26} l4 4 6-8`}
              fill="none"
              stroke="var(--card)"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduce ? undefined : { scale: 0, opacity: 0 }}
              animate={reduce ? undefined : { scale: 1, opacity: 1 }}
              transition={reduce ? undefined : { type: "spring", stiffness: 380, damping: 18 }}
            />
          )}
          <rect x="78" y={158 + i * 26} width={i === 1 ? 84 : 64} height="8" fill="currentColor" opacity={0.7} />
        </motion.g>
      ))}
      {/* floating question window */}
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
        <rect x="176" y="36" width="118" height="20" fill="currentColor" />
        <circle cx="190" cy="46" r="2.5" fill="var(--card)" />
        <circle cx="198" cy="46" r="2.5" fill="var(--card)" />
        <circle cx="206" cy="46" r="2.5" fill="var(--card)" />
        <rect x="190" y="68" width="72" height="8" fill="currentColor" opacity={0.75} />
        <rect x="190" y="84" width="48" height="8" fill="currentColor" opacity={0.45} />
        {/* atom motif inside the window */}
        <g fill="none" stroke="currentColor" strokeWidth={2.5}>
          <ellipse cx="266" cy="88" rx="14" ry="6" />
          <ellipse cx="266" cy="88" rx="14" ry="6" transform="rotate(60 266 88)" />
          <ellipse cx="266" cy="88" rx="14" ry="6" transform="rotate(120 266 88)" />
          <circle cx="266" cy="88" r="2.5" fill="currentColor" stroke="none" />
        </g>
      </motion.g>
      {/* progress ring */}
      <motion.g animate={float(1.4)}>
        <circle cx="234" cy="188" r="34" fill="var(--card)" stroke="currentColor" strokeWidth={3} />
        <circle cx="234" cy="188" r="30" fill="none" stroke="currentColor" strokeWidth={7} opacity={0.15} />
        <circle
          cx="234"
          cy="188"
          r="30"
          fill="none"
          stroke="currentColor"
          strokeWidth={7}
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
        <rect x="168" y="238" width="112" height="32" rx="16" fill="currentColor" />
        <path d="M186 254l7 7 13-14" fill="none" stroke="var(--card)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <text x="208" y="261" fontSize="14" fontWeight="700" fill="var(--card)">
          18/20
        </text>
      </motion.g>
      {/* bowl of Hygieia (QuizPharm mark) with a leaf */}
      <g fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
        <path d="M44 234h52c0 16-11 26-26 26-15 0-26-10-26-26z" />
        <path d="M70 260v18" />
        <path d="M54 278h32" />
        <path d="M70 234c-9-8 7-14 0-22c-7-8 5-14 0-22c-5-7 3-13 6-17" />
        <circle cx="76" cy="170" r="3" fill="currentColor" stroke="none" />
        <path d="M104 262c11-1 18-8 19-17c-9 0-17 6-19 17z" fill="currentColor" stroke="none" />
      </g>
    </Art>
  );
}

/** Empty-state panel. Shared by every list screen in the app. Art sits
 * directly on the panel with no separating frame. */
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
          className="mx-auto max-w-[15rem]"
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
