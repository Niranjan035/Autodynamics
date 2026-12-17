import { useId, type ReactNode } from "react";

import { cx } from "../../lib/cx";
import styles from "./Panel.module.css";

interface PanelProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  actions?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  density?: "compact" | "default" | "stage";
  flush?: boolean;
  className?: string;
}

export function Panel({
  eyebrow,
  title,
  description,
  actions,
  footer,
  children,
  density = "default",
  flush = false,
  className,
}: PanelProps) {
  const titleId = useId();
  const heading = title !== undefined;

  return (
    <section
      className={cx(styles.panel, styles[density], className)}
      aria-labelledby={heading ? titleId : undefined}
    >
      {heading && (
        <header className={styles.header}>
          <div className={styles.headingGroup}>
            {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {description && <p className={styles.description}>{description}</p>}
          </div>
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      <div className={cx(styles.body, flush && styles.flush)}>{children}</div>
      {footer && <footer className={styles.footer}>{footer}</footer>}
    </section>
  );
}
