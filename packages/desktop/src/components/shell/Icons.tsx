import type { SVGProps } from "react";

export interface PiMarkIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/**
 * Minimalist geometric Pi brand mark rendered strictly in currentColor.
 */
export function PiMarkIcon({ size = 24, ...props }: PiMarkIconProps) {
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
      <rect x="2.75" y="3.25" width="18.5" height="17.5" rx="4.25" />
      <line x1="7.25" y1="8.75" x2="16.75" y2="8.75" />
      <line x1="9.85" y1="8.75" x2="9.85" y2="16.25" />
      <path d="M14.35 8.75V14.4C14.35 15.45 15.1 16.25 16.15 16.25" />
    </svg>
  );
}
