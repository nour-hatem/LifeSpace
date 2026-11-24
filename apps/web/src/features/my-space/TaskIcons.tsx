import type { SVGProps } from "react";

import type { TaskCategory } from "../../shared/api/types";

type IconProps = SVGProps<SVGSVGElement>;

function BaseIcon({ children, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="12"
      height="12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

/** Category icons are inline SVG so they follow the accent color (ADR 0003 item 8). */
export function CategoryIcon({ category, ...rest }: IconProps & { category: TaskCategory }) {
  switch (category) {
    case "work":
      return (
        <BaseIcon {...rest}>
          <rect x="2" y="4" width="12" height="9" rx="1.5" />
          <path d="M6 4V3.5A1.5 1.5 0 0 1 7.5 2h1A1.5 1.5 0 0 1 10 3.5V4" />
          <path d="M2 8h12" />
        </BaseIcon>
      );
    case "education":
      return (
        <BaseIcon {...rest}>
          <path d="M2 4.5 8 2l6 2.5-6 2.5Z" />
          <path d="M4 6.5V10c0 1.1 1.8 2 4 2s4-.9 4-2V6.5" />
        </BaseIcon>
      );
    case "learning":
      return (
        <BaseIcon {...rest}>
          <path d="M8 2.5 9.6 6l3.4 1.5L9.6 9 8 12.5 6.4 9 3 7.5 6.4 6Z" />
        </BaseIcon>
      );
    case "personal":
      return (
        <BaseIcon {...rest}>
          <circle cx="8" cy="8" r="5.5" />
          <path d="M8 5.5v5M5.5 8h5" />
        </BaseIcon>
      );
    case "projects":
      return (
        <BaseIcon {...rest}>
          <path d="m8 2 5.2 3v6L8 14 2.8 11V5Z" />
          <path d="M8 8v6M8 8 2.8 5M8 8l5.2-3" />
        </BaseIcon>
      );
  }
}

/** Overdue badge icon: color is never the only signal (ADR 0003 item 14). */
export function OverdueIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M8 2.5 14 13H2Z" />
      <path d="M8 6v3.5M8 11.5h.01" />
    </BaseIcon>
  );
}
