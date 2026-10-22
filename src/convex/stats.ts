import { getAuthUserId } from "@convex-dev/auth/server";
import { query } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import type { CohortStats, StudentStats } from "../lib/stats-types";
import { bestAccessUntil, hasAnyPass } from "./access";
import { predictMark, rankWeakTopics } from "./studyAnalytics";

/**
 * The statistics "database".
 *
 *  - getMyStats        → one student's full stats record (self service)
 *  - getStudentStats   → the same record for any student (admin only)
 *  - getPlatformStats  → every student rolled up together (admin only)
 *
 * Everything is derived from `attempts` (+ the question snapshot stored on each
 * attempt), so results never drift when an exam is edited or trashed later.
 */

async function requireAdmin(ctx: any): Promise<Id<"users">> {
  const adminId = await getAuthUserId(ctx);
  if (adminId === null) throw new Error("Not signed in");
  const me = await ctx.db.get(adminId);
  if (me?.appRole !== "admin") throw new Error("Admins only");
  return adminId;
}

/** Local (Algiers) day index — days are UTC+1. */
function dayIndex(ms: number): number {
  return Math.floor((ms + 60 * 60 * 1000) / (24 * 60 * 60 * 1000));
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The full per-student record. Shared by the student's own stats page and the
 * admin's per-student drill-down so both always show identical numbers.
 */
async function buildStudentStats(
  ctx: any,
  userId: Id<"users">,
): Promise<StudentStats | null> {
  const user = await ctx.db.get(userId);
  if (!user) return null;

  const attempts = (
    await ctx.db
      .query("attempts")
      .withIndex("by_user", (q: any) => q.eq("userId", userId))
      .collect()
  ).filter((a: any) => a.status === "submitted");

  const exams: any[] = await ctx.db.query("exams").collect();
  const examById = new Map<string, any>(exams.map((e: any) => [e._id as string, e]));
  const modules: any[] = await ctx.db.query("modules").collect();
  const moduleById = new Map<string, any>(
    modules.map((m: any) => [m._id as string, m]),
  );
  const yearById = new Map<string, any>(
    (await ctx.db.query("years").collect()).map((y: any) => [y._id as string, y]),
  );

  // --------------------------------------------------------------- totals
  let questionsAnswered = 0;
  let questionsCorrect = 0;
  let timeMs = 0;
  let practiceRuns = 0;
  let passed = 0;
  let passMarkHits = 0;

  const history: any[] = [];
  const byExam = new Map<string, any>();
  // Per-module rollup for the weak-topic radar, plus the question counts that
  // make "weakest" reflect what was missed rather than only the paper score.
  const byModule = new Map<
    string,
    {
      moduleId: string;
      title: string;
      yearTitle: string;
      pctSum: number;
      runs: number;
      misses: number;
      answered: number;
    }
  >();
  const byTopic = new Map<string, { seen: number; correct: number }>();
  const byDifficulty = new Map<string, { seen: number; correct: number }>();
  const byQuestion = new Map<string, { seen: number; correct: number; prompt: string }>();
  const confidence = { sure: { seen: 0, correct: 0 }, guess: { seen: 0, correct: 0 } };
  const dayMap = new Map<number, { attempts: number; pct: number; timeMs: number }>();

  const questionDocs = new Map<string, any>();

  for (const a of attempts) {
    const at = a.submittedAt ?? a.endsAt;
    const duration = Math.max(0, at - a.startedAt);
    const exam = examById.get(a.examId as unknown as string);
    const mod = exam?.moduleId ? moduleById.get(String(exam.moduleId)) : undefined;
    const passMark = exam?.settings?.passMark ?? 10;
    const ids: Id<"questions">[] = a.questionIds ?? [];
    const results = a.perQuestion ?? [];

    timeMs += duration;
    if (a.mode === "practice") practiceRuns += 1;
    if (typeof a.mark20 === "number") {
      passMarkHits += 1;
      if (a.mark20 >= passMark) passed += 1;
    }

    history.push({
      attemptId: a._id,
      examId: a.examId,
      examTitle: exam?.title ?? "",
      moduleTitle: mod?.title ?? "",
      at,
      pct: a.score ?? 0,
      mark20: a.mark20 ?? 0,
      mode: a.mode ?? "exam",
      durationMs: duration,
      total: results.length || a.answers.length,
    });

    // Exam bucket
    const exKey = a.examId as unknown as string;
    const prev = byExam.get(exKey) ?? {
      examId: a.examId,
      title: exam?.title ?? "",
      moduleTitle: mod?.title ?? "",
      passMark,
      attempts: 0,
      pctSum: 0,
      markSum: 0,
      best: 0,
      bestMark: 0,
      passedCount: 0,
      marked: 0,
      timeMs: 0,
      lastAt: 0,
    };
    prev.attempts += 1;
    prev.pctSum += a.score ?? 0;
    prev.timeMs += duration;
    prev.lastAt = Math.max(prev.lastAt, at);
    if (typeof a.mark20 === "number") {
      prev.marked += 1;
      prev.markSum += a.mark20;
      if (a.mark20 >= passMark) prev.passedCount += 1;
      prev.bestMark = Math.max(prev.bestMark, a.mark20);
    }
    prev.best = Math.max(prev.best, a.score ?? 0);
    byExam.set(exKey, prev);

    // Module bucket for the weak-topic radar. Concours runs have no exam and
    // therefore no module, so they are skipped rather than pooled together.
    if (exam && mod) {
      const mKey = String(mod._id);
      const mb =
        byModule.get(mKey) ??
        {
          moduleId: mKey,
          title: mod.title,
          yearTitle: yearById.get(String(mod.yearId))?.title ?? "",
          pctSum: 0,
          runs: 0,
          misses: 0,
          answered: 0,
        };
      mb.runs += 1;
      mb.pctSum += a.score ?? 0;
      for (const r of results) {
        if (r.status === "unanswered") continue;
        mb.answered += 1;
        if (r.status === "wrong" || r.status === "partial") mb.misses += 1;
      }
      byModule.set(mKey, mb);
    }

    // Day bucket
    const d = dayIndex(at);
    const day = dayMap.get(d) ?? { attempts: 0, pct: 0, timeMs: 0 };
    day.attempts += 1;
    day.pct += a.score ?? 0;
    day.timeMs += duration;
    dayMap.set(d, day);

    // Per-question roll-up (tags / difficulty / hardest questions)
    ids.forEach((qid, i) => {
      const status = results[i]?.status;
      if (!status) return;
      const key = qid as unknown as string;
      if (!questionDocs.has(key)) questionDocs.set(key, null);
      questionsAnswered += 1;
      const correct = status === "correct";
      if (correct) questionsCorrect += 1;

      const conf = a.confidence?.[i] as "sure" | "guess" | undefined;
      if (conf === "sure" || conf === "guess") {
        confidence[conf].seen += 1;
        if (correct) confidence[conf].correct += 1;
      }

      const q = byQuestion.get(key) ?? { seen: 0, correct: 0, prompt: "" };
      q.seen += 1;
      if (correct) q.correct += 1;
      byQuestion.set(key, q);
    });
  }

  // Question metadata (tags, difficulty, prompts) in one batched read.
  const qIds = [...questionDocs.keys()];
  const docs = await Promise.all(qIds.map((id) => ctx.db.get(id as Id<"questions">)));
  docs.forEach((q: any, i: number) => {
    if (!q) return;
    const key = qIds[i];
    const bucket = byQuestion.get(key);
    if (bucket) bucket.prompt = q.prompt;
    for (const tag of q.tags ?? []) {
      const t = byTopic.get(tag) ?? { seen: 0, correct: 0 };
      const per = byQuestion.get(key);
      if (!per) continue;
      t.seen += per.seen;
      t.correct += per.correct;
      byTopic.set(tag, t);
    }
    const diff = q.difficulty ?? "unset";
    const per = byQuestion.get(key);
    if (per) {
      const d = byDifficulty.get(diff) ?? { seen: 0, correct: 0 };
      d.seen += per.seen;
      d.correct += per.correct;
      byDifficulty.set(diff, d);
    }
  });

  const scored = attempts.filter((a: any) => typeof a.score === "number");
  const avg = scored.length
    ? scored.reduce((s: number, a: any) => s + (a.score ?? 0), 0) / scored.length
    : 0;

  const today = dayIndex(Date.now());
  const days = new Set<number>(attempts.map((a: any) => dayIndex(a.submittedAt ?? a.endsAt)));
  const active7 = [...days].filter((d: number) => d >= today - 6).length;
  const active30 = [...days].filter((d: number) => d >= today - 29).length;

  const topicRows = [...byTopic.entries()]
    .map(([tag, v]) => ({
      tag,
      seen: v.seen,
      correct: v.correct,
      accuracy: v.seen ? Math.round((v.correct / v.seen) * 100) : 0,
    }))
    .sort((a, b) => a.accuracy - b.accuracy || b.seen - a.seen);

  return {
    user: {
      _id: user._id,
      name: user.name ?? "",
      email: user.email ?? "",
      hasPass: hasAnyPass(user),
      accessUntil: bestAccessUntil(user),
      streak: streakOf(days, today),
      activeDays: days.size,
      active7,
      active30,
    },
    totals: {
      attempts: attempts.length,
      questionsAnswered,
      questionsCorrect,
      accuracy: questionsAnswered
        ? Math.round((questionsCorrect / questionsAnswered) * 100)
        : 0,
      avgScore: Math.round(avg),
      bestScore: scored.length ? Math.max(...scored.map((a: any) => a.score ?? 0)) : 0,
      passRate: passMarkHits ? Math.round((passed / passMarkHits) * 100) : 0,
      passed,
      examRuns: attempts.length - practiceRuns,
      practiceRuns,
      timeMs,
      avgDurationMs: attempts.length ? Math.round(timeMs / attempts.length) : 0,
      distinctExams: byExam.size,
      lastAt: attempts.length
        ? Math.max(...attempts.map((a: any) => a.submittedAt ?? a.endsAt))
        : null,
    },
    confidence: {
      sure: confidence.sure.seen
        ? Math.round((confidence.sure.correct / confidence.sure.seen) * 100)
        : null,
      guess: confidence.guess.seen
        ? Math.round((confidence.guess.correct / confidence.guess.seen) * 100)
        : null,
      sureSeen: confidence.sure.seen,
      guessSeen: confidence.guess.seen,
    },
    history: history.sort((a, b) => b.at - a.at),
    byExam: [...byExam.values()]
      .map((b) => ({
        examId: b.examId,
        title: b.title,
        moduleTitle: b.moduleTitle,
        passMark: b.passMark,
        attempts: b.attempts,
        avgPct: Math.round(b.pctSum / b.attempts),
        avgMark: b.marked ? round1(b.markSum / b.marked) : null,
        bestPct: b.best,
        bestMark: b.marked ? b.bestMark : null,
        passRate: b.marked ? Math.round((b.passedCount / b.marked) * 100) : null,
        timeMs: b.timeMs,
        lastAt: b.lastAt,
      }))
      .sort((a, b) => b.lastAt - a.lastAt),
    byTopic: topicRows,
    // The five modules worth the student's time next, worst-first.
    weakTopics: rankWeakTopics(
      [...byModule.values()].map((m) => ({
        moduleId: m.moduleId,
        title: m.title,
        yearTitle: m.yearTitle,
        pct: Math.round(m.pctSum / m.runs),
        runs: m.runs,
        misses: m.misses,
        answered: m.answered,
      })),
      { limit: 5 },
    ),
    // Full per-module picture for the mastery breakdown, weakest first.
    mastery: [...byModule.values()]
      .map((m) => ({
        moduleId: m.moduleId,
        title: m.title,
        yearTitle: m.yearTitle,
        pct: Math.round(m.pctSum / m.runs),
        runs: m.runs,
      }))
      .sort((a, b) => a.pct - b.pct),
    // Recent-form estimate on the /20 scale. `reliable` is false until there
    // are enough graded runs for the number to mean anything.
    prediction: predictMark(
      history.map((h: any) => h.pct).filter((p: unknown): p is number => typeof p === "number"),
    ),
    byDifficulty: [...byDifficulty.entries()].map(([level, v]) => ({
      level,
      seen: v.seen,
      accuracy: v.seen ? Math.round((v.correct / v.seen) * 100) : 0,
    })),
    weakestQuestions: [...byQuestion.values()]
      .filter((q) => q.prompt && q.seen > 0)
      .map((q) => ({
        prompt: q.prompt,
        seen: q.seen,
        correct: q.correct,
        accuracy: Math.round((q.correct / q.seen) * 100),
      }))
      .sort((a, b) => a.accuracy - b.accuracy || b.seen - a.seen)
      .slice(0, 12),
    daily: [...dayMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .slice(-30)
      .map(([d, v]) => ({
        day: d,
        attempts: v.attempts,
        avgPct: Math.round(v.pct / v.attempts),
        minutes: Math.round(v.timeMs / 60000),
      })),
  };
}

function streakOf(days: Set<number>, today: number): number {
  let streak = 0;
  let cursor = days.has(today) ? today : today - 1;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

/** The signed-in student's own stats record. */
export const getMyStats = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    return buildStudentStats(ctx, userId);
  },
});

