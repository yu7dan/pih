import type {
  DesktopDensity,
  DesktopSettings,
  DesktopThemePreference,
} from "@pi-desktop/shared";
import type { DesktopTheme } from "../env.js";

export const SETTINGS_THEME_CACHE_KEY = "pi-desktop:theme-preference";

export const DEFAULT_DESKTOP_SETTINGS: Readonly<DesktopSettings> = Object.freeze({
  theme: "light",
  fontSize: 13,
  codeFontSize: 12,
  density: "comfortable",
  reduceMotion: false,
  defaultEditor: "cursor",
  sidebarWidth: 264,
  inspectorWidth: 340,
  showArchivedSessions: false,
});

export interface SettingsDomTarget {
  dataset: Record<string, string | undefined>;
  classList: {
    add: (...tokens: string[]) => void;
    remove: (...tokens: string[]) => void;
    toggle: (token: string, force?: boolean) => boolean | void;
  };
  style: {
    setProperty: (property: string, value: string | null) => void;
  };
}

export interface ApplySettingsDomOptions {
  /** DOM root element; defaults to `document.documentElement`. */
  target?: SettingsDomTarget | null;
  /** Disable CSS transitions across the theme swap frame to prevent color desync. Default: true. */
  disableTransitions?: boolean;
  /** Optional native window theme bridge (`window.piDesktop?.setWindowTheme`). */
  syncWindowTheme?: (theme: DesktopTheme) => void | Promise<void>;
  /** Injectable next-frame callback for deterministic testing. */
  scheduleAfterFrame?: (callback: () => void) => void;
}

function clampInteger(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * Resolves a theme preference (`"light" | "dark" | "system"`) into an effective
 * concrete palette (`"light" | "dark"`).
 */
export function resolveEffectiveTheme(
  preference: DesktopThemePreference,
  systemPrefersDark: boolean,
): DesktopTheme {
  if (preference === "dark") return "dark";
  if (preference === "light") return "light";
  return systemPrefersDark ? "dark" : "light";
}

/**
 * Reads the last cached theme preference from `localStorage` so cold boot matches
 * the user's theme before the daemon finishes connecting.
 */
export function readCachedThemePreference(): DesktopThemePreference {
  if (typeof window === "undefined") return DEFAULT_DESKTOP_SETTINGS.theme;
  try {
    const cached =
      window.localStorage.getItem(SETTINGS_THEME_CACHE_KEY) ??
      window.localStorage.getItem("pi-desktop:theme");
    if (cached === "light" || cached === "dark" || cached === "system") {
      return cached;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_DESKTOP_SETTINGS.theme;
}

export function writeCachedThemePreference(preference: DesktopThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_THEME_CACHE_KEY, preference);
  } catch {
    // Ignore storage access errors
  }
}

export function detectSystemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/**
 * Merges a partial settings patch cleanly with numeric bounds clamping so
 * optimistic UI updates match daemon validation rules.
 */
export function mergeSettingsPatch(
  current: DesktopSettings,
  patch: Partial<DesktopSettings>,
): DesktopSettings {
  const next: DesktopSettings = { ...current, ...patch };

  if (typeof patch.fontSize === "number" && Number.isFinite(patch.fontSize)) {
    next.fontSize = clampInteger(patch.fontSize, 10, 24);
  }
  if (typeof patch.codeFontSize === "number" && Number.isFinite(patch.codeFontSize)) {
    next.codeFontSize = clampInteger(patch.codeFontSize, 10, 24);
  }
  if (typeof patch.sidebarWidth === "number" && Number.isFinite(patch.sidebarWidth)) {
    next.sidebarWidth = clampInteger(patch.sidebarWidth, 180, 520);
  }
  if (typeof patch.inspectorWidth === "number" && Number.isFinite(patch.inspectorWidth)) {
    next.inspectorWidth = clampInteger(patch.inspectorWidth, 240, 720);
  }
  if (patch.density === "compact" || patch.density === "comfortable") {
    next.density = patch.density as DesktopDensity;
  }

  return next;
}

function defaultScheduleAfterFrame(callback: () => void): void {
  if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(callback);
    });
  } else {
    callback();
  }
}

/**
 * Synchronizes resolved theme, user typography custom properties, density, and
 * reduced-motion flags onto `document.documentElement` and native Electron chrome.
 *
 * Uses Orca's `.theme-transition-disabled` frame guard when swapping themes so
 * surfaces, borders, and text flip atomically with zero color desync.
 */
export function applySettingsToDocument(
  settings: DesktopSettings,
  effectiveTheme: DesktopTheme,
  options: ApplySettingsDomOptions = {},
): void {
  const target =
    options.target !== undefined
      ? options.target
      : typeof document !== "undefined"
        ? (document.documentElement as unknown as SettingsDomTarget)
        : null;

  const disableTransitions = options.disableTransitions ?? true;
  const scheduleAfterFrame = options.scheduleAfterFrame ?? defaultScheduleAfterFrame;

  if (target) {
    if (disableTransitions) {
      target.classList.add("theme-transition-disabled");
    }

    target.dataset.theme = effectiveTheme;
    target.classList.toggle("dark", effectiveTheme === "dark");
    target.style.setProperty("--user-font-size", `${settings.fontSize}px`);
    target.style.setProperty("--user-code-font-size", `${settings.codeFontSize}px`);
    target.dataset.density = settings.density;
    target.dataset.reduceMotion = settings.reduceMotion ? "true" : "false";

    if (disableTransitions) {
      scheduleAfterFrame(() => {
        target.classList.remove("theme-transition-disabled");
      });
    }
  }

  const syncWindowTheme =
    options.syncWindowTheme ??
    (typeof window !== "undefined" ? window.piDesktop?.setWindowTheme : undefined);
  if (syncWindowTheme) {
    void Promise.resolve(syncWindowTheme(effectiveTheme)).catch(() => {
      // Non-fatal in browser dev mode or closing windows
    });
  }
}
