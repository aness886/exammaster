/**
 * Weekly study reminders.
 *
 * Runs on a cron and emails students who opted in but haven't practised
 * recently. Delivery uses the Resend HTTP API, which the Convex runtime can
 * call directly with `fetch` — no extra dependency, and with no
 * `RESEND_API_KEY` configured the job resolves to a no-op instead of throwing.
 */
import { action, internalAction, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";

const APP_URL = process.env.APP_URL || "http://localhost:5173";
const FROM = process.env.REMINDER_FROM || "QuizPharm <reminders@quizpharm.app>";
const DAY = 24 * 60 * 60 * 1000;
/** Quiet days before we nudge someone. Doubles as the rate limit. */
const IDLE_DAYS = 4;

type ReminderRow = {
  userId: Id<"users">;
  email: string;
  name: string | null;
  daysSinceLast: number;
  lastMark: number | null;
  lastExamTitle: string | null;
};

/** Opted-in students who have been quiet for a few days, idlest first. */
export const listDueReminders = internalQuery({
  args: {},
  handler: async (ctx): Promise<ReminderRow[]> => {
    const users = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("remindersOptIn"), true))
      .collect();

    const now = Date.now();
    const rows: ReminderRow[] = [];

    for (const user of users) {
      if (!user.email) continue;
      const attempts = await ctx.db
        .query("attempts")
        .filter((q) => q.eq(q.field("userId"), user._id))
        .collect();
      attempts.sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0));
      const last = attempts[0];
      // Never attempted anything — nothing to remind them about.
      if (!last || last.submittedAt === undefined) continue;

      const daysSinceLast = Math.floor((now - last.submittedAt) / DAY);
      if (daysSinceLast < IDLE_DAYS) continue;

      const exam = last.examId ? await ctx.db.get(last.examId) : null;
      rows.push({
        userId: user._id,
        email: user.email,
        name: user.name ?? null,
        daysSinceLast,
        lastMark: typeof last.score === "number" ? last.score : null,
        lastExamTitle: exam?.title ?? null,
      });
    }

    return rows.sort((a, b) => b.daysSinceLast - a.daysSinceLast);
  },
});

function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );
}

/** Builds the reminder email, matching the site's navy → teal identity. */
export function renderReminder(row: ReminderRow): { subject: string; html: string } {
  const who = row.name ? escapeHtml(row.name.split(" ")[0]) : "there";
  const subject = `${row.daysSinceLast} days quiet — your QuizPharm streak misses you`;

  const detail =
    row.lastMark !== null && row.lastExamTitle
      ? `<p style="margin:0 0 18px;color:#4a5b75;font-size:15px;line-height:1.6">
           Last time (<strong>${escapeHtml(row.lastExamTitle)}</strong>) you scored
           <strong style="color:#123260">${row.lastMark.toFixed(1)}/20</strong>.
         </p>`
      : `<p style="margin:0 0 18px;color:#4a5b75;font-size:15px;line-height:1.6">
           Ten minutes on one timed mock is enough to start.
         </p>`;

  const html = `<!doctype html>
<html><body style="margin:0;background:#f4f7fb;font-family:system-ui,-apple-system,'Segoe UI',sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
        style="max-width:520px;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e3e9f2">
        <tr><td style="height:6px;background:#123260"></td></tr>
        <tr><td style="padding:30px 30px 8px">
          <p style="margin:0 0 6px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#0f9d8f;font-weight:700">QuizPharm</p>
          <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#123260">Hi ${who}, let's get you back on track.</h1>
          ${detail}
          <a href="${APP_URL}/dashboard"
            style="display:inline-block;background:#123260;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 24px;border-radius:12px">Open my dashboard</a>
          <p style="margin:22px 0 0;color:#7a8aa3;font-size:13px;line-height:1.6">
            Your semester pass covers every exam, flashcard deck and mock — for the rest of the semester.
          </p>
        </td></tr>
        <tr><td style="padding:8px 30px 26px;border-top:1px solid #eef2f7">
          <p style="margin:14px 0 0;color:#93a1b5;font-size:12px;line-height:1.6">
            You get this because you turned on weekly reminders.
            <a href="${APP_URL}/dashboard" style="color:#5a6b86">Turn them off</a> in your dashboard.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;

  return { subject, html };
}

/** Sends one email. Returns false when unconfigured or the API rejects it. */
async function sendReminderEmail(row: ReminderRow): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  const { subject, html } = renderReminder(row);
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: FROM, to: [row.email], subject, html }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Called by the cron. Public action so Convex can schedule it unauthenticated. */
export const runWeeklyReminders = internalAction({
  args: {},
  handler: async (ctx): Promise<{ sent: number; skipped: boolean; reason?: string }> => {
    if (!process.env.RESEND_API_KEY) {
      return { sent: 0, skipped: true, reason: "RESEND_API_KEY not configured" };
    }
    const rows = await ctx.runQuery(internal.reminders.listDueReminders, {});
    let sent = 0;
    for (const row of rows.slice(0, 200)) {
      if (await sendReminderEmail(row)) sent++;
    }
    return { sent, skipped: false };
  },
});

export const getUserById = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }): Promise<Doc<"users"> | null> => ctx.db.get(userId),
});

/** Self-serve: send the real template to the signed-in student (for testing). */
export const sendTestReminder = action({
  args: {},
  handler: async (ctx): Promise<{ ok: boolean; reason?: string }> => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");
    const user = await ctx.runQuery(internal.reminders.getUserById, {
      userId: identity.subject as Id<"users">,
    });
    if (!user?.email) return { ok: false, reason: "No email on this account" };
    const ok = await sendReminderEmail({
      userId: user._id,
      email: user.email,
      name: user.name ?? null,
      daysSinceLast: 2,
      lastMark: 12.4,
      lastExamTitle: "Pharmacology — Antihypertensives",
    });
    return { ok, reason: ok ? undefined : "Send failed — check RESEND_API_KEY" };
  },
});
