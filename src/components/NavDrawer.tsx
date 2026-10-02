import type { ComponentType } from "react";
import { Link, useLocation } from "react-router";
import { useTheme } from "next-themes";
import {
  BarChart3,
  Bookmark,
  FilePlus2,
  FlaskConical,
  GraduationCap,
  Home,
  Languages,
  LayoutDashboard,
  Menu,
  Monitor,
  Moon,
  NotebookPen,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  Swords,
  Sun,
  Zap,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Brand } from "@/components/Brand";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useI18n } from "@/i18n/i18n";
import { useAccess } from "@/hooks/use-access";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";

interface NavItem {
  to: string;
  icon: ComponentType<{ className?: string }>;
  labelKey: "appName" | "dashboard" | "flashcards" | "bookmarks" | "buySemesterPass" | "yourPass" | "paymentHistory" | "admin" | "signIn" | "myStats" | "missedNav" | "searchNav" | "home" | "concoursNav";
  /** Keep visible even when signed out (the target page handles its own auth redirect). */
  always?: boolean;
  adminOnly?: boolean;
}

// Ordered by how often each destination is actually needed: home first, then
// the day-to-day study loop, then anything administrative.
const SECTIONS: {
  titleKey: "navMain" | "navLearn" | "navPractise" | "navAccount";
  items: NavItem[];
}[] = [
  {
    titleKey: "navMain",
    items: [
      { to: "/", icon: Home, labelKey: "home", always: true },
      { to: "/dashboard", icon: LayoutDashboard, labelKey: "dashboard" },
    ],
  },
  {
    titleKey: "navLearn",
    items: [
      { to: "/missed", icon: NotebookPen, labelKey: "missedNav" },
      { to: "/flashcards", icon: Sparkles, labelKey: "flashcards" },
      { to: "/search", icon: Search, labelKey: "searchNav" },
      { to: "/bookmarks", icon: Bookmark, labelKey: "bookmarks" },
      { to: "/stats", icon: BarChart3, labelKey: "myStats" },
    ],
  },
  {
    titleKey: "navPractise",
    items: [
      { to: "/concours", icon: Swords, labelKey: "concoursNav" },
      { to: "/pricing", icon: Zap, labelKey: "buySemesterPass", always: true },
      { to: "/billing", icon: Receipt, labelKey: "paymentHistory" },
    ],
  },
  {
    titleKey: "navAccount",
    items: [{ to: "/admin", icon: ShieldCheck, labelKey: "admin", adminOnly: true }],
  },
];

/**
 * Hamburger navigation drawer: every feature in the app, grouped into
 * Learn / Practise / Account. Slides in from the start edge (RTL-aware),
 * closes on navigation, and only shows what the current user can access.
 */
export function NavDrawer() {
  const { t, dir, lang, setLang } = useI18n();
  const { theme, setTheme } = useTheme();
  const { isAdmin } = useAccess();
  const { isAuthenticated } = useAuth();
  const { pathname } = useLocation();
  const side = dir === "rtl" ? "right" : "left";

  const isActive = (to: string) =>
    pathname === to || (to !== "/" && pathname.startsWith(`${to}/`));

  return (
    <Sheet>
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={t.navMenu}
          className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
        >
          <Menu className="size-5" />
        </button>
      </SheetTrigger>

      <SheetContent
        side={side}
        className="w-[19rem] gap-0 overflow-y-auto border-border/70 p-0 sm:max-w-[19rem]"
      >
        <SheetTitle className="sr-only">{t.navMenu}</SheetTitle>

        <div className="flex items-center gap-2 px-5 pb-3 pt-6">
          <Brand size="sm" />
        </div>

        {!isAuthenticated && (
          <div className="mx-4 mb-2 flex items-center gap-2.5 rounded-2xl bg-gradient-to-br from-primary/10 to-chart-4/10 p-3.5 ring-1 ring-primary/20">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-chart-4 text-white">
              <GraduationCap className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold leading-tight">{t.appName}</p>
              <Link
                to="/auth"
                className="text-xs font-semibold text-primary underline-offset-2 hover:underline"
              >
                {t.signIn} →
              </Link>
            </div>
          </div>
        )}

        <nav className="flex flex-col gap-5 px-3 pb-3 pt-2">
          {SECTIONS.map((section) => {
            const items = section.items.filter(
              (item) => (!item.adminOnly || isAdmin) && (isAuthenticated || item.always),
            );
            if (items.length === 0) return null;
            return (
              <div key={section.titleKey}>
                <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80">
                  {t[section.titleKey]}
                </p>
                <div className="flex flex-col gap-0.5">
                  {items.map((item) => {
                    const active = isActive(item.to);
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        className={cn(
                          "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                          active
                            ? "bg-primary/10 text-primary"
                            : "text-foreground/80 hover:bg-accent/60 hover:text-foreground",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset transition-colors",
                            active
                              ? "bg-primary/15 text-primary ring-primary/25"
                              : "bg-muted/60 text-muted-foreground ring-foreground/10 group-hover:text-foreground",
                          )}
                        >
                          <item.icon className="size-4" />
                        </span>
                        <span className="truncate">{t[item.labelKey]}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Admin quick action: jump straight to exam creation */}
          {isAdmin && (
            <div>
              <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80">
                {t.admin}
              </p>
              <Link
                to="/create"
                className="group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-foreground/80 transition-colors hover:bg-accent/60 hover:text-foreground"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground ring-1 ring-inset ring-foreground/10 transition-colors group-hover:text-foreground">
                  <FilePlus2 className="size-4" />
                </span>
                <span className="truncate">{t.newExam}</span>
              </Link>
            </div>
          )}

          {/* Preferences: language + theme */}
          <div>
            <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80">
              {t.settings}
            </p>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2">
                <span className="flex items-center gap-3 text-sm font-semibold text-foreground/80">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground ring-1 ring-inset ring-foreground/10">
                    <Languages className="size-4" />
                  </span>
                  {t.language}
                </span>
                <LanguageSwitcher compact />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2">
                <span className="flex items-center gap-3 text-sm font-semibold text-foreground/80">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground ring-1 ring-inset ring-foreground/10">
                    {theme === "dark" ? (
                      <Moon className="size-4" />
                    ) : theme === "light" ? (
                      <Sun className="size-4" />
                    ) : (
                      <Monitor className="size-4" />
                    )}
                  </span>
                  {t.theme}
                </span>
                <div className="flex items-center gap-0.5 rounded-full bg-muted/70 p-0.5">
                  {([
                    { value: "light", icon: Sun },
                    { value: "system", icon: Monitor },
                    { value: "dark", icon: Moon },
                  ] as const).map(({ value, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setTheme(value)}
                      aria-label={value}
                      className={cn(
                        "flex size-6 items-center justify-center rounded-full transition-colors",
                        theme === value
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <Icon className="size-3.5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </nav>

        <div className="mt-auto px-5 pb-6 text-[11px] leading-relaxed text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <FlaskConical className="size-3.5" />
            {t.appName} · {t.landingFooterTag}
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
