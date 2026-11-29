import type { ComponentType, SVGProps } from "react";
import {
  Calendar,
  Check,
  Clock,
  History,
  Maximize,
  Minus,
  Orbit,
  Plus,
  Search,
  Settings,
  Sparkles,
  X,
  type LucideProps,
} from "lucide-react";

/**
 * Consistent icon set backed by lucide-react on a 24 px grid with a 1.75 px
 * stroke (the M3 visual overhaul). Icons are decorative; the surrounding
 * control always carries the accessible name.
 */
export type IconProps = SVGProps<SVGSVGElement> & { size?: number };

type LucideIcon = ComponentType<LucideProps>;

function createIcon(Icon: LucideIcon) {
  return function IconComponent({ size = 24, ...rest }: IconProps) {
    return (
      <Icon
        size={size}
        strokeWidth={1.75}
        color="currentColor"
        aria-hidden="true"
        focusable="false"
        {...rest}
      />
    );
  };
}

export const SpaceIcon = createIcon(Orbit);

export const TimeFlowIcon = createIcon(History);

export const SparkleIcon = createIcon(Sparkles);

export const SettingsIcon = createIcon(Settings);

export const PlusIcon = createIcon(Plus);

export const MinusIcon = createIcon(Minus);

export const MaximizeIcon = createIcon(Maximize);

export const CloseIcon = createIcon(X);

export const SearchIcon = createIcon(Search);

export const CheckIcon = createIcon(Check);

export const CalendarIcon = createIcon(Calendar);

export const ClockIcon = createIcon(Clock);
