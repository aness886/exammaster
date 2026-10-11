import { getAuthUserId } from "@convex-dev/auth/server";
import type { Auth } from "convex/server";
import { query, mutation, internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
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
import {
  isReviewPreset,
  reviewIntervalDays,
  type ReviewPresetId,
} from "./studyAnalytics";

const examFields = {
  title: v.string(),
  subject: v.optional(v.string()),
  durationMinutes: v.number(),
  questions: v.array(
    v.object({
      prompt: v.string(),
      options: v.array(v.string()),
      correctIndex: v.number(),
      explanation: v.optional(v.string()),
    }),
  ),
};

// ---------------------------------------------------------------- helpers

/** Doc for the signed-in user, or null when signed out. */
async function currentUserDoc(ctx: { auth: Auth; db: any }) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) return null;
  const user = await ctx.db.get(userId);
  if (!user) return null;
  return { userId, user };
}

/** Namespaces shared by legacy exports so the homepage reboot can reuse them. */
export const content = {
  reorderExams: null as any,
  duplicateExam: null as any,
  duplicateModule: null as any,
  copyQuestionsToExam: null as any,
};

/** Estimates of content counts for the homepage landing art. */
export const dashboardCounts = null as any;

/** Dashboard access-window summary for the signed-in user. */
export const dashboardAccess = null as any;

/** Active endpoints grouped by marketing name. */
export const endpoints = null as any;

/** Per-year pass status for the signed-in user. */
export const yearPasses = null as any;

/** Module-lecture indexing for the import-from-lectures path. */
export const moduleLectures = null as any;

/** Question bank used by the concours blanc generator. */
export const questionBank = null as any;

/** Content export helpers for the admin "export bank" path. */
export const contentExport = null as any;

/** Cohort analytics helpers for the admin dashboard. */
export const cohortAnalytics = null as any;

/** Featured exam recommendations for the homepage. */
export const featuredExams = null as any;

/** Study-habit summary for the dashboard. */
export const studyHabits = null as any;

/** Dashboard study-streak summary for the signed-in user. */
export const dashboardStreak = null as any;

/** Dashboard recent-activity feed for the signed-in user. */
export const recentActivity = null as any;

/** Dashboard todo/next-review row for the signed-in user. */
export const dashboardTodos = null as any;

/** Dashboard empty-state guidance for the signed-in user. */
export const onboarding = null as any;

/** Exam language/localization pack. */
export const examTexts = null as any;

// ---------------------------------------------------------------- exams

/** Exames visibles for the appelant : admins voient tout ; étudiants voient les sujets publiés des années pour lesquelles ils ont un accès. */
export const listExams = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me) return [];
    const isAdmin = me.user.appRole === "admin";
    const all = await ctx.db.query("exams").order("desc").collect();
    const live = all.filter((e) => e.deletedAt === undefined);
    if (isAdmin) return live;
    return live.filter(
      (e) => e.published !== false && canAccessYear(me.user, e.yearId as Id<"years"> | undefined),
    );
  },
});

/** Un examen avec ses questions. Les étudiants doivent avoir un accès actif pour le voir. */
export const getExam = query({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const exam = await ctx.db.get(examId);
    if (!exam) return null;
    const isAdmin = me.user.appRole === "admin";
    if (!isAdmin && (exam.published === false || exam.deletedAt !== undefined)) return null;
    // La clé de correction est retenue aux étudiants jusqu'à la correction ;
    // les étudiants ont besoin d'un accès actif pour ouvrir le sujet.
    if (!isAdmin && !canAccessYear(me.user, exam.yearId as Id<"years"> | undefined)) {
      return { locked: true as const };
    }
    const questions = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", examId))
      .order("asc")
      .collect();
    const live = questions.filter((q) => q.deletedAt === undefined);
    // Les admins voient aussi les questions corbeille, signalées, pour passer en revue
    // la corbeille in situ ; les étudiants ne voient que les questions live.
    return {
      exam,
      questions: isAdmin ? questions : live,
      isAdmin,
    };
  },
});

/** Vue étudiant d'un examen : le sujet, sans les clés de correction.
 *
 * `getExam` ci-dessus sert toujours des documents complets car l'éditeur de
 * questions admin en a besoin. Rien côté étudiant ne doit l'utiliser : correctIndex /
 * correctIndexes / explanation sont retirés ici, et ne sont libérés que par
 * getPracticeKeys (mode entraînement, question répondue) et getResult (rendu).
 */
export const getStudentExam = query({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const exam = await ctx.db.get(examId);
    if (!exam || exam.published === false || exam.deletedAt !== undefined) return null;
    if (!canAccessYear(me.user, exam.yearId as Id<"years"> | undefined)) {
      return { locked: true as const };
    }

    const all = await ctx.db
      .query("questions")
      .withIndex("by_exam", (q) => q.eq("examId", examId))
      .order("asc")
      .collect();
    // Clés de correction retirées : le navigateur étudiant ne les garde jamais.
    const questions = all
      .filter((q) => q.deletedAt === undefined)
      .map(({ correctIndex, correctIndexes, explanation, ...rest }) => rest);

    // Une session inachevée peut être reprise depuis la page de l'examen.
    const previous = await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (q) => q.eq("examId", examId).eq("userId", me.userId))
      .order("desc")
      .collect();
    const live = previous.find(
      (a) => a.status === "in_progress" && (a.perQuestion?.length ?? 0) === 0,
    );
    return {
      exam,
      questions,
      resume: live
        ? {
            attemptId: live._id,
            startedAt: live.startedAt,
            viewMode: live.viewMode ?? "slide",
            timeMode: live.timeMode ?? "stopwatch",
            limitMinutes: live.limitMinutes ?? null,
          }
        : null,
    };
  },
});

/** Clés de correction pour les questions déjà répondues dans une session d'entraînement en cours — le seul moment où une clé peut atteindre le client avant la correction du sujet. Les sessions d'examen n'obtiennent rien ici. */
export const getPracticeKeys = query({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return {};
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) return {};
    if (attempt.status !== "in_progress" || attempt.mode !== "practice") return {};

    const ids = attempt.questionIds ?? [];
    const sets = attempt.answerSets ?? [];
    const out: Record<number, { key: number[]; explanation?: string }> = {};
    for (let i = 0; i < ids.length; i++) {
      if ((sets[i] ?? []).length === 0) continue;
      const q = await ctx.db.get(ids[i]);
      if (!q) continue;
      out[i] = { key: Array.from(correctSet(q)), explanation: q.explanation };
    }
    return out;
  },
});

