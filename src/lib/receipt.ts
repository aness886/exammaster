/**
 * Printable payment receipt.
 *
 * Builds a self-contained HTML document in a new window and opens the browser's
 * print dialog, where the student can "Save as PDF". Going through the print
 * pipeline (instead of hand-rolling a PDF byte stream) keeps Arabic receipts
 * readable — a raw PDF with the standard fonts cannot shape Arabic text.
 */

export type ReceiptData = {
  receiptNo: string;
  paidOn: string;
  amount: string;
  seats: number;
  item: string;
  student: string;
  email: string;
  accessUntil: string;
  status: string;
  labels: {
    title: string;
    receiptNo: string;
    paidOn: string;
    item: string;
    seats: string;
    amount: string;
    status: string;
    student: string;
    email: string;
    accessUntil: string;
    thanks: string;
  };
};

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );

/** Renders and prints the receipt. Falls back to a data URL if popups are blocked. */
export function printReceipt(data: ReceiptData): void {
  const l = data.labels;
  const row = (label: string, value: string) =>
    `<tr><td>${esc(label)}</td><td>${esc(value)}</td></tr>`;

  const html = `<!doctype html>
<html><head><meta charset="utf-8" />
<title>${esc(l.title)} ${esc(data.receiptNo)}</title>
<style>
  @page { margin: 18mm; }
  * { box-sizing: border-box; }
  body { font-family: system-ui, -apple-system, "Segoe UI", sans-serif; color: #16233d; margin: 0; padding: 24px; }
  .wrap { max-width: 620px; margin: 0 auto; }
  header { display: flex; align-items: center; gap: 14px; padding-bottom: 18px; border-bottom: 2px solid #1E2A5A; }
  .mark { width: 44px; height: 44px; border-radius: 12px; background: linear-gradient(135deg, #1E2A5A, #4D7CFE); }
  h1 { margin: 0; font-size: 20px; letter-spacing: -0.02em; }
  .sub { margin: 2px 0 0; font-size: 12px; color: #5a6b86; }
  table { width: 100%; border-collapse: collapse; margin-top: 22px; }
  td { padding: 9px 0; border-bottom: 1px solid #e4e9f2; font-size: 13px; vertical-align: top; }
  td:first-child { color: #5a6b86; width: 42%; }
  td:last-child { font-weight: 600; text-align: right; }
  .total td { border-bottom: none; padding-top: 14px; font-size: 16px; }
  .total td:last-child { color: #4D7CFE; }
  footer { margin-top: 26px; padding-top: 14px; border-top: 1px solid #e4e9f2; font-size: 11px; color: #5a6b86; line-height: 1.6; }
  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; background: #E8EDFF; color: #1E40D8; font-size: 11px; font-weight: 700; }
</style></head>
<body><div class="wrap">
  <header>
    <div class="mark"></div>
    <div>
      <h1>${esc(l.title)}</h1>
      <p class="sub">QuizPharm</p>
    </div>
  </header>
  <table>
    ${row(l.receiptNo, data.receiptNo)}
    ${row(l.paidOn, data.paidOn)}
    ${row(l.item, data.item)}
    ${row(l.seats, String(data.seats))}
    ${row(l.status, `<span class="badge">${esc(data.status)}</span>`)}
    ${row(l.student, data.student)}
    ${row(l.email, data.email)}
    ${row(l.accessUntil, data.accessUntil)}
    <tr class="total">${row(l.amount, data.amount)}</tr>
  </table>
  <footer>${esc(l.thanks)}</footer>
</div>
<script>
  window.addEventListener("load", function () { window.focus(); window.print(); });
</` + `script>
</body></html>`;

  const win = window.open("", "quizpharm-receipt", "width=720,height=900");
  if (!win) {
    // Popup blocked — fall back to a same-tab data URL the user can print.
    const w = window.open(
      `data:text/html;charset=utf-8,${encodeURIComponent(html)}`,
      "_blank",
    );
    if (w) return;
    window.location.href = `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
