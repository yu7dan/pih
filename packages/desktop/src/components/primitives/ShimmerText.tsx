import { type ReactNode } from "react";

export interface ShimmerTextProps {
  readonly active: boolean;
  readonly children: ReactNode;
  readonly as?: "span" | "p" | "div";
  readonly className?: string;
}

export function ShimmerText({
  active,
  children,
  as = "span",
  className,
}: ShimmerTextProps) {
  const combinedClassName = [
    active ? "pi-shimmer-text" : "pi-shimmer-settled",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  if (as === "p") {
    return (
      <p className={combinedClassName} data-shimmer={active ? "true" : "false"}>
        {children}
      </p>
    );
  }

  if (as === "div") {
    return (
      <div
        className={combinedClassName}
        data-shimmer={active ? "true" : "false"}
      >
        {children}
      </div>
    );
  }

  return (
    <span
      className={combinedClassName}
      data-shimmer={active ? "true" : "false"}
    >
      {children}
    </span>
  );
}
