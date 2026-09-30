import { motion } from "framer-motion";
import { useI18n } from "@/i18n/i18n";
import logo from "@/assets/logo.svg";
import { Link } from "react-router";

/** Gradient wordmark + logo lockup used in every header and on the landing page. */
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
  const text =
    size === "lg"
      ? "text-2xl"
      : size === "sm"
        ? "text-[15px]"
        : "text-[17px]";

  return (
    <Link to={to} className={`group flex items-center gap-2.5 ${className}`}>
      <motion.span
        whileHover={{ rotate: -8, scale: 1.06 }}
        transition={{ type: "spring", stiffness: 400, damping: 15 }}
        className={`relative flex ${box} items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-chart-4/15 ring-1 ring-primary/20`}
      >
        <img src={logo} alt="QuizHall" className={`${box} rounded-xl`} />
      </motion.span>
      <span className={`${text} font-extrabold tracking-tight`}>
        Quiz<span className="grad-text">Hall</span>
      </span>
      <span className="sr-only">{t.appName}</span>
    </Link>
  );
}
