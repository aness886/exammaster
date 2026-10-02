/**
 * Near-duplicate detection for imported questions.
 *
 * Importing the same bank twice is the easiest way to end up with the same item
 * twice in a paper, so both the text import and the file import run their rows
 * through this before anything is added. Comparison is normalised (lowercase,
 * punctuation and accents stripped, whitespace collapsed) and fuzzy on top of
 * that, with a similarity ratio so a slightly reworded question still matches.
 */

/** Lowercase, strip accents and punctuation, collapse whitespace. */
export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0600-\u06ff\u4e00-\u9fa5]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Jaccard similarity over word sets, 0..1. */
export function similarity(a: string, b: string): number {
  const A = new Set(normalizeText(a).split(" ").filter(Boolean));
  const B = new Set(normalizeText(b).split(" ").filter(Boolean));
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter += 1;
  return inter / (A.size + B.size - inter);
}

export type DuplicateHit = {
  index: number;
  /** Index in the already-known list that it duplicates. */
  matchesIndex: number;
  score: number;
};

const DEFAULT_THRESHOLD = 0.82;

/**
 * Compare incoming questions (prompts) against each other and against a list of
 * prompts already in the editor. Returns the index pairs that are duplicates.
 */
export function findDuplicates(
  incoming: string[],
  existing: string[] = [],
  threshold = DEFAULT_THRESHOLD,
): DuplicateHit[] {
  const known = existing.map(normalizeText);
  const hits: DuplicateHit[] = [];

  const isDup = (a: string, b: string) =>
    normalizeText(a) === normalizeText(b) || similarity(a, b) >= threshold;

  for (let i = 0; i < incoming.length; i++) {
    for (let j = 0; j < known.length; j++) {
      if (isDup(incoming[i], existing[j])) {
        hits.push({
          index: i,
          matchesIndex: j,
          score: similarity(incoming[i], existing[j]),
        });
        break;
      }
    }
    // Duplicates inside the batch itself: keep the first, flag the rest.
    for (let k = 0; k < i; k++) {
      if (isDup(incoming[i], incoming[k])) {
        hits.push({ index: i, matchesIndex: k, score: similarity(incoming[i], incoming[k]) });
        break;
      }
    }
  }
  return hits;
}

/** Drop every incoming question flagged as a duplicate. */
export function withoutDuplicates<T>(items: T[], promptOf: (t: T) => string, hits: DuplicateHit[]): T[] {
  const drop = new Set(hits.map((h) => h.index));
  return items.filter((_, i) => !drop.has(i));
}