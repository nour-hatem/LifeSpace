import { useEffect } from "react";

import { CloseIcon, IconButton } from "../../design-system";

import styles from "./ToastStack.module.css";

/** Tone of a visible toast; errors stay until dismissed. */
export type ToastTone = "info" | "error";

/** One visible outcome message. */
export type ToastItem = {
  id: number;
  message: string;
  tone: ToastTone;
};

type ToastStackProps = {
  toasts: readonly ToastItem[];
  onDismiss: (id: number) => void;
};

const AUTO_DISMISS_MS = 4000;

function Toast({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  useEffect(() => {
    if (toast.tone === "error") {
      return;
    }
    const timer = window.setTimeout(() => onDismiss(toast.id), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  return (
    <div className={[styles.toast, styles[toast.tone]].join(" ")}>
      <p className={styles.message} dir="auto">
        {toast.message}
      </p>
      <IconButton label="Dismiss" className={styles.dismiss} onClick={() => onDismiss(toast.id)}>
        <CloseIcon size={16} />
      </IconButton>
    </div>
  );
}

/**
 * Visible glass toast stack in the bottom right corner. The aria-live region in
 * My Space keeps the same text for assistive technology; these toasts are the
 * visual counterpart (M3 visual overhaul).
 */
export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) {
    return null;
  }
  return (
    <div className={styles.stack} role="region" aria-label="Notifications">
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
