import { Link } from "react-router-dom";

import { cx } from "../../lib/cx";
import { Icon } from "../ui/Icon";
import { IconButton } from "../ui/Button";
import { StatusPill } from "../ui/Badge";
import { Tooltip } from "../ui/Tooltip";
import { Wordmark } from "../ui/Wordmark";
import { SidebarNav } from "./SidebarNav";
import styles from "./Sidebar.module.css";

interface SidebarProps {
  compact: boolean;
  collapsedPreference: boolean;
  showCollapseToggle: boolean;
  activeVehicleId: string | null;
  vehicleCount: number;
  onToggleCollapsed: (collapsed: boolean) => void;
}

export function Sidebar({
  compact,
  collapsedPreference,
  showCollapseToggle,
  activeVehicleId,
  vehicleCount,
  onToggleCollapsed,
}: SidebarProps) {
  return (
    <aside className={cx(styles.sidebar, compact && styles.compact)} aria-label="Sidebar">
      <div className={styles.brand}>
        <Link to="/" className={styles.brandLink} aria-label="MOTTRIX overview">
          <Wordmark compact={compact} />
        </Link>
      </div>

      <div className={styles.scroll}>
        <SidebarNav activeVehicleId={activeVehicleId} compact={compact} />
      </div>

      <footer className={styles.footer}>
        {compact ? (
          <Tooltip label="Local workspace — stored on this device" placement="right">
            <span className={styles.localMark}>
              <Icon name="database" size={16} />
            </span>
          </Tooltip>
        ) : (
          <div className={styles.storage}>
            <StatusPill tone="local">Local</StatusPill>
            <p className={styles.storageText}>
              {vehicleCount === 1 ? "1 vehicle" : `${vehicleCount} vehicles`} · stored on this
              device
            </p>
          </div>
        )}

        {showCollapseToggle && (
          <Tooltip
            label={collapsedPreference ? "Expand sidebar" : "Collapse sidebar"}
            placement="right"
            className={styles.toggleTooltip}
          >
            <IconButton
              label={collapsedPreference ? "Expand sidebar" : "Collapse sidebar"}
              size="sm"
              onClick={() => onToggleCollapsed(!collapsedPreference)}
            >
              <Icon name="panel-left" size={16} />
            </IconButton>
          </Tooltip>
        )}
      </footer>
    </aside>
  );
}
