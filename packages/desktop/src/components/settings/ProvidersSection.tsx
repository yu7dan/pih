import { useCallback, useEffect, useState } from "react";
import { ExternalLink, FolderSearch, RefreshCw, ShieldCheck } from "lucide-react";
import type { PiResourcesSnapshot } from "@pi-desktop/shared";
import {
  useActiveSession,
  useDaemonConnection,
  useDesktopSettings,
  useDesktopToasts,
  useWorkspaceOps,
} from "../../state/index.js";
import { MorphButton, OdometerNumber, ProgressRing } from "../primitives/index.js";
import { SettingsGroup, SettingsRow } from "./SettingsGroup.js";
import { getProviderAuthLabel } from "./settings-helpers.js";

function joinAgentFile(agentDir: string, filename: string): string {
  return `${agentDir.replace(/\/+$/, "")}/${filename}`;
}

export function ProvidersSection() {
  const activeSession = useActiveSession();
  const { daemonInfo } = useDaemonConnection();
  const { settings } = useDesktopSettings();
  const { pushToast } = useDesktopToasts();
  const { getPiResources } = useWorkspaceOps();

  const [snapshot, setSnapshot] = useState<PiResourcesSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeCwd = activeSession?.cwd;

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getPiResources(activeCwd);
      setSnapshot(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to inspect Pi providers");
    } finally {
      setLoading(false);
    }
  }, [activeCwd, getPiResources]);

  useEffect(() => {
    void loadResources();
  }, [loadResources]);

  const agentDir = snapshot?.agentDir ?? daemonInfo?.agentDir ?? "~/.pi/agent";
  const providers = snapshot?.providers ?? [];

  const handleRevealFile = useCallback(
    async (targetPath: string) => {
      const reveal = window.piDesktop?.revealInFinder;
      if (!reveal) {
        pushToast({
          message: `Open ${targetPath} in your file manager.`,
          notifyType: "info",
        });
        return;
      }
      const ok = await reveal(targetPath);
      if (!ok) {
        pushToast({ message: `Could not locate ${targetPath}`, notifyType: "warning" });
      }
    },
    [pushToast],
  );

  const handleOpenAgentDirInEditor = useCallback(async () => {
    const openInEditor = window.piDesktop?.openInEditor;
    if (!openInEditor) {
      pushToast({
        message: `Open ${agentDir} in ${settings.defaultEditor}.`,
        notifyType: "info",
      });
      return;
    }
    const res = await openInEditor(agentDir, settings.defaultEditor);
    if (!res.ok) {
      pushToast({
        message: res.error ?? `Failed to open ${agentDir}`,
        notifyType: "error",
      });
    }
  }, [agentDir, pushToast, settings.defaultEditor]);

  return (
    <div className="pi-settings-stack">
      <SettingsGroup
        title="Discovered Providers"
        description="Read-only credential status from Pi. Raw API keys and OAuth tokens are never read into the UI."
        action={
          <MorphButton
            size="sm"
            variant="ghost"
            state={loading ? "loading" : "idle"}
            idleLabel="Refresh"
            loadingLabel="Scanning…"
            idleIcon={<RefreshCw size={13} strokeWidth={1.75} />}
            onClick={() => void loadResources()}
          />
        }
      >
        {loading && !snapshot ? (
          <div className="pi-settings-loading-row">
            <ProgressRing progress={0} indeterminate size={15} strokeWidth={2} />
            <span>Inspecting Pi provider configuration…</span>
          </div>
        ) : error ? (
          <div className="pi-settings-error-row">{error}</div>
        ) : providers.length === 0 ? (
          <div className="pi-settings-empty-card">
            No configured providers detected in <code className="pi-mono">{agentDir}</code>.
            Run <code className="pi-mono">pi /login</code> or add provider credentials in{" "}
            <code className="pi-mono">auth.json</code> / <code className="pi-mono">models.json</code>.
          </div>
        ) : (
          providers.map((provider) => (
            <div key={provider.provider} className="pi-settings-row">
              <div className="pi-settings-provider-main">
                <span
                  className="pi-settings-status-dot"
                  data-tone={provider.configured ? "success" : "muted"}
                  aria-hidden="true"
                />
                <div className="pi-settings-row__meta">
                  <div className="pi-settings-row__label">{provider.provider}</div>
                  <div className="pi-settings-row__help">
                    {provider.configured ? "Configured" : "Not configured"} ·{" "}
                    {getProviderAuthLabel(provider.authType)}
                  </div>
                </div>
              </div>
              <div className="pi-settings-provider-meta">
                <span className="pi-settings-pill">
                  <ShieldCheck size={12} strokeWidth={1.75} />
                  {getProviderAuthLabel(provider.authType)}
                </span>
                {provider.modelCount !== undefined ? (
                  <span className="pi-settings-pill pi-tabular">
                    <OdometerNumber
                      value={provider.modelCount}
                      suffix={provider.modelCount === 1 ? " model" : " models"}
                    />
                  </span>
                ) : null}
              </div>
            </div>
          ))
        )}
      </SettingsGroup>

      <SettingsGroup
        title="Provider Configuration Files"
        description="Edit credentials and custom model endpoints directly in your local Pi agent directory."
      >
        <SettingsRow
          label="Authentication config"
          description={<span className="pi-settings-path pi-mono">{joinAgentFile(agentDir, "auth.json")}</span>}
        >
          <MorphButton
            size="sm"
            variant="secondary"
            idleLabel="Reveal auth.json"
            idleIcon={<FolderSearch size={13} strokeWidth={1.75} />}
            onClick={() => void handleRevealFile(joinAgentFile(agentDir, "auth.json"))}
          />
        </SettingsRow>

        <SettingsRow
          label="Custom models config"
          description={<span className="pi-settings-path pi-mono">{joinAgentFile(agentDir, "models.json")}</span>}
        >
          <MorphButton
            size="sm"
            variant="secondary"
            idleLabel="Reveal models.json"
            idleIcon={<FolderSearch size={13} strokeWidth={1.75} />}
            onClick={() => void handleRevealFile(joinAgentFile(agentDir, "models.json"))}
          />
        </SettingsRow>

        <SettingsRow
          label="Open Pi config folder"
          description={<span className="pi-settings-path pi-mono">{agentDir}</span>}
        >
          <MorphButton
            size="sm"
            variant="primary"
            idleLabel="Open in editor"
            idleIcon={<ExternalLink size={13} strokeWidth={1.75} />}
            onClick={() => void handleOpenAgentDirInEditor()}
          />
        </SettingsRow>
      </SettingsGroup>
    </div>
  );
}
