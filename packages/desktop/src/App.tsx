import { useEffect, useState } from "react";
import {
  DAEMON_PROTOCOL_VERSION,
  DAEMON_WS_PATH,
  DEFAULT_DAEMON_HOST,
  DEFAULT_DAEMON_PORT,
  PI_COMPATIBLE_VERSION,
  type DaemonInfo,
} from "@pi-desktop/shared";
import { DaemonClient, type DaemonConnectionStatus } from "./lib/daemon-client.js";

export function App() {
  const [status, setStatus] = useState<DaemonConnectionStatus>("disconnected");
  const [daemonInfo, setDaemonInfo] = useState<DaemonInfo | null>(null);
  const [wsUrl, setWsUrl] = useState(
    `ws://${DEFAULT_DAEMON_HOST}:${DEFAULT_DAEMON_PORT}${DAEMON_WS_PATH}`,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let client: DaemonClient | null = null;

    async function bootstrap() {
      const config = await window.piDesktop?.getDaemonConfig();
      const targetUrl =
        config?.wsUrl ?? `ws://${DEFAULT_DAEMON_HOST}:${DEFAULT_DAEMON_PORT}${DAEMON_WS_PATH}`;
      if (!active) return;

      setWsUrl(targetUrl);
      client = new DaemonClient(targetUrl);

      client.onStatusChange((next) => {
        if (active) setStatus(next);
      });

      client.onEvent((event) => {
        if (!active) return;
        if (event.event === "daemon.ready") {
          setDaemonInfo(event.payload.info);
        }
      });

      try {
        await client.connect();
        const info = await client.request("daemon.info", {});
        if (active) {
          setDaemonInfo(info);
          setErrorMessage(null);
        }
      } catch (err) {
        if (active) {
          setErrorMessage(err instanceof Error ? err.message : String(err));
        }
      }
    }

    void bootstrap();

    return () => {
      active = false;
      client?.disconnect();
    };
  }, []);

  return (
    <div className="pi-shell">
      <header className="pi-titlebar">
        <span className="pi-titlebar-title">Pi Desktop</span>
        <div className="pi-status-pill">
          <span className="pi-status-dot" data-status={status} />
          <span>Daemon: {status}</span>
        </div>
      </header>

      <main className="pi-bootstrap-main">
        <section className="pi-bootstrap-card">
          <h1>Pi Desktop Shell</h1>
          <p>
            Phase 0 monorepo &amp; protocol contract scaffold. Local Pi Daemon connects over
            versioned WebSocket JSON envelopes while preserving 100% Pi CLI &amp; session
            compatibility.
          </p>

          <div className="pi-meta-grid">
            <span className="pi-meta-label">Protocol</span>
            <span>v{DAEMON_PROTOCOL_VERSION}</span>

            <span className="pi-meta-label">Pi Target</span>
            <span>v{PI_COMPATIBLE_VERSION}</span>

            <span className="pi-meta-label">Daemon WS</span>
            <span>{wsUrl}</span>

            <span className="pi-meta-label">Daemon PID</span>
            <span>{daemonInfo ? String(daemonInfo.pid) : "offline"}</span>

            <span className="pi-meta-label">Sessions Dir</span>
            <span>{daemonInfo ? daemonInfo.sessionsDir : "—"}</span>
          </div>

          {errorMessage ? (
            <p style={{ marginTop: 16, marginBottom: 0 }}>
              Waiting for local daemon (<code>npm run dev:daemon</code>): {errorMessage}
            </p>
          ) : null}
        </section>
      </main>
    </div>
  );
}
