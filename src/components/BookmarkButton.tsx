import { useMutation, useQuery } from "convex/react";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { Star } from "lucide-react";
import { motion } from "framer-motion";
import { useI18n } from "@/i18n/i18n";
import { toast } from "sonner";

/**
 * Star toggle for a question. Reads the caller's bookmark list reactively so
 * the state stays in sync across the runner and the review pages.
 */
export function BookmarkButton({
  questionId,
  examId,
  compact = false,
}: {
  questionId: Id<"questions"> | string;
  examId?: Id<"exams"> | string;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const bookmarks = useQuery(api.study.listBookmarkedQuestionIds);
  const toggle = useMutation(api.study.toggleBookmark);

  const active = (bookmarks ?? []).includes(questionId as Id<"questions">);

  return (
    <button
      type="button"
      disabled={!examId}
      onClick={() => {
        if (!examId) return;
        toggle({ questionId: questionId as Id<"questions">, examId: examId as Id<"exams"> }).catch((err) =>
          toast.error(err instanceof Error ? err.message : String(err)),
        );
      }}
      title={active ? t.bookmarked : t.bookmark}
      aria-label={active ? t.bookmarked : t.bookmark}
      className={
        active
          ? compact
            ? "flex size-8 items-center justify-center rounded-lg bg-chart-3/18 text-chart-3 transition-colors hover:bg-chart-3/25"
            : "flex items-center gap-1.5 rounded-full bg-chart-3/18 px-3 py-1.5 text-xs font-semibold text-chart-3 ring-1 ring-chart-3/30 transition-colors hover:bg-chart-3/25"
          : compact
            ? "flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent/60 hover:text-chart-3"
            : "flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/60 hover:text-chart-3"
      }
      aria-pressed={active}
    >
      <motion.span
        key={String(active)}
        aria-hidden
        className="flex"
        initial={{ scale: 0.6 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 520, damping: 22 }}
      >
        <Star className={`size-3.5 ${active ? "fill-current" : ""}`} />
      </motion.span>
      {!compact && (active ? t.bookmarked : t.bookmark)}
    </button>
  );
}
