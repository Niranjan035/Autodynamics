import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
} from "react";

import { cx } from "../../lib/cx";
import styles from "./Tooltip.module.css";

interface TooltipProps {
  label: string;
  children: ReactElement<{ "aria-describedby"?: string }>;
  placement?: "top" | "right";
  className?: string;
}

/**
 * Supplementary description only. An icon-only control must already have its
 * own accessible name via aria-label; the tooltip never replaces it.
 */
export function Tooltip({ label, children, placement = "top", className }: TooltipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const timer = useRef<number | null>(null);

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const scheduleOpen = () => {
    clearTimer();
    timer.current = window.setTimeout(() => setOpen(true), 150);
  };

  const close = () => {
    clearTimer();
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const child = cloneElement(children, {
    "aria-describedby": open ? id : children.props["aria-describedby"],
  });

  return (
    <span
      className={cx(styles.wrapper, className)}
      onMouseEnter={scheduleOpen}
      onMouseLeave={close}
      onFocus={() => {
        clearTimer();
        setOpen(true);
      }}
      onBlur={close}
    >
      {child}
      {open && (
        <span
          role="tooltip"
          id={id}
          className={cx(styles.tooltip, placement === "right" && styles.right)}
        >
          {label}
        </span>
      )}
    </span>
  );
}
