import type { ReactNode } from "react";

import { cx } from "../../lib/cx";
import styles from "./MetricStrip.module.css";

export interface MetricItem {
  id: string;
  label: string;
  value: string;
  unit?: string;
  context?: ReactNode;
  accent?: boolean;
  size?: "lg" | "md" | "text";
}

export function MetricStrip({ items }: { items: readonly MetricItem[] }) {
  return (
    <dl className={styles.strip}>
      {items.map((item) => (
        <div key={item.id} className={styles.item}>
          <dt className={styles.label}>{item.label}</dt>
          <dd className={styles.valueRow}>
            <span
              className={cx(
                styles.value,
                styles[item.size ?? "lg"],
                item.accent && styles.accent,
              )}
            >
              {item.value}
            </span>
            {item.unit && <span className={styles.unit}>{item.unit}</span>}
          </dd>
          {item.context && <dd className={styles.context}>{item.context}</dd>}
        </div>
      ))}
    </dl>
  );
}