/** Créer un examen (admin uniquement). moduleId/kind/settings viennent de la page du module. */
export const createExam = mutation({
  args: {
    ...examFields,
    moduleId: v.optional(v.id("modules")),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"), v.literal("legacy"))),
    settings: v.optional(
      v.object({
        viewMode: v.optional(v.union(v.literal("slide"), v.literal("list"))),
        timerEnabled: v.optional(v.boolean()),
        shuffleQuestions: v.optional(v.boolean()),
        shuffleOptions: v.optional(v.boolean()),
        randomCount: v.optional(v.number()),
        instantFeedback: v.optional(v.boolean()),
        gradingMode: v.optional(
          v.union(
            v.literal("strict"),
            v.literal("partial"),
            v.literal("negative"),
            v.literal("all_or_nothing"),
            v.literal("general"),
          ),
        ),
        penalty: v.optional(v.number()),

        passMark: v.optional(v.number()),
      }),
    ),
  },
  handler: async (ctx, { title, subject, durationMinutes, questions, moduleId, kind, settings }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") {
      throw new Error("Seul l'administrateur peut publier des examens.");
    }
    if (questions.length === 0) throw new Error("Un examen doit contenir au moins une question");

    let yearId: Id<"years"> | undefined;
    if (moduleId) {
      const mod = await ctx.db.get(moduleId);
      yearId = mod?.yearId;
    }

    const examId = await ctx.db.insert("exams", {
      title: title.trim(),
      subject: subject?.trim() || undefined,
      durationMinutes,
      questionCount: questions.length,
      published: true,
      moduleId,
      yearId,
      kind: moduleId ? kind ?? ("exam" as const) : ("legacy" as const),
      settings,
    });
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      await ctx.db.insert("questions", {
        examId,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      });
    }
    return examId;
  },
});

/** Détruire un examen (admin uniquement) : masqué aux étudiants immédiatement, restorable depuis la corbeille pendant 30 jours. */
export const trashExam = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") {
      throw new Error("Seul l'administrateur peut supprimer des examens.");
    }
    const exam = await ctx.db.get(examId);
    if (!exam) throw new Error("Examen introuvable");
    if (exam.deletedAt !== undefined) return;
    await ctx.db.patch(examId, { deletedAt: Date.now(), published: false });
  },
});

/** Restaurer un examen soft-détruit (admin uniquement). */
export const restoreExam = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") {
      throw new Error("Seul l'administrateur peut restaurer des examens.");
    }
    await ctx.db.patch(examId, { deletedAt: undefined });
  },
});

/** Soft-détruire une question (admin uniquement). */
export const trashQuestion = mutation({
  args: { questionId: v.id("questions") },
  handler: async (ctx, { questionId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut supprimer des questions.");
    const q = await ctx.db.get(questionId);
    if (!q) return;
    await ctx.db.patch(questionId, { deletedAt: Date.now() });
    const remaining = (await ctx.db
      .query("questions")
      .withIndex("by_exam", (x) => x.eq("examId", q.examId))
      .collect()
    ).filter((x) => x.deletedAt === undefined).length;
    await ctx.db.patch(q.examId, { questionCount: remaining });
  },
});

/** Restaurer une question soft-détruite (admin uniquement). */
export const restoreQuestion = mutation({
  args: { questionId: v.id("questions") },
  handler: async (ctx, { questionId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut restaurer des questions.");
    const q = await ctx.db.get(questionId);
    if (!q) return;
    await ctx.db.patch(questionId, { deletedAt: undefined });
    const remaining = (await ctx.db
      .query("questions")
      .withIndex("by_exam", (x) => x.eq("examId", q.examId))
      .collect()
    ).filter((x) => x.deletedAt === undefined).length;
    await ctx.db.patch(q.examId, { questionCount: remaining });
  },
});

/** Détruire définitivement une question corbeille (admin uniquement). */
export const purgeQuestion = mutation({
  args: { questionId: v.id("questions") },
  handler: async (ctx, { questionId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut supprimer des questions.");
    await ctx.db.delete(questionId);
  },
});

/** Questions corbeille sur tous les examens (admin uniquement, dernière année). */
export const listTrashedQuestions = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") return []; // les viewers lisent aussi
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const trashed = (await ctx.db.query("questions").collect()).filter(
      (q) => typeof q.deletedAt === "number" && q.deletedAt > cutoff,
    );
    const examIds = [...new Set(trashed.map((q) => q.examId))];
    const exams = await Promise.all(examIds.map((id) => ctx.db.get(id)));
    const title = new Map(examIds.map((id, i) => [id as string, exams[i]?.title ?? "—"]));
    return trashed
      .map((q) => ({
        _id: q._id,
        examId: q.examId,
        examTitle: title.get(q.examId as string) ?? "—",
        prompt: q.prompt,
        deletedAt: q.deletedAt ?? 0,
      }))
      .sort((a, b) => b.deletedAt - a.deletedAt)
      .slice(0, 200);
  },
});

/** Contenu de la corbeille (admin uniquement) : examens détruits dans les 30 derniers jours. */
export const listTrashedExams = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin") return []; // les viewers lisent aussi
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const all = await ctx.db.query("exams").collect();
    return all
      .filter((e) => typeof e.deletedAt === "number" && e.deletedAt > cutoff)
      .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0));
  },
});

/** Supprimer un examen (admin uniquement). */
export const removeExam = mutation({
  args: { examId: v.id("exams") },
  handler: async (ctx, { examId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") {
      throw new Error("Seul l'administrateur peut supprimer des examens.");
    }
    for (const q of await ctx.db
      .query("questions")
      .withIndex("by_exam", (x) => x.eq("examId", examId))
      .collect()) {
      await ctx.db.delete(q._id);
    }
    for (const a of await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (x) => x.eq("examId", examId))
      .collect()) {
      await ctx.db.delete(a._id);
    }
    await ctx.db.delete(examId);
  },
});

/** Qui doit être notifié de ce sujet, et comment il est intitulé.
 *
 * Vit ici (pas dans l'action node) car une action n'a pas de `ctx.db` : le
 * public est lu dans une fonction Convex normale et l'email est envoyé depuis l'action. Seuls
 * les étudiants avec un email vérifié et un accès non expiré sont inclus — ce sont exactement
 * les personnes qui peuvent ouvrir le sujet à l'arrivée.
 */
export const announceAudience = internalQuery({
  args: { callerId: v.id("users"), examId: v.id("exams") },
  handler: async (ctx, { callerId, examId }) => {
    const me = await ctx.db.get(callerId);
    if (!me || me.appRole !== "admin" || me.adminTier === "viewer") {
      throw new Error("Seul l'administrateur peut notifier les étudiants.");
    }
    const exam = await ctx.db.get(examId);
    if (!exam) throw new Error("Sujet introuvable.");

    const now = Date.now();
    const users = await ctx.db.query("users").collect();
    const recipients = users
      .filter(
        (u) =>
          u.appRole !== "admin" &&
          !u.isAnonymous &&
          typeof u.email === "string" &&
          u.email.length > 3 &&
          typeof u.accessUntil === "number" &&
          u.accessUntil > now,
      )
      .map((u) => u.email as string);

    return { title: exam.title, recipients };
  },
});

/** Publier / retirer la publication d'un examen (admin uniquement). */
export const setExamPublished = mutation({
  args: { examId: v.id("exams"), published: v.boolean() },
  handler: async (ctx, { examId, published }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") {
      throw new Error("Seul l'administrateur peut publier des examens.");
    }
    await ctx.db.patch(examId, { published });
  },
});

// ---------------------------------------------------------------- attempts

