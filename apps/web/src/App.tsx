import { DesignPreview } from "./design-system/DesignPreview";
import { AppShell } from "./features/shell/AppShell";

/**
 * Root view. The design preview stays available through the "#design-preview"
 * hash (ADR 0003 items 2 to 8); everything else is My Space.
 */
export function App() {
  if (window.location.hash === "#design-preview") {
    return <DesignPreview />;
  }

  return <AppShell />;
}
