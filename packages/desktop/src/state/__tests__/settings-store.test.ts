import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_DESKTOP_SETTINGS,
  applySettingsToDocument,
  mergeSettingsPatch,
  resolveEffectiveTheme,
  type SettingsDomTarget,
} from "../settings-store.js";

function createMockDomTarget(): {
  target: SettingsDomTarget;
  classes: Set<string>;
  styles: Record<string, string>;
} {
  const classes = new Set<string>();
  const styles: Record<string, string> = {};
  const dataset: Record<string, string | undefined> = {};

  const target: SettingsDomTarget = {
    dataset,
    classList: {
      add: (...tokens: string[]) => {
        for (const t of tokens) classes.add(t);
      },
      remove: (...tokens: string[]) => {
        for (const t of tokens) classes.delete(t);
      },
      toggle: (token: string, force?: boolean) => {
        if (force === undefined) {
          if (classes.has(token)) {
            classes.delete(token);
            return false;
          }
          classes.add(token);
          return true;
        }
        if (force) classes.add(token);
        else classes.delete(token);
        return force;
      },
    },
    style: {
      setProperty: (property: string, value: string | null) => {
        if (value === null) {
          delete styles[property];
        } else {
          styles[property] = value;
        }
      },
    },
  };

  return { target, classes, styles };
}

describe("settings-store", () => {
  it("resolves light, dark, and system theme preferences accurately", () => {
    expect(resolveEffectiveTheme("light", true)).toBe("light");
    expect(resolveEffectiveTheme("light", false)).toBe("light");
    expect(resolveEffectiveTheme("dark", false)).toBe("dark");
    expect(resolveEffectiveTheme("dark", true)).toBe("dark");
    expect(resolveEffectiveTheme("system", false)).toBe("light");
    expect(resolveEffectiveTheme("system", true)).toBe("dark");
  });

  it("merges partial patches and clamps numeric typography and panel widths", () => {
    const merged = mergeSettingsPatch(
      { ...DEFAULT_DESKTOP_SETTINGS },
      {
        theme: "dark",
        fontSize: 32,
        codeFontSize: 8,
        density: "compact",
        reduceMotion: true,
        sidebarWidth: 100,
        inspectorWidth: 999,
      },
    );

    expect(merged.theme).toBe("dark");
    expect(merged.fontSize).toBe(24);
    expect(merged.codeFontSize).toBe(10);
    expect(merged.density).toBe("compact");
    expect(merged.reduceMotion).toBe(true);
    expect(merged.sidebarWidth).toBe(180);
    expect(merged.inspectorWidth).toBe(720);
  });

  it("syncs theme, dark class, font vars, density, reduce-motion, and native window theme with frame guard", () => {
    const { target, classes, styles } = createMockDomTarget();
    const syncWindowTheme = vi.fn();
    let pendingFrameCallback: (() => void) | null = null;

    applySettingsToDocument(
      {
        ...DEFAULT_DESKTOP_SETTINGS,
        theme: "dark",
        fontSize: 15,
        codeFontSize: 13,
        density: "compact",
        reduceMotion: true,
      },
      "dark",
      {
        target,
        disableTransitions: true,
        syncWindowTheme,
        scheduleAfterFrame: (cb) => {
          pendingFrameCallback = cb;
        },
      },
    );

    // During the swap frame, .theme-transition-disabled must be active
    expect(classes.has("theme-transition-disabled")).toBe(true);
    expect(classes.has("dark")).toBe(true);
    expect(target.dataset.theme).toBe("dark");
    expect(target.dataset.density).toBe("compact");
    expect(target.dataset.reduceMotion).toBe("true");
    expect(styles["--user-font-size"]).toBe("15px");
    expect(styles["--user-code-font-size"]).toBe("13px");
    expect(syncWindowTheme).toHaveBeenCalledWith("dark");

    // Once the animation frame completes, .theme-transition-disabled is removed
    expect(pendingFrameCallback).not.toBeNull();
    pendingFrameCallback!();
    expect(classes.has("theme-transition-disabled")).toBe(false);

    // Switching back to light removes .dark class cleanly
    applySettingsToDocument(
      {
        ...DEFAULT_DESKTOP_SETTINGS,
        theme: "light",
        fontSize: 13,
        codeFontSize: 12,
        density: "comfortable",
        reduceMotion: false,
      },
      "light",
      {
        target,
        disableTransitions: false,
        syncWindowTheme,
      },
    );

    expect(classes.has("dark")).toBe(false);
    expect(classes.has("theme-transition-disabled")).toBe(false);
    expect(target.dataset.theme).toBe("light");
    expect(target.dataset.density).toBe("comfortable");
    expect(target.dataset.reduceMotion).toBe("false");
    expect(styles["--user-font-size"]).toBe("13px");
    expect(styles["--user-code-font-size"]).toBe("12px");
    expect(syncWindowTheme).toHaveBeenLastCalledWith("light");
  });
});
