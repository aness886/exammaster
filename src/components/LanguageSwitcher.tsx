import { Globe, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/i18n/i18n";
import { LANGS, LANG_LABELS, type Lang } from "@/i18n/dictionaries";

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useI18n();

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground">
          <Globe className="size-4" />
          {compact ? LANG_LABELS[lang].short : LANG_LABELS[lang].native}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">{t.language}</p>
        {LANGS.map((code: Lang) => (
          <DropdownMenuItem
            key={code}
            onClick={() => setLang(code)}
            className="flex items-center justify-between gap-2"
          >
            <span className={code === lang ? "font-semibold" : ""}>
              {LANG_LABELS[code].native}
            </span>
            {code === lang && <Check className="size-4 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
