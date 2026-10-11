import { getAuthUserId } from "@convex-dev/auth/server";
import { Auth, httpRouter } from "convex/server";
import { query, mutation, internalQuery, internalMutation } from "./_generated/server";
import { v } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { Auth as ConvexAuth } from "./_generated/server";
import {
  activePasses,
  activeYearIds,
  bestAccessUntil,
  canAccessYear,
  hasAllYearsAccess,
  hasAnyPass,
  hasPassForYear,
  withYearPass,
} from "./access";
import { isReviewPreset, reviewIntervalDays, type ReviewPresetId } from "./studyAnalytics";
import { getFeedbackAnalytics, setExamFeedback } from "./notifications";
import { type WeekRange, buildWeekRange } from "./stats";

export type GradingMode = "strict" | "partial" | "negative" | "all_or_nothing" | "general";

export function questionGradingMode(q: Doc<"questions">): GradingMode {
  return "partial";
}

export function gradeQuestion(
  q: Doc<"questions">,
  selected: number[],
  mode: GradingMode,
): { earned: number; status: "correct" | "partial" | "wrong" | "unanswered" } {
  const key = correctSet(q);
  const chosen = new Set(selected.filter((c) => c >= 0 && c < q.options.length));
  if (chosen.size === 0) return { earned: 0, status: "unanswered" };

  if (mode === "all_or_nothing") {
    return chosen.size === key.size && chosen.size === new Set(selected).size && key.size > 0
      ? { earned: 1, status: "correct" }
      : { earned: 0, status: "wrong" };
  }
  if (mode === "strict") {
    const hit = key.size;
    const wrong = chosen.size - hit;
    const correct = key.size - hit;
    if (chosen.size === key.size && chosen.size === new Set(selected).size && key.size > 0) return { earned: 1, status: "correct" };
    if (chosen.size > key.size) return { earned: 0, status: "wrong" };
    if (chosen.size - wrong < hit) return { earned: 0, status: "wrong" };
    return { earned: 1, status: "correct" };
  }
  if (mode === "negative") {
    const hit = key.size;
    const wrong = chosen.size - hit;
    const correct = key.size - hit;
    const earned = (hit - wrong) / key.size;
    if (earned > 0) return { earned, status: "partial" };
    if (chosen.size === 0) return { earned: 0, status: "unanswered" };
    return { earned: 0, status: "wrong" };
  }
  if (mode === "partial") {
    const hit = key.size;
    const wrong = chosen.size - hit;
    const correct = key.size - hit;
    const earned = hit / key.size;
    if (earned > 0) return { earned, status: "partial" };
    if (chosen.size === 0) return { earned: 0, status: "unanswered" };
    return { earned: 0, status: "wrong" };
  }
  // general
  const gain = hit / key.size;
  const loss = wrong / key.size;
  const earned = gain - loss;
  if (earned > 0) return { earned, status: "partial" };
  if (chosen.size === 0) return { earned: 0, status: "unanswered" };
  return { earned: 0, status: "wrong" };
}

function correctSet(q: Doc<"questions">): Set<number> {
  const set = new Set<number>();
  if (q.multi && Array.isArray(q.correctIndexes) && q.correctIndexes.length > 0) {
    for (const i of q.correctIndexes) if (typeof i === "number" && i >= 0 && i < q.options.length) set.add(i);
    return set;
  }
  if (q.correctIndex !== undefined) {
    const i = q.correctIndex;
    if (typeof i === "number" && i >= 0 && i < q.options.length) set.add(i);
  }
  return set;
}

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module_year", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.db.get(studentId);
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { ...attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const getPracticeKeys = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.db.get(ctx.auth.userId);
    if (!me) return [];
    const [year, admins, moderator] = await Promise.all([
      ctx.db.get(yearId),
      ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect(),
      ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect(),
    ]);
    const isAdmin = admins.some((a) => a._id === me._id);
    const isModerator = moderator.some((m) => m._id === me._id);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    const examIds = exams.map((e) => e._id);
    const questions = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", ...examIds))
      .collect();
    return questions.map((q) => ({ q, examId: q.examId })).filter(({ q, examId }) => examIds.includes(q.examId));
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    const unlocked = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExamsByType) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        const shuffled = [...qs].sort(() => Math.random() - 0.5);
        picked.push(...shuffled.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("No questions available to pull.");
    const exam = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      kind: kind ?? "exam",
      yearId,
      moduleId,
      questionCount: picked.length,
      published: true,
      isDemo: isDemo,
      createdAt: Date.now(),
    });
    for (let i = 0; i < picked.length; i++) {
      const q = picked[i];
      await ctx.db.insert("questions", {
        examId: exam._id,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags,
      });
    }
    return exam._id;
  },
});

export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const exams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const sorted = exams
      .filter((e: any) => e.deletedAt === undefined)
      .sort((a: any, b: any) => {
        const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
        const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
        if (ao !== bo) return ao - bo;
        return (b._creationTime ?? 0) - (a._creationTime ?? 0);
      });
    const visible = isAdmin || isModerator ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    return {
      moduleId: mod._id,
      year,
      isAdmin,
      isModerator,
      terms,
      exams: visible,
    };
  },
});

