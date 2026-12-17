import type { ReactNode } from "react";

import { cx } from "../../lib/cx";
import { Icon, type IconName } from "../ui/Icon";
import styles from "./EmptyState.module.css";

interface EmptyStateProps {
  icon: IconName;
  title: string;
  description: string;
  actions?: ReactNode;
  compact?: boolean;
  plain?: boolean;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actions,
  compact = false,
  plain = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cx(styles.empty, compact && styles.compact, plain && styles.plain, className)}
    >
      <span className={styles.iconBox} aria-hidden="true">
        <Icon name={icon} size={24} />
      </span>
      <div className={styles.copy}>
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.description}>{description}</p>
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
