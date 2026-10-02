import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";

/**
 * Admin content tooling: search the whole question bank, duplicate exams and
 * modules as templates, move/copy questions between exams, and reorder the
 * content tree with drag & drop.
 */

async function requireAdmin(ctx: any): Promise<Id<"users">> {
  const user = await ctx.auth.getUserIdentity();
  if (!user) throw new Error("Not signed in");
  const row = await ctx.db.get(user.subject as Id<"users">);
  if (!row || row.appRole !== "admin") throw new Error("Admin only.");
  return row._id as Id<"users">;
}

async function requireUser(ctx: any): Promise<Id<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not signed in");
  return identity.subject as Id<"users">;
}

/**
 * The title of a year, or null if it is gone. Public on purpose: the checkout
 * action labels the pass with the year it unlocks, and any signed-in student
 * may read year names (they are already shown on the pricing page).
 */
export const getYearTitle = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const year = await ctx.db.get(yearId);
    return year ? { title: year.title } : null;
  },
});

/** Fields copied when cloning a question into another exam. */
function questionPayload(q: Doc<"questions">) {
  return {
    prompt: q.prompt,
    options: q.options,
    correctIndex: q.correctIndex,
    correctIndexes: q.correctIndexes,
    multi: q.multi,
    explanation: q.explanation,
    difficulty: q.difficulty,
    points: q.points,
    tags: q.tags,
    lectureId: q.lectureId,
  };
}

// ---------------------------------------------------------------- search

/**
 * Search the whole question bank by prompt text and/or tag. Admin sees every
 * question; students only see published exams' questions.
 */
export const searchQuestions = query({
  args: {
    text: v.optional(v.string()),
    tags: v.optional(v.array(v.string())),
    examId: v.optional(v.id("exams")),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const me = await ctx.db.get(identity.subject as Id<"users">);
    const isAdmin = me?.appRole === "admin";

    const all = await ctx.db.query("questions").collect();
    const exams = await ctx.db.query("exams").collect();
    const examById = new Map(exams.map((e) => [e._id, e]));
    const modules = await ctx.db.query("modules").collect();
    const moduleById = new Map(modules.map((m) => [m._id, m]));

    const needle = args.text?.trim().toLowerCase() ?? "";
    const wantTags = (args.tags ?? []).map((t) => t.toLowerCase());

    const matches = all
      .filter((q) => {
        const exam = examById.get(q.examId);
        if (!exam) return false;
        if (!isAdmin && exam.published === false) return false;
        if (args.examId && q.examId !== args.examId) return false;
        if (needle && !q.prompt.toLowerCase().includes(needle)) return false;
        if (wantTags.length > 0) {
          const tags = (q.tags ?? []).map((t) => t.toLowerCase());
          if (!wantTags.every((t) => tags.includes(t))) return false;
        }
        return true;
      })
      .sort((a, b) => a.order - b.order)
      .slice(0, Math.max(1, Math.min(100, args.limit ?? 30)));

    return matches.map((q) => {
      const exam = examById.get(q.examId)!;
      const mod = exam.moduleId ? moduleById.get(exam.moduleId) : undefined;
      return {
        _id: q._id,
        examId: q.examId,
        examTitle: exam.title,
        moduleTitle: mod?.title ?? null,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.correctIndexes,
        multi: q.multi,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags ?? [],
      };
    });
  },
});

/** Every tag in use, with a question count — powers the editor's tag picker. */
export const listTags = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const counts = new Map<string, number>();
    for (const q of await ctx.db.query("questions").collect()) {
      for (const tag of q.tags ?? []) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  },
});

// ---------------------------------------------------------------- duplication

/** Copy an exam with all of its questions (admin only). Returns the new id. */
export const duplicateExam = mutation({
  args: { examId: v.id("exams"), title: v.optional(v.string()) },
  handler: async (ctx, { examId, title }) => {
    await requireAdmin(ctx);
    const src = await ctx.db.get(examId);
    if (!src) throw new Error("Exam not found");

    const qs = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", examId))
      .order("asc")
      .collect();

    const newExamId = await ctx.db.insert("exams", {
      title: (title?.trim() || `${src.title} (copy)`).trim(),
      subject: src.subject,
      durationMinutes: src.durationMinutes,
      questionCount: qs.length,
      published: false, // copies start as a draft so they're reviewed first
      yearId: src.yearId,
      moduleId: src.moduleId,
      kind: src.kind,
      settings: src.settings,
    });
    for (let i = 0; i < qs.length; i++) {
      await ctx.db.insert("questions", { examId: newExamId, order: i, ...questionPayload(qs[i]) });
    }
    return newExamId;
  },
});

/** Copy a module with every lecture/exam it holds (admin only). */
export const duplicateModule = mutation({
  args: { moduleId: v.id("modules"), title: v.optional(v.string()) },
  handler: async (ctx, { moduleId, title }) => {
    await requireAdmin(ctx);
    const src = await ctx.db.get(moduleId);
    if (!src) throw new Error("Module not found");
    const siblings = await ctx.db
      .query("modules")
      .withIndex("by_year_id", (q) => q.eq("yearId", src.yearId))
      .collect();

    const newModuleId = await ctx.db.insert("modules", {
      yearId: src.yearId,
      title: (title?.trim() || `${src.title} (copy)`).trim(),
      order: siblings.length,
    });

    const exams = await ctx.db
      .query("exams")
      .filter((q: any) => q.eq(q.field("moduleId"), moduleId))
      .collect();

    // Copy the module's semesters/trimesters so the clone keeps the same split.
    const srcTerms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q: any) => q.eq("moduleId", moduleId))
      .collect();
    const termCopy = new Map<string, Id<"terms">>();
    for (const term of srcTerms) {
      termCopy.set(
        term._id,
        await ctx.db.insert("terms", {
          moduleId: newModuleId,
          title: term.title,
          kind: term.kind,
          order: term.order,
        }),
      );
    }

    for (const exam of exams) {
      const qs = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", exam._id))
        .order("asc")
        .collect();
      const newExamId = await ctx.db.insert("exams", {
        title: exam.title,
        subject: exam.subject,
        durationMinutes: exam.durationMinutes,
        questionCount: qs.length,
        published: false,
        yearId: src.yearId,
        moduleId: newModuleId,
        kind: exam.kind,
        settings: exam.settings,
        termId: exam.termId ? termCopy.get(exam.termId) : undefined,
      });
      for (let i = 0; i < qs.length; i++) {
        await ctx.db.insert("questions", {
          examId: newExamId,
          order: i,
          ...questionPayload(qs[i]),
        });
      }
    }
    return newModuleId;
  },
});

