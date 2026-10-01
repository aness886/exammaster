export interface ParsedQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface ParseResult {
  questions: ParsedQuestion[];
  errors: string[];
}

const LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

/** Short all-caps or exam-worded lines are titles, not question stems. */
function isHeading(prompt: string): boolean {
  if (!prompt || prompt.length > 90 || /[?؟]/.test(prompt)) return false;
  if (prompt.split(/\s+/).length > 12) return false;
  const letters = prompt.replace(/[^A-Za-z]/g, "");
  if (letters.length > 3 && letters === letters.toUpperCase()) return true;
  return /^(mcq|qcm|quiz|exam|course|chapter|module|section|correction|sujets?|medicine|pharmacology|physiology|chemistry|anatomy|pathology)\b/i.test(
    prompt.trim(),
  );
}

function stripBullet(line: string): string {
  return line.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, "").trim();
}

/**
 * Pull a trailing "Answer: B" / "Explanation: …" off a line so PDF runs that
 * flattened them onto the last option become their own lines. Only splits when
 * the tail really looks like an answer key, never on prose such as
 * "Which one is correct: the ACE inhibitors…".
 */
const TRAILING_KEY =
  /\s+((?:answers?|correct\s+answers?|correct|ans|key|explanations?|explain|rationale)\s*[:.)\-]\s*\S.*)$/i;

function splitTrailingKeys(text: string): string {
  return text
    .split(/\r?\n/)
    .flatMap((line) => {
      const m = line.match(TRAILING_KEY);
      if (!m || m.index === undefined) return [line];
      const tail = m[1].trim();
      const head = line.slice(0, m.index).trim();
      const isAnswerKey =
        /^(?:answers?|correct\s+answers?|correct|ans|key)\s*[:.)\-]?\s*(?:option\s*)?[A-Fa-f]\s*$/i.test(
          tail,
        );
      const isExplanation =
        /^(?:explanations?|explain|rationale)\s*[:.)\-]\s+\S/.test(tail);
      if (!isAnswerKey && !isExplanation) return [line];
      return head ? [head, tail] : [tail];
    })
    .join("\n");
}

/**
 * Split lines that carry several options on one physical line — the norm for
 * PDF text runs and collapsed HTML ("…ATP? A) Ribosome B) Mitochondrion").
 * Lines with fewer than two option markers are left untouched.
 */
function expandInlineOptions(raw: string): string {
  return raw
    .split(/\r?\n/)
    .flatMap((line) => {
      const marks = Array.from(line.matchAll(/(?:^|\s)([A-Fa-f])[\).:\-]\s+/g));
      if (marks.length < 2) return [line];
      const out: string[] = [];
      const head = line.slice(0, marks[0].index ?? 0).trim();
      if (head) out.push(head);
      marks.forEach((m, i) => {
        const start = (m.index ?? 0) + m[0].length;
        const end = i + 1 < marks.length ? (marks[i + 1].index ?? line.length) : line.length;
        const chunk = line.slice(start, end).trim();
        if (chunk) out.push(`${m[1]}) ${chunk}`);
      });
      return out;
    })
    .join("\n");
}

/**
 * Parse a pasted or uploaded MCQ list. Recognized shape (letters A–F,
 * bullets or numbers as prefixes, blank lines between questions):
 *
 *   1. Which organelle produces ATP?
 *   A) Ribosome
 *   B) Mitochondrion
 *   C) Golgi apparatus
 *   D) Lysosome
 *   Answer: B
 *   Explanation: Mitochondria carry out oxidative phosphorylation.
 *
 * Also accepts "Correct: B", "Ans: b", "B", "B. Mitochondrion" and
 * asterisk-marked options ("*B) Mitochondrion").
 */
