import type { ReactNode } from "react";

import { cx } from "../../lib/cx";
import styles from "./Badge.module.css";

export type BadgeTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

export function Badge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span className={cx(styles.badge, styles[tone], className)}>
      {children}
    </span>
  );
}

export type StatusTone = "saved" | "stale" | "error" | "planned" | "local";

const statusLabels: Record<StatusTone, string> = {
  saved: "Saved",
  stale: "Stale",
  error: "Error",
  planned: "Planned",
  local: "Local",
};

export function StatusPill({
  tone,
  children,
}: {
  tone: StatusTone;
  children?: ReactNode;
}) {
  return (
    <span className={cx(styles.pill, styles[`pill-${tone}`])}>
      <span className={styles.dot} aria-hidden="true" />
      {children ?? statusLabels[tone]}
    </span>
  );
}
