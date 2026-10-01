/**
 * Structured import for spreadsheets and HTML.
 *
 * Three shapes sit on top of the free-text pipeline in `extract-text.ts`:
 *  - CSV / TSV  → parsed here (quote aware, delimiter sniffed)
 *  - XLS / XLSX → SheetJS (`xlsx`), lazily imported so it stays out of the
 *                  main bundle
 *  - HTML / HTM → DOMParser; <table> rows when present, otherwise the
 *                  document's text is handed back for the text parser
 *
 * A "grid" is just `string[][]` (rows × columns), which is what the column
 * mapping UI edits before turning rows into questions.
 */

import type { ParsedQuestion } from "./parse-questions";

export type Grid = string[][];

export interface ColumnMap {
  /** Index of the column holding the question stem. */
  question: number | null;
  /** Every column holding an option (A, B, C, …). */
  options: number[];
  /** Column holding the correct answer (letter, number or option text). */
  answer: number | null;
  /** Column holding an explanation. */
  explanation: number | null;
}

export interface StructuredFile {
  grid: Grid;
  /** True when the first row looks like a header rather than data. */
  hasHeader: boolean;
}

const HEADER_HINTS: Record<keyof ColumnMap, string[]> = {
  question: ["question", "q", "prompt", "statement", "enonce", "énoncé", "سؤال", "statement"],
  options: ["option", "choice", "a", "b", "c", "d", "reponse", "réponse", "answer"],
  answer: ["answer", "correct", "key", "reponse", "réponse", "solution", "جواب", "صحيح"],
  explanation: ["explanation", "rationale", "why", "detail", "comment", "شرح"],
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9؀-ۿ]+/g, " ")
    .trim();

/** Quote-aware CSV/TSV split of one line. */
function splitLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else inQuotes = false;
      } else cur += ch;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === delimiter) {
      cells.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

/** Pick the delimiter that yields the most consistent column count. */
function sniffDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 10);
  const candidates = [",", ";", "\t", "|"];
  let best = ",";
  let bestScore = -1;
  for (const d of candidates) {
    const counts = sample.map((l) => splitLine(l, d).length);
    if (counts.length === 0) continue;
    const avg = counts.reduce((s, c) => s + c, 0) / counts.length;
    if (avg < 2) continue;
    const variance =
      counts.reduce((s, c) => s + (c - avg) ** 2, 0) / counts.length;
    const score = avg - variance * 2;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

export function parseDelimited(text: string): Grid {
  // Excel on Algerian/French machines often exports semicolon CSVs; sniff.
  const delimiter = sniffDelimiter(text);
  const rows = text
    .split(/\r?\n/)
    .map((l) => splitLine(l, delimiter))
    .filter((r) => r.some((c) => c.trim() !== ""));
  return rows;
}

/** XLS / XLSX → grid of the first sheet, via SheetJS. */
export async function parseWorkbook(file: File): Promise<Grid> {
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return [];
  const sheet = wb.Sheets[sheetName];
  // `defval: ""` keeps empty cells so column indexes stay aligned.
  const rows = XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    blankrows: false,
    defval: "",
    raw: false,
  });
  return rows.map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? "")) : []));
}

