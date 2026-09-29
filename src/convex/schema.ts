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
    }).index("email", ["email"]), // index for the email. do not remove or modify

    // A question bank entry: one MCQ exam uploaded by a user.
    exams: defineTable({
      ownerId: v.id("users"),
      title: v.string(),
      subject: v.optional(v.string()),
      durationMinutes: v.number(),
      questionCount: v.number(),
    }).index("by_owner", ["ownerId"]),

    // One MCQ inside an exam. `order` is the zero-based position in the exam.
    questions: defineTable({
      examId: v.id("exams"),
      order: v.number(),
      prompt: v.string(),
      options: v.array(v.string()),
      correctIndex: v.number(),
      explanation: v.optional(v.string()),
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
      answers: v.array(v.union(v.number(), v.null())),
      score: v.optional(v.number()),
    })
      .index("by_exam_user", ["examId", "userId"])
      .index("by_user", ["userId"]),
  },
  {
    schemaValidation: false,
  },
);

export default schema;
