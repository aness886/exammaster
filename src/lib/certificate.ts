/**
 * Completion certificate, printed from a graded run.
 *
 * Same trick as `print-paper.ts`: build the document, hand it to a new window
 * and let the browser's print dialog offer "Save as PDF". No PDF dependency, and
 * the output stays selectable text rather than an image.
 */
export interface CertificateData {
  /** Student display name. */
  studentName: string;
  /** Paper title. */
  paperTitle: string;
  /** Mark out of 20, e.g. 14.5 */
  mark20: number;
  /** Percentage, integer 0-100. */
  pct: number;
  /** Human date, already localised by the caller. */
  dateLabel: string;
  /** Short public reference printed on the certificate. */
  reference: string;
  /** Translated labels so the document speaks the student's language. */
  labels: {
    title: string;
    awardedTo: string;
    completed: string;
    mark: string;
    date: string;
    ref: string;
    footer: string;
    seal: string;
  };
  /** "rtl" renders the Arabic layout. */
  dir: "ltr" | "rtl";
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Opens the certificate in a print window. Returns false if popup-blocked. */
export function printCertificate(data: CertificateData): boolean {
  const L = data.labels;
  const html = `<!doctype html>
<html dir="${data.dir}"><head><meta charset="utf-8" />
<title>${esc(data.paperTitle)}</title>
<style>
  @page { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
         color: #10233d; background: #ffffff; }
  .sheet { width: 297mm; height: 210mm; padding: 12mm; position: relative; overflow: hidden; }
  .frame { position: absolute; inset: 9mm; border: 2px solid #1E2A5A; border-radius: 6mm; }
  .frame::after { content: ""; position: absolute; inset: 3mm; border: 1px solid #5B83FF; border-radius: 4mm; }
  .inner { position: relative; height: 100%; display: flex; flex-direction: column;
           align-items: center; justify-content: center; text-align: center; padding: 6mm; }
  .kicker { margin: 0 0 5mm; font-size: 11px; font-weight: 800; letter-spacing: .28em;
            text-transform: uppercase; color: #4D7CFE; }
  h1 { margin: 0 0 7mm; font-size: 30px; line-height: 1.15; font-weight: 800; color: #1E2A5A; }
  .awarded { margin: 0 0 2mm; font-size: 12px; color: #6b7d94; }
  .name { margin: 0 0 5mm; font-size: 32px; font-weight: 800; }
  .name-line { width: 70mm; height: 1px; background: #c9d6e6; margin: 0 0 6mm; }
  .paper { margin: 0 0 7mm; font-size: 17px; font-weight: 650; color: #1E2A5A; }
  .stats { display: flex; gap: 12mm; align-items: center; }
  .stat { display: flex; flex-direction: column; gap: 1mm; }
  .stat b { font-size: 24px; font-weight: 800; color: #1E2A5A; }
  .stat span { font-size: 10px; letter-spacing: .14em; text-transform: uppercase; color: #8b9bb0; }
  .seal { width: 24mm; height: 24mm; border-radius: 50%; border: 2px solid #5B83FF;
          display: flex; align-items: center; justify-content: center; padding: 3mm;
          font-size: 9px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase;
          color: #4D7CFE; }
  .foot { position: absolute; bottom: 14mm; inset-inline: 12mm; margin: 0; text-align: center;
          font-size: 9.5px; color: #93a1b5; letter-spacing: .04em; }
</style></head>
<body>
  <div class="sheet">
    <div class="frame"></div>
    <div class="inner">
      <p class="kicker">QuizPharm</p>
      <h1>${esc(L.title)}</h1>
      <p class="awarded">${esc(L.awardedTo)}</p>
      <p class="name">${esc(data.studentName)}</p>
      <div class="name-line"></div>
      <p class="paper">${esc(data.paperTitle)}</p>
      <div class="stats">
        <div class="stat"><b>${data.mark20.toFixed(2).replace(/\.00$/, "")}/20</b><span>${esc(L.mark)}</span></div>
        <div class="stat"><b>${data.pct}%</b><span>${esc(L.completed)}</span></div>
        <div class="seal">${esc(L.seal)}</div>
      </div>
    </div>
    <p class="foot">${esc(L.date)} ${esc(data.dateLabel)} · ${esc(L.ref)} ${esc(data.reference)} · ${esc(L.footer)}</p>
  </div>
  <script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 300); });</script>
</body></html>`;

  const win = window.open("", "_blank");
  if (!win) return false;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
