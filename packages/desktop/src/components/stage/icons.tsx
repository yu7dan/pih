import type { SVGProps } from "react";

export interface IconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

const baseProps = (size: number, props: SVGProps<SVGSVGElement>) => ({
  width: size,
  height: size,
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  ...props,
});

export function ChevronRightIcon({ size = 12, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M6 3.5L10.5 8 6 12.5" />
    </svg>
  );
}

export function CopyIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <rect x="5.5" y="5.5" width="7.5" height="8" rx="1.5" />
      <path d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5.5A1.5 1.5 0 0 0 4 11h1.5" />
    </svg>
  );
}

export function CheckIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M3.25 8.5L6.5 11.75L12.75 4.5" />
    </svg>
  );
}

export function CloseIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}

export function TerminalIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M3 4.5L6.5 8 3 11.5" />
      <path d="M8 11.5h5" />
    </svg>
  );
}

export function FileIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M9.5 2.25H4.5A1.25 1.25 0 0 0 3.25 3.5v9A1.25 1.25 0 0 0 4.5 13.75h7a1.25 1.25 0 0 0 1.25-1.25V5.5L9.5 2.25z" />
      <path d="M9.25 2.25V5.75h3.5" />
    </svg>
  );
}

export function EditIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M10.75 2.75l2.5 2.5L5.75 12.75 2.5 13.5l.75-3.25 7.5-7.5z" />
    </svg>
  );
}

export function SearchIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L13.5 13.5" />
    </svg>
  );
}

export function WrenchIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M10.8 2.5a3.2 3.2 0 0 0-3.9 4.2L3 10.6a1.4 1.4 0 0 0 2 2l3.9-3.9a3.2 3.2 0 0 0 4.2-3.9l-1.9 1.9-1.8-.5-.5-1.8 1.9-1.9z" />
    </svg>
  );
}

export function AlertIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M8 2.25L14 13H2L8 2.25z" />
      <path d="M8 6.5v3" />
      <circle cx="8" cy="11.25" r="0.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function InfoIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <circle cx="8" cy="8" r="5.75" />
      <path d="M8 7.5v3.25" />
      <circle cx="8" cy="5.25" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function GitBranchIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <circle cx="4.5" cy="3.5" r="1.65" />
      <circle cx="4.5" cy="12.5" r="1.65" />
      <circle cx="11.5" cy="6" r="1.65" />
      <path d="M4.5 5.2v5.6M11.5 7.7c0 2.1-1.9 3-7 3" />
    </svg>
  );
}

export function ArrowDownIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M8 3v10" />
      <path d="M4.25 9.25L8 13l3.75-3.75" />
    </svg>
  );
}

export function LayersIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M8 2.5L13.5 5.5 8 8.5 2.5 5.5 8 2.5z" />
      <path d="M2.5 8.5L8 11.5 13.5 8.5" />
      <path d="M2.5 11.25L8 14.25 13.5 11.25" />
    </svg>
  );
}

export function CommandIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M5.5 5.5h5v5h-5z" />
      <path d="M5.5 5.5V4a1.5 1.5 0 1 0-1.5 1.5h1.5z" />
      <path d="M10.5 5.5V4a1.5 1.5 0 1 1 1.5 1.5h-1.5z" />
      <path d="M5.5 10.5V12a1.5 1.5 0 1 1-1.5-1.5h1.5z" />
      <path d="M10.5 10.5V12a1.5 1.5 0 1 0 1.5-1.5h-1.5z" />
    </svg>
  );
}

export function SparkIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M8 2.25l1.35 4.4L13.75 8l-4.4 1.35L8 13.75l-1.35-4.4L2.25 8l4.4-1.35L8 2.25z" />
    </svg>
  );
}

export function SlidersIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
      <circle cx="5.5" cy="4.5" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="10.5" cy="8" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="7" cy="11.5" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function FolderIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M2.25 4.25A1.25 1.25 0 0 1 3.5 3h3l1.35 1.5H12.5a1.25 1.25 0 0 1 1.25 1.25v6a1.25 1.25 0 0 1-1.25 1.25h-9a1.25 1.25 0 0 1-1.25-1.25v-7.5z" />
    </svg>
  );
}

export function SunIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <circle cx="8" cy="8" r="3" />
      <path d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.6 3.6l1.05 1.05M11.35 11.35l1.05 1.05M12.4 3.6l-1.05 1.05M4.65 11.35l-1.05 1.05" />
    </svg>
  );
}

export function SidebarIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <rect x="2.25" y="2.75" width="11.5" height="10.5" rx="1.75" />
      <path d="M6 2.75v10.5" />
    </svg>
  );
}

export function StopIcon({ size = 12, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <rect x="3.5" y="3.5" width="9" height="9" rx="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PlusIcon({ size = 13, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M8 3v10M3 8h10" />
    </svg>
  );
}

export function ExternalLinkIcon({ size = 12, ...props }: IconProps) {
  return (
    <svg {...baseProps(size, props)}>
      <path d="M9.5 2.75h3.75V6.5" />
      <path d="M7.25 8.75L13.25 2.75" />
      <path d="M12 9.25v3a1 1 0 0 1-1 1H3.75a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3" />
    </svg>
  );
}
