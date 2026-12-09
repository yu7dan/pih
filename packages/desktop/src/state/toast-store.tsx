import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { DesktopToast, DesktopToastAction } from "./types.js";

export interface PushToastInput {
  id?: string;
  message: string;
  notifyType?: DesktopToast["notifyType"];
  durationMs?: number;
  action?: DesktopToastAction;
}

export interface DesktopToastContextValue {
  toasts: DesktopToast[];
  pushToast: (input: PushToastInput) => string;
  dismissToast: (id: string) => void;
  clearToasts: () => void;
}

const MAX_TOASTS = 8;

export function addDesktopToast(
  existing: readonly DesktopToast[],
  input: PushToastInput,
  generatedId: string,
  now = Date.now(),
): DesktopToast[] {
  const id = input.id ?? generatedId;
  const nextToast: DesktopToast = {
    id,
    message: input.message,
    notifyType: input.notifyType ?? "info",
    timestamp: now,
    ...(input.durationMs !== undefined ? { durationMs: input.durationMs } : {}),
    ...(input.action ? { action: input.action } : {}),
  };
  const deduped = existing.filter((item) => item.id !== id);
  const appended = [...deduped, nextToast];
  return appended.length > MAX_TOASTS ? appended.slice(appended.length - MAX_TOASTS) : appended;
}

export function removeDesktopToast(
  existing: readonly DesktopToast[],
  id: string,
): DesktopToast[] {
  const filtered = existing.filter((item) => item.id !== id);
  return filtered.length === existing.length ? [...existing] : filtered;
}

export const DesktopToastContext = createContext<DesktopToastContextValue | null>(null);

export interface ToastProviderProps {
  children: ReactNode;
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [toasts, setToasts] = useState<DesktopToast[]>([]);
  const seqRef = useRef(0);

  const pushToast = useCallback((input: PushToastInput): string => {
    seqRef.current += 1;
    const generatedId = `desktop-toast-${seqRef.current}`;
    const id = input.id ?? generatedId;
    setToasts((prev) => addDesktopToast(prev, input, generatedId));
    return id;
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => {
      const next = prev.filter((item) => item.id !== id);
      return next.length === prev.length ? prev : next;
    });
  }, []);

  const clearToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const value = useMemo<DesktopToastContextValue>(
    () => ({ toasts, pushToast, dismissToast, clearToasts }),
    [toasts, pushToast, dismissToast, clearToasts],
  );

  return (
    <DesktopToastContext.Provider value={value}>
      {children}
    </DesktopToastContext.Provider>
  );
}

export function useDesktopToasts(): DesktopToastContextValue {
  const ctx = useContext(DesktopToastContext);
  if (!ctx) {
    throw new Error("useDesktopToasts must be used inside a <ToastProvider>");
  }
  return ctx;
}
