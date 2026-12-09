import { DAEMON_HEALTH_PATH, DAEMON_WS_PATH } from "@pi-desktop/shared";
import { createDaemonServer } from "./server.js";

async function main(): Promise<void> {
  const daemon = createDaemonServer();
  const { host, port } = await daemon.start();

  process.stdout.write(
    `[pi-desktop-daemon] listening on http://${host}:${port} (health: ${DAEMON_HEALTH_PATH}, ws: ws://${host}:${port}${DAEMON_WS_PATH})\n`,
  );

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    process.stdout.write(`[pi-desktop-daemon] received ${signal}, shutting down...\n`);
    void daemon
      .stop()
      .then(() => process.exit(0))
      .catch((err) => {
        process.stderr.write(`[pi-desktop-daemon] shutdown error: ${String(err)}\n`);
        process.exit(1);
      });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

void main().catch((err) => {
  process.stderr.write(`[pi-desktop-daemon] fatal startup error: ${String(err)}\n`);
  process.exit(1);
});
