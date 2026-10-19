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
const Landing = lazy(() => import("./pages/Landing.tsx"));
const AuthPage = lazy(() => import("./pages/Auth.tsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.tsx"));
const YearPage = lazy(() => import("./pages/YearPage.tsx"));
const ModulePage = lazy(() => import("./pages/ModulePage.tsx"));
const QuestionEditor = lazy(() => import("./pages/QuestionEditor.tsx"));
const CreateExam = lazy(() => import("./pages/CreateExam.tsx"));
const ExamDetail = lazy(() => import("./pages/ExamDetail.tsx"));
const TakeExam = lazy(() => import("./pages/TakeExam.tsx"));
const Result = lazy(() => import("./pages/Result.tsx"));
const Pricing = lazy(() => import("./pages/Pricing.tsx"));
const Billing = lazy(() => import("./pages/Billing.tsx"));
const Bookmarks = lazy(() => import("./pages/Bookmarks.tsx"));
const Flashcards = lazy(() => import("./pages/Flashcards.tsx"));
const Missed = lazy(() => import("./pages/Missed.tsx"));
const SearchPage = lazy(() => import("./pages/Search.tsx"));
const Admin = lazy(() => import("./pages/Admin.tsx"));
const Stats = lazy(() => import("./pages/Stats.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));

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

