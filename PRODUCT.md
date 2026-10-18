# ExamMaster — Product Context

## One-line
A web app for pharmacy students to practice MCQ exams by lecture, with concours blanc mock papers and progress tracking.

## Target users
- Pharmacy students (primary) — taking practice exams, reviewing mistakes
- Pharmacy professors/admins (secondary) — creating and managing lectures/exams, monitoring stats

## Core value props
1. **Lecture-based practice** — drill specific topics rather than random full exams.
2. **Concours blanc** — generate timed mock papers drawn from selected lectures.
3. **Focus mode** — distraction-free fullscreen practice with tab-change detection.
4. **Analytics** — track performance by lecture, identify weak spots.

## Durable product decisions
- Language support: English, French, Arabic (RTL for AR).
- Font: Inter (LTR), Cairo (AR).
- Backend: Convex (`fiery-malamute-533`). Auth via `@convex-dev/auth`.
- Data model: `years` → `modules` → `exams` (with `kind: "lecture" | "exam" | "legacy"`).
- All lecture titles are clean (no semester markers). 140 lectures across 6 modules.
- Concours blanc now lives inside each module page, drawn from lectures.

## Voice & tone
Calm, encouraging, precise. No gamification hype. Professional academic aesthetic.

## Visual identity (extracted from DESIGN.md / CSS)
- Palette: indigo/violet primary (`#6366f1`), neutral gray surface, amber for warnings, emerald for success.
- Surface treatment: rounded-xl cards, subtle borders, soft shadows.
- Typography: Inter, clear hierarchy, generous line-height.
- Mode: Operate (dashboard/practice) + Read (analytics).

## Known constraints
- Vercel frontend deploys auto on push to `main` (never confirmed live).
- Auth-gated Convex queries require a signed-in user; temp internalQuery used for audits.
- Junk exam `kh70g80xt0rks2h31kmr3bvnd8gb96h` (titled «teg») left in prod at user's silence.
