import { useEffect, useId, useMemo, useRef, useState } from "react";

import { Button, IconButton, Skeleton } from "../../design-system";
import { useSettingsQuery, useUpdateSettings } from "../tasks/useTasks";

import styles from "./TimeZoneSettings.module.css";

type TimeZoneSettingsProps = {
  onClose: () => void;
};

function supportedZones(): string[] {
  try {
    if (typeof Intl.supportedValuesOf === "function") {
      return Intl.supportedValuesOf("timeZone");
    }
  } catch {
    // Fall through to an empty list; the input still accepts a zone by hand.
  }
  return [];
}

/**
 * Settings dialog for the saved IANA time zone (ADR 0002 item 8 and ADR 0003
 * item 16). The list is searchable through a datalist and a UTC save offers
 * the browser zone when they differ.
 */
export function TimeZoneSettings({ onClose }: TimeZoneSettingsProps) {
  const titleId = useId();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const settingsQuery = useSettingsQuery();
  const updateSettings = useUpdateSettings();
  const [draft, setDraft] = useState<string | null>(null);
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

  useEffect(() => {
    inputRef.current?.focus();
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
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={styles.dialog}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <h2 id={titleId}>Settings</h2>
          <IconButton label="Close settings" onClick={onClose}>
            ×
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
            <label className={styles.label} htmlFor={`${listId}-input`}>
              Time zone
            </label>
            <p className={styles.hint}>
              IANA zone used for deadlines and dates. Type to search, for example Europe/Berlin.
            </p>
            <input
              ref={inputRef}
              id={`${listId}-input`}
              className={styles.input}
              list={listId}
              value={value}
              onChange={(event) => setDraft(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              maxLength={64}
            />
            <datalist id={listId}>
              {zones.map((zone) => (
                <option key={zone} value={zone} />
              ))}
            </datalist>

            {savedZone === "UTC" && browserZone !== "UTC" ? (
              <p className={styles.notice}>
                Your browser is set to {browserZone}.{" "}
                <button
                  type="button"
                  className={styles.linkButton}
                  onClick={() => save(browserZone)}
                >
                  Use the browser zone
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
      </section>
    </div>
  );
}
