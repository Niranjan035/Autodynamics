import type { ReactNode } from "react";

import { cx } from "../../lib/cx";
import { Icon, type IconName } from "../ui/Icon";
import styles from "./Notice.module.css";

type NoticeTone = "info" | "success" | "warning" | "danger";

const toneIcon: Record<NoticeTone, IconName> = {
  info: "info",
  success: "check",
  warning: "warning",
  danger: "error",
};

interface NoticeProps {
  tone?: NoticeTone;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  live?: boolean;
  className?: string;
}

export function Notice({
  tone = "info",
  title,
  children,
  action,
  live = false,
  className,
}: NoticeProps) {
  return (
    <div
      className={cx(styles.notice, styles[tone], className)}
      role={live ? (tone === "danger" ? "alert" : "status") : undefined}
    >
      <span className={styles.icon} aria-hidden="true">
        <Icon name={toneIcon[tone]} size={16} />
      </span>
      <div className={styles.copy}>
        <p className={styles.title}>{title}</p>
        {children && <div className={styles.body}>{children}</div>}
      </div>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
