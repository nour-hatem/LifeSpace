import type { ComponentType, SVGProps } from "react";
import {
  BookOpen,
  Briefcase,
  FolderKanban,
  GraduationCap,
  TriangleAlert,
  User,
  type LucideProps,
} from "lucide-react";

import type { TaskCategory } from "../../shared/api/types";

type IconProps = SVGProps<SVGSVGElement>;

type LucideIcon = ComponentType<LucideProps>;

/** Category and overdue glyphs on the shared 24 px grid with a 1.75 px stroke. */
function createIcon(Icon: LucideIcon) {
  return function IconComponent({ width = 16, height = 16, ...rest }: IconProps) {
    return (
      <Icon
        width={width}
        height={height}
        strokeWidth={1.75}
        aria-hidden="true"
        focusable="false"
        {...rest}
      />
    );
  };
}

const WorkIcon = createIcon(Briefcase);
const EducationIcon = createIcon(GraduationCap);
const LearningIcon = createIcon(BookOpen);
const PersonalIcon = createIcon(User);
const ProjectsIcon = createIcon(FolderKanban);

/** Category icons follow the accent color (ADR 0003 item 8). */
export function CategoryIcon({ category, ...rest }: IconProps & { category: TaskCategory }) {
  switch (category) {
    case "work":
      return <WorkIcon {...rest} />;
    case "education":
      return <EducationIcon {...rest} />;
    case "learning":
      return <LearningIcon {...rest} />;
    case "personal":
      return <PersonalIcon {...rest} />;
    case "projects":
      return <ProjectsIcon {...rest} />;
  }
}

/** Overdue badge icon: color is never the only signal (ADR 0003 item 14). */
export const OverdueIcon = createIcon(TriangleAlert);
