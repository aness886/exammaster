import { afterEach, describe, expect, it, vi } from "vitest";
import { themeTransition } from "./theme-transition";

// The helper only touches window.matchMedia and document.startViewTransition,
// so plain global stubs are enough — no DOM environment needed.
function stubEnv(opts: {
  reduceMotion: boolean;
  start?: (cb: () => void) => unknown;
}) {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: opts.reduceMotion }) });
  vi.stubGlobal("document", { startViewTransition: opts.start });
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
    expect(start).toHaveBeenCalledWith(ran);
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
});
