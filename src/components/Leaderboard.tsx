import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/i18n/i18n";
import { Crown, Medal, Trophy, UserCheck, UserX } from "lucide-react";

/**
 * Opt-in leaderboard for one exam. Students stay private until they switch
 * the toggle on, and only ever expose the display name they choose.
 */
export function Leaderboard({ examId }: { examId: Id<"exams"> | string }) {
  const { t } = useI18n();
  const data = useQuery(api.study.getLeaderboard, { examId: examId as Id<"exams"> });
  const setOptIn = useMutation(api.study.setLeaderboardOptIn);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");

  const rows = data?.rows ?? [];
  const joined = data?.myOptIn === true;

  const medalIcon = (rank: number) =>
    rank === 1 ? (
      <Crown className="size-4 text-chart-3" />
    ) : rank === 2 ? (
      <Medal className="size-4 text-muted-foreground" />
    ) : rank === 3 ? (
      <Medal className="size-4 text-chart-5" />
    ) : null;

  return (
    <section className="card-lift mt-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <Trophy className="size-4 text-chart-3" />
            {t.leaderboard}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {joined ? t.joined : t.leaderboardBody}
          </p>
        </div>
        <Button
          variant={joined ? "ghost" : "outline"}
          size="sm"
          className="gap-1.5"
          onClick={() => setOptIn({ optIn: !joined, name: name || undefined })}
        >
          {joined ? <UserX className="size-3.5" /> : <UserCheck className="size-3.5" />}
          {joined ? t.leaveLeaderboard : t.joinLeaderboard}
        </Button>
      </div>

      {joined && editing ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.displayName}
            className="h-9 flex-1"
          />
          <Button
            size="sm"
            onClick={() => {
              void setOptIn({ optIn: true, name });
              setEditing(false);
            }}
          >
            {t.saveSettings}
          </Button>
        </div>
      ) : (
        joined && (
          <Button variant="link" size="sm" className="mt-1 h-auto p-0 text-xs" onClick={() => setEditing(true)}>
            {t.displayName}: {t.edit}
          </Button>
        )
      )}

      <div className="mt-4 space-y-1.5">
        {rows.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">{t.noLeaderboard}</p>
        ) : (
          rows.slice(0, 10).map((r, i) => (
            <motion.div
              key={r.userId}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.25, delay: i * 0.03 }}
              className={
                r.isMe
                  ? "flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/8 px-3 py-2"
                  : "flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-accent/40"
              }
            >
              <span className="flex w-8 shrink-0 items-center justify-center gap-0.5 text-sm font-extrabold tabular-nums text-muted-foreground">
                {medalIcon(r.rank) ?? r.rank}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.name}</span>
              {r.isMe && <Badge variant="outline">{t.account}</Badge>}
              <span className="shrink-0 text-sm font-extrabold tabular-nums text-primary">
                {r.pct}%
              </span>
            </motion.div>
          ))
        )}
      </div>
    </section>
  );
}
