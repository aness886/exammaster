import { Toaster } from "@/components/ui/sonner";
import { LoadingScreen } from "@/components/LoadingScreen";
import { RequireAuth } from "@/components/RequireAuth";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { LangProvider } from "@/i18n/i18n";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ConvexReactClient } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import React, { StrictMode, useEffect, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router";
import type { ReactNode } from "react";
import "./index.css";
import { initAnalytics, track } from "@/lib/analytics";
import { initMonitoring, captureError } from "@/lib/monitoring";

// Lazy load route components for better code splitting
const routeLoaders = {
  Landing: () => import("./pages/Landing.tsx"),
  AuthPage: () => import("./pages/Auth.tsx"),
  Dashboard: () => import("./pages/Dashboard.tsx"),
  YearPage: () => import("./pages/YearPage.tsx"),
  ModulePage: () => import("./pages/ModulePage.tsx"),
  QuestionEditor: () => import("./pages/QuestionEditor.tsx"),
  CreateExam: () => import("./pages/CreateExam.tsx"),
  ExamDetail: () => import("./pages/ExamDetail.tsx"),
  TakeExam: () => import("./pages/TakeExam.tsx"),
  Result: () => import("./pages/Result.tsx"),
  Pricing: () => import("./pages/Pricing.tsx"),
  Billing: () => import("./pages/Billing.tsx"),
  Bookmarks: () => import("./pages/Bookmarks.tsx"),
  Flashcards: () => import("./pages/Flashcards.tsx"),
  Missed: () => import("./pages/Missed.tsx"),
  SearchPage: () => import("./pages/Search.tsx"),
  Admin: () => import("./pages/Admin.tsx"),
  Stats: () => import("./pages/Stats.tsx"),
  NotFound: () => import("./pages/NotFound.tsx"),
} as const;

const Landing = lazy(routeLoaders.Landing);
const AuthPage = lazy(routeLoaders.AuthPage);
const Dashboard = lazy(routeLoaders.Dashboard);
const YearPage = lazy(routeLoaders.YearPage);
const ModulePage = lazy(routeLoaders.ModulePage);
const QuestionEditor = lazy(routeLoaders.QuestionEditor);
const CreateExam = lazy(routeLoaders.CreateExam);
const ExamDetail = lazy(routeLoaders.ExamDetail);
const TakeExam = lazy(routeLoaders.TakeExam);
const Result = lazy(routeLoaders.Result);
const Pricing = lazy(routeLoaders.Pricing);
const Billing = lazy(routeLoaders.Billing);
const Bookmarks = lazy(routeLoaders.Bookmarks);
const Flashcards = lazy(routeLoaders.Flashcards);
const Missed = lazy(routeLoaders.Missed);
const SearchPage = lazy(routeLoaders.SearchPage);
const Admin = lazy(routeLoaders.Admin);
const Stats = lazy(routeLoaders.Stats);
const NotFound = lazy(routeLoaders.NotFound);

// Warm every lazy route chunk once the browser goes idle: cached lazy() imports
// resolve instantly, so Suspense never flashes the loading skeleton mid-navigation.
(window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1500)))(() => {
  for (const load of Object.values(routeLoaders)) void load().catch(() => {});
});

// Simple loading fallback for route transitions
function RouteLoading() {
  return <LoadingScreen lines={3} />;
}

/** Cross-fades between routes so navigation feels continuous, not a hard cut. */
function AnimatedRoutes({ children }: { children: ReactNode }) {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/** Hard guard so runtime errors never leave the preview as a blank page. */
class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string; stack: string }
> {
  state = { hasError: false, message: "", stack: "" };
  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error.message || "Unknown runtime error",
      stack: error.stack || "",
    };
  }
  componentDidCatch(err: Error) {
    console.error("[Preview] Root crash:", err);
    captureError(err, { source: "RootErrorBoundary" });
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
          <div className="max-w-lg text-center">
            <p className="text-sm font-semibold">Preview runtime error</p>
            <p className="mt-2 text-xs text-muted-foreground break-words">
              {this.state.message}
            </p>
            {this.state.stack && (
              <pre className="mt-3 text-left text-[10px] leading-4 text-muted-foreground/80 max-h-40 overflow-auto rounded border border-border/60 p-2">
                {this.state.stack}
              </pre>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;
if (!convexUrl) {
  // A build without the backend URL can never resolve a single query — every
  // page would hang on its loader. Say so outright instead of a blank screen.
  createRoot(document.getElementById("root")!).render(
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center">
      <div className="max-w-md">
        <p className="text-base font-semibold">Server URL is not configured</p>
        <p className="mt-2 text-sm text-muted-foreground">
          VITE_CONVEX_URL is missing from this deployment. Set it to the Convex
          deployment URL and redeploy.
        </p>
      </div>
    </div>,
  );
  throw new Error("VITE_CONVEX_URL is not set");
}
const convex = new ConvexReactClient(convexUrl);

/**
 * Drive the static boot loader through real milestones: module execution
 * means chunks are loaded (80%), then 100% right before React replaces #root.
 */
const bootFill = document.getElementById("qpBootFill");
if (bootFill) {
  const creep = (window as unknown as { __qpBootCreep?: number }).__qpBootCreep;
  if (creep) clearInterval(creep);
  bootFill.style.width = "80%";
}
function bootDone(render: () => void) {
  // rAF and timers are frozen in hidden or occluded tabs, so waiting on them
  // would leave the boot screen up forever. Render straight away there.
  if (document.visibilityState !== "visible") {
    if (bootFill) bootFill.style.width = "100%";
    render();
    return;
  }
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (bootFill) bootFill.style.width = "100%";
      setTimeout(render, 220);
    }),
  );
}



