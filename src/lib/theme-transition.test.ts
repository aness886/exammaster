import { afterEach, describe, expect, it, vi } from "vitest";
import { themeTransition } from "./theme-transition";

// Plain global stubs are enough — no DOM environment needed. The helper only
// touches window.matchMedia/window sizes and document.startViewTransition /
// documentElement / activeElement.
function stubEnv(opts: {
  reduceMotion: boolean;
  start?: (cb: () => void) => unknown;
  rect?: { left: number; top: number; width: number; height: number };
}) {
  const styleSetProperty = vi.fn();
  vi.stubGlobal("window", {
    matchMedia: () => ({ matches: opts.reduceMotion }),
    innerWidth: 800,
    innerHeight: 600,
  });
  vi.stubGlobal("document", {
    startViewTransition: opts.start,
    documentElement: { style: { setProperty: styleSetProperty } },
    activeElement: opts.rect
      ? { getBoundingClientRect: () => opts.rect }
      : null,
  });
  return { styleSetProperty };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("themeTransition", () => {
  it("updates directly for reduced-motion users, never starting a view transition", () => {
    const start = vi.fn();
    const ran = vi.fn();
    stubEnv({ reduceMotion: true, start });
    themeTransition(ran);
    expect(ran).toHaveBeenCalledTimes(1);
    expect(start).not.toHaveBeenCalled();
  });

  it("updates directly when the View Transitions API is unavailable", () => {
    const ran = vi.fn();
    stubEnv({ reduceMotion: false, start: undefined });
    themeTransition(ran);
    expect(ran).toHaveBeenCalledTimes(1);
  });

  it("runs the update inside a document cross-fade when available", () => {
    const start = vi.fn((cb: () => void) => cb());
    const ran = vi.fn();
    stubEnv({ reduceMotion: false, start });
    themeTransition(ran);
    expect(start).toHaveBeenCalledTimes(1);
    expect(typeof start.mock.calls[0][0]).toBe("function");
    expect(ran).toHaveBeenCalledTimes(1);
  });

  it("coalesces rapid re-toggles into one follow-up cross-fade", async () => {
    let releaseFirst: () => void = () => {};
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const starts: Array<() => void> = [];
    const start = vi.fn((cb: () => void) => {
      starts.push(cb);
      cb();
      return { finished: starts.length === 1 ? firstGate : Promise.resolve() };
    });
    stubEnv({ reduceMotion: false, start });
    const ran1 = vi.fn();
    const ran2 = vi.fn();
    const ran3 = vi.fn();
    themeTransition(ran1);
    themeTransition(ran2);
    themeTransition(ran3);
    expect(start).toHaveBeenCalledTimes(1);
    expect(ran1).toHaveBeenCalledTimes(1);
    expect(ran2).not.toHaveBeenCalled();
    expect(ran3).not.toHaveBeenCalled();
    releaseFirst();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(start).toHaveBeenCalledTimes(2);
    expect(ran2).not.toHaveBeenCalled();
    expect(ran3).toHaveBeenCalledTimes(1);
  });

  it("expands the reveal from the focused control", () => {
    const start = vi.fn((cb: () => void) => cb());
    const ran = vi.fn();
    const { styleSetProperty } = stubEnv({
      reduceMotion: false,
      start,
      rect: { left: 10, top: 20, width: 100, height: 50 },
    });
    themeTransition(ran);
    expect(styleSetProperty).toHaveBeenCalledWith("--vt-x", "60");
    expect(styleSetProperty).toHaveBeenCalledWith("--vt-y", "45");
  });

  it("falls back to the viewport center for an offscreen control", () => {
    const start = vi.fn((cb: () => void) => cb());
    const ran = vi.fn();
    const { styleSetProperty } = stubEnv({
      reduceMotion: false,
      start,
      // BODY-like rect: center (495, 1796) — x in-bounds, y far below the 600px viewport
      rect: { left: 0, top: 0, width: 990, height: 3592 },
    });
    themeTransition(ran);
    expect(styleSetProperty).toHaveBeenCalledWith("--vt-x", "400");
    expect(styleSetProperty).toHaveBeenCalledWith("--vt-y", "300");
  });
});
