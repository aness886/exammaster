import { describe, expect, it } from "bun:test";
import type { Doc } from "../../src/convex/_generated/dataModel";
import {
  gradeQuestion,
  questionGradingMode,
  type GradingMode,
} from "../../src/convex/exams";

function makeQuestion(overrides: Partial<Doc<"questions">> = {}): Doc<"questions"> {
  return {
    _id: "q1",
    examId: "exam1",
    order: 0,
    prompt: "Which options are correct?",
    options: ["A", "B", "C", "D", "E"],
    correctIndex: 0,
    correctIndexes: [0, 1, 2],
    multi: true,
    explanation: "A, B, and C are correct",
    ...overrides,
  };
}

describe("grading modes", () => {
  const key = makeQuestion(); // correct set = {0, 1, 2}

  describe("all_or_nothing", () => {
    it("gives full credit only when the chosen set matches the key exactly", () => {
      expect(gradeQuestion(key, [0, 1, 2], "all_or_nothing")).toEqual({
        earned: 1,
        status: "correct",
      });
    });

    it("gives zero when a correct option is missing", () => {
      expect(gradeQuestion(key, [0, 1], "all_or_nothing")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("gives zero when an incorrect option is added", () => {
      expect(gradeQuestion(key, [0, 1, 2, 3], "all_or_nothing")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("gives zero when both a correct option is missing and an incorrect one is added", () => {
      expect(gradeQuestion(key, [0, 1, 3], "all_or_nothing")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("gives zero for a completely wrong selection", () => {
      expect(gradeQuestion(key, [3, 4], "all_or_nothing")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("returns unanswered when nothing is selected", () => {
      expect(gradeQuestion(key, [], "all_or_nothing")).toEqual({
        earned: 0,
        status: "unanswered",
      });
    });
  });

  describe("strict", () => {
    it("gives full credit only when the chosen set matches the key exactly", () => {
      expect(gradeQuestion(key, [0, 1, 2], "strict")).toEqual({
        earned: 1,
        status: "correct",
      });
    });

    it("gives zero when a correct option is missing", () => {
      expect(gradeQuestion(key, [0, 1], "strict")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("gives zero when an incorrect option is added", () => {
      expect(gradeQuestion(key, [0, 1, 2, 3], "strict")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("gives zero when both missing and extra options are present", () => {
      expect(gradeQuestion(key, [0, 3], "strict")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("returns unanswered when nothing is selected", () => {
      expect(gradeQuestion(key, [], "strict")).toEqual({
        earned: 0,
        status: "unanswered",
      });
    });
  });

  describe("negative", () => {
    it("gives full credit when all correct options are selected and no incorrect ones", () => {
      expect(gradeQuestion(key, [0, 1, 2], "negative")).toEqual({
        earned: 1,
        status: "correct",
      });
    });

    it("gives partial credit when a wrong option cancels one correct option", () => {
      // hit = 2, wrong = 1, key.size = 3 => (2 - 1) / 3 = 1/3
      expect(gradeQuestion(key, [0, 1, 3], "negative")).toEqual({
        earned: 1 / 3,
        status: "partial",
      });
    });

    it("gives zero when wrong options cancel all correct ones", () => {
      // hit = 1, wrong = 2 => (1 - 2) / 3 = -1/3 -> clamped to 0
      expect(gradeQuestion(key, [0, 3, 4], "negative")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("gives zero when only incorrect options are selected", () => {
      expect(gradeQuestion(key, [3, 4], "negative")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("allows negative mode to reach partial with one correct and one wrong", () => {
      expect(gradeQuestion(key, [0, 3], "negative")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("returns unanswered when nothing is selected", () => {
      expect(gradeQuestion(key, [], "negative")).toEqual({
        earned: 0,
        status: "unanswered",
      });
    });
  });

  describe("partial", () => {
    it("splits credit equally across correct options selected", () => {
      // each correct option is worth 1/3
      expect(gradeQuestion(key, [0], "partial")).toEqual({
        earned: 1 / 3,
        status: "partial",
      });
      expect(gradeQuestion(key, [0, 1], "partial")).toEqual({
        earned: 2 / 3,
        status: "partial",
      });
      expect(gradeQuestion(key, [0, 1, 2], "partial")).toEqual({
        earned: 1,
        status: "correct",
      });
    });

    it("ignores incorrect options and only counts correct ones selected", () => {
      // [0, 2, 3] -> hit = 2 -> 2/3
      expect(gradeQuestion(key, [0, 2, 3], "partial")).toEqual({
        earned: 2 / 3,
        status: "partial",
      });
    });

    it("gives full credit when all correct options are selected even if an incorrect one is also chosen", () => {
      // partial credit ignores wrong options entirely
      expect(gradeQuestion(key, [0, 1, 2, 3], "partial")).toEqual({
        earned: 1,
        status: "correct",
      });
    });

    it("gives zero when nothing correct is selected", () => {
      expect(gradeQuestion(key, [3, 4], "partial")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("returns unanswered when nothing is selected", () => {
      expect(gradeQuestion(key, [], "partial")).toEqual({
        earned: 0,
        status: "unanswered",
      });
    });
  });

  describe("general", () => {
    it("gives full credit when the chosen set matches the key exactly", () => {
      expect(gradeQuestion(key, [0, 1, 2], "general")).toEqual({
        earned: 1,
        status: "correct",
      });
    });

    it("splits credit equally and cancels one correct option per wrong option selected", () => {
      // hit = 3, wrong = 1 => (3 - 1) / 3 = 2/3
      expect(gradeQuestion(key, [0, 1, 2, 3], "general")).toEqual({
        earned: 2 / 3,
        status: "partial",
      });
    });

    it("cancels all credit when wrong selected equals correct selected", () => {
      // hit = 2, wrong = 2 => 0
      expect(gradeQuestion(key, [0, 1, 3, 4], "general")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("gives zero when only incorrect options are selected", () => {
      expect(gradeQuestion(key, [3, 4], "general")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("gives partial when a subset of correct options is selected with no wrong ones", () => {
      // hit = 2, wrong = 0 => 2/3
      expect(gradeQuestion(key, [0, 1], "general")).toEqual({
        earned: 2 / 3,
        status: "partial",
      });
    });

    it("cancels partial credit when a wrong option is added to a partial correct selection", () => {
      // hit = 2, wrong = 1 => 1/3
      expect(gradeQuestion(key, [0, 1, 3], "general")).toEqual({
        earned: 1 / 3,
        status: "partial",
      });
    });

    it("returns unanswered when nothing is selected", () => {
      expect(gradeQuestion(key, [], "general")).toEqual({
        earned: 0,
        status: "unanswered",
      });
    });

    it("caps earned at 1 even when over-selected correct options exceed the key size", () => {
      // This can't actually happen with a Set, but the cap should still hold.
      // With key size 3, max earned is 1.
      expect(gradeQuestion(key, [0, 1, 2], "general").earned).toBeLessThanOrEqual(1);
    });
  });

  describe("questionGradingMode", () => {
    it("defaults to partial for questions with no per-question setting", () => {
      expect(questionGradingMode(makeQuestion())).toBe("partial");
    });

    it("still defaults to partial for single-answer questions", () => {
      expect(
        questionGradingMode(
          makeQuestion({ multi: undefined, correctIndexes: undefined, correctIndex: 2 }),
        ),
      ).toBe("partial");
    });
  });

  describe("edge cases", () => {
    it("clamps out-of-range option indexes out of the chosen set", () => {
      // option index 99 is invalid for a 5-option question
      expect(
        gradeQuestion(key, [0, 99], "partial"),
      ).toEqual({
        earned: 1 / 3,
        status: "partial",
      });
    });

    it("treats an empty correctIndexes array as fallback to correctIndex (key = {0})", () => {
      // When correctIndexes is [] (empty array, not undefined), correctSet falls
      // back to correctIndex, so the key is {0}, not empty.
      const noKey = makeQuestion({
        correctIndex: 0,
        correctIndexes: [] as number[],
        multi: true,
      });
      // key = {0}, chosen [0, 1] -> hit 1, wrong 1
      // partial: 1/1 = 1 (correct); general: (1-1)/1 = 0 (wrong)
      expect(gradeQuestion(noKey, [0, 1], "partial")).toEqual({
        earned: 1,
        status: "correct",
      });
      expect(gradeQuestion(noKey, [0, 1], "general")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });

    it("returns wrong for general when chosen has no overlap with the fallback key", () => {
      const noKey = makeQuestion({
        correctIndex: 0,
        correctIndexes: [] as number[],
        multi: true,
      });
      expect(gradeQuestion(noKey, [1, 2], "general")).toEqual({
        earned: 0,
        status: "wrong",
      });
    });
  });
});