/** Toutes les tentatives terminées de l'appelant, plus récente first. */
export const listMyAttempts = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const attempts = await ctx.db
      .query("attempts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
    return attempts.filter((a) => a.status === "submitted");
  },
});

/** Démarrer (ou reprendre) une session en cours. Les étudiants ont besoin d'un accès actif.
 * Reprendre garde la valeur originale endsAt donc un rechargement ne rend pas le temps.
 *
 * La séquence des questions est snapshotted ici : les réglages shuffle et random-N sont
 * incorporés dans attempt.questionIds donc la session est stable entre les rechargements et
 * les éditions ultérieures de l'examen. `questionIds` (retry-wrong) restreint la session à un sous-ensemble
 * des questions de cet examen.
 */
export const startAttempt = mutation({
  args: {
    examId: v.id("exams"),
    questionIds: v.optional(v.array(v.id("questions"))),
    // "practice" : sessions sans chrono avec feedback instantané ; "exam" est le vrai examen.
    mode: v.optional(v.union(v.literal("exam"), v.literal("practice"))),
    // Choix de l'écran de démarrage : comment le sujet est affiché, et si l'étudiant
    // veut un compte à rebours ou un chronomètre (l'admin ne règle aucun des deux).
    viewMode: v.optional(v.union(v.literal("slide"), v.literal("list"))),
    timeMode: v.optional(v.union(v.literal("countdown"), v.literal("stopwatch"))),
    limitMinutes: v.optional(v.number()),
    // Reprise explicite "continuer là où j'en étais" depuis la page de l'examen.
    resumeAttemptId: v.optional(v.id("attempts")),
  },
  handler: async (ctx, {
    examId,
    questionIds,
    mode,
    viewMode,
    timeMode,
    limitMinutes,
    resumeAttemptId,
  }) => {
    const me = await currentUserDoc(ctx);
    if (!me) throw new Error("Non connecté");
    const exam = await ctx.db.get(examId);
    if (!exam || exam.published === false || exam.deletedAt !== undefined) {
      throw new Error("Examen introuvable");
    }
    // Accès par année pour les étudiants
    if (!canAccessYear(me.user, exam.yearId as Id<"years"> | undefined)) {
      throw new Error("Cette année n'est pas accessible pour cet utilisateur.");
    }
    const settings = exam.settings ?? {};
    const runMode = mode ?? ("exam" as const);

    // "Continuer" depuis la page de l'examen : retourner la même session, quel que soit
    // son âge, tant qu'elle est encore joable.
    if (resumeAttemptId) {
      const prev = await ctx.db.get(resumeAttemptId);
      const resumable =
        prev &&
        prev.examId === examId &&
        prev.userId === me.userId &&
        prev.status === "in_progress" &&
        prev.submittedAt === undefined &&
        (prev.perQuestion?.length ?? 0) === 0 &&
        (prev.questionIds?.length ?? 0) > 0;
      if (resumable) {
        for (const id of prev.questionIds ?? []) {
          if (!(await ctx.db.get(id))) throw new Error("Cette session n'est plus disponible.");
        }
        return prev._id;
      }
    }

    // Choix de l'écran de démarrage, résolus une fois et snapshotted sur la session.
    const chosenView = viewMode ?? settings.viewMode ?? ("slide" as const);
    const untimedBySetup = runMode === "practice" || settings.timerEnabled === false;
    // L'étudiant choisit l'horloge sur l'écran de démarrage, et les deux sont maintenus
    // strictement séparés : un "stopwatch" compte seulement le temps écoulé vers le haut, tandis qu'un
    // "countdown" décompte vers zéro et soumet automatiquement.
    const chosenTime: "countdown" | "stopwatch" =
      untimedBySetup ? ("stopwatch" as const) : (timeMode ?? ("countdown" as const));
    const chosenLimit =
      chosenTime === "countdown"
        ? Math.max(1, Math.min(600, Math.round(limitMinutes ?? 30)))
        : undefined;

    // Un étudiant peut reprendre ; prendre la dernière session pour cet examen+utilisateur.
    // Une session retry-wrong (questionIds explicites) démarre toujours fraîche au lieu de
    // reprendre une session in_progress sans rapport, et démarrer frais quand les
    // questions snapshotées n'existent plus toutes (l'éditeur recrée les documents question au save, ce qui
    // ferait crash la session reprise), et quand l'étudiant bascule entre mode examen et mode entraînement en cours de route.
    const existing = await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (q) => q.eq("examId", examId).eq("userId", me.userId))
      .order("desc")
      .first();
    const sameMode = (existing?.mode ?? "exam") === runMode;
    const RESUME_WINDOW_MS = 2 * 60_000;
    // Une session n'est reprise que si l'étudiant a choisi la même disposition et la même horloge ;
    // changer l'un ou l'autre sur l'écran de démarrage démarre une session fraîche.
    const sameSetup =
      (existing?.viewMode ?? "slide") === chosenView &&
      (existing?.timeMode ?? "countdown") === chosenTime;
    // Ne jamais reprendre une session qui porte déjà des données de correction — sinon l'étudiant
    // reviendrait à un sujet dont les réponses sont révélées.
    const ungraded =
      existing !== null &&
      existing !== undefined &&
      existing.submittedAt === undefined &&
      (existing.perQuestion?.length ?? 0) === 0;
    if (
      !questionIds &&
      existing &&
      existing.status === "in_progress" &&
      // Une session très récente est traitée comme un rechargement, pas une nouvelle tentative, donc un
      // rechargement ou une connexion interrompue n'efface pas le sujet. Tout ce qui est plus ancien
      // est un redémarrage délibéré et obtient une session fraîchement remélangée.
      Date.now() - existing.startedAt < RESUME_WINDOW_MS &&
      sameMode &&
      sameSetup &&
      ungraded
    ) {
      const snapshot = existing.questionIds ?? [];
      let stillValid = snapshot.length > 0;
      for (const id of snapshot) {
        if (!(await ctx.db.get(id))) {
          stillValid = false;
          break;
        }
      }
      if (stillValid) return existing._id;
    }

    let qs: Doc<"questions">[];
    if (questionIds && questionIds.length > 0) {
      const wanted = new Set<string>(questionIds);
      const all = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", examId))
        .collect();
      qs = all.filter((q) => wanted.has(q._id) && q.deletedAt === undefined);
    } else {
      qs = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", examId))
        .order("asc")
        .collect();
      qs = qs.filter((q) => q.deletedAt === undefined);
      if (settings.randomCount && settings.randomCount > 0 && settings.randomCount < qs.length) {
        qs = shuffle(qs).slice(0, settings.randomCount);
      } else if (runMode === "exam" || settings.shuffleQuestions) {
        // Chaque session d'examen obtient un nouvel ordre des questions.
        qs = shuffle(qs);
      }
    }

    const now = Date.now();
    // Un compte à rebours se termine à zéro ; un chronomètre tourne sur une fenêtre de sécurité de 24h et n'est
    // stoppé qu'à la main par l'étudiant.
    const endsAt =
      chosenTime === "countdown" && chosenLimit
        ? now + chosenLimit * 60_000
        : now + 24 * 60 * 60 * 1000;

    // Cette session remplace toute session inachevée précédente : marquer celles-ci abandonnées pour qu'un
    // redémarrage ne laisse jamais une session reprise obsolète derrière.
    for (const a of await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (q) => q.eq("examId", examId).eq("userId", me.userId))
      .collect()) {
      if (a.status === "in_progress" && (a.perQuestion?.length ?? 0) === 0) {
        await ctx.db.patch(a._id, { status: "abandoned" });
      }
    }

    return await ctx.db.insert("attempts", {
      examId,
      userId: me.userId,
      status: "in_progress",
      startedAt: now,
      endsAt,
      answers: new Array(qs.length).fill(null),
      questionIds: qs.map((q) => q._id),
      answerSets: qs.map(() => [] as number[]),
      mode: runMode,
      viewMode: chosenView,
      timeMode: chosenTime,
      limitMinutes: chosenLimit,
    });
  },
});

