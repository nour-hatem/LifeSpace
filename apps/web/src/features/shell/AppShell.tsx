import { useState } from "react";

import { VisuallyHidden } from "../../design-system";
import { MySpacePage } from "../my-space/MySpacePage";
import { TimeZoneSettings } from "../settings/TimeZoneSettings";
import { Dock } from "./Dock";

import styles from "./AppShell.module.css";

/**
 * Application shell for M3: My Space plus the floating dock and settings
 * (ADR 0003 items 11 and 16).
 */
export function AppShell() {
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <div className={styles.shell}>
      <h1>
        <VisuallyHidden>LifeSpace</VisuallyHidden>
      </h1>
      <MySpacePage />
      <Dock onOpenSettings={() => setSettingsOpen(true)} />
      {settingsOpen ? <TimeZoneSettings onClose={() => setSettingsOpen(false)} /> : null}
    </div>
  );
}
