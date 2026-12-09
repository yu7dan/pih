import { useCallback } from "react";
import { Minus, Monitor, Moon, Plus, Sun } from "lucide-react";
import type { DesktopDensity, DesktopThemePreference } from "@pi-desktop/shared";
import { useDesktopSettings } from "../../state/index.js";
import {
  OdometerNumber,
  SegmentedControl,
  type SegmentedOption,
} from "../primitives/index.js";
import { SettingsGroup, SettingsRow, SettingsToggle } from "./SettingsGroup.js";
import { clampFontSize } from "./settings-helpers.js";

const CHAT_FONT_MIN = 12;
const CHAT_FONT_MAX = 17;
const CODE_FONT_MIN = 11;
const CODE_FONT_MAX = 15;

const THEME_OPTIONS: readonly SegmentedOption<DesktopThemePreference>[] = [
  { value: "light", label: "Light", icon: <Sun size={13} strokeWidth={1.75} /> },
  { value: "dark", label: "Dark", icon: <Moon size={13} strokeWidth={1.75} /> },
  { value: "system", label: "System", icon: <Monitor size={13} strokeWidth={1.75} /> },
];

const DENSITY_OPTIONS: readonly SegmentedOption<DesktopDensity>[] = [
  { value: "compact", label: "Compact" },
  { value: "comfortable", label: "Comfortable" },
];

