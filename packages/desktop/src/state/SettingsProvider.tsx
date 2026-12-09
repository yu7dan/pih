import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MotionConfig } from "motion/react";
import type { DesktopSettings } from "@pi-desktop/shared";
import type { DesktopTheme } from "../env.js";
import { useDaemonClient } from "./daemon-client-context.js";
import {
  DEFAULT_DESKTOP_SETTINGS,
  applySettingsToDocument,
  detectSystemPrefersDark,
  mergeSettingsPatch,
  readCachedThemePreference,
  resolveEffectiveTheme,
  writeCachedThemePreference,
} from "./settings-store.js";

export interface DesktopSettingsContextValue {
  settings: DesktopSettings;
  settingsPath: string | null;
  loading: boolean;
  updateSettings: (patch: Partial<DesktopSettings>) => Promise<DesktopSettings>;
  effectiveTheme: DesktopTheme;
}

export const DesktopSettingsContext = createContext<DesktopSettingsContextValue | null>(null);

export interface SettingsProviderProps {
  children: ReactNode;
}

export function SettingsProvider({ children }: SettingsProviderProps) {
  const { client, connectionStatus } = useDaemonClient();
  const [settings, setSettings] = useState<DesktopSettings>(() => ({
    ...DEFAULT_DESKTOP_SETTINGS,
    theme: readCachedThemePreference(),
  }));
  const [settingsPath, setSettingsPath] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    detectSystemPrefersDark(),
  );

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const previousEffectiveThemeRef = useRef<DesktopTheme | null>(null);

  // Track OS color scheme live for `theme: "system"`
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };
    setSystemPrefersDark(mq.matches);
    mq.addEventListener("change", handleChange);
    return () => {
      mq.removeEventListener("change", handleChange);
    };
  }, []);

  // Fetch initial settings on daemon connect
  useEffect(() => {
    if (!client || connectionStatus !== "connected") return;
    let active = true;
    setLoading(true);

    void client
      .request("settings.get", {})
      .then((res) => {
        if (!active) return;
        setSettings(res.settings);
        setSettingsPath(res.settingsPath);
        writeCachedThemePreference(res.settings.theme);
      })
      .catch(() => {
        // Keep current defaults/local settings if daemon rejects transiently
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [client, connectionStatus]);

  // Subscribe to live `settings.updated` daemon push events
  useEffect(() => {
    if (!client) return;
    return client.onEvent("settings.updated", ({ settings: updated }) => {
      setSettings(updated);
      writeCachedThemePreference(updated.theme);
    });
  }, [client]);

  const effectiveTheme = useMemo<DesktopTheme>(
    () => resolveEffectiveTheme(settings.theme, systemPrefersDark),
    [settings.theme, systemPrefersDark],
  );

  // Sync DOM attributes, CSS vars, and native Electron theme smoothly
  useEffect(() => {
    const themeChanged =
      previousEffectiveThemeRef.current !== null &&
      previousEffectiveThemeRef.current !== effectiveTheme;
    previousEffectiveThemeRef.current = effectiveTheme;

    applySettingsToDocument(settings, effectiveTheme, {
      disableTransitions: themeChanged,
    });
  }, [effectiveTheme, settings]);

  const updateSettings = useCallback(
    async (patch: Partial<DesktopSettings>): Promise<DesktopSettings> => {
      const previous = settingsRef.current;
      const optimistic = mergeSettingsPatch(previous, patch);
      setSettings(optimistic);
      if (patch.theme !== undefined) {
        writeCachedThemePreference(optimistic.theme);
      }

      if (!client || client.getStatus() !== "connected") {
        return optimistic;
      }

      try {
        const res = await client.request("settings.update", { patch });
        setSettings(res.settings);
        writeCachedThemePreference(res.settings.theme);
        return res.settings;
      } catch (err) {
        setSettings(previous);
        writeCachedThemePreference(previous.theme);
        throw err;
      }
    },
    [client],
  );

  const value = useMemo<DesktopSettingsContextValue>(
    () => ({
      settings,
      settingsPath,
      loading,
      updateSettings,
      effectiveTheme,
    }),
    [effectiveTheme, loading, settings, settingsPath, updateSettings],
  );

  return (
    <DesktopSettingsContext.Provider value={value}>
      <MotionConfig reducedMotion={settings.reduceMotion ? "always" : "user"}>
        {children}
      </MotionConfig>
    </DesktopSettingsContext.Provider>
  );
}

export function useDesktopSettings(): DesktopSettingsContextValue {
  const ctx = useContext(DesktopSettingsContext);
  if (!ctx) {
    throw new Error("useDesktopSettings must be used inside a <SettingsProvider>");
  }
  return ctx;
}
