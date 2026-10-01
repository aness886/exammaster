import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Weekly study-plan reminder emails: Monday 09:00 UTC.
crons.weekly(
  "run-weekly-reminders",
  {
    dayOfWeek: "monday",
    hourUTC: 9,
    minuteUTC: 0,
  },
  internal.reminders.runWeeklyReminders,
);

export default crons;
