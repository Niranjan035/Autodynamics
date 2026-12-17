import { cx } from "../../lib/cx";
import styles from "./LoadingState.module.css";

export function Skeleton({ className }: { className?: string }) {
  return <span className={cx(styles.bar, className)} aria-hidden="true" />;
}

/**
 * Announces a local read without pretending data already exists. Used while
 * the workspace snapshot is being read on first paint.
 */
export function LoadingRegion({
  label,
  lines = 3,
  className,
}: {
  label: string;
  lines?: number;
  className?: string;
}) {
  return (
    <div className={cx(styles.region, className)} role="status" aria-live="polite">
      <div className={styles.lines} aria-hidden="true">
        {Array.from({ length: lines }, (_, index) => (
          <Skeleton key={index} className={index === lines - 1 ? styles.short : undefined} />
        ))}
      </div>
      <span className="visually-hidden">{label}</span>
    </div>
  );
}
