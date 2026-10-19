import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { withViewTransition } from "@/components/ThemeProvider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/i18n/i18n";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();

  const options = [
    { value: "light", label: t.themeLight, icon: Sun },
    { value: "dark", label: t.themeDark, icon: Moon },
    { value: "system", label: t.themeSystem, icon: Monitor },
  ] as const;

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="group size-8 text-muted-foreground hover:text-primary"
          aria-label={t.theme}
        >
          {/* CSS-driven icon so the trigger is correct even pre-hydration. */}
          <Sun className="size-4 transition-transform duration-300 ease-out group-hover:rotate-[25deg] dark:hidden" />
          <Moon className="hidden size-4 transition-transform duration-300 ease-out group-hover:rotate-[25deg] dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-36">
        <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">{t.theme}</p>
        {options.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => withViewTransition(() => setTheme(option.value))}
            className="flex items-center justify-between gap-2"
          >
            <span className="flex items-center gap-2">
              <option.icon className="size-4" />
              {option.label}
            </span>
            {theme === option.value && <Check className="size-4 text-primary" strokeWidth={3} />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
