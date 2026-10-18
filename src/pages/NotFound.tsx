import { motion, useReducedMotion } from "framer-motion";
import { Home, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/i18n";
import { Brand } from "@/components/Brand";
import { NotFoundArt } from "@/components/Illustrations";
import { EASE } from "@/lib/motion";
import { Link } from "react-router";

export default function NotFound() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  return (
    <div className="flex min-h-screen flex-col">
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <header className="flex h-16 items-center border-b-2 border-foreground/20 px-4 sm:px-6">
        <Brand />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 20 }}
          animate={reduce ? undefined : { opacity: 1, y: 0 }}
          transition={reduce ? undefined : { duration: 0.5, ease: EASE }}
          className="text-center"
        >
          <NotFoundArt className="mx-auto w-full max-w-sm" />
          <p className="mt-6 font-display text-[clamp(4.5rem,16vw,9rem)] font-bold leading-[0.85] tabular-nums text-primary/25">
            404
          </p>
          <h1 className="mt-4 text-title font-semibold tracking-tight">{t.notFoundBody}</h1>
          <p className="mx-auto mt-2 max-w-sm text-pretty text-sm text-muted-foreground">
            {t.notFoundHint}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-2.5">
            <Button asChild className="gap-2">
              <Link to="/">
                <Home className="size-4" />
                {t.home}
              </Link>
            </Button>
            <Button asChild variant="outline" className="gap-2">
              <Link to="/dashboard">
                <LayoutDashboard className="size-4" />
                {t.dashboardShort}
              </Link>
            </Button>
          </div>
        </motion.div>
      </main>
    </div>
  );
}
