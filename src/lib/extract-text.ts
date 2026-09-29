/**
 * Browser-side text extraction for exam imports.
 *
 * Supports:
 *  - .docx  → via mammoth (Word documents)
 *  - .pdf   → via pdf.js (pdfjs-dist), one page at a time
 *  - everything else (.txt, .md, .csv, …) → plain text
 */

export const IMPORT_ACCEPT = ".docx,.pdf,.txt,.md,.csv";

export async function extractTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();

  if (name.endsWith(".docx")) return extractDocx(file);
  if (name.endsWith(".pdf")) return extractPdf(file);
  return file.text();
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
