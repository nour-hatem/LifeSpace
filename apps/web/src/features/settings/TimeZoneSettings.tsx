import { useEffect, useId, useMemo, useRef, useState } from "react";

import {
  Button,
  CheckIcon,
  CloseIcon,
  IconButton,
  SearchIcon,
  Skeleton,
  Surface,
} from "../../design-system";
import { useSettingsQuery, useUpdateSettings } from "../tasks/useTasks";

import styles from "./TimeZoneSettings.module.css";

type TimeZoneSettingsProps = {
  onClose: () => void;
};

function supportedZones(): string[] {
  const zones = new Set<string>(["UTC"]);
  try {
    if (typeof Intl.supportedValuesOf === "function") {
      for (const zone of Intl.supportedValuesOf("timeZone")) {
        zones.add(zone);
      }
    }
  } catch {
    // The filter still accepts a zone typed by hand.
  }
  return [...zones].sort((left, right) => left.localeCompare(right));
}

/**
 * Floating settings surface for the saved IANA time zone (ADR 0002 item 8 and
 * ADR 0003 item 16). The zone list is filtered by a text input, and a UTC save
 * offers the browser zone when the two differ.
 */
export function TimeZoneSettings({ onClose }: TimeZoneSettingsProps) {
  const titleId = useId();
  const searchId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const settingsQuery = useSettingsQuery();
  const updateSettings = useUpdateSettings();
  const [draft, setDraft] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const zones = useMemo(() => supportedZones(), []);
  const browserZone = useMemo(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return "UTC";
    }
  }, []);

  const savedZone = settingsQuery.data?.timezone ?? "";
  const value = draft ?? savedZone;
  const filteredZones = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    return needle ? zones.filter((zone) => zone.toLowerCase().includes(needle)) : zones;
  }, [zones, filter]);

  useEffect(() => {
    searchRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const save = (zone: string) => {
    setSavedMessage(null);
    updateSettings.mutate(
      { timezone: zone },
      {
        onSuccess: (settings) => {
          setDraft(settings.timezone);
          setSavedMessage(`Time zone saved: ${settings.timezone}`);
        },
      },
    );
  };

  const error = updateSettings.error;

  return (
    <div className={styles.overlay} role="presentation" onPointerDown={onClose}>
      <Surface
        elevation="floating"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <h2 id={titleId}>Settings</h2>
          <IconButton label="Close settings" onClick={onClose}>
            <CloseIcon size={20} />
          </IconButton>
        </header>

        {settingsQuery.isPending ? (
          <Skeleton height={20} />
        ) : (
          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              if (value.trim()) {
                save(value.trim());
              }
            }}
          >
            <p className={styles.hint}>
              IANA zone used for deadlines, history, and every date in the app.
            </p>

            <label className={styles.label} htmlFor={searchId}>
              Search time zones
            </label>
            <div className={styles.searchWrap}>
              <span className={styles.searchIcon} aria-hidden="true">
                <SearchIcon size={18} />
              </span>
              <input
                ref={searchRef}
                id={searchId}
                className={styles.input}
                type="search"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="For example Europe/Berlin"
                autoComplete="off"
                spellCheck={false}
                maxLength={64}
              />
            </div>

            <ul className={styles.zoneList} aria-label="Time zones">
              {filteredZones.map((zone) => (
                <li key={zone}>
                  <button
                    type="button"
                    className={styles.zone}
                    aria-pressed={value === zone}
                    onClick={() => setDraft(zone)}
                  >
                    <span>{zone}</span>
                    {value === zone ? (
                      <span className={styles.check} aria-hidden="true">
                        <CheckIcon size={16} />
                      </span>
                    ) : null}
                  </button>
                </li>
              ))}
              {filteredZones.length === 0 ? (
                <li className={styles.hint}>No zone matches this search.</li>
              ) : null}
            </ul>

            <p className={styles.selected}>
              Selected: <strong>{value || "None"}</strong>
            </p>

            {savedZone === "UTC" && browserZone !== "UTC" ? (
              <p className={styles.notice}>
                Your browser is set to {browserZone}.{" "}
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => save(browserZone)}
                >
                  Use {browserZone}
                </button>
              </p>
            ) : null}

            {error ? (
              <p className={styles.error} role="alert">
                {error.message}
              </p>
            ) : null}

            <div className={styles.actions}>
              <Button type="submit" loading={updateSettings.isPending} disabled={!value.trim()}>
                Save
              </Button>
              <Button type="button" variant="ghost" onClick={onClose}>
                Close
              </Button>
            </div>

            <p role="status" aria-live="polite" className={styles.status}>
              {savedMessage ?? ""}
            </p>
          </form>
        )}
      </Surface>
    </div>
  );
}
