import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { Infer, v } from "convex/values";

// default user roles. can add / remove based on the project as needed
export const ROLES = {
  ADMIN: "admin",
  USER: "user",
  MEMBER: "member",
} as const;

export const roleValidator = v.union(
  v.literal(ROLES.ADMIN),
  v.literal(ROLES.USER),
  v.literal(ROLES.MEMBER),
);
export type Role = Infer<typeof roleValidator>;

const schema = defineSchema(
  {
    // default auth tables using convex auth.
    ...authTables, // do not remove or modify

    // the users table is the default users table that is brought in by the authTables
    users: defineTable({
      name: v.optional(v.string()), // name of the user. do not remove
      image: v.optional(v.string()), // image of the user. do not remove
      email: v.optional(v.string()), // email of the user. do not remove
      emailVerificationTime: v.optional(v.number()), // email verification time. do not remove
      isAnonymous: v.optional(v.boolean()), // is the user anonymous. do not remove

      role: v.optional(roleValidator), // role of the user. do not remove
      // "student" | "admin" — set on first sign-in. Only admins can upload exams.
      appRole: v.optional(v.union(v.literal("student"), v.literal("admin"))),
      // What an admin may do: owner = everything (users, money, roles),
      // editor = content only, viewer = read-only. Absent = owner.
      adminTier: v.optional(
        v.union(v.literal("owner"), v.literal("editor"), v.literal("viewer")),
      ),
      // Unix ms when an all-years pass expires. Set by the admin console only
      // (a manual grant / comped access); students buy per-year passes below.
      accessUntil: v.optional(v.number()),
      // Year passes: one entry per university year the student paid for. Each
      // entry unlocks only that year's content until its own accessUntil.
      passes: v.optional(
        v.array(
          v.object({
            yearId: v.id("years"),
            accessUntil: v.number(),
            grantedAt: v.number(),
          }),
        ),
      ),
      // Opt-in public name shown on the leaderboard (absent = hidden).
      leaderboardName: v.optional(v.string()),
      // Opt-in to appear on the leaderboard at all.
      leaderboardOptIn: v.optional(v.boolean()),
      // Opt-in to "you haven't practised this week" reminders.
      remindersOptIn: v.optional(v.boolean()),
      // Opt-in to the in-app daily practice nudge.
      dailyReminderOptIn: v.optional(v.boolean()),
      // How aggressively missed questions come back. Absent = "standard".
      reviewPreset: v.optional(
        v.union(v.literal("intensive"), v.literal("standard"), v.literal("relaxed")),
      ),
      // Earned achievement badges (ids, lowercase). Awarded once, never removed.
      badges: v.optional(v.array(v.string())),
      // Whether earned badges should appear on the weekly leaderboard.
      badgesPublic: v.optional(v.boolean()),
    }).index("email", ["email"]), // index for the email. do not remove or modify

    // Per-user study settings: real exam date, weekly goal, practice defaults.
    userPrefs: defineTable({
      userId: v.id("users"),
      // Date of the student's real university exam (ms, any time that day).
      examDate: v.optional(v.number()),
      // Target attempts per week for the streak / weekly-goal card.
      weeklyGoal: v.optional(v.number()),
      // Default to untimed practice mode when opening an exam.
      defaultPracticeMode: v.optional(v.boolean()),
      // The student's own start-dialog defaults (profile card). Full values
      // seed every exam the student starts; null for one field means "leave
      // the admin's default standing".
      examView: v.optional(v.union(v.literal("slide"), v.literal("list"))),
      examClock: v.optional(v.union(v.literal("countdown"), v.literal("stopwatch"))),
      examFeedback: v.optional(v.union(v.literal("instant"), v.literal("end"))),
      examMinutes: v.optional(v.number()),
      // Which screen the student lands on right after signing in.
      startPage: v.optional(v.union(v.literal("dashboard"), v.literal("profile"))),
    }).index("by_user", ["userId"]),

    // Top level of the content tree: a university year (1st, 2nd, …).
    years: defineTable({
      title: v.string(),
      order: v.number(),
    }).index("by_order", ["order"]),

    // A module (subject) inside a year.
    modules: defineTable({
      yearId: v.id("years"),
      title: v.string(),
      order: v.number(),
    })
      .index("by_year", ["yearId", "order"])
      .index("by_year_id", ["yearId"]),

    // An exam uploaded by the admin. kind: "lecture" = MCQ set of a module's
    // Lectures section; "exam" = the module's Exams section; "legacy" = exams
    // created before the year/module hierarchy existed (kept working).
    exams: defineTable({
      title: v.string(),
      subject: v.optional(v.string()),
      durationMinutes: v.number(),
      questionCount: v.number(),
      published: v.optional(v.boolean()),
      yearId: v.optional(v.id("years")),
      moduleId: v.optional(v.id("modules")),
      kind: v.optional(v.union(v.literal("lecture"), v.literal("exam"), v.literal("legacy"))),
      // Position within the module (drag & drop ordering).
      order: v.optional(v.number()),
      // Start-screen settings (defaults for legacy exams).
      settings: v.optional(
        v.object({
          viewMode: v.optional(v.union(v.literal("slide"), v.literal("list"))),
          timerEnabled: v.optional(v.boolean()),
          shuffleQuestions: v.optional(v.boolean()),
          shuffleOptions: v.optional(v.boolean()),
          randomCount: v.optional(v.number()), // pick N random questions; 0/absent = all
          instantFeedback: v.optional(v.boolean()), // practice mode vs exam mode
          gradingMode: v.optional(
            v.union(
              v.literal("strict"),
              v.literal("partial"),
              v.literal("negative"),
              v.literal("all_or_nothing"),
              v.literal("general"),
            ),
          ),
          penalty: v.optional(v.number()), // fraction of a point lost per wrong option (negative mode)
          passMark: v.optional(v.number()), // out of 20
        }),
      ),
      // Timed sections (concours style): sequential blocks, each with its own
      // clock. Question i belongs to section s when prefixSum(counts)[s-1] <= i.
      sections: v.optional(
        v.array(
          v.object({
            title: v.string(),
            minutes: v.number(),
            count: v.number(), // number of questions in this block
          }),
        ),
      ),
      // Soft delete (trash): set when hidden from students; null/absent = live.
      deletedAt: v.optional(v.number()),
      // Which semester/trimester of the module this paper belongs to.
      termId: v.optional(v.id("terms")),
    }).index("by_published", ["published"]),

    // A teaching term inside a module. Modules are not always taught over a
    // full year: some run by semester (Semestre 1/2), some by trimester
    // (Trimestre 1/2/3), some are yearly. Terms let the admin split a module
    // accordingly and file each lecture/paper under the right one.
    terms: defineTable({
      moduleId: v.id("modules"),
      title: v.string(), // "Semestre 1", "Trimestre 2", …
      kind: v.optional(
        v.union(
          v.literal("year"),
          v.literal("semester"),
          v.literal("trimester"),
          v.literal("custom"),
        ),
      ),
      order: v.number(),
    }).index("by_module", ["moduleId", "order"]),

    // One MCQ inside an exam. `order` is the zero-based position in the exam.
    // Multi-answer questions store their correct options in correctIndexes.
    questions: defineTable({
      examId: v.id("exams"),
      order: v.number(),
      prompt: v.string(),
      options: v.array(v.string()),
      correctIndex: v.number(),
      correctIndexes: v.optional(v.array(v.number())), // multi-answer; falls back to [correctIndex]
      // Correction system for this question alone. Absent = the paper's
      // `settings.gradingMode`, which itself defaults to "partial".
      gradingMode: v.optional(
        v.union(
          v.literal("strict"),
          v.literal("partial"),
          v.literal("negative"),
          v.literal("all_or_nothing"),
          v.literal("general"),
        ),
      ),
      multi: v.optional(v.boolean()), // true = multiple answers allowed
      explanation: v.optional(v.string()),
      difficulty: v.optional(v.union(v.literal("easy"), v.literal("medium"), v.literal("hard"))),
      points: v.optional(v.number()),
      lectureId: v.optional(v.id("exams")), // when an exam question was pulled from a lecture
      // Free-form topic tags (e.g. "Pharmacology"), lowercase, for filtering.
      tags: v.optional(v.array(v.string())),
      // Soft delete (trash): set when removed from the live paper.
      deletedAt: v.optional(v.number()),
    })
      .index("by_exam", ["examId", "order"])
      .index("by_tags", ["tags"]),

    // One student's timed run of an exam.
    attempts: defineTable({
      // Absent for a "concours blanc": a generated mock that draws questions
      // from several papers at once, so it belongs to no single exam.
      examId: v.optional(v.id("exams")),
      userId: v.id("users"),
      status: v.union(
        v.literal("in_progress"),
        v.literal("submitted"),
        // Superseded by a newer run of the same paper (restart or reshuffle).
        v.literal("abandoned"),
      ),
      startedAt: v.number(),
      endsAt: v.number(),
      submittedAt: v.optional(v.number()),
      // answers[i] is the chosen option index for question i, or null if skipped.
      // (Legacy single-answer storage; multi-answer uses answerSets.)
      answers: v.array(v.union(v.number(), v.null())),
      score: v.optional(v.number()),
      // Snapshot of the exact question sequence (for shuffle / random N),
      // multi-answer selections and per-question results so a stored attempt
      // never shifts when the exam is edited later.
      questionIds: v.optional(v.array(v.id("questions"))),
      answerSets: v.optional(v.array(v.array(v.number()))),
      perQuestion: v.optional(
        v.array(
          v.object({
            earned: v.number(), // fraction 0..1 of the question's points
            // The question's actual point value on the /20 scale (earned * share).
            points: v.optional(v.number()),
            status: v.union(
              v.literal("correct"),
              v.literal("partial"),
              v.literal("wrong"),
              v.literal("unanswered"),
            ),
          }),
        ),
      ),
      totalPoints: v.optional(v.number()),
      earnedPoints: v.optional(v.number()),
      mark20: v.optional(v.number()), // final mark out of 20
      wrongQuestionIds: v.optional(v.array(v.id("questions"))), // for "retry wrong only"
      // Per-question self-rated confidence ("sure" | "guess") so review can
      // separate what the student actually knew from what they got lucky on.
      confidence: v.optional(v.array(v.union(v.literal("sure"), v.literal("guess")))),
      // Per-question confirm-button press: the instant-correction gate.
      confirmed: v.optional(v.array(v.boolean())),
      // Last question the student was viewing, so a page refresh reopens
      // the run on the same question instead of the first one.
      cursor: v.optional(v.number()),
      // How the run was taken: exam (clocked, graded at the end) or
      // practice (untimed, instant feedback).
      mode: v.optional(v.union(v.literal("exam"), v.literal("practice"))),
      // Exam-mode snapshot of the student's start-screen "Corrections" choice;
      // when true, getPracticeKeys releases each question's key after the
      // student explicitly confirms it with the confirm button.
      instantFeedback: v.optional(v.boolean()),
      // Snapshot of the student's start-screen choices: how the paper is laid
      // out and how long their countdown runs.
      viewMode: v.optional(v.union(v.literal("slide"), v.literal("list"))),
      limitMinutes: v.optional(v.number()),
      // Retired stopwatch fields, kept so old attempt documents still validate.
      timeMode: v.optional(v.union(v.literal("countdown"), v.literal("stopwatch"))),
      pausedAt: v.optional(v.number()),
      pausedMs: v.optional(v.number()),
      // Sectioned-exam runtime: plan aligned with questionIds order (prefix
      // sums give each section's slice) and the section the student is in now.
      sectionPlan: v.optional(
        v.array(
          v.object({
            title: v.string(),
            count: v.number(),
            endsAt: v.number(),
          }),
        ),
      ),
      sectionIndex: v.optional(v.number()),
      // Concours blanc: the drawn paper and its answer key. The key is stripped
      // from every student-facing read (see getAttempt), so it stays server-side.
      mockTitle: v.optional(v.string()),
      mockModuleId: v.optional(v.id("modules")),
      mockKeys: v.optional(v.array(v.array(v.number()))),
    })
      .index("by_exam_user", ["examId", "userId"])
      .index("by_user", ["userId"]),

    // Questions a student starred for later revision.
    bookmarks: defineTable({
      userId: v.id("users"),
      questionId: v.id("questions"),
      examId: v.id("exams"),
      createdAt: v.number(),
    })
      .index("by_user", ["userId"])
      .index("by_user_question", ["userId", "questionId"]),

    // A student's private note on a single question.
    questionNotes: defineTable({
      userId: v.id("users"),
      questionId: v.id("questions"),
      examId: v.id("exams"),
      text: v.string(),
      updatedAt: v.number(),
    })
      .index("by_user", ["userId"])
      .index("by_user_question", ["userId", "questionId"]),

    // Per-student spaced-repetition state for one question, written every time
    // a paper is graded. Drives the "Missed questions" notebook and the review
    // schedule shown on the dashboard.
    reviewStates: defineTable({
      userId: v.id("users"),
      questionId: v.id("questions"),
      examId: v.id("exams"),
      // How many graded papers this question got wrong or only partly right.
      misses: v.number(),
      // Consecutive clean answers, which lengthens the interval.
      streak: v.number(),
      // Current interval in days.
      intervalDays: v.number(),
      // Unix ms when the question comes up for review again.
      nextReviewAt: v.number(),
      lastGradedAt: v.number(),
    })
      .index("by_user", ["userId"])
      .index("by_user_question", ["userId", "questionId"])
      .index("by_user_due", ["userId", "nextReviewAt"]),

    // A student flagging a question as faulty (bad key, typo, ambiguous).
    questionReports: defineTable({
      questionId: v.id("questions"),
      examId: v.id("exams"),
      userId: v.id("users"),
      reason: v.optional(v.string()),
      // What the student had picked, so the admin can judge the dispute.
      chosen: v.optional(v.array(v.number())),
      createdAt: v.number(),
      status: v.union(v.literal("open"), v.literal("resolved")),
      resolvedAt: v.optional(v.number()),
    })
      .index("by_question", ["questionId"])
      .index("by_user", ["userId"])
      .index("by_status", ["status"])
      .index("by_exam", ["examId"]),

    // Semester pass purchases.
    payments: defineTable({
      userId: v.id("users"),
      // Chargily Pay identifiers for reconciliation with the dashboard.
      chargilyCheckoutId: v.optional(v.string()),
      chargilyPaymentId: v.optional(v.string()),
      amountPaid: v.number(), // in whole DZD (Chargily has no minor unit for DZD)
      currency: v.string(),
      paidAt: v.number(),
      // Access window granted by this payment.
      accessUntil: v.number(),
      // Which university year this payment unlocked. Absent on pre-year-pass
      // rows, which granted every year.
      yearId: v.optional(v.id("years")),
      // How many passes this payment bought (group purchase).
      seats: v.optional(v.number()),
      status: v.union(v.literal("pending"), v.literal("paid")),
    })
      .index("by_user", ["userId"])
      .index("by_session", ["chargilyCheckoutId"])
      .index("by_year", ["yearId"]),

    // Pass prices the admin can edit in the console; an empty table makes
    // payments.ts fall back to its built-in defaults.
    pricing: defineTable({
      yearPrice: v.number(),
      tiers: v.array(v.object({ minSeats: v.number(), unit: v.number() })),
    }),
  },
  {
    schemaValidation: false,
  },
);

export default schema;
