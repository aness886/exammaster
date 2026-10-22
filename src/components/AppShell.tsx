import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowLeft, ChartNoAxesCombined, ShieldCheck, LayoutDashboard, LogOut, Home, UserRound } from "lucide-react";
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
import { ThemeSwitch } from "@/components/ThemeSwitch";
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
  width = "w-full",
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
      {/* Vercel Exact Header — fixed to avoid sticky+dropdown layout shifts */}
      <header className="fixed top-0 left-0 right-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur-xl">
        <div className={`mx-auto flex h-14 w-full shrink-0 ${width} items-center justify-between gap-3 px-5`}>
          <div className="flex min-w-0 shrink-0 items-center gap-2">
            <NavDrawer />
            {showBack && (
              <Button
                variant="ghost"
                size="icon"
                onClick={goBack}
                aria-label={t.goBack}
                title={t.goBack}
                className="size-7 text-muted-foreground hover:text-foreground transition-colors duration-100"
              >
                <ArrowLeft className="size-3.5 rtl:-scale-x-100" />
              </Button>
            )}
            <Brand />
          </div>

          {/* Desktop nav links - Vercel exact style */}
          <nav className="hidden items-center gap-8 text-sm font-medium text-muted-foreground md:flex">
            <a href="/dashboard" className="transition-colors duration-100 hover:text-foreground">
              {t.dashboardShort}
            </a>
            <a href="#features" className="transition-colors duration-100 hover:text-foreground">
              {t.landingFeatures}
            </a>
            <a href="#how" className="transition-colors duration-100 hover:text-foreground">
              {t.landingHowNav}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <QuickSwitcher />
            <LanguageSwitcher compact />
            <ThemeSwitch />
                        {isAuthenticated ? (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground hover:text-foreground"
                    aria-label={t.account}
                  >
                    <span className="flex size-6 items-center justify-center rounded-md bg-secondary text-[11px] font-bold text-foreground dark:bg-foreground dark:text-background">
                      {(user?.name ?? user?.email ?? "?").slice(0, 1).toUpperCase()}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-52 border border-border bg-background/95 p-1 backdrop-blur-xl">
                  <div className="px-2 py-1.5 text-xs text-muted-foreground">
                    {user?.name ? (
                      <>
                        <span className="block truncate font-medium text-foreground">{user.name}</span>
                        <span className="block truncate">{user.email}</span>
                      </>
                    ) : (
                      user?.email
                    )}
                  </div>
                  <DropdownMenuSeparator className="my-1 bg-[oklch(1_0_0/0.1)]" />
                  <DropdownMenuItem asChild className="gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary">
                    <Link to="/">
                      <Home className="size-4" />
                      {t.appName}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary">
                    <Link to="/dashboard">
                      <LayoutDashboard className="size-4" />
                      {t.dashboard}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary">
                    <Link to="/stats">
                      <ChartNoAxesCombined className="size-4" />
                      {t.myStats}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary">
                    <Link to="/profile">
                      <UserRound className="size-4" />
                      {t.profile}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="my-1 bg-[oklch(1_0_0/0.1)]" />
                  <DropdownMenuItem
                    onClick={() => void signOut()}
                    className="gap-2 rounded-md px-2 py-1.5 text-sm text-red-400 hover:bg-secondary hover:text-red-300"
                  >
                    <LogOut className="size-4 rtl:-scale-x-100" />
                    {t.signOut}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex items-center gap-1.5">
                <Button asChild size="sm" variant="ghost" className="hidden sm:inline-flex text-muted-foreground hover:text-foreground px-3 h-8">
                  <Link to="/auth">{t.signIn}</Link>
                </Button>
                <Button asChild size="sm" variant="premium" className="h-8 px-4 text-xs font-semibold">
                  <Link to="/auth">{t.getStarted}</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
        {crumbs && crumbs.length > 0 && (
          <div className={`mx-auto w-full ${width} border-t border-border px-5 py-1.5`}>
            <Breadcrumbs items={crumbs} />
          </div>
        )}
      </header>

      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
        className={`relative z-10 mx-auto w-full ${width} px-5 ${crumbs && crumbs.length > 0 ? "pt-28" : "pt-20"} py-8`}
      >
        {children}
      </motion.main>

      <InstallPrompt />
      {(pathname === "/" || pathname === "/dashboard") && <FeedbackTab />}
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
          <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary">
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
        className={`flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary ${tones[tone]}`}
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