// ---------------------------------------------------------------- move / copy

/**
 * Copy questions from one exam into another (the "build from the bank"
 * flow). Returns how many were added.
 */
export const copyQuestionsToExam = mutation({
  args: {
    sourceExamId: v.id("exams"),
    targetExamId: v.id("exams"),
    questionIds: v.array(v.id("questions")),
    // Copy every question of the source exam (the "clone into…" flow).
    all: v.optional(v.boolean()),
  },
  handler: async (ctx, { sourceExamId, targetExamId, questionIds, all }) => {
    await requireAdmin(ctx);
    const target = await ctx.db.get(targetExamId);
    if (!target) throw new Error("Target exam not found");

    const existing = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", targetExamId))
      .collect();
    let order = existing.length;

    const sources = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", sourceExamId))
      .collect();
    const byId = new Map(sources.map((q) => [q._id, q]));

    let added = 0;
    for (const q of all ? sources.sort((a, b) => a.order - b.order) : questionIds.map((id) => byId.get(id))) {
      if (!q) continue;
      await ctx.db.insert("questions", { examId: targetExamId, order: order++, ...questionPayload(q) });
      added++;
    }
    await ctx.db.patch(targetExamId, { questionCount: order });
    return added;
  },
});

/**
 * Move questions to a different position inside their own exam — this is what
 * a drag & drop reorder writes. `orderedIds` is the full new sequence.
 */
export const reorderQuestions = mutation({
  args: { examId: v.id("exams"), orderedIds: v.array(v.id("questions")) },
  handler: async (ctx, { examId, orderedIds }) => {
    await requireAdmin(ctx);
    // Verify ownership so a reordered list can't reach across exams.
    const owned = await ctx.db
      .query("questions")
      .filter((q) => q.eq(q.field("examId"), examId))
      .collect();
    const ownedIds = new Set(owned.map((q) => q._id));
    for (const id of orderedIds) {
      if (!ownedIds.has(id)) throw new Error("Question does not belong to this exam");
    }
    for (let i = 0; i < orderedIds.length; i++) {
      await ctx.db.patch(orderedIds[i], { order: i });
    }
  },
});

/** Drag & drop reorder for modules inside a year. */
export const reorderModules = mutation({
  args: { yearId: v.id("years"), orderedIds: v.array(v.id("modules")) },
  handler: async (ctx, { yearId, orderedIds }) => {
    await requireAdmin(ctx);
    for (let i = 0; i < orderedIds.length; i++) {
      await ctx.db.patch(orderedIds[i], { yearId, order: i });
    }
  },
});

/** Drag & drop reorder for exams/lectures inside a module. */
export const reorderExams = mutation({
  args: {
    moduleId: v.id("modules"),
    orderedIds: v.array(v.id("exams")),
  },
  handler: async (ctx, { moduleId, orderedIds }) => {
    await requireAdmin(ctx);
    // Verify ownership so a reorder can't reach into another module.
    const owned = await ctx.db
      .query("exams")
      .filter((q) => q.eq(q.field("moduleId"), moduleId))
      .collect();
    const ownedIds = new Set(owned.map((e) => e._id));
    for (const id of orderedIds) {
      if (!ownedIds.has(id)) throw new Error("Exam does not belong to this module");
    }
    // `order` is shared across a module's lectures and exams; encode the
    // position so the UI can sort each section by it.
    for (let i = 0; i < orderedIds.length; i++) {
      await ctx.db.patch(orderedIds[i], { order: i });
    }
  },
});

/** Attach or remove tags on a single question. */
export const setQuestionTags = mutation({
  args: { questionId: v.id("questions"), tags: v.array(v.string()) },
  handler: async (ctx, { questionId, tags }) => {
    await requireAdmin(ctx);
    const clean = Array.from(
      new Set(
        tags
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 8),
      ),
    );
    await ctx.db.patch(questionId, { tags: clean.length ? clean : undefined });
  },
});

// ---------------------------------------------------------------- practice deck

/** Questions of one module, for the flashcard drill scoped to a subject. */
export const getModuleFlashcards = query({
  args: { moduleId: v.id("modules"), limit: v.optional(v.number()) },
  handler: async (ctx, { moduleId, limit }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    const me = await ctx.db.get(identity.subject as Id<"users">);
    const isAdmin = me?.appRole === "admin";

    const exams = await ctx.db
      .query("exams")
      .filter((q: any) => q.eq(q.field("moduleId"), moduleId))
      .collect();
    const visible = exams.filter((e) => isAdmin || e.published !== false);
    const cards = [];
    for (const exam of visible) {
      const qs = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", exam._id))
        .order("asc")
        .collect();
      for (const q of qs) {
        cards.push({ question: q, examTitle: exam.title, examId: exam._id });
      }
    }
    return cards.slice(0, Math.max(1, Math.min(60, limit ?? 20)));
  },
});

void requireUser;
