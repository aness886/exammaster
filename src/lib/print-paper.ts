/**
 * Print / PDF export of a paper.
 *
 * Opens a clean, print-optimised window (the browser's own print dialog handles
 * "Save as PDF"), so no PDF library is needed. `withAnswers` is honoured for
 * admins only — the caller never passes the key for a student.
 */
export function printPaper(opts: {
  title: string;
  subtitle?: string;
  questions: { prompt: string; options: string[] }[];
  answerKey?: number[][];
  withAnswers?: boolean;
}) {
  const letters = "ABCDEFGHIJ";
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const body = opts.questions
    .map((q, i) => {
      const opts_ = q.options
        .map(
          (o, oi) =>
            `<li><b>${letters[oi]}.</b> ${esc(o)}</li>`,
        )
        .join("");
      return `<section class="q"><h2>${i + 1}. ${esc(q.prompt)}</h2><ol type="A">${opts_}</ol></section>`;
    })
    .join("");

  const key =
    opts.withAnswers && opts.answerKey
      ? `<section class="key"><h2>Answer key</h2><ol>${opts.answerKey
          .map(
            (k) =>
              `<li>${k.map((n) => letters[n]).join(", ")}</li>`,
          )
          .join("")}</ol></section>`
      : "";

  const html = `<!doctype html>
<html><head><meta charset="utf-8" />
<title>${esc(opts.title)}</title>
<style>
  @page { margin: 18mm; }
  body { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
         color: #10233d; line-height: 1.5; margin: 0; }
  h1 { font-size: 20px; margin: 0 0 2px; }
  .sub { color: #5b6b80; font-size: 13px; margin-bottom: 18px; }
  .q { margin-bottom: 16px; break-inside: avoid; }
  .q h2 { font-size: 14px; font-weight: 650; margin: 0 0 6px; }
  ol[type="A"] { margin: 0; padding-inline-start: 20px; }
  ol[type="A"] li { font-size: 13px; margin: 2px 0; }
  .key { break-before: page; }
  .key h2 { font-size: 15px; }
  .key ol { font-size: 13px; }
  footer { margin-top: 22px; font-size: 11px; color: #7a8798; }
</style></head>
<body>
  <h1>${esc(opts.title)}</h1>
  ${opts.subtitle ? `<p class="sub">${esc(opts.subtitle)}</p>` : ""}
  ${body}
  ${key}
  <footer>${opts.questions.length} questions · QuizPharm</footer>
  <script>window.addEventListener("load", function () { setTimeout(function(){ window.print(); }, 250); });</script>
</body></html>`;

  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}