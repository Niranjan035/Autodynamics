import { useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useFocusTrap } from "../../hooks/useFocusTrap";
import { useEscapeKey, useScrollLock } from "../../hooks/useOverlay";
import { cx } from "../../lib/cx";
import { IconButton } from "./Button";
import { Icon } from "./Icon";
import styles from "./Dialog.module.css";

type DialogSize = "sm" | "md";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: DialogSize;
  tone?: "default" | "danger";
  className?: string;
}

/**
 * Modal foundation. Owns focus trapping, Escape, scroll lock, and focus
 * restoration. The close button is always available and is never the only
 * way out: Escape and the scrim both dismiss.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  tone = "default",
  className,
}: DialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useFocusTrap(panelRef, open);
  useEscapeKey(open, onClose);
  useScrollLock(open);

  if (!open) return null;

  return createPortal(
    <div className={styles.layer}>
      <div className={styles.scrim} aria-hidden="true" onClick={onClose} />
      <div
        ref={panelRef}
        role={tone === "danger" ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={cx(styles.panel, styles[size], tone === "danger" && styles.danger, className)}
      >
        <header className={styles.header}>
          <div className={styles.headingGroup}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className={styles.description}>
                {description}
              </p>
            )}
          </div>
          <IconButton label="Close dialog" size="sm" onClick={onClose}>
            <Icon name="close" size={16} />
          </IconButton>
        </header>

        {children && <div className={styles.body}>{children}</div>}
        {footer && <footer className={styles.footer}>{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