function RouteSyncer() {
  const location = useLocation();
  useEffect(() => {
    window.parent.postMessage(
      { type: "iframe-route-change", path: location.pathname },
      "*",
    );
  }, [location.pathname]);

  // Cookieless page-view tracking (no-op without a Plausible domain).
  useEffect(() => {
    track("pageview");
  }, [location.pathname]);

  useEffect(() => {
    // Register the PWA service worker (offline shell + installability).
    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* registration is best-effort */
      });
    }
  }, []);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.data?.type === "navigate") {
        if (event.data.direction === "back") window.history.back();
        if (event.data.direction === "forward") window.history.forward();
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return null;
}


initAnalytics();
initMonitoring();

bootDone(() => createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RootErrorBoundary>
      <ThemeProvider>
      <ConvexAuthProvider client={convex}>
        <LangProvider>
        <BrowserRouter>
          <RouteSyncer />
          <Suspense fallback={<RouteLoading />}>
            <AnimatedRoutes>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route
                path="/auth"
                element={<AuthPage redirectAfterAuth="/dashboard" />}
              />
              <Route
                path="/dashboard"
                element={
                  <RequireAuth>
                    <Dashboard />
                  </RequireAuth>
                }
              />
              <Route
                path="/year/:yearId"
                element={
                  <RequireAuth>
                    <YearPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/module/:moduleId"
                element={
                  <RequireAuth>
                    <ModulePage />
                  </RequireAuth>
                }
              />
              <Route
                path="/edit/:examId"
                element={
                  <RequireAuth>
                    <QuestionEditor />
                  </RequireAuth>
                }
              />
              <Route
                path="/create"
                element={
                  <RequireAuth>
                    <CreateExam />
                  </RequireAuth>
                }
              />
              <Route
                path="/exam/:examId"
                element={
                  <RequireAuth>
                    <ExamDetail />
                  </RequireAuth>
                }
              />
              <Route
                path="/take/:examId"
                element={
                  <RequireAuth>
                    <TakeExam />
                  </RequireAuth>
                }
              />
              <Route
                path="/result/:attemptId"
                element={
                  <RequireAuth>
                    <Result />
                  </RequireAuth>
                }
              />
              <Route
                path="/pricing"
                element={
                  <RequireAuth>
                    <Pricing />
                  </RequireAuth>
                }
              />
              <Route
                path="/billing"
                element={
                  <RequireAuth>
                    <Billing />
                  </RequireAuth>
                }
              />
              <Route
                path="/bookmarks"
                element={
                  <RequireAuth>
                    <Bookmarks />
                  </RequireAuth>
                }
              />
              <Route
                path="/flashcards"
                element={
                  <RequireAuth>
                    <Flashcards />
                  </RequireAuth>
                }
              />
              <Route
                path="/missed"
                element={
                  <RequireAuth>
                    <Missed />
                  </RequireAuth>
                }
              />
              <Route
                path="/search"
                element={
                  <RequireAuth>
                    <SearchPage />
                  </RequireAuth>
                }
              />
              {/* Concours blanc now lives inside each module page. */}
              <Route path="/concours" element={<Navigate to="/dashboard" replace />} />
              {/* A concours run is addressed by its attempt id. */}
              <Route
                path="/take/mock/:mock"
                element={
                  <RequireAuth>
                    <TakeExam />
                  </RequireAuth>
                }
              />
              <Route
                path="/stats"
                element={
                  <RequireAuth>
                    <Stats />
                  </RequireAuth>
                }
              />
              <Route
                path="/admin"
                element={
                  <RequireAuth>
                    <Admin />
                  </RequireAuth>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
            </AnimatedRoutes>
          </Suspense>
        </BrowserRouter>
        <Toaster />
        </LangProvider>
      </ConvexAuthProvider>
      </ThemeProvider>
    </RootErrorBoundary>
  </StrictMode>,
  ));

