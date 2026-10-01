/**
 * Browser-side text extraction for exam imports.
 *
 * Supports:
 *  - .docx  → via mammoth (Word documents)
 *  - .pdf   → via pdf.js (pdfjs-dist), one page at a time
 *  - .html  → visible text via DOMParser
 *  - everything else (.txt, .md, .csv, …) → plain text
 *
 * Spreadsheets (.csv/.xlsx/.xls) and HTML tables are handled separately by
 * `import-structured.ts`, which reads them column-by-column.
 */

export const IMPORT_ACCEPT =
  ".docx,.pdf,.txt,.md,.csv,.tsv,.xlsx,.xls,.xlsm,.html,.htm";

export async function extractTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".docx")) return extractDocx(file);
  if (name.endsWith(".pdf")) return extractPdf(file);
  if (name.endsWith(".html") || name.endsWith(".htm")) return extractHtml(file);
  return file.text();
}

/** HTML → visible text (scripts, styles and hidden nodes removed). */
async function extractHtml(file: File): Promise<string> {
  const doc = new DOMParser().parseFromString(await file.text(), "text/html");
  for (const el of Array.from(doc.querySelectorAll("script, style, noscript"))) el.remove();
  const blocks = doc.querySelectorAll("p, div, li, tr, h1, h2, h3, h4, h5, h6");
  if (blocks.length > 0) {
    const lines = Array.from(blocks)
      .map((b) => (b.textContent ?? "").replace(/\s+/g, " ").trim())
      .filter(Boolean);
    if (lines.length > 0) return lines.join("\n");
  }
  return (doc.body?.textContent ?? "").replace(/[ \t]+/g, " ").trim();
}

/** Word (.docx) → text, preserving paragraph breaks. */
async function extractDocx(file: File): Promise<string> {
  const mammoth = await import("mammoth");
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}

/** PDF → text, extracted page by page. */
async function extractPdf(file: File): Promise<string> {
  // Load pdf.js and its worker (Vite emits the worker asset for the ?url import).
  const [{ default: workerUrl }, pdfjs] = await Promise.all([
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
    import("pdfjs-dist"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data });
  const doc = await loadingTask.promise;

  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (pageText) pages.push(pageText);
  }
  await loadingTask.destroy();

  return pages.join("\n\n");
}
