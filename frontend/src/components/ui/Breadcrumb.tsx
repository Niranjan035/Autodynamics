import { Fragment } from "react";
import { Link } from "react-router-dom";

import { cx } from "../../lib/cx";
import styles from "./Breadcrumb.module.css";

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function Breadcrumb({
  items,
  className,
}: {
  items: readonly BreadcrumbItem[];
  className?: string;
}) {
  if (items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={cx(styles.nav, className)}>
      <ol className={styles.list}>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <Fragment key={`${item.label}-${index}`}>
              {index > 0 && (
                <li className={styles.separator} aria-hidden="true">
                  /
                </li>
              )}
              <li className={styles.item}>
                {item.to && !isLast ? (
                  <Link className={styles.link} to={item.to}>
                    {item.label}
                  </Link>
                ) : (
                  <span
                    className={isLast ? styles.current : styles.text}
                    aria-current={isLast ? "page" : undefined}
                    title={item.label.length > 28 ? item.label : undefined}
                  >
                    {item.label}
                  </span>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
