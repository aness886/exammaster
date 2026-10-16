import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  ChartNoAxesCombined,
  Bookmark,
  Flame,
  GraduationCap,
  LayoutDashboard,
  MonitorCog,
  NotebookPen,
  Plus,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useAccess } from "@/hooks/use-access";
import { useAuth } from "@/hooks/use-auth";
import { useI18n } from "@/i18n/i18n";

/**
 * ⌘K quick switcher. Wires the unused Command primitives into a real
 * app-wide palette: every section is one keystroke away. Labels reuse the
 * existing nav i18n keys, so no new copy in any language.
 */
export function QuickSwitcher() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { isAdmin } = useAccess();
  const { t } = useI18n();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const items = useMemo(() => {
    const list = [
      { to: "/dashboard", label: t.dashboard, icon: LayoutDashboard },
      { to: "/stats", label: t.myStats, icon: ChartNoAxesCombined },
      { to: "/missed", label: t.missedNav, icon: NotebookPen },
      { to: "/search", label: t.searchNav, icon: Search },
      { to: "/concours", label: t.concoursNav, icon: Flame },
      { to: "/flashcards", label: t.flashcards, icon: GraduationCap },
      { to: "/bookmarks", label: t.bookmarks, icon: Bookmark },
      { to: "/create", label: t.createExamBtn, icon: Plus },
    ];
    if (isAdmin) list.push({ to: "/admin", label: t.admin, icon: MonitorCog });
    return list;
  }, [t, isAdmin]);

  const go = useCallback(
    (to: string) => {
      setOpen(false);
      navigate(to);
    },
    [navigate]
  );

  // The palette is an app tool; the marketing page has its own nav.
  if (!isAuthenticated) return null;

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="hidden size-9 shrink-0 text-muted-foreground hover:text-foreground sm:inline-flex"
        aria-label={t.searchNav}
        title={t.searchNav}
        onClick={() => setOpen(true)}
      >
        <Search className="size-4" />
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title={t.searchNav} description={t.searchNav}>
        <CommandInput placeholder={t.searchNav} />
        <CommandList>
          {items.map((item) => (
            <CommandItem
              key={item.to}
              value={`${item.label} ${item.to}`}
              onSelect={() => go(item.to)}
              className="gap-2.5"
            >
              <item.icon className="size-4 shrink-0 text-primary" />
              <span>{item.label}</span>
            </CommandItem>
          ))}
        </CommandList>
      </CommandDialog>
    </>
  );
}
