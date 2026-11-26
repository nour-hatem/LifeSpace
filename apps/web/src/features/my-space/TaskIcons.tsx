import type { SVGProps } from "react";

import type { TaskCategory } from "../../shared/api/types";

type IconProps = SVGProps<SVGSVGElement>;

/** Category and overdue glyphs on the shared 24 px grid with a 1.75 px stroke. */
function BaseIcon({ children, width = 16, height = 16, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={width}
      height={height}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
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
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7" />
          <path d="M3 12h18" />
        </BaseIcon>
      );
    case "education":
      return (
        <BaseIcon {...rest}>
          <path d="M3 6.5 12 3l9 3.5-9 3.5Z" />
          <path d="M6 9.5V15c0 1.7 2.7 3 6 3s6-1.3 6-3V9.5" />
        </BaseIcon>
      );
    case "learning":
      return (
        <BaseIcon {...rest}>
          <path d="m12 3 2.4 5.4L20 11l-5.6 2.6L12 19l-2.4-5.4L4 11l5.6-2.6Z" />
        </BaseIcon>
      );
    case "personal":
      return (
        <BaseIcon {...rest}>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 8v8M8 12h8" />
        </BaseIcon>
      );
    case "projects":
      return (
        <BaseIcon {...rest}>
          <path d="m12 3 7.8 4.5v9L12 21l-7.8-4.5v-9Z" />
          <path d="M12 12v9M12 12 4.2 7.5M12 12l7.8-4.5" />
        </BaseIcon>
      );
  }
}

/** Overdue badge icon: color is never the only signal (ADR 0003 item 14). */
export function OverdueIcon(props: IconProps) {
  return (
    <BaseIcon {...props}>
      <path d="M12 3.5 21 20H3Z" />
      <path d="M12 9v5M12 17h.01" />
    </BaseIcon>
  );
}
