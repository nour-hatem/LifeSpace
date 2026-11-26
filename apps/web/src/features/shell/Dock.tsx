import { SpaceIcon, SparkleIcon, SettingsIcon, Surface, TimeFlowIcon } from "../../design-system";

import styles from "./Dock.module.css";

type DockProps = {
  onOpenSettings: () => void;
};

/**
 * Floating glass dock with My Space active and honest placeholders for the
 * later views (ADR 0003 items 11 and 14). Touch targets are at least 44 px and
 * disabled items say "coming soon" to assistive technology as well as showing
 * a visible "Soon" badge.
 */
export function Dock({ onOpenSettings }: DockProps) {
  return (
    <div className={styles.wrap}>
      <Surface elevation="floating" className={styles.surface}>
        <nav aria-label="Main">
          <ul className={styles.list}>
            <li>
              <button type="button" className={styles.item} aria-current="page">
                <span aria-hidden="true" className={styles.icon}>
                  <SpaceIcon />
                </span>
                <span className={styles.label}>My Space</span>
              </button>
            </li>
            <li>
              <button type="button" className={styles.item} disabled aria-disabled="true">
                <span aria-hidden="true" className={styles.icon}>
                  <TimeFlowIcon />
                </span>
                <span className={styles.label}>Time Flow</span>
                <span className={styles.badge} aria-hidden="true">
                  Soon
                </span>
                <span className={styles.visuallyHidden}>coming soon</span>
              </button>
            </li>
            <li>
              <button type="button" className={styles.item} disabled aria-disabled="true">
                <span aria-hidden="true" className={styles.icon}>
                  <SparkleIcon />
                </span>
                <span className={styles.label}>AI Companion</span>
                <span className={styles.badge} aria-hidden="true">
                  Soon
                </span>
                <span className={styles.visuallyHidden}>coming soon</span>
              </button>
            </li>
            <li className={styles.divider} aria-hidden="true" />
            <li>
              <button type="button" className={styles.item} onClick={onOpenSettings}>
                <span aria-hidden="true" className={styles.icon}>
                  <SettingsIcon />
                </span>
                <span className={styles.label}>Settings</span>
              </button>
            </li>
          </ul>
        </nav>
      </Surface>
    </div>
  );
}
