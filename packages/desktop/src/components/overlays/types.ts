import type {
  RpcExtensionUIDialogRequest,
  RpcExtensionUIResponse,
} from "@pi-desktop/shared";

export type ExtensionToastTone = "info" | "warning" | "error";

export interface ExtensionToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

export interface ExtensionToastItem {
  id: string;
  message: string;
  notifyType: ExtensionToastTone;
  /** Unix timestamp in milliseconds when the toast was enqueued. */
  createdAt: number;
  /** Optional auto-dismiss duration in ms (defaults to 4200ms info, 6000ms warning/error). */
  durationMs?: number;
  /** Optional tactile action button (e.g. Undo on session trash). */
  action?: ExtensionToastAction;
}

export interface ToastStackProps {
  toasts: ExtensionToastItem[];
  onDismiss: (id: string) => void;
  className?: string;
}

export interface ExtensionUIHostProps {
  /** Currently active blocking Pi 1.7.0 Extension UI dialog request, if any. */
  activeRequest: RpcExtensionUIDialogRequest | null;
  /** Optional total number of queued blocking dialog requests (including active). */
  pendingCount?: number;
  /** Callback invoked with the exact Pi 1.7.0 `RpcExtensionUIResponse` payload. */
  onRespond: (response: RpcExtensionUIResponse) => void;
  /** Non-blocking extension `notify` toasts. */
  toasts: ExtensionToastItem[];
  /** Callback invoked when a toast auto-dismisses or is closed manually. */
  onDismissToast: (id: string) => void;
}

export type CommandPaletteGroupId =
  | "sessions"
  | "model"
  | "thinking"
  | "commands"
  | "actions";

export type CommandPaletteIconName =
  | "session"
  | "model"
  | "thinking"
  | "command"
  | "action"
  | "theme"
  | "folder"
  | "sidebar"
  | "stop"
  | "plus";

export interface CommandPaletteItem {
  id: string;
  group: CommandPaletteGroupId;
  /** Optional custom group heading override. */
  groupLabel?: string;
  title: string;
  subtitle?: string;
  keywords?: string[];
  /** Optional keyboard shortcut keycap labels, e.g. `["⌘", "N"]`. */
  shortcut?: string[];
  badge?: string;
  badgeTone?: "neutral" | "accent" | "thinking" | "live" | "steer" | "queue";
  /** True when this item represents the currently active session/model/thinking level. */
  active?: boolean;
  disabled?: boolean;
  icon?: CommandPaletteIconName;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  items: CommandPaletteItem[];
  placeholder?: string;
  emptyMessage?: string;
  /** Optional active session or workspace label displayed in the palette footer. */
  contextLabel?: string;
}
