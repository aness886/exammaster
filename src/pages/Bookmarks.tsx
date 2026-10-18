import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { AppShell, PageTitle } from "@/components/AppShell";
import { BookmarkArt, EmptyState } from "@/components/Illustrations";
import { BookmarkButton } from "@/components/BookmarkButton";
import { useI18n } from "@/i18n/i18n";
import { Bookmark, Lightbulb, NotebookPen } from "lucide-react";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;

/** Everything the student starred, each with its private note. */
export default function Bookmarks() {
  const { t } = useI18n();
  const bookmarks = useQuery(api.study.listBookmarks);
  const notes = useQuery(api.study.listNotes);
  const setNote = useMutation(api.study.setNote);
  const [open, setOpen] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const noteFor = (questionId: string) =>
    notes?.find((n) => n.questionId === questionId)?.text ?? "";

  const items = bookmarks ?? [];

  return (
    <AppShell width="max-w-4xl" crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.bookmarks }]}>
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <PageTitle
        icon={<Bookmark className="size-5" />}
        title={t.bookmarks}
        subtitle={t.bookmarksBody}
      />

      <div className="mt-7">
        {bookmarks === undefined ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            art={<BookmarkArt className="w-full" />}
            title={t.noBookmarks}
            body={t.noteEmpty}
            action={
              <Button asChild>
                <Link to="/dashboard">{t.browseExams}</Link>
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {items.map((b) => {
              const q = b.question;
              const keys = q.multi ? (q.correctIndexes ?? [q.correctIndex]) : [q.correctIndex];
              const expanded = open === b._id;
              return (
                <Card key={b._id} className="card-lift py-0">
                  <CardContent className="py-5">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className="min-w-0 flex-1 cursor-pointer"
                        onClick={() => setOpen(expanded ? null : b._id)}
                      >
                        <p className="font-medium leading-relaxed">{q.prompt}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {b.examTitle}
                          {q.multi === true && ` · ${t.typeMultiple}`}
                        </p>
                      </div>
                      <BookmarkButton
                        questionId={q._id}
                        examId={b.examId}
                        compact
                      />
                    </div>

                    {expanded ? (
                      <>
                        <div className="mt-3 space-y-1.5">
                          {q.options.map((opt, oi) => (
                            <div
                              key={oi}
                              className={
                                keys.includes(oi)
                                  ? "flex items-center gap-2.5 rounded-lg border border-chart-2/40 bg-chart-2/10 px-3 py-1.5 text-sm"
                                  : "flex items-center gap-2.5 px-3 py-1.5 text-sm text-muted-foreground"
                              }
                            >
                              <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted text-[10px] font-bold">
                                {LETTERS[oi]}
                              </span>
                              {opt}
                            </div>
                          ))}
                        </div>
                        {q.explanation && (
                          <p className="mt-3 rounded-lg bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground">
                            <span className="font-semibold text-foreground">{t.explanation} </span>
                            {q.explanation}
                          </p>
                        )}

                        {/* Private note */}
                        <div className="mt-4 rounded-xl border border-border/70 bg-muted/30 p-3">
                          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                            <NotebookPen className="size-3.5" />
                            {t.notes}
                          </p>
                          <Textarea
                            value={drafts[b._id] ?? noteFor(q._id)}
                            onChange={(e) =>
                              setDrafts((d) => ({ ...d, [b._id]: e.target.value }))
                            }
                            placeholder={t.notePlaceholder}
                            className="min-h-[70px] text-sm"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            className="mt-2 gap-1.5"
                            onClick={async () => {
                              try {
                                await setNote({
                                  questionId: q._id,
                                  examId: b.examId,
                                  text: drafts[b._id] ?? noteFor(q._id),
                                });
                                toast.success(t.noteSaved);
                              } catch (err) {
                                toast.error(err instanceof Error ? err.message : "Failed to save note.");
                              }
                            }}
                          >
                            {t.saveNote}
                          </Button>
                        </div>
                      </>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-3 gap-1.5 text-muted-foreground"
                        onClick={() => setOpen(expanded ? null : b._id)}
                      >
                        <Lightbulb className="size-3.5" />
                        {t.showAnswer}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
