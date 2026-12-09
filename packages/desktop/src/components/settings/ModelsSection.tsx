import { useCallback, useState } from "react";
import type { PiModel, QueueMode, ThinkingLevel } from "@pi-desktop/shared";
import {
  useActiveSession,
  useDaemonClient,
  useDesktopSettings,
  useDesktopToasts,
} from "../../state/index.js";
import { SegmentedControl, type SegmentedOption } from "../primitives/index.js";
import { ModelPicker } from "./ModelPicker.js";
import { SettingsGroup, SettingsRow, SettingsToggle } from "./SettingsGroup.js";
import { THINKING_LEVEL_OPTIONS } from "./settings-helpers.js";

const QUEUE_MODE_OPTIONS: readonly SegmentedOption<QueueMode>[] = [
  { value: "one-at-a-time", label: "One at a time" },
  { value: "all", label: "All at once" },
];

export function ModelsSection() {
  const { settings, updateSettings } = useDesktopSettings();
  const activeSession = useActiveSession();
  const { client, rehydrateSession } = useDaemonClient();
  const { pushToast } = useDesktopToasts();

  const [autoRetryEnabled, setAutoRetryEnabled] = useState(true);
  const [pendingRpcKey, setPendingRpcKey] = useState<string | null>(null);

  const availableModels = activeSession?.availableModels ?? [];
  const selectedThinking: ThinkingLevel = settings.defaultThinkingLevel ?? "medium";

  const handleSelectDefaultModel = useCallback(
    (model: PiModel) => {
      void updateSettings({
        defaultModel: { provider: model.provider, id: model.id },
      })
        .then(() => {
          pushToast({
            message: `Default model set to ${model.name}`,
            notifyType: "info",
          });
        })
        .catch((err) => {
          pushToast({
            message: err instanceof Error ? err.message : "Failed to save default model",
            notifyType: "error",
          });
        });
    },
    [pushToast, updateSettings],
  );

  const handleClearDefaultModel = useCallback(() => {
    void updateSettings({ defaultModel: undefined });
  }, [updateSettings]);

  const sendActiveSessionCommand = useCallback(
    async (
      key: string,
      command:
        | { type: "set_steering_mode"; mode: QueueMode }
        | { type: "set_follow_up_mode"; mode: QueueMode }
        | { type: "set_auto_compaction"; enabled: boolean }
        | { type: "set_auto_retry"; enabled: boolean },
      successMessage: string,
    ): Promise<boolean> => {
      if (!client || !activeSession) return false;
      setPendingRpcKey(key);
      try {
        const res = await client.request("pi.command", {
          sessionId: activeSession.sessionId,
          command,
        });
        if (!res.response.success) {
          pushToast({ message: res.response.error, notifyType: "error" });
          return false;
        }
        await rehydrateSession(activeSession.sessionId);
        pushToast({ message: successMessage, notifyType: "info" });
        return true;
      } catch (err) {
        pushToast({
          message: err instanceof Error ? err.message : "Pi session command failed",
          notifyType: "error",
        });
        return false;
      } finally {
        setPendingRpcKey(null);
      }
    },
    [activeSession, client, pushToast, rehydrateSession],
  );

  return (
    <div className="pi-settings-stack">
      <SettingsGroup
        title="Defaults for New Sessions"
        description="Applied automatically when launching a new Pi session."
      >
        <SettingsRow
          label="Default thinking depth"
          description="Preferred reasoning effort for models that support extended thinking."
          stacked
        >
          <SegmentedControl<ThinkingLevel>
            options={THINKING_LEVEL_OPTIONS}
            value={selectedThinking}
            onChange={(level) => void updateSettings({ defaultThinkingLevel: level })}
            layoutId="settings-default-thinking"
            size="sm"
            ariaLabel="Default thinking depth"
          />
        </SettingsRow>

        <SettingsRow
          label="Default model"
          description={
            settings.defaultModel ? (
              <span className="pi-settings-path pi-mono">
                {settings.defaultModel.provider} / {settings.defaultModel.id}
              </span>
            ) : (
              "Inherits Pi CLI default model from ~/.pi/agent/settings.json."
            )
          }
          stacked
        >
          <ModelPicker
            availableModels={availableModels}
            selectedModel={settings.defaultModel}
            onSelect={handleSelectDefaultModel}
            onClear={handleClearDefaultModel}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup
        title="Active Session Controls"
        description={
          activeSession
            ? `Live Pi RPC runtime parameters for ${activeSession.sessionName ?? activeSession.cwd}.`
            : "Open or resume a session to configure live Pi queue and automation controls."
        }
      >
        {!activeSession ? (
          <div className="pi-settings-empty-card">
            No active session connected. Open a workspace session to adjust steering queues,
            follow-up behavior, auto-compaction, and auto-retry live.
          </div>
        ) : (
          <>
            <SettingsRow
              label="Steering queue mode"
              description="How queued steering messages are delivered during an active turn."
            >
              <SegmentedControl<QueueMode>
                options={QUEUE_MODE_OPTIONS}
                value={activeSession.steeringMode}
                onChange={(mode) =>
                  void sendActiveSessionCommand(
                    "steering",
                    { type: "set_steering_mode", mode },
                    `Steering mode set to ${mode}`,
                  )
                }
                layoutId="settings-steering-mode"
                size="sm"
                ariaLabel="Steering queue mode"
              />
            </SettingsRow>

            <SettingsRow
              label="Follow-up queue mode"
              description="How queued follow-up prompts drain once the current turn finishes."
            >
              <SegmentedControl<QueueMode>
                options={QUEUE_MODE_OPTIONS}
                value={activeSession.followUpMode}
                onChange={(mode) =>
                  void sendActiveSessionCommand(
                    "follow-up",
                    { type: "set_follow_up_mode", mode },
                    `Follow-up mode set to ${mode}`,
                  )
                }
                layoutId="settings-followup-mode"
                size="sm"
                ariaLabel="Follow-up queue mode"
              />
            </SettingsRow>

            <SettingsRow
              label="Auto-compaction"
              description="Automatically summarize older turns when context approaches the model limit."
              htmlFor="settings-auto-compaction"
            >
              <SettingsToggle
                id="settings-auto-compaction"
                checked={activeSession.autoCompactionEnabled}
                disabled={pendingRpcKey === "auto-compaction"}
                ariaLabel="Auto-compaction"
                onChange={(enabled) =>
                  void sendActiveSessionCommand(
                    "auto-compaction",
                    { type: "set_auto_compaction", enabled },
                    enabled ? "Auto-compaction enabled" : "Auto-compaction disabled",
                  )
                }
              />
            </SettingsRow>

            <SettingsRow
              label="Auto-retry"
              description="Automatically retry transient provider or rate-limit errors with backoff."
              htmlFor="settings-auto-retry"
            >
              <SettingsToggle
                id="settings-auto-retry"
                checked={autoRetryEnabled}
                disabled={pendingRpcKey === "auto-retry"}
                ariaLabel="Auto-retry"
                onChange={(enabled) => {
                  setAutoRetryEnabled(enabled);
                  void sendActiveSessionCommand(
                    "auto-retry",
                    { type: "set_auto_retry", enabled },
                    enabled ? "Auto-retry enabled" : "Auto-retry disabled",
                  ).then((ok) => {
                    if (!ok) setAutoRetryEnabled(!enabled);
                  });
                }}
              />
            </SettingsRow>
          </>
        )}
      </SettingsGroup>
    </div>
  );
}