export function parseQuestionText(raw: string): ParseResult {
  const questions: ParsedQuestion[] = [];
  const errors: string[] = [];

  const lines = expandInlineOptions(splitTrailingKeys(raw.replace(/\r\n?/g, "\n")))
    .split("\n")
    .map((l) => l.trimEnd());
  let current: {
    promptLines: string[];
    options: { letter: string; text: string }[];
    correct: number | null;
    explanation: string[];
    startLine: number;
  } | null = null;

  const flush = () => {
    if (!current) return;
    const lineNo = current.startLine;
    const prompt = current.promptLines.join(" ").trim();
    if (current.options.length === 0 && isHeading(prompt)) {
      // Document title / section header ("PHARMACOLOGY MCQ - YEAR 2"), not a
      // question. Dropped silently so the import panel stays useful.
      current = null;
      return;
    }
    if (current.options.length < 2) {
      errors.push(`Question ${questions.length + 1} (line ${lineNo}): needs at least 2 options.`);
      current = null;
      return;
    }
    if (current.correct === null) {
      errors.push(`Question ${questions.length + 1} (line ${lineNo}): no answer key found.`);
      current = null;
      return;
    }
    if (!prompt) {
      errors.push(`Question ${questions.length + 1} (line ${lineNo}): missing question text.`);
      current = null;
      return;
    }
    questions.push({
      prompt,
      options: current.options.map((o) => o.text),
      correctIndex: current.correct,
      explanation: current.explanation.length ? current.explanation.join(" ").trim() : undefined,
    });
    current = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = stripBullet(rawLine);

    if (!line.trim()) continue; // blank lines are separators; a question ends via flush on next Q

    // Answer key
    const answerMatch = line.match(/^(?:answer|correct answer|correct|ans|key)\s*[:.\-)]?\s*(?:option\s*)?([A-Fa-f])\b/i);
    if (answerMatch) {
      if (!current) continue;
      const letter = answerMatch[1].toUpperCase();
      const idx = LETTERS.indexOf(letter as (typeof LETTERS)[number]);
      current.correct = idx >= 0 && idx < current.options.length ? idx : null;
      continue;
    }

    // Explanation
    const explMatch = line.match(/^(?:explanation|explain|why|rationale)\s*[:.\-)]?\s*(.+)/i);
    if (explMatch) {
      if (!current) continue;
      current.explanation.push(explMatch[1].trim());
      continue;
    }

    // Option line
    const optMatch = line.match(/^(?:\*)?\(?([A-Fa-f])[\).:\-]\s+(.+)$/);
    if (optMatch && optMatch[2].trim()) {
      if (!current) {
        // Options before any question text — treat as malformed
        continue;
      }
      current.options.push({
        letter: optMatch[1].toUpperCase(),
        text: optMatch[2].trim(),
      });
      // "*B) ..." marks the correct answer
      if (rawLine.trim().startsWith("*")) {
        current.correct = current.options.length - 1;
      }
      continue;
    }

    // Bare letter answer line (e.g. "B")
    if (/^[A-Fa-f]$/.test(line.trim())) {
      if (!current) continue;
      const idx = LETTERS.indexOf(line.trim().toUpperCase() as (typeof LETTERS)[number]);
      current.correct = idx >= 0 && idx < current.options.length ? idx : null;
      continue;
    }

    // Question start
    flush();
    current = {
      promptLines: [line],
      options: [],
      correct: null,
      explanation: [],
      startLine: i + 1,
    };
  }
  flush();

  return { questions, errors };
}

export const SAMPLE_QUESTIONS = `1. Which organelle is primarily responsible for ATP synthesis in eukaryotic cells?
A) Ribosome
B) Mitochondrion
C) Golgi apparatus
D) Lysosome
Answer: B
Explanation: Mitochondria carry out oxidative phosphorylation to produce ATP.

2. Which macromolecule is the primary component of enzymes?
A) Lipid
B) Carbohydrate
C) Protein
D) Nucleic acid
Answer: C

3. In which phase of mitosis do chromosomes align along the cell's equator?
A) Prophase
B) Metaphase
C) Anaphase
D) Telophase
Answer: B`;
