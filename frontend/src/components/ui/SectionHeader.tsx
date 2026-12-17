import type { ReactNode } from "react";

import { cx } from "../../lib/cx";
import styles from "./SectionHeader.module.css";

interface SectionHeaderProps {
  id?: string;
  index?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function SectionHeader({ id, index, title, description, action, className }: SectionHeaderProps) {
  return (
    <div className={cx(styles.header, className)}>
      <div className={styles.copy}>
        <div className={styles.titleRow}>
          {index && <span className={styles.index}>{index}</span>}
          <h2 id={id} className={styles.title}>
            {title}
          </h2>
          {action && <div className={styles.action}>{action}</div>}
        </div>
        {description && <p className={styles.description}>{description}</p>}
      </div>
    </div>
  );
}
