import { cx } from "../../lib/cx";
import styles from "./Wordmark.module.css";

interface WordmarkProps {
  compact?: boolean;
  className?: string;
}

/** Four rising bars: a power curve reduced to its essential mark. */
export function Wordmark({ compact = false, className }: WordmarkProps) {
  return (
    <span className={cx(styles.lockup, compact && styles.compact, className)} aria-hidden="true">
      <span className={styles.mark}>
        <span className={cx(styles.bar, styles.bar1)} />
        <span className={cx(styles.bar, styles.bar2)} />
        <span className={cx(styles.bar, styles.bar3)} />
        <span className={cx(styles.bar, styles.bar4)} />
      </span>
      {!compact && <span className={styles.word}>MOTTRIX</span>}
    </span>
  );
}
