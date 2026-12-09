import type { ReactNode } from "react";
import { DaemonProvider } from "./DaemonProvider.js";
import { SettingsProvider } from "./SettingsProvider.js";
import { ToastProvider } from "./toast-store.js";
import { WorkbenchLayoutProvider } from "./useWorkbenchLayout.js";

export interface DesktopProvidersProps {
  children: ReactNode;
}

/**
 * Canonical root state provider tree for Pi Desktop:
 * ToastProvider -> DaemonProvider -> SettingsProvider -> WorkbenchLayoutProvider.
 */
export function DesktopProviders({ children }: DesktopProvidersProps) {
  return (
    <ToastProvider>
      <DaemonProvider managedByShell>
        <SettingsProvider>
          <WorkbenchLayoutProvider>{children}</WorkbenchLayoutProvider>
        </SettingsProvider>
      </DaemonProvider>
    </ToastProvider>
  );
}
