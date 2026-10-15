import { motion } from "framer-motion";
import { Home, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/i18n";
import { Brand } from "@/components/Brand";
import { NotFoundArt } from "@/components/Illustrations";
import { Link } from "react-router";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center border-b border-foreground/15 px-4 sm:px-6">
        <Brand />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.21, 0.47, 0.32, 0.98] }}
          className="text-center"
        >
          <NotFoundArt className="mx-auto w-full max-w-sm" />
          <p className="mt-6 font-display text-7xl font-semibold leading-none tabular-nums text-primary/25">
            404
          </p>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">{t.notFoundBody}</h1>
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
