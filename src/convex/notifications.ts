"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

/**
 * Outbound email.
 *
 * Delivered through the Resend REST API with plain fetch — no SDK, so it runs
 * happily inside a Convex action. If RESEND_API_KEY is missing the action
 * reports that instead of failing the caller, because publishing a paper must
 * never depend on the mail provider.
 */

const FROM = process.env.RESEND_FROM ?? "QuizPharm <onboarding@resend.dev>";
const APP_URL = (process.env.APP_URL ?? "https://quizpharm.vercel.app").replace(/\/$/, "");

type Lang = "en" | "fr" | "ar";

function copy(lang: Lang, examTitle: string) {
  if (lang === "fr") {
    return {
      subject: `Nouveau sujet disponible : ${examTitle}`,
      heading: "Un nouveau sujet vient d'être publié",
      body: `${examTitle} est disponible dans votre espace.Connectez-vous etSitting le sujet en mode examen ou chronomètre.`,
      cta: "Voir le sujet",
    };
  }
  if (lang === "ar") {
    return {
      subject: `موضوع جديد متاح: ${examTitle}`,
      heading: "تم نشر موضوع جديد",
      body: `${examTitle} متاح الآن في مساحتك. سجّل الدخول وجرّبه في وضع الامتحان أو المؤقّت.`,
      cta: "عرض الموضوع",
    };
  }
  return {
    subject: `New paper available: ${examTitle}`,
    heading: "A new paper just went live",
    body: `${examTitle} is now available in your library. Sign in and sit it as an exam or with the stopwatch.`,
    cta: "Open the paper",
  };
}

function html(lang: Lang, examTitle: string, link: string) {
  const c = copy(lang, examTitle);
  const rtl = lang === "ar";
  return `<!doctype html><html><body style="margin:0;background:#f4f7fb;font-family:ui-sans-serif,system-ui,'Segoe UI',sans-serif;color:#10233d">
  <div style="max-width:560px;margin:24px auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e6edf5">
    <div style="background:linear-gradient(135deg,#123260,#37c48f);padding:28px 32px">
      <p style="margin:0;color:#fff;font-weight:700;font-size:15px">QuizPharm</p>
    </div>
    <div style="padding:32px" dir="${rtl ? "rtl" : "ltr"}">
      <h1 style="margin:0 0 12px;font-size:20px">${c.heading}</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#40556e">${c.body}</p>
      <a href="${link}" style="display:inline-block;background:#37c48f;color:#06281c;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:12px">${c.cta}</a>
      <p style="margin:24px 0 0;font-size:12px;color:#7a8798">${examTitle}</p>
    </div>
  </div></body></html>`;
}

/** Fire one email. Returns what happened instead of throwing on a bad key. */
export const sendExamEmail = action({
  args: {
    to: v.string(),
    examTitle: v.string(),
    link: v.string(),
    lang: v.optional(v.union(v.literal("en"), v.literal("fr"), v.literal("ar"))),
  },
  handler: async (_ctx, { to, examTitle, link, lang }) =>
    sendOne(to, examTitle, link, (lang ?? "en") as Lang),
});

/** Fan the announcement out to a list of subscribers. */
export const sendExamBroadcast = action({
  args: {
    examTitle: v.string(),
    link: v.string(),
    recipients: v.array(
      v.object({ to: v.string(), lang: v.optional(v.string()) }),
    ),
  },
  handler: async (_ctx, { examTitle, link, recipients }) => {
    const results = [];
    for (const r of recipients) {
      const lang: Lang = r.lang === "fr" ? "fr" : r.lang === "ar" ? "ar" : "en";
      // Sequential and rate-limited on purpose: these lists are small and a
      // burst would look like spam.
      const res = await sendOne(r.to, examTitle, link, lang);
      results.push({ to: r.to, ...res });
    }
    return {
      total: recipients.length,
      sent: results.filter((r) => r.sent).length,
      skipped: results.filter((r) => !r.sent).length,
    };
  },
});

/**
 * Announce a paper to the students it is meant for.
 *
 * Admin-only. The recipient list is everyone with a verified email and an
 * unexpired semester pass — exactly the people who can actually open the paper
 * the moment the mail lands. Guests and admins are left out.
 */
export const announceExam = action({
  args: {
    examId: v.id("exams"),
    lang: v.optional(v.union(v.literal("en"), v.literal("fr"), v.literal("ar"))),
  },
  // Return type is spelled out on purpose: the audience comes from
  // `internal.exams`, and letting TypeScript infer it makes the generated api
  // types circular.
  handler: async (
    ctx,
    { examId, lang },
  ): Promise<{
    sent: number;
    total: number;
    skipped: boolean;
    reason: string | undefined;
  }> => {
    if (!process.env.RESEND_API_KEY) {
      return { sent: 0, total: 0, skipped: true, reason: "missing_api_key" };
    }
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");

    const audience: { title: string; recipients: string[] } =
      await ctx.runQuery(internal.quality.announceAudience, {
      callerId: identity.subject as Id<"users">,
      examId,
    });

    const link = `${APP_URL}/exam/${examId}`;
    let sent = 0;
    for (const to of audience.recipients) {
      const res = await sendOne(to, audience.title, link, (lang ?? "en") as Lang);
      if (res.sent) sent++;
    }
    return {
      sent,
      total: audience.recipients.length,
      skipped: false,
      reason: undefined,
    };
  },
});

/** Shared send path so the broadcast and the single send behave identically. */
async function sendOne(to: string, examTitle: string, link: string, lang: Lang) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { sent: false as const, reason: "missing_api_key" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      subject: copy(lang, examTitle).subject,
      html: html(lang, examTitle, link),
    }),
  });
  if (!res.ok) return { sent: false as const, reason: (await res.text()).slice(0, 200) };
  return { sent: true as const, reason: undefined };
}