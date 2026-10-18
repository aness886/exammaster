import { useQuery } from "convex/react";
import { useState } from "react";
import { Link } from "react-router";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppShell, PageTitle } from "@/components/AppShell";
import { EmptyState, SearchArt } from "@/components/Illustrations";
import { useI18n, interpolate } from "@/i18n/i18n";
import { CheckCircle2, Search } from "lucide-react";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
const ALL = "all";

/**
 * Search the whole bank by prompt, option text and tags. Students get the paper
 * without the key; an admin additionally sees which option is correct so a bad
 * item is obvious while reviewing.
 */
export default function SearchPage() {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [moduleId, setModuleId] = useState<string>(ALL);
  const [difficulty, setDifficulty] = useState<string>(ALL);
  const modules = useQuery(api.review.listFilterModules);

  const diffArg =
    difficulty === ALL ? undefined : (difficulty as "easy" | "medium" | "hard");
  const results = useQuery(
    api.review.searchQuestions,
    text.trim().length < 2 && moduleId === ALL && difficulty === ALL
      ? "skip"
      : {
          text: text.trim() || undefined,
          moduleId: moduleId === ALL ? undefined : (moduleId as Id<"modules">),
          difficulty: diffArg,
        },
  );

  const list = results ?? [];
  const searching = text.trim().length >= 2 || moduleId !== ALL || difficulty !== ALL;

  return (
    <AppShell
      width="max-w-4xl"
      crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.searchTitle }]}
    >
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <PageTitle
        icon={<Search className="size-5" />}
        title={t.searchTitle}
        subtitle={t.searchBody}
      />

      <div className="surface-premium mt-6 rounded-2xl border border-border/60 p-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
          <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="h-11"
        />
        <Select value={moduleId} onValueChange={setModuleId}>
          <SelectTrigger className="h-11 w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t.searchAllModules}</SelectItem>
            {(modules ?? []).map((m) => (
              <SelectItem key={m._id} value={m._id}>
                {m.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={difficulty} onValueChange={setDifficulty}>
          <SelectTrigger className="h-11 w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t.searchAnyDifficulty}</SelectItem>
            <SelectItem value="easy">{t.diffEasy}</SelectItem>
            <SelectItem value="medium">{t.diffMedium}</SelectItem>
            <SelectItem value="hard">{t.diffHard}</SelectItem>
          </SelectContent>
        </Select>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {!searching ? (
          <EmptyState
            art={<SearchArt className="w-full" />}
            title={t.searchIdleTitle}
            body={t.searchIdleBody}
            action={
              <Button asChild>
                <Link to="/dashboard">{t.browseExams}</Link>
              </Button>
            }
          />
        ) : results === undefined ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            art={<SearchArt className="w-full" />}
            title={t.searchEmptyTitle}
            body={t.searchEmptyBody}
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setText("");
                  setModuleId(ALL);
                  setDifficulty(ALL);
                }}
              >
                {t.clearFilters}
              </Button>
            }
          />
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {interpolate(t.searchResults, { n: list.length })}
            </p>
            {list.map((r) => (
              <Card key={r.question._id} className="card-lift py-0">
                <CardContent className="py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="truncate">
                      {r.examTitle}
                    </Badge>
                    {r.question.difficulty && (
                      <Badge variant="outline">
                        {r.question.difficulty === "easy"
                          ? t.diffEasy
                          : r.question.difficulty === "hard"
                            ? t.diffHard
                            : t.diffMedium}
                      </Badge>
                    )}
                    {(r.question.tags ?? []).map((tag) => (
                      <Badge key={tag} variant="outline" className="text-muted-foreground">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                  <p className="mt-2.5 font-medium leading-relaxed">{r.question.prompt}</p>
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {r.question.options.map((opt, oi) => {
                      const isKey = r.key?.includes(oi) ?? false;
                      return (
                        <div
                          key={oi}
                          className={
                            isKey
                              ? "flex items-center gap-2 rounded-lg border border-chart-2/40 bg-chart-2/10 px-2.5 py-1.5 text-sm text-foreground"
                              : "flex items-center gap-2 rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 text-sm text-muted-foreground"
                          }
                        >
                          <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted text-[10px] font-bold">
                            {LETTERS[oi]}
                          </span>
                          <span className="truncate">{opt}</span>
                          {isKey && <CheckCircle2 className="ms-auto size-3.5 text-chart-2" />}
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
          </>
        )}
      </div>
    </AppShell>
  );
}
