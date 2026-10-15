/**
 * Browser-side text extraction for exam imports.
 *
 * Supports:
 *  - .docx / .docm / .doc → via mammoth (content-sniffed: a ".doc" that is
 *    really a zip/HTML/RTF file is handled too)
 *  - .pdf   → via pdf.js (pdfjs-dist), reconstructed into lines per page
 *  - .rtf   → crude control-word stripper
 *  - .html  → visible text via DOMParser
 *  - everything else (.txt, .md, …) → plain text
 *
 * Spreadsheets (.csv/.xlsx/.xls) and HTML tables are handled separately by
 * `import-structured.ts`, which reads them column-by-column.
 */

export const IMPORT_ACCEPT =
  ".doc,.docx,.docm,.rtf,.pdf,.txt,.md,.csv,.tsv,.xlsx,.xls,.xlsm,.html,.htm";

/** Thrown for files we genuinely cannot read (legacy binary Word). */
export class UnsupportedFileError extends Error {}

export async function extractTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".docx")) return extractDocx(file);
  // A ".doc" is usually mislabelled — sniff the bytes before giving up.
  if (name.endsWith(".doc") || name.endsWith(".docm")) return extractWordLike(file);
  if (name.endsWith(".rtf")) return extractRtf(await file.text());
  if (name.endsWith(".pdf")) return extractPdf(file);
  if (name.endsWith(".html") || name.endsWith(".htm")) return htmlToText(await file.text());
  return file.text();
}

/** HTML → visible text (scripts, styles and hidden nodes removed). */

function htmlToText(html: string): string {
  // <br> carries no textContent, so turn it into a real newline first.
  const doc = new DOMParser().parseFromString(
    html.replace(/<br\s*\/?>/gi, "\n"),
    "text/html",
  );
  for (const el of Array.from(doc.querySelectorAll("script, style, noscript"))) el.remove();

  // Prefer block-level text so questions keep their line breaks.
  const blocks = doc.querySelectorAll(
    "p, div, li, tr, h1, h2, h3, h4, h5, h6, br, table",
  );
  if (blocks.length > 0) {
    const lines = Array.from(blocks)
      .map((b) => (b.textContent ?? "").replace(/[ \t ]+/g, " ").trim())
      .filter(Boolean);
    if (lines.length > 0) return lines.join("\n");
  }
  return (doc.body?.textContent ?? "").replace(/[ \t]+/g, " ").trim();
}

/** Word (.docx) → text, preserving paragraph breaks. */
async function extractDocx(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}

/**
 * ".doc" is often a mislabelled .docx/.docm, an HTML export or RTF. Sniff the
 * magic bytes and route accordingly; only true binary Word is unsupported.
 */
async function extractWordLike(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const head = new TextDecoder("latin1").decode(bytes.slice(0, 1024)).trimStart();

  // ZIP container → OOXML (mammoth reads it regardless of the extension).
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return extractDocx(file);

  if (/^<(!doctype\s+html|html|\?xml)/i.test(head)) {
    return htmlToText(new TextDecoder("utf-8").decode(bytes));
  }

  if (head.startsWith("{\\rtf")) return extractRtf(new TextDecoder("latin1").decode(bytes));

  // Old binary Word (OLE compound file) has no pure-JS reader in the browser.
  throw new UnsupportedFileError("Legacy .doc");
}

/** RTF → plain text. Strips groups, control words and hex escapes. */
function extractRtf(raw: string): string {
  return raw
    .replace(/\{\\\*?[\s\S]*?\}/g, " ") // ignorable groups (styles, font tables)
    .replace(/\\'[0-9a-f]{2}/gi, " ") // hex escapes
    .replace(/\\par[d]?/g, "\n")
    .replace(/\\(?:line|tab)\b/g, "\n")
    .replace(/\\[a-z]+-?\d* ?/gi, " ") // remaining control words
    .replace(/[{}]/g, "")
    .replace(/[ \t ]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

type PdfTextItem = { str?: string; hasEOL?: boolean; transform?: number[] };

/**
 * PDF → text, one page at a time. pdf.js emits text as positioned runs, so we
 * rebuild lines from the y-coordinate (and `hasEOL`) — without this, every
 * page would collapse into a single line and the question parser would fail.
 */
async function extractPdf(file: File): Promise<string> {
  // Load pdf.js and its worker (Vite emits the worker asset for the ?url import).
  const [{ default: workerUrl }, pdfjs] = await Promise.all([
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    import("pdfjs-dist/build/pdf.min.mjs"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data });
  const doc = await loadingTask.promise;

  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const items = content.items as unknown as PdfTextItem[];

    let text = "";
    let lastY: number | null = null;
    for (const item of items) {
      const str = item.str ?? "";
      const y = item.transform?.[5];
      const sameLine = lastY !== null && y !== undefined && Math.abs(y - lastY) < 2.5;
      if (text !== "") text += sameLine ? " " : "\n";
      text += str;
      if (y !== undefined) lastY = y;
      if (item.hasEOL) {
        text += "\n";
        lastY = null;
      }
    }

    const lines = text
      .split("\n")
      .map((l) => l.replace(/[ \t ]+/g, " ").trim())
      .filter(Boolean);
    if (lines.length > 0) pages.push(lines.join("\n"));
  }
  await loadingTask.destroy();

  return pages.join("\n\n");
}