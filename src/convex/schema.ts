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
      // Unix ms when the student's semester pass expires. Absent = no pass.
      accessUntil: v.optional(v.number()),
    }).index("email", ["email"]), // index for the email. do not remove or modify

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
            v.union(v.literal("strict"), v.literal("partial"), v.literal("negative")),
          ),
          penalty: v.optional(v.number()), // fraction of a point lost per wrong option (negative mode)
          passMark: v.optional(v.number()), // out of 20
        }),
      ),
    }).index("by_published", ["published"]),

    // One MCQ inside an exam. `order` is the zero-based position in the exam.
    // Multi-answer questions store their correct options in correctIndexes.
    questions: defineTable({
      examId: v.id("exams"),
      order: v.number(),
      prompt: v.string(),
      options: v.array(v.string()),
      correctIndex: v.number(),
      correctIndexes: v.optional(v.array(v.number())), // multi-answer; falls back to [correctIndex]
      multi: v.optional(v.boolean()), // true = multiple answers allowed
      explanation: v.optional(v.string()),
      difficulty: v.optional(v.union(v.literal("easy"), v.literal("medium"), v.literal("hard"))),
      points: v.optional(v.number()),
      lectureId: v.optional(v.id("exams")), // when an exam question was pulled from a lecture
    }).index("by_exam", ["examId", "order"]),

    // One student's timed run of an exam.
    attempts: defineTable({
      examId: v.id("exams"),
      userId: v.id("users"),
      status: v.union(v.literal("in_progress"), v.literal("submitted")),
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
    })
      .index("by_exam_user", ["examId", "userId"])
      .index("by_user", ["userId"]),

    // Semester pass purchases.
    payments: defineTable({
      userId: v.id("users"),
      // Chargily Pay identifiers for reconciliation with the dashboard.
      chargilyCheckoutId: v.optional(v.string()),
      chargilyPaymentId: v.optional(v.string()),
      amountPaid: v.number(), // in the smallest currency unit (e.g. centimes for DZD)
      currency: v.string(),
      paidAt: v.number(),
      // Access window granted by this payment.
      accessUntil: v.number(),
      status: v.union(v.literal("pending"), v.literal("paid")),
    })
      .index("by_user", ["userId"])
      .index("by_session", ["chargilyCheckoutId"]),
  },
  {
    schemaValidation: false,
  },
);

export default schema;
