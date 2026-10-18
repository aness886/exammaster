import { useQuery } from "convex/react";
import { useState } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { AppShell, PageTitle } from "@/components/AppShell";
import { EmptyState, FlashcardsArt } from "@/components/Illustrations";
import { useI18n, interpolate } from "@/i18n/i18n";
import { ArrowRight, Eye, RotateCcw, Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;

/**
 * Rapid-fire recall drill: the questions the student has missed most often,
 * shown one at a time with instant reveal. No timer, no pressure.
 */
export default function Flashcards() {
  const { t } = useI18n();
  const cards = useQuery(api.study.getFlashcards, { limit: 30 });
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [gotIt, setGotIt] = useState(0);

  const card = cards?.[i];

  const advance = (knew: boolean) => {
    setGotIt((g) => g + (knew ? 1 : 0));
    setRevealed(false);
    setI((n) => (n + 1) % Math.max(1, cards?.length ?? 1));
  };

  return (
    <AppShell width="max-w-3xl" crumbs={[{ label: t.dashboardShort, to: "/dashboard" }, { label: t.flashcards }]}>
      {/* Animated gradient orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>
      <PageTitle
        icon={<Sparkles className="size-5" />}
        title={t.flashcards}
        subtitle={t.flashcardsBody}
      />

      <div className="mt-7">
        {cards === undefined ? (
          <div className="space-y-3">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : !card ? (
          <EmptyState
            art={<FlashcardsArt className="w-full" />}
            title={t.noFlashcards}
            body={t.noHistory}
            action={
              <Button asChild>
                <Link to="/dashboard">{t.browseExams}</Link>
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">
                {interpolate(t.cardOf, { i: i + 1, n: cards.length })}
              </p>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ThumbsUp className="size-3.5 text-chart-2" />
                {gotIt}
              </span>
            </div>
            <Progress
              value={cards.length ? ((i + 1) / cards.length) * 100 : 0}
              className="mt-2 h-2"
            />

            <motion.div
              key={i}
              initial={{ opacity: 0, y: 16, rotateX: -8 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.35, ease: [0.21, 0.47, 0.32, 0.98] }}
              className="mt-5"
            >
              <Card className="card-lift py-0">
                <CardContent className="py-6">
                  <p className="text-[15px] font-medium leading-relaxed">
                    {card.question.prompt}
                  </p>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {card.examTitle} · {card.missCount} {t.wrong.toLowerCase()}
                  </p>

                  {revealed ? (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-4 space-y-1.5"
                    >
                      {card.question.options.map((opt, oi) => {
                        const keys = card.question.multi
                          ? (card.question.correctIndexes ?? [card.question.correctIndex])
                          : [card.question.correctIndex];
                        return (
                          <div
                            key={oi}
                            className={
                              keys.includes(oi)
                                ? "flex items-center gap-2.5 rounded-xl border border-chart-2/40 bg-chart-2/10 px-3.5 py-2 text-sm font-medium"
                                : "flex items-center gap-2.5 px-3.5 py-2 text-sm text-muted-foreground"
                            }
                          >
                            <span className="flex size-5 shrink-0 items-center justify-center rounded bg-muted text-[10px] font-bold">
                              {LETTERS[oi]}
                            </span>
                            {opt}
                          </div>
                        );
                      })}
                      {card.question.explanation && (
                        <p className="mt-3 rounded-lg bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground">
                          <span className="font-semibold text-foreground">{t.explanation} </span>
                          {card.question.explanation}
                        </p>
                      )}
                    </motion.div>
                  ) : (
                    <div className="mt-6 flex justify-center">
                      <Button onClick={() => setRevealed(true)} className="h-11 gap-2 px-6">
                        <Eye className="size-4" />
                        {t.showAnswer}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>

            {revealed && (
              <div className="mt-4 flex justify-center gap-2">
                <Button variant="outline" onClick={() => advance(false)} className="gap-2">
                  <ThumbsDown className="size-4" />
                  {t.again}
                </Button>
                <Button onClick={() => advance(true)} className="gap-2">
                  <ThumbsUp className="size-4" />
                  {t.gotIt}
                </Button>
              </div>
            )}

            <div className="mt-5 flex justify-center">
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-muted-foreground"
                onClick={() => {
                  setRevealed(false);
                  setI(0);
                  setGotIt(0);
                }}
              >
                <RotateCcw className="size-3.5" />
                {t.retry}
                <ArrowRight className="size-3.5 rtl:-scale-x-100" />
              </Button>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