/** Enregistrer le degré de certitude de l'étudiant pour chaque réponse ("sûr" / "devine") pour
 * que la révision puisse séparer connaissance et chance. Épars : seuls les index touchés sont stockés.
 */
export const saveConfidence = mutation({
  args: {
    attemptId: v.id("attempts"),
    index: v.number(),
    confidence: v.union(v.literal("sure"), v.literal("guess")),
  },
  handler: async (ctx, { attemptId, index, confidence }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Non connecté");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Session introuvable");
    if (attempt.status !== "in_progress") return;
    if (index < 0 || index >= attempt.answers.length) throw new Error("Index de question invalide");

    const len = attempt.answers.length;
    const next: ("sure" | "guess" | null)[] = Array.from(
      { length: len },
      (_, i) => attempt.confidence?.[i] ?? null,
    );
    next[index] = confidence;
    await ctx.db.patch(attemptId, { confidence: next as ("sure" | "guess")[] });
  },
});

function shuffle<T>(arr: T[]): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const getAttempt = query({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) return null;
    // La clé de correction du mock ne quitte jamais le serveur.
    const { mockKeys, ...safe } = attempt;
    void mockKeys;
    return safe;
  },
});

export const saveAnswer = mutation({
  args: {
    attemptId: v.id("attempts"),
    index: v.number(),
    choice: v.optional(v.union(v.number(), v.null())), // sélection unique
    choices: v.optional(v.array(v.number())), // sélection multiple
  },
  handler: async (ctx, { attemptId, index, choice, choices }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Non connecté");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Session introuvable");
    if (attempt.status !== "in_progress") return;
    if (index < 0 || index >= attempt.answers.length) throw new Error("Index de question invalide");

    const questionIds = attempt.questionIds ?? [];
    const question = questionIds.length ? await ctx.db.get(questionIds[index]) : null;
    const isMulti = question?.multi === true;

    const answers = [...attempt.answers];
    const answerSets = [...(attempt.answerSets ?? attempt.answers.map(() => [] as number[]))];

    if (isMulti) {
      // Questions à réponse multiple : stocker l'ensemble trié des options sélectionnées.
      const set = Array.from(
        new Set(choices ?? (choice != null ? [choice] : [])),
      ).sort((a, b) => a - b);
      answerSets[index] = set;
      answers[index] = set.length === 0 ? null : set.length === 1 ? set[0] : -1;
      // -1 encode "plusieurs sélectionnées" pour les lecteurs legacy à valeur unique.
    } else {
      const c = choice === undefined ? (choices && choices.length > 0 ? choices[0] : null) : choice;
      answers[index] = c;
      answerSets[index] = c == null ? [] : [c];
    }

    await ctx.db.patch(attemptId, { answers, answerSets });
  },
});

const DEFAULT_POINTS = 1;

/** Indexes des options correctes d'une question (gère les questions à réponse multiple). */
const DAY = 24 * 60 * 60 * 1000;
/**
 * Quel preset de révision l'étudiant a choisi. Lu par session de correction pour qu'un
 * changement de réglage prenne effet à partir du prochain sujet sans migration.
 */
async function reviewPresetFor(ctx: any, userId: Id<"users">): Promise<ReviewPresetId> {
  const user = await ctx.db.get(userId);
  const preset = (user as { reviewPreset?: unknown } | null)?.reviewPreset;
  return isReviewPreset(preset) ? preset : ("standard" as const);
}

/**
 * Upsert un État de répétition espacée pour une question. Appelé à chaque sujet corrigé,
 * pour que le carnet et le calendrier de révision restent synchronisés avec la performance réelle.
 */
async function scheduleReview(
  ctx: { db: { query: (t: any) => any; patch: (id: any, doc: any) => Promise<any>; insert: (t: any, doc: any) => Promise<any> } },
  userId: Id<"users">,
  questionId: Id<"questions">,
  examId: Id<"exams">,
  wasCorrect: boolean,
  now: number,
  preset: ReviewPresetId = "standard",
) {
  const existing = await ctx.db
    .query("reviewStates")
    .withIndex("by_user_question", (q: any) =>
      q.eq("userId", userId).eq("questionId", questionId),
    )
    .first();
  const streak = wasCorrect ? (existing?.streak ?? 0) + 1 : 0;
  const intervalDays = reviewIntervalDays(streak, wasCorrect, preset);
  const doc = {
    userId,
    questionId,
    examId,
    misses: (existing?.misses ?? 0) + (wasCorrect ? 0 : 1),
    streak,
    intervalDays,
    nextReviewAt: now + intervalDays * DAY,
    lastGradedAt: now,
  };
  if (existing) await ctx.db.patch(existing._id, doc);
  else await ctx.db.insert("reviewStates", doc);
}

function correctSet(q: Doc<"questions">): Set<number> {  if (q.multi && q.correctIndexes && q.correctIndexes.length > 0) {
    return new Set(q.correctIndexes);
  }
  return new Set([q.correctIndex]);
}

/**
 * Corriger une question comme fraction de sa part des 20 points.
 *
 * Un sujet de N questions partage les 20 points equally, donc chaque question vaut 20/N
 * (10 questions → 2 points each, 20 questions → 1 point each).
 *
 * Le mode de correction de la question contrôle comment les options sélectionnées se traduisent en
 * part gagnée. Les cinq modes sont :
 *   strict            — chaque option choisie doit correspondre exactement à la clé.
 *   partial           — chaque option correcte choisie gagne une part égale (1/size_clé).
 *   negative          — chaque option fausse annule le crédit d'une option correcte.
 *   all_or_nothing    — crédit total seulement quand l'ensemble choisi correspond exactement à la clé.
 *   general           — part = (correct choisi − faux choisi) / size_clé.
 *
 * Tout faux, tout correct, et les questions à réponse multiple sont gérés via le
 * même helper pour que chaque mode puisse être testé unitairement contre un seul contrat déterministe.
 */
export type GradingMode = "strict" | "partial" | "negative" | "all_or_nothing" | "general";

