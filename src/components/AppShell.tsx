import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowLeft, BarChart3, ShieldCheck, Sparkles, LogOut, Home } from "lucide-react";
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
import { FeedbackTab } from "@/components/FeedbackTab";
import { InstallPrompt } from "@/components/InstallPrompt";
import { NavDrawer } from "@/components/NavDrawer";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/use-auth";
import { useAccess } from "@/hooks/use-access";
import { useI18n } from "@/i18n/i18n";

/** Soft colour blobs + grid that sit behind every page. */
export function AmbientBackdrop({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${className}`}
    >
      <div className="grid-bg absolute inset-0" />
      <div
        className="blob animate-drift -top-40 start-[-10rem] size-[34rem] bg-primary/25"
        style={{ animationDelay: "0s" }}
      />
      <div
        className="blob animate-drift top-1/3 end-[-14rem] size-[30rem] bg-chart-4/20"
        style={{ animationDelay: "-6s" }}
      />
      <div
        className="blob animate-drift bottom-[-16rem] start-1/3 size-[28rem] bg-chart-3/20"
        style={{ animationDelay: "-11s" }}
      />
    </div>
  );
}

export interface Crumb {
  label: string;
  to?: string;
}

/**
 * Shared page chrome: sticky glass header (brand, admin badge, language,
 * theme, account menu) plus an animated page body.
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
      <AmbientBackdrop />

      <header className="sticky top-0 z-40 border-b border-border/60 glass">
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
                className="size-9 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="size-4 rtl:-scale-x-100" />
              </Button>
            )}
            <Brand className="min-w-0" />
          </div>
          <div className="flex min-w-0 shrink items-center gap-1 sm:gap-1.5">
            {isAdmin && (
              <span className="hidden items-center gap-1 rounded-full bg-chart-2/15 px-2.5 py-1 text-xs font-semibold text-chart-2 sm:inline-flex">
                <ShieldCheck className="size-3.5" />
                {t.admin}
              </span>
            )}
            {headerRight}
            <LanguageSwitcher compact />
            <ThemeToggle />
            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-9 rounded-full text-muted-foreground"
                    aria-label={t.account}
                  >
                    <span className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-primary to-chart-4 text-[11px] font-bold text-white">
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
                      <Sparkles className="size-4" />
                      {t.dashboard}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="gap-2">
                    <Link to="/stats">
                      <BarChart3 className="size-4" />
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
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.21, 0.47, 0.32, 0.98] }}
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
              className="rounded-md px-1.5 py-0.5 transition-colors hover:bg-accent/60 hover:text-foreground"
            >
              {c.label}
            </Link>
          ) : (
            <span className="max-w-[16rem] truncate rounded-md bg-accent/50 px-1.5 py-0.5 font-medium text-foreground">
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
          <span className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/15 to-chart-4/15 text-primary ring-1 ring-primary/20">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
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
    primary: "from-primary/18 to-primary/5 text-primary",
    green: "from-chart-2/20 to-chart-2/5 text-chart-2",
    amber: "from-chart-3/22 to-chart-3/5 text-chart-3",
    rose: "from-destructive/20 to-destructive/5 text-destructive",
    violet: "from-chart-4/20 to-chart-4/5 text-chart-4",
  };
  return (
    <div className="card-soft flex items-center gap-3.5 p-4">
      <span
        className={`flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${tones[tone]} ring-1 ring-inset ring-foreground/10`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-xl font-extrabold leading-tight tabular-nums sm:text-2xl">{value}</p>
        <p className="truncate text-xs text-muted-foreground sm:text-sm">{label}</p>
      </div>
    </div>
  );
}
