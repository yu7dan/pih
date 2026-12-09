import type { SVGProps } from "react";

interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

const baseProps = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.65,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
});

export function SidebarIcon({ size = 15, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <rect x="2" y="2.5" width="12" height="11" rx="2" />
      <line x1="6" y1="2.5" x2="6" y2="13.5" />
    </svg>
  );
}

export function PlusIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <line x1="8" y1="3" x2="8" y2="13" />
      <line x1="3" y1="8" x2="13" y2="8" />
    </svg>
  );
}

export function FolderIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <path d="M2 4.5C2 3.67 2.67 3 3.5 3H6.2L7.6 4.5H12.5C13.33 4.5 14 5.17 14 6V11.5C14 12.33 13.33 13 12.5 13H3.5C2.67 13 2 12.33 2 11.5V4.5Z" />
    </svg>
  );
}

export function SearchIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <circle cx="7" cy="7" r="4.5" />
      <line x1="10.4" y1="10.4" x2="13.8" y2="13.8" />
    </svg>
  );
}

export function ChevronRightIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <polyline points="6 3.5 10.5 8 6 12.5" />
    </svg>
  );
}

export function GitBranchIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <circle cx="4.5" cy="3.5" r="1.5" />
      <circle cx="4.5" cy="12.5" r="1.5" />
      <circle cx="11.5" cy="6.5" r="1.5" />
      <line x1="4.5" y1="5" x2="4.5" y2="11" />
      <path d="M11.5 8C11.5 10 9.5 11 4.5 11" />
    </svg>
  );
}

export function SunIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <circle cx="8" cy="8" r="2.75" />
      <line x1="8" y1="1.75" x2="8" y2="3.25" />
      <line x1="8" y1="12.75" x2="8" y2="14.25" />
      <line x1="1.75" y1="8" x2="3.25" y2="8" />
      <line x1="12.75" y1="8" x2="14.25" y2="8" />
      <line x1="3.58" y1="3.58" x2="4.64" y2="4.64" />
      <line x1="11.36" y1="11.36" x2="12.42" y2="12.42" />
      <line x1="12.42" y1="3.58" x2="11.36" y2="4.64" />
      <line x1="4.64" y1="11.36" x2="3.58" y2="12.42" />
    </svg>
  );
}

export function MoonIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <path d="M13.2 9.9A5.5 5.5 0 0 1 6.1 2.8a5.6 5.6 0 1 0 7.1 7.1Z" />
    </svg>
  );
}

export function CommandIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <path d="M5.5 5.5H4a1.5 1.5 0 1 1 1.5-1.5v8a1.5 1.5 0 1 1-1.5-1.5h8a1.5 1.5 0 1 1-1.5 1.5V4A1.5 1.5 0 1 1 12 5.5H5.5Z" />
    </svg>
  );
}

export function SendArrowIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <line x1="8" y1="13" x2="8" y2="3.2" />
      <polyline points="4 7 8 3 12 7" />
    </svg>
  );
}

export function StopSquareIcon({ size = 12, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CloseIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <line x1="4" y1="4" x2="12" y2="12" />
      <line x1="12" y1="4" x2="4" y2="12" />
    </svg>
  );
}

export function PaperclipIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <path d="M12.5 7.4L7.2 12.7a3.2 3.2 0 0 1-4.5-4.5l5.9-5.9a2.1 2.1 0 0 1 3 3L5.9 11a1.05 1.05 0 0 1-1.5-1.5l5.1-5.1" />
    </svg>
  );
}

export function TerminalPromptIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <polyline points="3 4.5 7 8 3 11.5" />
      <line x1="8.5" y1="11.5" x2="13" y2="11.5" />
    </svg>
  );
}

export function SlashIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <line x1="10.5" y1="2.5" x2="5.5" y2="13.5" />
    </svg>
  );
}

export function CheckIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <polyline points="3.2 8.4 6.5 11.6 12.8 4.4" />
    </svg>
  );
}

export function SparkReasonIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size)} {...props}>
      <path d="M8 2L9.4 6.6L14 8L9.4 9.4L8 14L6.6 9.4L2 8L6.6 6.6L8 2Z" />
    </svg>
  );
}

export function VernierMarkIcon({ size = 24, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="2.5" y="3.5" width="19" height="17" rx="3.5" />
      <line x1="7.5" y1="8.5" x2="16.5" y2="8.5" />
      <line x1="10" y1="8.5" x2="10" y2="16.5" />
      <path d="M14.5 8.5V14.5C14.5 15.6 15.3 16.5 16.4 16.5" />
      <line x1="5.5" y1="17.5" x2="7.5" y2="17.5" />
    </svg>
  );
}