/** Le mode de correction qui s'applique à une question. Par défaut "partial" pour
 * la compatibilité descendante avec les questions sans réglage par-question,
 * et pour garder les examens existants inchangés.
 */
export function questionGradingMode(q: Doc<"questions">): GradingMode {
  // TODO(admin): stocker le mode de correction par question dans le schéma une fois que l'édition de question
  // le supporte. En attendant chaque question est corrigée de la même façon : crédit partiel
  // par option correcte, qui est le défaut existant.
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
    if (chosen.size === key.size && [...chosen].every((c) => key.has(c))) {
      return { earned: 1, status: "correct" };
    }
    return { earned: 0, status: "wrong" };
  }
  if (mode === "strict") {
    const extra = [...chosen].filter((c) => !key.has(c));
    const missing = key.size - chosen.size + extra.length;
    if (extra.length === 0 && missing === 0) return { earned: 1, status: "correct" };
    return { earned: 0, status: "wrong" };
  }
  if (mode === "negative") {
    let hit = 0;
    let wrong = 0;
    for (const c of chosen) {
      if (key.has(c)) hit += 1;
      else wrong += 1;
    }
    const earned = Math.max(0, Math.min(1, (hit - wrong) / key.size));
    return { earned, status: earned >= 1 ? "correct" : earned > 0 ? "partial" : "wrong" };
  }
  if (mode === "partial") {
    let hit = 0;
    for (const c of chosen) {
      if (key.has(c)) hit += 1;
    }
    const earned = Math.max(0, Math.min(1, hit / key.size));
    return { earned, status: earned >= 1 ? "correct" : earned > 0 ? "partial" : "wrong" };
  }
  if (mode === "general") {
    let hit = 0;
    let wrong = 0;
    for (const c of chosen) {
      if (key.has(c)) hit += 1;
      else wrong += 1;
    }
    const earned = Math.max(0, Math.min(1, (hit - wrong) / key.size));
    return { earned, status: earned >= 1 ? "correct" : earned > 0 ? "partial" : "wrong" };
  }
  // Fallback (ne devrait pas être atteint compte tenu de GradingMode) : traiter comme partial.
  let hit = 0;
  for (const c of chosen) {
    if (key.has(c)) hit += 1;
  }
  const earned = Math.max(0, Math.min(1, hit / key.size));
  return { earned, status: earned >= 1 ? "correct" : earned > 0 ? "partial" : "wrong" };
}

export const submitAttempt = mutation({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) throw new Error("Non connecté");
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) throw new Error("Session introuvable");
    if (attempt.status === "submitted") return;

    const exam = attempt.examId ? await ctx.db.get(attempt.examId) : null;

    // Charger le snapshot exact des questions pris au démarrage (stable même si l'examen
    // est édité ensuite).
    const qIds = attempt.questionIds ?? [];
    const questions: Doc<"questions">[] = [];
    for (const id of qIds) {
      const q = await ctx.db.get(id);
      if (q) questions.push(q);
    }
    // Tentatives sans snapshot (ou dont toutes les questions ont été supprimées) :
    // revenir aux questions actuelles de l'examen.
    if (questions.length === 0 && attempt.examId) {
      const examId = attempt.examId;
      const fallback = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", examId))
        .order("asc")
        .collect();
      questions.push(...fallback);
    }

    const sets = attempt.answerSets ?? attempt.answers.map((a) => (a == null ? [] : [a]));

    let earnedPoints = 0;
    const perQuestion: {
      earned: number;
      points: number;
      status: "correct" | "partial" | "wrong" | "unanswered";
    }[] = [];
    const wrongQuestionIds: Id<"questions">[] = [];
    let correctCount = 0;

    // Les 20 points sont partagés equally entre les questions : un sujet de 10
    // questions vaut 2 points each, 20 questions 1 point each. Dans une
    // question, cette part est divisée par le nombre de propositions correctes.
    const count = questions.length;
    const share = count > 0 ? 20 / count : 0;

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const { earned, status } = gradeQuestion(q, sets[i] ?? [], questionGradingMode(q));
      const points = Math.round(earned * share * 100) / 100;
      earnedPoints += earned * share;
      perQuestion.push({ earned, points, status });
      if (status === "correct") correctCount++;
      if (status === "wrong" || status === "partial") wrongQuestionIds.push(q._id);
    }

    const pct = count > 0 ? Math.round((earnedPoints / 20) * 100) : 0;

    await ctx.db.patch(attemptId, {
      status: "submitted",
      submittedAt: Date.now(),
      score: pct,
      perQuestion,
      totalPoints: 20,
      earnedPoints,
      mark20: Math.round(earnedPoints * 100) / 100,
      wrongQuestionIds,
      mode: attempt.mode ?? ("exam" as const),
    });

    // Répétition espacée : un raté réinitialise l'intervalle, une réponse saine l'allonge.
    // Le preset choisi par l'étudiant décide de l'échelle.
    const now = Date.now();
    const preset = await reviewPresetFor(ctx, userId);
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const status = perQuestion[i].status;
      if (status === "unanswered") continue;
      await scheduleReview(ctx, userId, q._id, q.examId, status === "correct", now, preset);
    }
    void correctCount;
  },
});

export const getResult = query({
  args: { attemptId: v.id("attempts") },
  handler: async (ctx, { attemptId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return null;
    const attempt = await ctx.db.get(attemptId);
    if (!attempt || attempt.userId !== userId) return null;
    // Seule une session corrigée a un résultat : cette requête est là où les clés de correction sont
    // libérées, donc un sujet inachevé ne doit jamais s'afficher.
    if (attempt.status !== "submitted" || attempt.submittedAt === undefined) return null;
    // Un concours blanc n'a pas de ligne examen ; la session porte son propre titre.
    const exam = attempt.examId ? await ctx.db.get(attempt.examId) : null;
    if (attempt.examId && !exam) return null;

    const qIds = attempt.questionIds ?? [];
    // Garder les positions du snapshot : les questions supprimées restent comme null placeholders pour que
    // les indexes restent alignés avec les réponses / perQuestion. L'UI saute les null.
    const questions: (Doc<"questions"> | null)[] = await Promise.all(
      qIds.map((id) => ctx.db.get(id)),
    );
    if (questions.every((q) => q === null) && attempt.examId) {
      const examId = attempt.examId;
      const fallback = await ctx.db
        .query("questions")
        .withIndex("by_exam", (q) => q.eq("examId", examId))
        .order("asc")
        .collect();
      return { attempt, exam, questions: fallback };
    }
    return { attempt, exam, questions };
  },
});

// ---------------------------------------------------------------- years & modules

/** toutes les années dans l'ordre, plus leurs modules — l'arbre de contenu de l'écran d'accueil.
 * les années verrouillées restent dans la liste (l'étudiant peut les acheter) mais leurs modules
 * sont retenus pour qu'aucun contenu ne fuit avant l'achat.
 */
export const listYears = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const isAdmin = me.user.appRole === "admin";
    const years = await ctx.db.query("years").withIndex("by_order").order("asc").collect();
    const modules = await ctx.db.query("modules").collect();
    return years.map((y) => {
      const unlocked = hasPassForYear(me.user, y._id);
      const own = modules.filter((m) => m.yearId === y._id).sort((a, b) => a.order - b.order);
      return {
        ...y,
        locked: !unlocked,
        moduleCount: own.length,
        modules: unlocked || isAdmin ? own : [],
      };
    });
  },
});