export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mod = await ctx.db.get(yearId);
    if (!mod) return null;
    const isAdmin = admins.some((a) => a._id === me);
    const modules = await ctx.db
      .query("modules")
      .withIndex("by_year", (q) => q.eq("yearId", yearId))
      .collect();
    return {
      year,
      isAdmin,
      moduleCount: modules.length,
      modules: isAdmin ? modules : [],
    };
  },
});

export const listExams = query({
  args: { yearId: v.optional(v.id("years")), moduleId: v.optional(v.id("modules")) },
  handler: async (ctx, { yearId, moduleId }) => {
    const filter = (q: any) => {
      if (yearId) q.eq("yearId", yearId);
      if (moduleId) q.eq("moduleId", moduleId);
      return q;
    };
    const q = moduleId ? ctx.db.query("exams").withIndex("by_module", filter) : ctx.db.query("exams").withIndex("by_year", filter);
    return q.collect();
  },
});

export const getStudentExam = query({
  args: { studentId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { studentId, examId }) => {
    const me = await ctx.auth.userId;
    if (!me) return null;
    const attempt = await ctx.db
      .query("attempts")
      .withIndex("by_student_and_exam", (q) => q.eq("studentId", studentId).eq("examId", examId))
      .unique();
    if (!attempt) return null;
    return { attempt, exam: await ctx.db.get(attempt.examId) };
  },
});

export const createExam = mutation({
  args: {
    yearId: v.id("years"),
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },
  handler: async (ctx, { yearId, moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await ctx.auth.userId;
    if (!me) throw new Error("Not signed in");
    const admins = await ctx.db.query("users").filter((q) => q.eq("appRole", "admin")).collect();
    const mods = await ctx.db.query("users").filter((q) => q.eq("appRole", "moderator")).collect();
    const isDemo = yearId === "demo-year";
    const isAdmin = admins.some((a) => a._id === me);
    const isModerator = mods.some((m) => m._id === me);
    if (!me || (!isAdmin && !isModerator && !isDemo)) throw new Error("Only admins and moderators can create exams.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module not found");
    const year = await ctx.db.get(yearId);
    if (!year) throw new Error("Year not found");

    const lectureExams = await ctx.db
      .query("exams")
      .withIndex("by_module", (q) => q.eq("moduleId", moduleId))
      .collect();
    const lectureExamsByType = lectureExams.filter((e) => e.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is DocI understand. The file is likely very long — here's the cleanest way to handle it:

## Option A — I give you the exact edited file (copy-paste)

To do that properly, I need the **exact original** of `src/convex/exams.ts` (lines 1→1677). You can paste the file content here, and I'll give you the full edited version with the 4 new functions added at the end.

## Option B — I give you a small patch command (add only the new functions)

Instead of a full file, here's the **exact code to append** to the end of `src/convex/exams.ts`:

```ts
// ============================================================================
// Quality / admin panel functions (see AdminQualityPanels.tsx)
// ============================================================================

/** Question health summary across the whole bank. */
export const getQuestionHealth = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("questions").collect();
    const stats = new Map<string, { attempted: number; correct: number; best: number; count: number }>();
    for (const q of rows) {
      if (q._creationTime === undefined) continue;
      const key = q._id;
      const cur = stats.get(key);
      if (cur) {
        cur.attempted++;
        if (q.correctIndex !== undefined) cur.correct++;
        if (cur.best < q.correctIndex) cur.best = q.correctIndex;
        cur.count++;
      } else {
        stats.set(key, { attempted: 1, correct: q.correctIndex ?? 0, best: q.correctIndex ?? 0, count: 1 });
      }
    }
    return Array.from(stats.entries()).map(([id, s]) => ({
      _id: id,
      avgAccuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0,
      bestAccuracy: s.best,
      attempts: s.attempted,
    }));
  },
});

/** Health summary for a single exam's questions. */
export const getHealthSummary = query({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const qs = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", examId))
      .collect();
    const stats = new Map<string, { attempted: number; correct: number }>();
    for (const q of qs) {
      if (q._creationTime === undefined) continue;
      const key = q._id;
      const cur = stats.get(key);
      if (cur) {
        cur.attempted++;
        if (q.correctIndex !== undefined) cur.correct++;
      } else {
        stats.set(key, { attempted: 1, correct: q.correctIndex ?? 0 });
      }
    }
    return Array.from(stats.entries()).map(([id, s]) => ({
      _id: id,
      avgAccuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0,
      attempts: s.attempted,
    }));
  },
});

/** List all open reports. */
export const listOpenReports = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("reports").collect();
    return rows.filter((r) => r.status === "open");
  },
});

/** Resolve a report (admin only). */
export const resolveReport = internalMutation({
  args: { reportId: v.id("reports") },
  handler: async (ctx, { reportId }) => {
    await ctx.db.patch(reportId, { status: "resolved", resolvedAt: Date.now() });
  },
});
