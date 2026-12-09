import { useCallback, useState } from "react";
import { FolderOpen, FolderSearch, X } from "lucide-react";
import type { DesktopEditor } from "@pi-desktop/shared";
import {
  useDaemonConnection,
  useDesktopSettings,
  useDesktopToasts,
} from "../../state/index.js";
import { MorphButton, SegmentedControl } from "../primitives/index.js";
import { SettingsGroup, SettingsRow, SettingsToggle } from "./SettingsGroup.js";
import { EDITOR_OPTIONS } from "./settings-helpers.js";

export function GeneralSection() {
  const { settings, settingsPath, updateSettings } = useDesktopSettings();
  const { daemonInfo } = useDaemonConnection();
  const { pushToast } = useDesktopToasts();
  const [pickingFolder, setPickingFolder] = useState(false);

  const agentDir = daemonInfo?.agentDir ?? "~/.pi/agent";

  const handleEditorChange = useCallback(
    (editor: DesktopEditor) => {
      void updateSettings({ defaultEditor: editor }).catch((err) => {
        pushToast({
          message: err instanceof Error ? err.message : "Failed to update default editor",
          notifyType: "error",
        });
      });
    },
    [pushToast, updateSettings],
  );

  const handlePickDefaultWorkspace = useCallback(async () => {
    const picker = window.piDesktop?.pickDirectory;
    if (!picker) {
      pushToast({
        message: "Directory picker is available in the Pi Desktop Electron app.",
        notifyType: "warning",
      });
      return;
    }
    setPickingFolder(true);
    try {
      const selected = await picker();
      if (selected) {
        await updateSettings({ defaultCwd: selected });
        pushToast({
          message: "Default workspace updated",
          notifyType: "info",
        });
      }
    } catch (err) {
      pushToast({
        message: err instanceof Error ? err.message : "Failed to set workspace folder",
        notifyType: "error",
      });
    } finally {
      setPickingFolder(false);
    }
  }, [pushToast, updateSettings]);

  const handleClearDefaultWorkspace = useCallback(() => {
    void updateSettings({ defaultCwd: undefined }).catch((err) => {
      pushToast({
        message: err instanceof Error ? err.message : "Failed to clear default workspace",
        notifyType: "error",
      });
    });
  }, [pushToast, updateSettings]);

  const handleRevealPath = useCallback(
    async (targetPath: string, label: string) => {
      const reveal = window.piDesktop?.revealInFinder;
      if (!reveal) {
        pushToast({
          message: `Reveal in Finder is available in the desktop app (${targetPath}).`,
          notifyType: "info",
        });
        return;
      }
      const ok = await reveal(targetPath);
      if (!ok) {
        pushToast({
          message: `Could not reveal ${label}`,
          notifyType: "warning",
        });
      }
    },
    [pushToast],
  );

  return (
    <div className="pi-settings-stack">
      <SettingsGroup
        title="Editor & Workspace"
        description="Choose where code links open and which folder new sessions default to."
      >
        <SettingsRow
          label="Default external editor"
          description="Used when opening files, diffs, and Pi resources from the workspace."
          stacked
        >
          <SegmentedControl<DesktopEditor>
            options={EDITOR_OPTIONS}
            value={settings.defaultEditor}
            onChange={handleEditorChange}
            layoutId="settings-default-editor"
            size="sm"
            ariaLabel="Default external editor"
          />
        </SettingsRow>

        <SettingsRow
          label="Default workspace directory"
          description={
            settings.defaultCwd ? (
              <span className="pi-settings-path pi-mono">{settings.defaultCwd}</span>
            ) : (
              "Not set — new sessions inherit the active project folder."
            )
          }
        >
          <div className="pi-settings-inline-actions">
            {settings.defaultCwd ? (
              <>
                <MorphButton
                  size="sm"
                  variant="ghost"
                  idleLabel="Reveal"
                  idleIcon={<FolderSearch size={13} strokeWidth={1.75} />}
                  onClick={() => void handleRevealPath(settings.defaultCwd!, "default workspace")}
                />
                <MorphButton
                  size="sm"
                  variant="ghost"
                  idleLabel="Clear"
                  idleIcon={<X size={13} strokeWidth={1.75} />}
                  onClick={handleClearDefaultWorkspace}
                />
              </>
            ) : null}
            <MorphButton
              size="sm"
              variant="secondary"
              state={pickingFolder ? "loading" : "idle"}
              idleLabel="Choose folder"
              loadingLabel="Opening…"
              idleIcon={<FolderOpen size={13} strokeWidth={1.75} />}
              onClick={() => void handlePickDefaultWorkspace()}
            />
          </div>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup
        title="Sessions & Configuration"
        description="Sidebar history visibility and local Pi configuration files."
      >
        <SettingsRow
          label="Show archived sessions"
          description="Include archived sessions in the sidebar project tree."
          htmlFor="settings-show-archived"
        >
          <SettingsToggle
            id="settings-show-archived"
            checked={settings.showArchivedSessions}
            ariaLabel="Show archived sessions"
            onChange={(checked) => {
              void updateSettings({ showArchivedSessions: checked });
            }}
          />
        </SettingsRow>

        <SettingsRow
          label="Pi agent configuration"
          description={<span className="pi-settings-path pi-mono">{agentDir}</span>}
        >
          <MorphButton
            size="sm"
            variant="secondary"
            idleLabel="Reveal in Finder"
            idleIcon={<FolderSearch size={13} strokeWidth={1.75} />}
            onClick={() => void handleRevealPath(agentDir, "~/.pi/agent")}
          />
        </SettingsRow>

        {settingsPath ? (
          <SettingsRow
            label="Desktop settings file"
            description={<span className="pi-settings-path pi-mono">{settingsPath}</span>}
          >
            <MorphButton
              size="sm"
              variant="ghost"
              idleLabel="Reveal"
              idleIcon={<FolderSearch size={13} strokeWidth={1.75} />}
              onClick={() => void handleRevealPath(settingsPath, "settings file")}
            />
          </SettingsRow>
        ) : null}
      </SettingsGroup>
    </div>
  );
}