/** HTML → grid. Uses the first <table> when present, else list items. */
export function parseHtml(html: string): Grid {
  const doc = new DOMParser().parseFromString(html, "text/html");

  const table = doc.querySelector("table");
  if (table) {
    const grid: Grid = [];
    for (const tr of Array.from(table.querySelectorAll("tr"))) {
      const cells = Array.from(tr.querySelectorAll("th,td")).map((c) =>
        (c.textContent ?? "").replace(/\s+/g, " ").trim(),
      );
      if (cells.some((c) => c !== "")) grid.push(cells);
    }
    if (grid.length > 0) return grid;
  }

  // No table: <li> elements are a decent stand-in for option lists.
  const items = Array.from(doc.querySelectorAll("li"))
    .map((li) => (li.textContent ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (items.length > 0) return items.map((text) => [text]);

  return [];
}

/** Best-effort: does row 0 read like column names rather than data? */
export function looksLikeHeader(grid: Grid): boolean {
  const first = grid[0];
  if (!first || grid.length < 2) return false;
  const firstRowText = norm(first.join(" "));
  const dataText = norm(grid.slice(1, 4).map((r) => r.join(" ")).join(" "));
  if (firstRowText.length === 0) return false;
  // Headers are short and their vocabulary overlaps the hint lists.
  const hits = (Object.values(HEADER_HINTS) as string[][])
    .flat()
    .filter((h) => firstRowText.includes(norm(h))).length;
  if (hits >= 2) return true;
  // Fall back on length: a header row is much shorter than the data rows.
  const avgData =
    grid
      .slice(1, 6)
      .reduce((s, r) => s + r.join(" ").length, 0) / Math.min(5, grid.length - 1);
  return avgData > firstRowText.length * 1.8;
}

/** Pre-fill a column map from the header row (or, failing that, from data). */
export function guessColumnMap(grid: Grid, hasHeader: boolean): ColumnMap {
  const cols = grid.reduce((n, r) => Math.max(n, r.length), 0);
  const map: ColumnMap = { question: null, options: [], answer: null, explanation: null };
  if (cols === 0) return map;

  if (hasHeader && grid[0]) {
    const headers = grid[0].map(norm);
    headers.forEach((h, i) => {
      if (!h) return;
      if (map.question === null && HEADER_HINTS.question.some((k) => h.includes(norm(k)))) {
        map.question = i;
        return;
      }
      if (
        map.answer === null &&
        HEADER_HINTS.answer.some((k) => h === norm(k) || h.includes(norm(k)))
      ) {
        map.answer = i;
        return;
      }
      if (
        map.explanation === null &&
        HEADER_HINTS.explanation.some((k) => h === norm(k) || h.includes(norm(k)))
      ) {
        map.explanation = i;
        return;
      }
      if (HEADER_HINTS.options.some((k) => h === norm(k) || h.startsWith(norm(k)))) {
        map.options.push(i);
      }
    });
  }

  if (map.question === null) {
    // First column with the longest average content is almost always the stem.
    let best = 0;
    let bestLen = -1;
    for (let c = 0; c < cols; c++) {
      const lens = grid
        .slice(hasHeader ? 1 : 0)
        .map((r) => (r[c] ?? "").trim().length);
      const avg = lens.reduce((s, n) => s + n, 0) / Math.max(1, lens.length);
      if (avg > bestLen) {
        bestLen = avg;
        best = c;
      }
    }
    map.question = best;
  }

  if (map.options.length === 0) {
    // Everything to the right of the stem that isn't the answer column.
    map.options = [];
    for (let c = 0; c < cols; c++) {
      if (c === map.question || c === map.answer || c === map.explanation) continue;
      map.options.push(c);
    }
  }

  return map;
}

/** Interpret an answer cell: letter ("B"), 1-based number, or option text. */
function resolveAnswer(
  raw: string,
  options: string[],
): number | null {
  const value = raw.trim();
  if (!value) return null;

  const letters = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
  const letterIdx = letters.indexOf(value.toUpperCase());
  if (letterIdx >= 0 && letterIdx < options.length) return letterIdx;

  // Words: "Answer: B", "Réponse : B", "correct = b"
  const tagged = value.match(/(?:answer|réponse|reponse|correct|key)\s*[:=\-]?\s*(.+)/i);
  if (tagged) {
    const inner = resolveAnswer(tagged[1], options);
    if (inner !== null) return inner;
  }

  if (/^\d+$/.test(value)) {
    const n = Number(value);
    if (n >= 1 && n <= options.length) return n - 1;
    if (n >= 0 && n < options.length) return n;
    return null;
  }

  // Exact option text match (case/spacing insensitive).
  const needle = norm(value);
  const byText = options.findIndex((o) => norm(o) === needle);
  if (byText >= 0) return byText;

  return null;
}

/**
 * Turn mapped rows into questions. Rows without a stem, without at least two
 * options, or without a resolvable answer key are reported in `errors` and
 * skipped — the same contract as the free-text parser.
 */
export function rowsToQuestions(
  grid: Grid,
  map: ColumnMap,
  hasHeader: boolean,
): { questions: ParsedQuestion[]; errors: string[] } {
  const questions: ParsedQuestion[] = [];
  const errors: string[] = [];
  const body = hasHeader ? grid.slice(1) : grid;
  const optionCols = [...map.options].sort((a, b) => a - b);

  body.forEach((row, idx) => {
    const lineNo = idx + (hasHeader ? 2 : 1);
    const prompt = (map.question === null ? "" : (row[map.question] ?? "")).trim();
    if (!prompt) {
      errors.push(`Row ${lineNo}: empty question.`);
      return;
    }
    const options = optionCols
      .map((c) => (row[c] ?? "").trim())
      .filter((o) => o !== "");
    if (options.length < 2) {
      errors.push(`Row ${lineNo}: needs at least 2 options.`);
      return;
    }
    const rawAnswer = map.answer === null ? "" : (row[map.answer] ?? "");
    const correctIndex = resolveAnswer(rawAnswer, options);
    if (correctIndex === null) {
      errors.push(`Row ${lineNo}: no answer key found.`);
      return;
    }
    questions.push({
      prompt,
      options,
      correctIndex,
      explanation:
        map.explanation === null ? undefined : (row[map.explanation] ?? "").trim() || undefined,
    });
  });

  return { questions, errors };
}

/** Entry point used by the import UI. */
export async function readStructuredFile(file: File): Promise<StructuredFile | null> {
  const name = file.name.toLowerCase();
  let grid: Grid = [];

  if (name.endsWith(".csv") || name.endsWith(".tsv") || name.endsWith(".txt")) {
    grid = parseDelimited(await file.text());
  } else if (name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".xlsm")) {
    grid = await parseWorkbook(file);
  } else if (name.endsWith(".html") || name.endsWith(".htm")) {
    grid = parseHtml(await file.text());
    // A one-column "grid" scraped from <li> items is prose, not a table — let
    // the plain-text parser read it instead of showing an empty column map.
    if (!grid.some((row) => row.length >= 2)) return null;
  } else {
    return null;
  }

  if (grid.length === 0) return null;
  const hasHeader = looksLikeHeader(grid);
  return { grid, hasHeader };
}