import { Surface } from "../../design-system";

import styles from "./Dock.module.css";

type DockProps = {
  onOpenSettings: () => void;
};

/**
 * Compact floating dock with My Space active and honest placeholders for the
 * later views (ADR 0003 items 11 and 14). Touch targets are at least 44 px and
 * disabled items say "coming soon" in text as well as aria-disabled.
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
                  ◉
                </span>
                My Space
              </button>
            </li>
            <li>
              <button type="button" className={styles.item} disabled aria-disabled="true">
                <span aria-hidden="true" className={styles.icon}>
                  ↻
                </span>
                Time Flow
                <span className={styles.comingSoon}>coming soon</span>
              </button>
            </li>
            <li>
              <button type="button" className={styles.item} disabled aria-disabled="true">
                <span aria-hidden="true" className={styles.icon}>
                  ✦
                </span>
                AI Companion
                <span className={styles.comingSoon}>coming soon</span>
              </button>
            </li>
            <li>
              <button type="button" className={styles.item} onClick={onOpenSettings}>
                <span aria-hidden="true" className={styles.icon}>
                  ⚙
                </span>
                Settings
              </button>
            </li>
          </ul>
        </nav>
      </Surface>
    </div>
  );
}
