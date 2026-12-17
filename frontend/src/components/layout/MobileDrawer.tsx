import { useRef } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";

import { useFocusTrap } from "../../hooks/useFocusTrap";
import { useEscapeKey, useScrollLock } from "../../hooks/useOverlay";
import { IconButton } from "../ui/Button";
import { StatusPill } from "../ui/Badge";
import { Icon } from "../ui/Icon";
import { Wordmark } from "../ui/Wordmark";
import { SidebarNav } from "./SidebarNav";
import styles from "./MobileDrawer.module.css";

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
  activeVehicleId: string | null;
  vehicleCount: number;
}

export function MobileDrawer({ open, onClose, activeVehicleId, vehicleCount }: MobileDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);

  useFocusTrap(drawerRef, open);
  useEscapeKey(open, onClose);
  useScrollLock(open);

  if (!open) return null;

  return createPortal(
    <div className={styles.layer}>
      <div className={styles.scrim} aria-hidden="true" onClick={onClose} />
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Navigation"
        className={styles.drawer}
      >
        <div className={styles.header}>
          <Link to="/" className={styles.brand} onClick={onClose} aria-label="MOTTRIX overview">
            <Wordmark />
          </Link>
          <IconButton label="Close navigation" onClick={onClose} data-autofocus>
            <Icon name="close" size={18} />
          </IconButton>
        </div>

        <div className={styles.scroll}>
          <SidebarNav activeVehicleId={activeVehicleId} onNavigate={onClose} />
        </div>

        <footer className={styles.footer}>
          <StatusPill tone="local">Local</StatusPill>
          <span className={styles.footerText}>
            {vehicleCount === 1 ? "1 vehicle" : `${vehicleCount} vehicles`} · stored on this device
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
