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
});
