import { motion } from "framer-motion";
import { useI18n } from "@/i18n/i18n";
import { Link } from "react-router";

/** Premium brand mark + wordmark for QuizPharm.
 *
 * Four live-design variants behind scoped CSS; default is v1 (gradient capsule).
 * Pick via the Impeccable bar; selection persists in localStorage per session. */
export function Brand({
  size = "md",
  to = "/",
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  to?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const box = size === "lg" ? "size-12" : size === "sm" ? "size-7" : "size-9";
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-[15px]" : "text-[17px]";

  return (
    <div data-impeccable-variants="4">
      <style>{`
        [data-impeccable-variant="1"]:scope > .v1 { display: flex; }
        [data-impeccable-variant="2"]:scope > .v2 { display: flex; }
        [data-impeccable-variant="3"]:scope > .v3 { display: flex; }
        [data-impeccable-variant="4"]:scope > .v4 { display: flex; }
        @scope ([data-impeccable-variant="1"]) {
          .v1-mark { background: linear-gradient(135deg, oklch(0.5 0.22 270), oklch(0.65 0.20 295)); }
          .v1-mark:hover { transform: rotate(-6deg) scale(1.08); box-shadow: 0 0 24px -4px oklch(0.65 0.20 295 / 0.6); }
          .v1-dot { animation: v1-pulse 2.4s ease-in-out infinite; }
          @keyframes v1-pulse { 0%,100%{opacity:.85} 50%{opacity:1} }
        }
        @scope ([data-impeccable-variant="2"]) {
          .v2-mark { border: 2px solid oklch(0.72 0.18 275); background: transparent; }
          .v2-mark:hover { background: oklch(0.72 0.18 275 / 0.12); }
          .v2-word span:first-child { color: oklch(0.22 0.07 270); }
          .v2-word span:last-child { color: oklch(0.72 0.18 275); }
        }
        @scope ([data-impeccable-variant="3"]) {
          .v3-wrap { flex-direction: column; gap: 0.375rem; align-items: center; }
          .v3-mark { border-radius: 50%; }
          .v3-word { font-size: 0.7em; letter-spacing: 0.12em; text-transform: uppercase; text-align: center; }
        }
        @scope ([data-impeccable-variant="4"]) {
          .v4-mark { background: linear-gradient(160deg, oklch(0.18 0.06 275) 0%, oklch(0.35 0.12 270) 60%, oklch(0.55 0.20 280) 100%); }
          .v4-mark:hover { transform: scale(1.05); box-shadow: 0 0 32px -8px oklch(0.65 0.20 280 / 0.5); }
          .v4-dot { animation: v4-float 3s ease-in-out infinite; }
          @keyframes v4-float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-3px)} }
        }
      `}</style>

      {/* v1: Gradient capsule hero (default) */}
      <div className="v1" style={{ display: 'none' }}>
        <LogoV1 size={box} text={text} appName={t.appName} />
      </div>

      {/* v2: Outlined minimal */}
      <div className="v2" style={{ display: 'none' }}>
        <LogoV2 size={box} text={text} appName={t.appName} />
      </div>

      {/* v3: Stacked vertical */}
      <div className="v3" style={{ display: 'none' }}>
        <LogoV3 size={box} text={text} appName={t.appName} />
      </div>

      {/* v4: Dark premium (for dark backgrounds) */}
      <div className="v4" style={{ display: 'none' }}>
        <LogoV4 size={box} text={text} appName={t.appName} />
      </div>

      {/* Default: v1 */}
      <LogoV1 size={box} text={text} appName={t.appName} />
    </div>
  );
}

function LogoV1({ size, text, appName, className = "" }: { size: string; text: string; appName: string; className?: string }) {
  return (
    <Link to="/" className={`group flex min-w-0 items-center gap-2.5 ${className}`}>
      <motion.span
        whileHover={{ rotate: -6, scale: 1.08 }}
        transition={{ type: "spring", stiffness: 380, damping: 16 }}
        className={`relative flex ${size} shrink-0 items-center justify-center rounded-2xl v1-mark shadow-lg transition-all duration-300`}
      >
        <svg viewBox="0 0 52 52" className="size-full p-1.5" aria-hidden>
          {/* Capsule body - diagonally split */}
          <g transform="rotate(-45 26 26)">
            <rect x="10" y="16" width="32" height="12" rx="6" fill="white" />
            <rect x="26" y="16" width="16" height="12" fill="white" opacity="0.85" />
          </g>
          {/* Medical cross */}
          <path d="M22 14 h8 v6 h6 v8 h-6 v6 h-8 v-6 h-6 v-8 h6 z" fill="white" opacity="0.95" />
          {/* Question accent dot */}
          <circle cx="38" cy="38" r="4" fill="white" className="v1-dot" />
        </svg>
      </motion.span>
      <span className={`${text} truncate font-display font-extrabold tracking-tight`}>
        Quiz<span className="text-primary">Pharm</span>
      </span>
    </Link>
  );
}

function LogoV2({ size, text, appName, className = "" }: { size: string; text: string; appName: string; className?: string }) {
  return (
    <Link to="/" className={`group flex min-w-0 items-center gap-2.5 ${className}`}>
      <span className={`relative flex ${size} shrink-0 items-center justify-center rounded-xl v2-mark transition-colors duration-200`}>
        <svg viewBox="0 0 52 52" className="size-full p-1.5" aria-hidden>
          {/* Notebook/pill combo */}
          <rect x="14" y="10" width="24" height="32" rx="4" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <path d="M20 20 h12 M20 26 h12 M20 32 h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="38" cy="38" r="3" fill="currentColor" opacity="0.6" />
        </svg>
      </span>
      <span className={`${text} truncate font-display font-extrabold tracking-tight v2-word`}>
        <span>Quiz</span><span>Pharm</span>
      </span>
    </Link>
  );
}

function LogoV3({ size, text, appName, className = "" }: { size: string; text: string; appName: string; className?: string }) {
  return (
    <Link to="/" className={`group flex min-w-0 items-center gap-2.5 v3-wrap ${className}`}>
      <motion.span
        whileHover={{ scale: 1.1, rotate: 5 }}
        transition={{ type: "spring", stiffness: 300, damping: 14 }}
        className={`relative flex ${size} shrink-0 items-center justify-center rounded-full v3-mark`}
      >
        <svg viewBox="0 0 52 52" className="size-full p-2" aria-hidden>
          <circle cx="26" cy="26" r="20" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M18 26 h16 M26 18 v16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="34" cy="34" r="3" fill="currentColor" opacity="0.7" />
        </svg>
      </motion.span>
      <span className={`${text} truncate font-display font-extrabold tracking-tight v3-word`}>
        Quiz<span className="text-primary">Pharm</span>
      </span>
    </Link>
  );
}

function LogoV4({ size, text, appName, className = "" }: { size: string; text: string; appName: string; className?: string }) {
  return (
    <Link to="/" className={`group flex min-w-0 items-center gap-2.5 ${className}`}>
      <motion.span
        whileHover={{ scale: 1.05 }}
        transition={{ type: "spring", stiffness: 400, damping: 18 }}
        className={`relative flex ${size} shrink-0 items-center justify-center rounded-2xl v4-mark shadow-xl transition-all duration-300`}
      >
        <svg viewBox="0 0 52 52" className="size-full p-1.5" aria-hidden>
          {/* Floating capsule with depth */}
          <defs>
            <linearGradient id="v4grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="white" stopOpacity="0.95" />
              <stop offset="100%" stopColor="white" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <g transform="rotate(-30 26 26)">
            <rect x="10" y="16" width="32" height="12" rx="6" fill="url(#v4grad)" />
            <rect x="26" y="16" width="16" height="12" fill="white" opacity="0.6" />
          </g>
          <path d="M22 14 h8 v6 h6 v8 h-6 v6 h-8 v-6 h-6 v-8 h6 z" fill="white" opacity="0.9" />
          <circle cx="38" cy="38" r="4" fill="white" className="v4-dot" />
        </svg>
      </motion.span>
      <span className={`${text} truncate font-display font-extrabold tracking-tight`}>
        Quiz<span className="text-primary">Pharm</span>
      </span>
    </Link>
  );
}
