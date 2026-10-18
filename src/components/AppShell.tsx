import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowLeft, ChartNoAxesCombined, ShieldCheck, LayoutDashboard, LogOut, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Brand } from "@/components/Brand";
import { CountUp } from "@/components/CountUp";
import { FeedbackTab } from "@/components/FeedbackTab";
import { InstallPrompt } from "@/components/InstallPrompt";
import { NavDrawer } from "@/components/NavDrawer";
import { QuickSwitcher } from "@/components/QuickSwitcher";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/hooks/use-access";
import { useI18n } from "@/i18n/i18n";
import { EASE } from "@/lib/motion";

export interface Crumb {
  label: string;
  to?: string;
}

/**
 * Shared page chrome: sticky header (brand, admin badge, language, theme,
 * account menu) plus an animated page body.
 */
export function AppShell({
  children,
  crumbs,
  headerRight,
  width = "max-w-6xl",
  className = "",
}: {
  children: ReactNode;
  /** Breadcrumb trail rendered under the header. */
  crumbs?: Crumb[];
  /** Extra controls pinned to the right of the header. */
  headerRight?: ReactNode;
  width?: string;
  className?: string;
}) {
  const { user, signOut, isAuthenticated } = useAuth();
  const { isAdmin } = useAccess();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  /** Back button: rewind one step inside the app, else fall back to the hub. */
  const goBack = () => {
    // window.history.length <= 1 means there is nothing of ours to go back to.
    if (window.history.length > 1 && window.history.state?.idx > 0) navigate(-1);
    else navigate(isAuthenticated ? "/dashboard" : "/");
  };
  const showBack = pathname !== "/";

  return (
    <div className="relative min-h-screen">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-background/90 backdrop-blur-md">
        <div className={`mx-auto flex h-16 w-full ${width} items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6`}>
          <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
            <NavDrawer />
            {showBack && (
              <Button
                variant="ghost"
                size="icon"
                onClick={goBack}
                aria-label={t.goBack}
                title={t.goBack}
                className="size-9 shrink-0 text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-4 rtl:-scale-x-100" />
              </Button>
            )}
            <Brand className="min-w-0" />
          </div>
          <div className="flex min-w-0 shrink items-center gap-1 sm:gap-1.5">
            {isAdmin && (
              <span className="hidden items-center gap-1 rounded-full border border-chart-2/40 bg-chart-2/10 px-2 py-0.5 text-xs font-semibold text-chart-2 sm:inline-flex">
                <ShieldCheck className="size-3.5" />
                {t.admin}
              </span>
            )}
            {headerRight}
            <QuickSwitcher />
            <LanguageSwitcher compact />
            <ThemeToggle />
            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 text-muted-foreground"
                    aria-label={t.account}
                  >
                    <span className="flex size-7 items-center justify-center rounded-[3px] bg-primary text-[11px] font-bold text-primary-foreground">
                      {(user?.name ?? user?.email ?? "?").slice(0, 1).toUpperCase()}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-60">
                  <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
                    {user?.email}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="gap-2">
                    <Link to="/dashboard">
                      <LayoutDashboard className="size-4" />
                      {t.dashboard}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="gap-2">
                    <Link to="/stats">
                      <ChartNoAxesCombined className="size-4" />
                      {t.myStats}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="gap-2">
                    <Link to="/">
                      <Home className="size-4" />
                      {t.appName}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => void signOut()}
                    className="gap-2 text-destructive focus:text-destructive"
                  >
                    <LogOut className="size-4 rtl:-scale-x-100" />
                    {t.signOut}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild size="sm" className="ms-1">
                <Link to="/auth">{t.signIn}</Link>
              </Button>
            )}
          </div>
        </div>
        {crumbs && crumbs.length > 0 && (
          <div className={`mx-auto w-full ${width} px-4 pb-2.5 sm:px-6`}>
            <Breadcrumbs items={crumbs} />
          </div>
        )}
      </header>

      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE }}
        className={`relative z-10 mx-auto w-full ${width} px-4 py-8 sm:px-6 sm:py-10 ${className}`}
      >
        {children}
      </motion.main>

      <InstallPrompt />
      <FeedbackTab />
    </div>
  );
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav className="no-scrollbar flex items-center gap-1 overflow-x-auto text-sm text-muted-foreground">
      {items.map((c, i) => (
        <span key={`${c.label}-${i}`} className="flex shrink-0 items-center gap-1">
          {i > 0 && (
            <span aria-hidden className="px-0.5 text-border">
              /
            </span>
          )}
          {c.to ? (
            <Link
              to={c.to}
              className="rounded-md px-1.5 py-0.5 font-medium transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              {c.label}
            </Link>
          ) : (
            <span className="max-w-[16rem] truncate rounded-md border border-foreground/10 bg-secondary px-1.5 py-0.5 font-semibold text-foreground">
              {c.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

/** Section heading with an icon chip, title, optional subtitle and actions. */
export function PageTitle({
  icon,
  title,
  subtitle,
  actions,
}: {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3.5">
        {icon && (
          <span className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl border border-foreground/10 bg-gradient-to-br from-primary/15 to-violet-500/10 text-primary shadow-[var(--shadow-soft)] icon-bold">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Small labelled metric tile. */
export function StatTile({
  icon,
  label,
  value,
  tone = "primary",
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  tone?: "primary" | "green" | "amber" | "rose" | "violet";
}) {
  const tones: Record<string, string> = {
    primary: "text-primary",
    green: "text-chart-2",
    amber: "text-chart-3",
    rose: "text-destructive",
    violet: "text-chart-4",
  };
  return (
    <div className="card-lift group flex items-center gap-3.5 p-4">
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-xl border border-foreground/10 bg-gradient-to-br from-primary/12 to-violet-500/10 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-3 icon-bold ${tones[tone]}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="font-display text-2xl font-semibold leading-tight tabular-nums">
          <CountUp value={String(value)} />
        </p>
        <p className="truncate text-xs text-muted-foreground sm:text-sm">{label}</p>
      </div>
    </div>
  );
}
