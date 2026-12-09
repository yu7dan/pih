import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, FolderSearch, RefreshCw } from "lucide-react";
import type { PiResourceItem, PiResourcesSnapshot } from "@pi-desktop/shared";
import {
  useActiveSession,
  useDaemonClient,
  useDesktopSettings,
  useDesktopToasts,
  useWorkspaceOps,
} from "../../state/index.js";
import {
  MorphButton,
  OdometerNumber,
  ProgressRing,
  SegmentedControl,
  type MorphButtonState,
  type SegmentedOption,
} from "../primitives/index.js";
import { SettingsGroup } from "./SettingsGroup.js";

type EcosystemTab = "skills" | "extensions" | "prompts" | "themes";

export function EcosystemSection() {
  const activeSession = useActiveSession();
  const { client, rehydrateSession } = useDaemonClient();
  const { settings } = useDesktopSettings();
  const { pushToast } = useDesktopToasts();
  const { getPiResources } = useWorkspaceOps();

  const [snapshot, setSnapshot] = useState<PiResourcesSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<EcosystemTab>("skills");
  const [loading, setLoading] = useState(true);
  const [reloadState, setReloadState] = useState<MorphButtonState>("idle");
  const [error, setError] = useState<string | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeCwd = activeSession?.cwd;

  const fetchSnapshot = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getPiResources(activeCwd);
      setSnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Pi resources");
    } finally {
      setLoading(false);
    }
  }, [activeCwd, getPiResources]);

  useEffect(() => {
    void fetchSnapshot();
  }, [fetchSnapshot]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const handleReloadResources = useCallback(async () => {
    setReloadState("loading");
    setError(null);
    try {
      if (client && activeSession && !activeSession.isAgentRunning) {
        // Trigger Pi /reload if available, then refresh RPC slash command catalog.
        const hasReloadCmd = activeSession.commands.some(
          (cmd) => cmd.name === "reload" || cmd.name === "/reload",
        );
        if (hasReloadCmd) {
          await client
            .request("pi.command", {
              sessionId: activeSession.sessionId,
              command: { type: "prompt", message: "/reload" },
            })
            .catch(() => {
              // Non-fatal if session cannot run reload prompt right now
            });
        }
        await client
          .request("pi.command", {
            sessionId: activeSession.sessionId,
            command: { type: "get_commands" },
          })
          .catch(() => {});
        await rehydrateSession(activeSession.sessionId).catch(() => {});
      }

      const fresh = await getPiResources(activeCwd);
      setSnapshot(fresh);
      setReloadState("success");
      pushToast({ message: "Pi resources reloaded", notifyType: "info" });
    } catch (err) {
      setReloadState("error");
      const message = err instanceof Error ? err.message : "Failed to reload Pi resources";
      setError(message);
      pushToast({ message, notifyType: "error" });
    } finally {
      if (resetTimerRef.current !== null) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => {
        setReloadState("idle");
        resetTimerRef.current = null;
      }, 1800);
    }
  }, [activeCwd, activeSession, client, getPiResources, pushToast, rehydrateSession]);

  const tabOptions = useMemo<readonly SegmentedOption<EcosystemTab>[]>(
    () => [
      { value: "skills", label: "Skills", badge: snapshot?.skills.length ?? 0 },
      { value: "extensions", label: "Extensions", badge: snapshot?.extensions.length ?? 0 },
      { value: "prompts", label: "Prompts", badge: snapshot?.prompts.length ?? 0 },
      { value: "themes", label: "Themes", badge: snapshot?.themes.length ?? 0 },
    ],
    [snapshot],
  );

  const items: readonly PiResourceItem[] = useMemo(() => {
    if (!snapshot) return [];
    return snapshot[activeTab];
  }, [activeTab, snapshot]);

  const totalCount =
    (snapshot?.skills.length ?? 0) +
    (snapshot?.extensions.length ?? 0) +
    (snapshot?.prompts.length ?? 0) +
    (snapshot?.themes.length ?? 0);

  const handleReveal = useCallback(
    async (resource: PiResourceItem) => {
      const reveal = window.piDesktop?.revealInFinder;
      if (!reveal) {
        pushToast({ message: resource.path, notifyType: "info" });
        return;
      }
      await reveal(resource.path);
    },
    [pushToast],
  );

  const handleOpenInEditor = useCallback(
    async (resource: PiResourceItem) => {
      const openInEditor = window.piDesktop?.openInEditor;
      if (!openInEditor) {
        pushToast({ message: resource.path, notifyType: "info" });
        return;
      }
      const res = await openInEditor(resource.path, settings.defaultEditor);
      if (!res.ok) {
        pushToast({
          message: res.error ?? `Could not open ${resource.name}`,
          notifyType: "error",
        });
      }
    },
    [pushToast, settings.defaultEditor],
  );

  return (
    <div className="pi-settings-stack">
      <div className="pi-settings-ecosystem-bar">
        <SegmentedControl<EcosystemTab>
          options={tabOptions}
          value={activeTab}
          onChange={setActiveTab}
          layoutId="settings-ecosystem-tab"
          size="sm"
          ariaLabel="Pi resource category"
        />

        <MorphButton
          size="sm"
          variant="secondary"
          state={reloadState}
          idleLabel="Reload Pi Resources"
          loadingLabel="Reloading…"
          successLabel="Reloaded"
          errorLabel="Retry"
          idleIcon={<RefreshCw size={13} strokeWidth={1.75} />}
          onClick={() => void handleReloadResources()}
        />
      </div>

      <SettingsGroup
        title={`${activeTab.charAt(0).toUpperCase()}${activeTab.slice(1)}`}
        description={
          activeCwd
            ? `Scanning global ~/.pi/agent and project ${activeCwd}`
            : "Scanning global ~/.pi/agent resources."
        }
        action={
          <span className="pi-settings-pill pi-tabular">
            <OdometerNumber value={items.length} suffix={` / ${totalCount} total`} />
          </span>
        }
      >
        {loading && !snapshot ? (
          <div className="pi-settings-loading-row">
            <ProgressRing progress={0} indeterminate size={15} strokeWidth={2} />
            <span>Scanning Pi skills, extensions, prompts, and themes…</span>
          </div>
        ) : error ? (
          <div className="pi-settings-error-row">{error}</div>
        ) : items.length === 0 ? (
          <div className="pi-settings-empty-card">
            No {activeTab} discovered yet. Add them under{" "}
            <code className="pi-mono">~/.pi/agent/{activeTab}</code> or{" "}
            <code className="pi-mono">.pi/{activeTab}</code> in your workspace.
          </div>
        ) : (
          items.map((resource) => (
            <div key={`${resource.scope}:${resource.path}`} className="pi-settings-row pi-settings-resource-row">
              <div className="pi-settings-row__meta">
                <div className="pi-settings-resource-title">
                  <span className="pi-settings-row__label">{resource.name}</span>
                  <span className="pi-settings-scope-badge" data-scope={resource.scope}>
                    {resource.scope}
                  </span>
                </div>
                {resource.description ? (
                  <div className="pi-settings-row__help">{resource.description}</div>
                ) : null}
                <div className="pi-settings-path pi-mono">{resource.path}</div>
              </div>
              <div className="pi-settings-resource-actions">
                <button
                  type="button"
                  className="pi-settings-icon-action"
                  title="Reveal in Finder"
                  aria-label={`Reveal ${resource.name} in Finder`}
                  onClick={() => void handleReveal(resource)}
                >
                  <FolderSearch size={14} strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  className="pi-settings-icon-action"
                  title={`Open in ${settings.defaultEditor}`}
                  aria-label={`Open ${resource.name} in editor`}
                  onClick={() => void handleOpenInEditor(resource)}
                >
                  <ExternalLink size={14} strokeWidth={1.75} />
                </button>
              </div>
            </div>
          ))
        )}
      </SettingsGroup>
    </div>
  );
}