/** The same record for any student — admin only. */
export const getStudentStats = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    await requireAdmin(ctx);
    return buildStudentStats(ctx, userId);
  },
});

/**
 * Every student rolled up into one cohort picture: reach, engagement, results
 * distribution, per-exam and per-question difficulty, and the leaderboards an
 * admin actually acts on (who is drifting, which questions nobody gets right).
 */
export const getPlatformStats = query({
  args: {},
  handler: async (ctx): Promise<CohortStats> => {
    await requireAdmin(ctx);

    const now = Date.now();
    const users = (await ctx.db.query("users").collect()).filter(
      (u: any) => u.appRole !== "admin",
    );
    const attempts = (
      await ctx.db
        .query("attempts")
        .filter((q: any) => q.eq(q.field("status"), "submitted"))
        .collect()
    );
    const exams: any[] = await ctx.db.query("exams").collect();
    const examById = new Map<string, any>(exams.map((e: any) => [e._id as string, e]));
    const modules: any[] = await ctx.db.query("modules").collect();
    const moduleById = new Map<string, any>(
      modules.map((m: any) => [m._id as string, m]),
    );

    const byUser = new Map<string, any[]>();
    for (const a of attempts) {
      const key = a.userId as unknown as string;
      byUser.set(key, [...(byUser.get(key) ?? []), a]);
    }

    const today = dayIndex(now);
    const students = users.map((u: any) => {
      const mine = byUser.get(u._id as unknown as string) ?? [];
      const scored = mine.filter((a: any) => typeof a.score === "number");
      const questions = mine.reduce(
        (s: number, a: any) => s + (a.perQuestion?.length ?? a.answers.length),
        0,
      );
      const correct = mine.reduce(
        (s: number, a: any) =>
          s + (a.perQuestion ?? []).filter((p: any) => p.status === "correct").length,
        0,
      );
      const marks = scored.map((a: any) => a.mark20 as number);
      const lastAt = mine.length
        ? Math.max(...mine.map((a: any) => a.submittedAt ?? a.endsAt))
        : null;
      return {
        _id: u._id,
        name: u.name ?? "",
        email: u.email ?? "",
        hasPass: hasAnyPass(u, now),
        attempts: mine.length,
        questions,
        accuracy: questions ? Math.round((correct / questions) * 100) : null,
        avgScore: scored.length
          ? Math.round(scored.reduce((s: number, a: any) => s + (a.score ?? 0), 0) / scored.length)
          : null,
        bestMark: marks.length ? Math.max(...marks) : null,
        lastAt,
        joinedAt: u._creationTime,
      };
    });

    const practised = students.filter((s) => s.attempts > 0);
    const lastSeen = (ms: number | null) => (ms ? Math.max(0, today - dayIndex(ms)) : null);
    const within = (s: any, days: number) => {
      const d = lastSeen(s.lastAt);
      return d !== null && d < days;
    };

    // Score distribution out of 20 (the Algerian grading scale).
    const buckets = [
      { label: "0–7", min: 0, max: 7.99 },
      { label: "8–9", min: 8, max: 9.99 },
      { label: "10–11", min: 10, max: 11.99 },
      { label: "12–13", min: 12, max: 13.99 },
      { label: "14–15", min: 14, max: 15.99 },
      { label: "16–20", min: 16, max: 21 },
    ];
    const marks = attempts
      .map((a: any) => a.mark20)
      .filter((m: any): m is number => typeof m === "number");
    const distribution = buckets.map((b) => ({
      label: b.label,
      count: marks.filter((m) => m >= b.min && m <= b.max).length,
    }));

    // Daily cohort activity, last 30 days.
    const dayMap = new Map<number, { attempts: number; students: Set<string>; pct: number }>();
    for (const a of attempts) {
      const at = a.submittedAt ?? a.endsAt;
      const d = dayIndex(at);
      const row = dayMap.get(d) ?? { attempts: 0, students: new Set<string>(), pct: 0 };
      row.attempts += 1;
      row.students.add(a.userId as unknown as string);
      row.pct += a.score ?? 0;
      dayMap.set(d, row);
    }
    const daily = [...dayMap.entries()]
      .sort((a, b) => a[0] - b[0])
      .slice(-30)
      .map(([d, v]) => ({
        day: d,
        attempts: v.attempts,
        students: v.students.size,
        avgPct: Math.round(v.pct / v.attempts),
      }));

    // Per-exam and per-module cohort performance.
    const examAgg = new Map<string, any>();
    for (const a of attempts) {
      const key = a.examId as unknown as string;
      const exam = examById.get(a.examId as unknown as string);
      const row = examAgg.get(key) ?? {
        examId: a.examId,
        title: exam?.title ?? "",
        moduleTitle: exam?.moduleId ? (moduleById.get(String(exam.moduleId))?.title ?? "") : "",
        passMark: exam?.settings?.passMark ?? 10,
        attempts: 0,
        students: new Set<string>(),
        pctSum: 0,
        marked: 0,
        passed: 0,
        timeMs: 0,
        lastAt: 0,
      };
      row.attempts += 1;
      row.students.add(a.userId as unknown as string);
      row.pctSum += a.score ?? 0;
      row.timeMs += Math.max(0, (a.submittedAt ?? a.endsAt) - a.startedAt);
      row.lastAt = Math.max(row.lastAt, a.submittedAt ?? a.endsAt);
      if (typeof a.mark20 === "number") {
        row.marked += 1;
        if (a.mark20 >= row.passMark) row.passed += 1;
      }
      examAgg.set(key, row);
    }
    const byExam = [...examAgg.values()]
      .map((r) => ({
        examId: r.examId,
        title: r.title,
        moduleTitle: r.moduleTitle,
        attempts: r.attempts,
        students: r.students.size,
        avgPct: Math.round(r.pctSum / r.attempts),
        passRate: r.marked ? Math.round((r.passed / r.marked) * 100) : null,
        avgMinutes: Math.round(r.timeMs / r.attempts / 60000),
        lastAt: r.lastAt,
      }))
      .sort((a, b) => b.attempts - a.attempts);

    const moduleAgg = new Map<string, { title: string; attempts: number; pct: number }>();
    for (const r of byExam) {
      const key = r.moduleTitle || "other";
      const row = moduleAgg.get(key) ?? { title: r.moduleTitle, attempts: 0, pct: 0 };
      row.attempts += r.attempts;
      row.pct += r.avgPct * r.attempts;
      moduleAgg.set(key, row);
    }
    const byModule = [...moduleAgg.values()]
      .map((r) => ({ title: r.title, attempts: r.attempts, avgPct: Math.round(r.pct / r.attempts) }))
      .sort((a, b) => b.attempts - a.attempts);

    // Cohort-wide question difficulty: what nobody gets right, what everybody does.
    const qAgg = new Map<string, { seen: number; correct: number; prompt: string }>();
    for (const a of attempts) {
      const ids: Id<"questions">[] = a.questionIds ?? [];
      ids.forEach((qid, i) => {
        const status = a.perQuestion?.[i]?.status;
        if (!status) return;
        const key = qid as unknown as string;
        const row = qAgg.get(key) ?? { seen: 0, correct: 0, prompt: "" };
        row.seen += 1;
        if (status === "correct") row.correct += 1;
        qAgg.set(key, row);
      });
    }
    const qKeys = [...qAgg.keys()].slice(0, 400);
    const qDocs = await Promise.all(qKeys.map((id) => ctx.db.get(id as Id<"questions">)));
    qDocs.forEach((q: any, i: number) => {
      const row = qAgg.get(qKeys[i]);
      if (row && q) row.prompt = q.prompt;
    });
    const questionRows = [...qAgg.values()]
      .filter((q) => q.prompt && q.seen >= 1)
      .map((q) => ({
        prompt: q.prompt,
        seen: q.seen,
        accuracy: Math.round((q.correct / q.seen) * 100),
      }));

    const totalQuestions = attempts.reduce(
      (s: number, a: any) => s + (a.perQuestion?.length ?? a.answers.length),
      0,
    );
    const totalCorrect = attempts.reduce(
      (s: number, a: any) =>
        s + (a.perQuestion ?? []).filter((p: any) => p.status === "correct").length,
      0,
    );

    return {
      totals: {
        students: students.length,
        withPass: students.filter((s) => s.hasPass).length,
        active7: practised.filter((s) => within(s, 7)).length,
        active30: practised.filter((s) => within(s, 30)).length,
        neverPractised: students.filter((s) => s.attempts === 0).length,
        paidNoPractice: students.filter((s) => s.hasPass && s.attempts === 0).length,
        attempts: attempts.length,
        questionsAnswered: totalQuestions,
        accuracy: totalQuestions ? Math.round((totalCorrect / totalQuestions) * 100) : 0,
        avgScore: attempts.length
          ? Math.round(attempts.reduce((s: number, a: any) => s + (a.score ?? 0), 0) / attempts.length)
          : 0,
        avgMark: marks.length
          ? round1(marks.reduce((s: number, m: number) => s + m, 0) / marks.length)
          : 0,
        passRate: marks.length
          ? Math.round(
              (marks.filter((m) => m >= 10).length / marks.length) * 100,
            )
          : 0,
        attemptsPerStudent: practised.length
          ? round1(attempts.length / practised.length)
          : 0,
        timeMs: attempts.reduce(
          (s: number, a: any) => s + Math.max(0, (a.submittedAt ?? a.endsAt) - a.startedAt),
          0,
        ),
        contentExams: exams.filter((e: any) => e.deletedAt === undefined).length,
      },
      distribution,
      daily,
      byExam,
      byModule,
      hardestQuestions: questionRows
        .filter((q) => q.seen >= 2)
        .sort((a, b) => a.accuracy - b.accuracy || b.seen - a.seen)
        .slice(0, 12),
      easiestQuestions: questionRows
        .filter((q) => q.seen >= 2)
        .sort((a, b) => b.accuracy - a.accuracy)
        .slice(0, 8),
      students: students.sort((a, b) => b.attempts - a.attempts),
    };
  },
});
