import { motion } from "framer-motion";
import { useI18n } from "@/i18n/i18n";
import logo from "@/assets/brand-mark.svg";
import { Link } from "react-router";

/** Logo + wordmark lockup used in every header and on the landing page. */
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
    <Link to={to} className={`group flex min-w-0 items-center gap-2.5 ${className}`}>
      <motion.span
        whileHover={{ rotate: -8, scale: 1.06 }}
        transition={{ type: "spring", stiffness: 400, damping: 15 }}
        className={`relative flex ${box} shrink-0 items-center justify-center`}
      >
        <img
          src={logo}
          alt={t.appName}
          width={512}
          height={512}
          className={`${box} rounded-[22%] shadow-[0_4px_14px_-6px_rgba(14,70,51,0.55)] transition-shadow duration-300 group-hover:shadow-[0_8px_22px_-8px_rgba(14,70,51,0.6)]`}
        />
      </motion.span>
      <span className={`${text} truncate font-display font-extrabold tracking-tight`}>
        Quiz<span className="grad-text animate-shimmer">Pharm</span>
      </span>
    </Link>
  );
}