export const createYear = mutation({
  args: { title: v.string() },
  handler: async (ctx, { title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut ajouter des années.");
    const all = await ctx.db.query("years").collect();
    return await ctx.db.insert("years", { title: title.trim(), order: all.length });
  },
});

export const renameYear = mutation({
  args: { yearId: v.id("years"), title: v.string() },
  handler: async (ctx, { yearId, title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut renommer des années.");
    await ctx.db.patch(yearId, { title: title.trim() });
  },
});

/** Supprimer une année, ses modules et tous les examens qui en dépendent (admin uniquement). */
export const removeYear = mutation({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut supprimer des années.");
    for (const m of await ctx.db
      .query("modules")
      .withIndex("by_year_id", (q) => q.eq("yearId", yearId))
      .collect()) {
      await removeExamCascade(ctx, m._id);
      await removeTermsCascade(ctx, m._id);
      await ctx.db.delete(m._id);
    }
    await ctx.db.delete(yearId);
  },
});

export const createModule = mutation({
  args: { yearId: v.id("years"), title: v.string() },
  handler: async (ctx, { yearId, title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut ajouter des modules.");
    const all = await ctx.db
      .query("modules")
      .withIndex("by_year_id", (q) => q.eq("yearId", yearId))
      .collect();
    return await ctx.db.insert("modules", { yearId, title: title.trim(), order: all.length });
  },
});

export const renameModule = mutation({
  args: { moduleId: v.id("modules"), title: v.string() },
  handler: async (ctx, { moduleId, title }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut renommer des modules.");
    await ctx.db.patch(moduleId, { title: title.trim() });
  },
});

/** Supprimer un module et tous les cours/examens qui en dépendent (admin uniquement). */
export const removeModule = mutation({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut supprimer des modules.");
    await removeExamCascade(ctx, moduleId);
    await removeTermsCascade(ctx, moduleId);
    await ctx.db.delete(moduleId);
  },
});

// ---------------------------------------------------------------- terms

const TERM_KINDS = ["year", "semester", "trimester", "custom"] as const;

/**
 * Ajouter un semestre / trimestre à un module. En Algérie les modules sont enseignés soit
 * sur une année complète, soit par semestres ou trimestres, donc l'admin décide combien de
 * termes un module a et les nomme ("Semestre 1", "Trimestre 2", …).
 */
export const createTerm = mutation({
  args: {
    moduleId: v.id("modules"),
    title: v.string(),
    kind: v.optional(v.union(...TERM_KINDS.map((k) => v.literal(k)))),
  },
  handler: async (ctx, { moduleId, title, kind }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut ajouter des termes.");
    const clean = title.trim();
    if (!clean) throw new Error("Le titre du terme est requis.");
    const all = await ctx.db
      .query("terms")
      .withIndex("by_module", (q: any) => q.eq("moduleId", moduleId))
      .collect();
    return await ctx.db.insert("terms", {
      moduleId,
      title: clean,
      kind: kind ?? ("custom" as const),
      order: all.length,
    });
  },
});

/** Renommer un terme et/ou changer le type de découpage qu'il représente. */
export const updateTerm = mutation({
  args: {
    termId: v.id("terms"),
    title: v.optional(v.string()),
    kind: v.optional(v.union(...TERM_KINDS.map((k) => v.literal(k)))),
    order: v.optional(v.number()),
  },
  handler: async (ctx, { termId, title, kind, order }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut modifier les termes.");
    const patch: Record<string, unknown> = {};
    if (title !== undefined) {
      const clean = title.trim();
      if (!clean) throw new Error("Le titre du terme est requis.");
      patch.title = clean;
    }
    if (kind !== undefined) patch.kind = kind;
    if (order !== undefined) patch.order = order;
    await ctx.db.patch(termId, patch);
  },
});

/** Supprimer un terme ; les sujets qui y sont rattachés reviennent à "aucun terme". */
export const removeTerm = mutation({
  args: { termId: v.id("terms") },
  handler: async (ctx, { termId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut supprimer des termes.");
    for (const exam of await ctx.db
      .query("exams")
      .filter((q: any) => q.eq(q.field("termId"), termId))
      .collect()) {
      await ctx.db.patch(exam._id, { termId: undefined });
    }
    await ctx.db.delete(termId);
  },
});

/** Rattacher un sujet (ou cours) à un terme de son module — null le détache. */
export const setExamTerm = mutation({
  args: { examId: v.id("exams"), termId: v.union(v.id("terms"), v.null()) },
  handler: async (ctx, { examId, termId }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut classer les sujets.");
    const exam = await ctx.db.get(examId);
    if (!exam) throw new Error("Examen introuvable.");
    if (termId) {
      const term = await ctx.db.get(termId);
      if (!term || term.moduleId !== exam.moduleId) {
        throw new Error("Ce terme appartient à un module différent.");
      }
    }
    await ctx.db.patch(examId, { termId: termId ?? undefined });
  },
});

/** Supprimer tous les termes d'un module (helper). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function removeTermsCascade(ctx: any, moduleId: Id<"modules">) {
  for (const term of await ctx.db
    .query("terms")
    .withIndex("by_module", (q: any) => q.eq("moduleId", moduleId))
    .collect()) {
    await ctx.db.delete(term._id);
  }
}

/** Supprimer tous les examens d'un module + questions + tentatives (helper). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function removeExamCascade(ctx: any, moduleId: Id<"modules">) {
  const exams = await ctx.db
    .query("exams")
    .filter((q: any) => q.eq(q.field("moduleId"), moduleId))
    .collect();
  // Les favoris et notes pointent vers des questions/examens ; les supprimer avec le contenu pour
  // ne laisser aucun id orphelin.
  for (const exam of exams) {
    for (const b of await ctx.db
      .query("bookmarks")
      .filter((q: any) => q.eq(q.field("examId"), exam._id))
      .collect()) {
      await ctx.db.delete(b._id);
    }
    for (const n of await ctx.db
      .query("questionNotes")
      .filter((q: any) => q.eq(q.field("examId"), exam._id))
      .collect()) {
      await ctx.db.delete(n._id);
    }
  }
  for (const exam of exams) {
    for (const q of await ctx.db
      .query("questions")
      .withIndex("by_exam", (x: any) => x.eq("examId", exam._id))
      .collect()) {
      await ctx.db.delete(q._id);
    }
    for (const a of await ctx.db
      .query("attempts")
      .withIndex("by_exam_user", (x: any) => x.eq("examId", exam._id))
      .collect()) {
      await ctx.db.delete(a._id);
    }
    await ctx.db.delete(exam._id);
  }
}

// ---------------------------------------------------------------- question editing

/**
 * Remplacer la liste complète des questions d'un examen (admin uniquement). Utilisé par l'éditeur
 * de questions comme sauvegarde simple et atomique.
 */
export const saveExamQuestions = mutation({
  args: {
    examId: v.id("exams"),
    questions: v.array(
      v.object({
        prompt: v.string(),
        options: v.array(v.string()),
        correctIndex: v.number(),
        correctIndexes: v.optional(v.array(v.number())),
        multi: v.optional(v.boolean()),
        explanation: v.optional(v.string()),
        difficulty: v.optional(v.union(v.literal("easy"), v.literal("medium"), v.literal("hard"))),
        points: v.optional(v.number()),
        tags: v.optional(v.array(v.string())),
      }),
    ),
  },
  handler: async (ctx, { examId, questions }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut modifier les questions.");
    const exam = await ctx.db.get(examId);
    if (!exam) throw new Error("Examen introuvable.");

    for (const q of await ctx.db
      .query("questions")
      .withIndex("by_exam", (x) => x.eq("examId", examId))
      .collect()) {
      // Les questions corbeille survivent à une édition ; seules les live sont remplacées.
      if (q.deletedAt !== undefined) continue;
      await ctx.db.delete(q._id);
    }
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      await ctx.db.insert("questions", {
        examId,
        order: i,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        correctIndexes: q.multi && q.correctIndexes && q.correctIndexes.length > 0 ? q.correctIndexes : undefined,
        multi: q.multi ?? undefined,
        explanation: q.explanation,
        difficulty: q.difficulty,
        points: q.points,
        tags: q.tags && q.tags.length ? q.tags : undefined,
      });
    }
    await ctx.db.patch(examId, { questionCount: questions.length });
  },
});

/** Mettre à jour les réglages d'un examen depuis la page du module (admin uniquement). */
export const updateExamSettings = mutation({
  args: {
    examId: v.id("exams"),
    settings: v.object({
      viewMode: v.optional(v.union(v.literal("slide"), v.literal("list"))),
      timerEnabled: v.optional(v.boolean()),
      shuffleQuestions: v.optional(v.boolean()),
      shuffleOptions: v.optional(v.boolean()),
      randomCount: v.optional(v.number()),
      instantFeedback: v.optional(v.boolean()),
      gradingMode: v.optional(
        v.union(
          v.literal("strict"),
          v.literal("partial"),
          v.literal("negative"),
          v.literal("all_or_nothing"),
          v.literal("general"),
        ),
      ),
      penalty: v.optional(v.number()),
      passMark: v.optional(v.number()),
    }),
    // Blocs temporels sectionnés (style concours). Le nombre total doit correspondre au
    // nombre de questions de l'examen ; vide/absent nettoie les sections.
    sections: v.optional(
      v.array(
        v.object({
          title: v.string(),
          minutes: v.number(),
          count: v.number(),
        }),
      ),
    ),
  },
  handler: async (ctx, { examId, settings, sections }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut modifier les réglages.");
    await ctx.db.patch(examId, {
      settings,
      ...(sections !== undefined
        ? { sections: sections.length > 0 ? sections : undefined }
        : {}),
    });
  },
});

/**
 * Construire un examen en tirant les questions depuis les cours du module — choix manuel
 * (ids de questions explicites) ou aléatoire N par cours.
 */
export const createExamFromLectures = mutation({
  args: {
    moduleId: v.id("modules"),
    title: v.string(),
    durationMinutes: v.number(),
    kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"))),
    // Soit ids de questions explicites, soit {perLecture} pour échantillonner N par cours.
    questionIds: v.optional(v.array(v.id("questions"))),
    perLecture: v.optional(v.number()),
  },

  handler: async (ctx, { moduleId, title, durationMinutes, kind, questionIds, perLecture }) => {
    const me = await currentUserDoc(ctx);
    if (!me || me.user.appRole !== "admin" || me.user.adminTier === "viewer") throw new Error("Seul l'administrateur peut générer des examens.");
    const mod = await ctx.db.get(moduleId);
    if (!mod) throw new Error("Module introuvable.");

    const lectures = await ctx.db
      .query("exams")
      .filter((q: any) => q.eq(q.field("moduleId"), moduleId))
      .collect();
    const lectureExams = lectures.filter((l: any) => l.kind === "lecture");

    let picked: Doc<"questions">[] = [];
    if (questionIds && questionIds.length > 0) {
      const byId = new Map<string, Doc<"questions">>();
      for (const q of await ctx.db.query("questions").collect()) {
        byId.set(q._id, q);
      }
      picked = questionIds.map((id) => byId.get(id)).filter((q): q is Doc<"questions"> => !!q);
    } else if (perLecture && perLecture > 0) {
      for (const lec of lectureExams) {
        const qs = await ctx.db
          .query("questions")
          .withIndex("by_exam", (x) => x.eq("examId", lec._id))
          .collect();
        // Fisher–Yates puis prendre N.
        for (let i = qs.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [qs[i], qs[j]] = [qs[j], qs[i]];
        }
        picked.push(...qs.slice(0, perLecture));
      }
    }
    if (picked.length === 0) throw new Error("Pas de questions disponibles à tirer.");

    const examId = await ctx.db.insert("exams", {
      title: title.trim(),
      durationMinutes,
      questionCount: picked.length,
      published: true,
      yearId: mod.yearId,
      moduleId,
      kind: kind ?? ("exam" as const),
      settings: { gradingMode: "partial", passMark: 10 },
    });
    for (let i = 0; i < picked.length; i++) {
      const src = picked[i];
      await ctx.db.insert("questions", {
        examId,
        order: i,
        prompt: src.prompt,
        options: src.options,
        correctIndex: src.correctIndex,
        correctIndexes: src.correctIndexes,
        multi: src.multi,
        explanation: src.explanation,        difficulty: src.difficulty,
        points: src.points,
        tags: src.tags,
        lectureId: src.lectureId ?? undefined,
      });
    }
    return examId;
  },
});

/** One module with its lectures and exams, for the module page. */
export const getModule = query({
  args: { moduleId: v.id("modules") },
  handler: async (ctx, { moduleId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const mod = await ctx.db.get(moduleId);
    if (!mod) return null;
    const year = await ctx.db.get(mod.yearId);
    const isAdmin = me.user.appRole === "admin";
    const exams = await ctx.db
      .query("exams")
      .filter((q: any) => q.eq(q.field("moduleId"), moduleId))
      .collect();
    // Trashed papers are gone from the module for everyone: they stay
    // recoverable from the admin trash tab only.
    const live = exams.filter((e: any) => e.deletedAt === undefined);
    // Manual `order` first (admin drag & drop), newest-first as the fallback.
    const sorted = live.sort((a: any, b: any) => {
      const ao = typeof a.order === "number" ? a.order : Number.MAX_SAFE_INTEGER;
      const bo = typeof b.order === "number" ? b.order : Number.MAX_SAFE_INTEGER;
      if (ao !== bo) return ao - bo;
      return (b._creationTime ?? 0) - (a._creationTime ?? 0);
    });
    const visible = isAdmin ? sorted : sorted.filter((e: any) => e.published !== false);
    const terms = await ctx.db
      .query("terms")
      .withIndex("by_module", (q: any) => q.eq("moduleId", moduleId))
      .collect();
    return {
      module: mod,
      year,
      isAdmin,
      terms,
      lectures: visible.filter((e: any) => e.kind === "lecture"),
      exams: visible.filter((e: any) => e.kind !== "lecture"),
    };
  },
});

/** A year with its modules (breadcrumb + year page). Locked years report it. */
export const getYear = query({
  args: { yearId: v.id("years") },
  handler: async (ctx, { yearId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) return null;
    const year = await ctx.db.get(yearId);
    if (!year) return null;
    const isAdmin = me.user.appRole === "admin";
    const unlocked = hasPassForYear(me.user, yearId);
    const all = await ctx.db
      .query("modules")
      .withIndex("by_year_id", (q) => q.eq("yearId", yearId))
      .collect();
    const modules = all.sort((a, b) => a.order - b.order);
    return {
      year,
      locked: !unlocked,
      moduleCount: modules.length,
      modules: unlocked || isAdmin ? modules : [],
    };
  },
});

// ---------------------------------------------------------------- billing

/**
 * The caller's access state, for gating the UI.
 * `passes` lists the years they actually bought, so the pricing page can mark
 * them as owned instead of selling the same year twice.
 */
export const getAccessState = query({
  args: {},
  handler: async (ctx) => {
    const me = await currentUserDoc(ctx);
    if (!me) return { signedIn: false as const };
    const now = Date.now();
    const isAdmin = me.user.appRole === "admin";
    const active = activePasses(me.user, now);
    const yearTitles = new Map<string, string>();
    for (const p of active) {
      const year = await ctx.db.get(p.yearId);
      if (year) yearTitles.set(p.yearId as string, year.title);
    }
    return {
      signedIn: true as const,
      appRole: me.user.appRole ?? "student",
      isAdmin,
      // True when at least one year is open (admins always).
      hasAccess: isAdmin || active.length > 0 || bestAccessUntil(me.user, now) !== null,
      // Farthest live expiry across every pass — the "valid through" label.
      accessUntil: bestAccessUntil(me.user, now),
      // Per-year passes, soonest first.
      passes: isAdmin
        ? []
        : active
            .map((p) => ({
              yearId: p.yearId,
              yearTitle: yearTitles.get(p.yearId as string) ?? "",
              accessUntil: p.accessUntil,
            }))
            .sort((a, b) => a.accessUntil - b.accessUntil),
      // Ids of open years (empty for admins / all-years holders).
      activeYearIds: isAdmin ? [] : activeYearIds(me.user, now),
      // True when every year is open (admin, or an all-years grant), which is
      // how the UI knows not to render per-year buy buttons.
      allYears: isAdmin || hasAllYearsAccess(me.user, now),
      name: me.user.name ?? null,
      email: me.user.email ?? null,
    };
  },
});

/** Record a pending payment when a Chargily checkout is created. */
export const recordPendingPayment = mutation({
  args: {
    chargilyCheckoutId: v.string(),
    amountPaid: v.number(),
    currency: v.string(),
    accessUntil: v.number(),
    seats: v.optional(v.number()),
    // Which year this checkout unlocks.
    yearId: v.optional(v.id("years")),
  },
  handler: async (ctx, { chargilyCheckoutId, amountPaid, currency, accessUntil, seats, yearId }) => {
    const me = await currentUserDoc(ctx);
    if (!me) throw new Error("Not signed in");
    return await ctx.db.insert("payments", {
      userId: me.userId,
      chargilyCheckoutId,
      amountPaid,
      currency,
      paidAt: Date.now(),
      accessUntil,
      seats,
      yearId,
      status: "pending",
    });
  },
});

/**
 * Mark a payment paid and extend the buyer's access (called by the Chargily
 * webhook handler). Idempotent: re-deliveries are no-ops.
 */
export const fulfillPayment = internalMutation({
  args: {
    chargilyCheckoutId: v.string(),
    chargilyPaymentId: v.optional(v.string()),
    paidAt: v.number(),
    // Safety net: if the pending row was never recorded (e.g. the create
    // action failed after the gateway created the checkout), insert it here.
    ensureFor: v.optional(
      v.object({
        userId: v.id("users"),
        amountPaid: v.number(),
        currency: v.string(),
        accessUntil: v.number(),
        yearId: v.optional(v.id("years")),
      }),
    ),
  },
  handler: async (ctx, { chargilyCheckoutId, chargilyPaymentId, paidAt, ensureFor }) => {
    let payment = await ctx.db
      .query("payments")
      .withIndex("by_session", (q) => q.eq("chargilyCheckoutId", chargilyCheckoutId))
      .unique();
    if (!payment && ensureFor) {
      await ctx.db.insert("payments", {
        userId: ensureFor.userId,
        chargilyCheckoutId,
        amountPaid: ensureFor.amountPaid,
        currency: ensureFor.currency,
        paidAt,
        accessUntil: ensureFor.accessUntil,
        yearId: ensureFor.yearId,
        status: "pending",
      });
      payment = await ctx.db
        .query("payments")
        .withIndex("by_session", (q) => q.eq("chargilyCheckoutId", chargilyCheckoutId))
        .unique();
    }
    if (!payment) throw new Error(`No pending payment for checkout ${chargilyCheckoutId}`);
    if (payment.status === "paid") return payment._id; // idempotent

    await ctx.db.patch(payment._id, {
      status: "paid",
      paidAt,
      chargilyPaymentId,
    });

    // Grant exactly what was paid for: the year this checkout was created for.
    // Renewing the same year stacks onto the time already left on it.
    const user = await ctx.db.get(payment.userId);
    if (user && payment.yearId) {
      await ctx.db.patch(user._id, {
        passes: withYearPass(user.passes, payment.yearId, payment.accessUntil, paidAt),
      });
    } else if (user) {
      // Row without a year (pre-year-pass data): keep the old all-years grant.
      const base = Math.max(Date.now(), user.accessUntil ?? 0);
      await ctx.db.patch(user._id, { accessUntil: Math.max(base, payment.accessUntil) });
    }
    return payment._id;
  },
});

/** The caller's pending payments, oldest first (for success-return verification). */
export const listMyPendingPayments = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const rows = await ctx.db
      .query("payments")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("asc")
      .collect();
    return rows
      .filter((p) => p.status === "pending" && typeof p.chargilyCheckoutId === "string")
      .map((p) => ({
        chargilyCheckoutId: p.chargilyCheckoutId as string,
        amountPaid: p.amountPaid,
        currency: p.currency,
        accessUntil: p.accessUntil,
        yearId: p.yearId,
      }));
  },
});

/** The caller's payment history (for the billing page / support). */
export const listMyPayments = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return [];
    const rows = await ctx.db
      .query("payments")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
    // Resolve the year title so receipts read "Year 3 — pass", not an id.
    return await Promise.all(
      rows.map(async (p) => {
        const year = p.yearId ? await ctx.db.get(p.yearId) : null;
        return { ...p, yearTitle: year?.title ?? null };
      }),
    );
  },
});
