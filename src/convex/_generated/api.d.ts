/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as access from "../access.js";
import type * as admin from "../admin.js";
import type * as auth from "../auth.js";
import type * as auth_emailOtp from "../auth/emailOtp.js";
import type * as cohortAnalytics from "../cohortAnalytics.js";
import type * as content from "../content.js";
import type * as crons from "../crons.js";
import type * as exams from "../exams.js";
import type * as gamification from "../gamification.js";
import type * as http from "../http.js";
import type * as mock from "../mock.js";
import type * as notifications from "../notifications.js";
import type * as paymentMatch from "../paymentMatch.js";
import type * as payments from "../payments.js";
import type * as permissions from "../permissions.js";
import type * as privacy from "../privacy.js";
import type * as quality from "../quality.js";
import type * as reminders from "../reminders.js";
import type * as review from "../review.js";
import type * as stats from "../stats.js";
import type * as study from "../study.js";
import type * as studyAnalytics from "../studyAnalytics.js";
import type * as userUpsert from "../userUpsert.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  access: typeof access;
  admin: typeof admin;
  auth: typeof auth;
  "auth/emailOtp": typeof auth_emailOtp;
  cohortAnalytics: typeof cohortAnalytics;
  content: typeof content;
  crons: typeof crons;
  exams: typeof exams;
  gamification: typeof gamification;
  http: typeof http;
  mock: typeof mock;
  notifications: typeof notifications;
  paymentMatch: typeof paymentMatch;
  payments: typeof payments;
  permissions: typeof permissions;
  privacy: typeof privacy;
  quality: typeof quality;
  reminders: typeof reminders;
  review: typeof review;
  stats: typeof stats;
  study: typeof study;
  studyAnalytics: typeof studyAnalytics;
  userUpsert: typeof userUpsert;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