export function AppearanceSection() {
  const { settings, effectiveTheme, updateSettings } = useDesktopSettings();

  const handleChatFontChange = useCallback(
    (next: number) => {
      const clamped = clampFontSize(next, CHAT_FONT_MIN, CHAT_FONT_MAX);
      if (clamped !== settings.fontSize) {
        void updateSettings({ fontSize: clamped });
      }
    },
    [settings.fontSize, updateSettings],
  );

  const handleCodeFontChange = useCallback(
    (next: number) => {
      const clamped = clampFontSize(next, CODE_FONT_MIN, CODE_FONT_MAX);
      if (clamped !== settings.codeFontSize) {
        void updateSettings({ codeFontSize: clamped });
      }
    },
    [settings.codeFontSize, updateSettings],
  );

  return (
    <div className="pi-settings-stack">
      <SettingsGroup
        title="Theme & Density"
        description="Pure neutral monochrome chrome calibrated for Light and Dark displays."
      >
        <SettingsRow
          label="Appearance"
          description={`Active palette: ${effectiveTheme === "dark" ? "Dark" : "Light"}`}
        >
          <SegmentedControl<DesktopThemePreference>
            options={THEME_OPTIONS}
            value={settings.theme}
            onChange={(theme) => void updateSettings({ theme })}
            layoutId="settings-theme-pill"
            size="sm"
            ariaLabel="Theme preference"
          />
        </SettingsRow>

        <SettingsRow
          label="Message density"
          description="Controls vertical breathing room between turns and tool cards."
        >
          <SegmentedControl<DesktopDensity>
            options={DENSITY_OPTIONS}
            value={settings.density}
            onChange={(density) => void updateSettings({ density })}
            layoutId="settings-density-pill"
            size="sm"
            ariaLabel="Message density"
          />
        </SettingsRow>

        <SettingsRow
          label="Reduce motion"
          description="Replace spring physics and ambient sweeps with instant transitions."
          htmlFor="settings-reduce-motion"
        >
          <SettingsToggle
            id="settings-reduce-motion"
            checked={settings.reduceMotion}
            ariaLabel="Reduce motion"
            onChange={(reduceMotion) => void updateSettings({ reduceMotion })}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup
        title="Typography"
        description="Tune conversation prose and monospace code sizing with instant live feedback."
      >
        <SettingsRow
          label="Chat text size"
          description="Applies to user prompts and assistant responses (12px–17px)."
          htmlFor="settings-chat-font-slider"
        >
          <div className="pi-settings-stepper">
            <button
              type="button"
              className="pi-settings-step-btn"
              aria-label="Decrease chat text size"
              disabled={settings.fontSize <= CHAT_FONT_MIN}
              onClick={() => handleChatFontChange(settings.fontSize - 1)}
            >
              <Minus size={12} strokeWidth={1.75} />
            </button>
            <input
              id="settings-chat-font-slider"
              type="range"
              className="pi-settings-range"
              min={CHAT_FONT_MIN}
              max={CHAT_FONT_MAX}
              step={1}
              value={settings.fontSize}
              onChange={(event) => handleChatFontChange(Number(event.target.value))}
            />
            <button
              type="button"
              className="pi-settings-step-btn"
              aria-label="Increase chat text size"
              disabled={settings.fontSize >= CHAT_FONT_MAX}
              onClick={() => handleChatFontChange(settings.fontSize + 1)}
            >
              <Plus size={12} strokeWidth={1.75} />
            </button>
            <span className="pi-settings-size-readout">
              <OdometerNumber value={settings.fontSize} suffix="px" />
            </span>
          </div>
        </SettingsRow>

        <SettingsRow
          label="Code text size"
          description="Applies to code blocks, diffs, file previews, and terminal output (11px–15px)."
          htmlFor="settings-code-font-slider"
        >
          <div className="pi-settings-stepper">
            <button
              type="button"
              className="pi-settings-step-btn"
              aria-label="Decrease code text size"
              disabled={settings.codeFontSize <= CODE_FONT_MIN}
              onClick={() => handleCodeFontChange(settings.codeFontSize - 1)}
            >
              <Minus size={12} strokeWidth={1.75} />
            </button>
            <input
              id="settings-code-font-slider"
              type="range"
              className="pi-settings-range"
              min={CODE_FONT_MIN}
              max={CODE_FONT_MAX}
              step={1}
              value={settings.codeFontSize}
              onChange={(event) => handleCodeFontChange(Number(event.target.value))}
            />
            <button
              type="button"
              className="pi-settings-step-btn"
              aria-label="Increase code text size"
              disabled={settings.codeFontSize >= CODE_FONT_MAX}
              onClick={() => handleCodeFontChange(settings.codeFontSize + 1)}
            >
              <Plus size={12} strokeWidth={1.75} />
            </button>
            <span className="pi-settings-size-readout">
              <OdometerNumber value={settings.codeFontSize} suffix="px" />
            </span>
          </div>
        </SettingsRow>

        <div className="pi-settings-preview-wrap">
          <div
            className="pi-settings-preview"
            data-density={settings.density}
            aria-label="Live appearance preview"
          >
            <div className="pi-settings-preview__header">
              <span className="pi-label-caps">Live Preview</span>
              <span className="pi-settings-preview__meta pi-tabular">
                {effectiveTheme === "dark" ? "Dark" : "Light"} · {settings.density} ·{" "}
                {settings.fontSize}px / {settings.codeFontSize}px
              </span>
            </div>

            <div
              className="pi-settings-preview__user"
              style={{ fontSize: `${settings.fontSize}px` }}
            >
              Audit the diff tracker and confirm clean rollback behavior.
            </div>

            <div
              className="pi-settings-preview__assistant"
              style={{ fontSize: `${settings.fontSize}px` }}
            >
              <p className="pi-settings-preview__prose">
                Verified turn snapshots in{" "}
                <code
                  className="pi-settings-preview__inline-code"
                  style={{ fontSize: `${settings.codeFontSize}px` }}
                >
                  timeline/tracker.ts
                </code>
                . All dirty-overwrite guards pass without touching the Git index.
              </p>
              <pre
                className="pi-settings-preview__code"
                style={{ fontSize: `${settings.codeFontSize}px` }}
              >
                <code>{`const result = await revertGit({ scope: "file", sessionId, turnId, filePath });`}</code>
              </pre>
            </div>
          </div>
        </div>
      </SettingsGroup>
    </div>
  );
}
