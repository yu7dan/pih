import { useMemo } from "react";
import type { DesktopThemePreference } from "@pi-desktop/shared";
import { Monitor, Moon, Settings, Sun } from "lucide-react";
import type { DaemonConnectionStatus } from "../../lib/daemon-client.js";
import { useDesktopSettings } from "../../state/SettingsProvider.js";
import { useWorkbenchLayout } from "../../state/useWorkbenchLayout.js";
import { SegmentedControl, type SegmentedOption } from "../primitives/index.js";

export interface SidebarFooterProps {
  readonly connectionStatus: DaemonConnectionStatus;
  readonly piVersion?: string;
  readonly onReconnect?: () => void;
}

export function SidebarFooter({
  connectionStatus,
  piVersion,
  onReconnect,
}: SidebarFooterProps) {
  const { settings, updateSettings } = useDesktopSettings();
  const { openSettings, settingsOpen } = useWorkbenchLayout();

  const themeOptions = useMemo<readonly SegmentedOption<DesktopThemePreference>[]>(
    () => [
      {
        value: "light",
        label: <Sun size={12} strokeWidth={1.65} aria-hidden="true" />,
        title: "Light theme",
      },
      {
        value: "dark",
        label: <Moon size={12} strokeWidth={1.65} aria-hidden="true" />,
        title: "Dark theme",
      },
      {
        value: "system",
        label: <Monitor size={12} strokeWidth={1.65} aria-hidden="true" />,
        title: "Match system theme",
      },
    ],
    [],
  );

  const daemonLabel =
    connectionStatus === "connected"
      ? piVersion
        ? `Pi ${piVersion}`
        : "Daemon ready"
      : connectionStatus === "connecting" || connectionStatus === "reconnecting"
        ? "Connecting…"
        : "Daemon offline";

  return (
    <footer className="pi-sidebar-footer">
      <div className="pi-sidebar-footer__theme">
        <SegmentedControl
          options={themeOptions}
          value={settings.theme}
          onChange={(nextTheme) => {
            void updateSettings({ theme: nextTheme });
          }}
          layoutId="sidebar-theme-pill"
          size="sm"
          fullWidth
          ariaLabel="Color theme"
        />
      </div>

      <div className="pi-sidebar-footer__bar">
        <button
          type="button"
          className="pi-sidebar-daemon-btn pi-interactive"
          onClick={() => {
            if (connectionStatus !== "connected" && onReconnect) {
              onReconnect();
            }
            openSettings("daemon");
          }}
          title="Daemon Diagnostics & Logs"
          aria-label={`Daemon status: ${daemonLabel}. Open diagnostics`}
        >
          <span className="pi-daemon-dot" data-status={connectionStatus} />
          <span className="pi-sidebar-daemon-label pi-mono">{daemonLabel}</span>
        </button>

        <button
          type="button"
          className="pi-icon-btn pi-interactive"
          data-active={settingsOpen}
          onClick={() => openSettings("general")}
          title="Settings (⌘,)"
          aria-label="Open Settings"
        >
          <Settings size={14} strokeWidth={1.6} />
        </button>
      </div>
    </footer>
  );
}
