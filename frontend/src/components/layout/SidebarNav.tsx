import { Link, useLocation } from "react-router-dom";

import { cx } from "../../lib/cx";
import { NAV_GROUPS, isNavItemActive, navItemHref } from "../../app/navigation";
import { Icon } from "../ui/Icon";
import { Tooltip } from "../ui/Tooltip";
import styles from "./SidebarNav.module.css";

interface SidebarNavProps {
  activeVehicleId: string | null;
  compact?: boolean;
  onNavigate?: () => void;
}

export function SidebarNav({ activeVehicleId, compact = false, onNavigate }: SidebarNavProps) {
  const { pathname } = useLocation();

  return (
    <nav className={cx(styles.nav, compact && styles.compact)} aria-label="Primary">
      {NAV_GROUPS.map((group) => (
        <div key={group.id} className={styles.group}>
          <p className={styles.groupLabel} id={`nav-group-${group.id}`}>
            {group.label}
          </p>
          <ul className={styles.list} aria-labelledby={`nav-group-${group.id}`}>
            {group.items.map((item) => {
              const active = isNavItemActive(item, pathname);
              const href = navItemHref(item, activeVehicleId);

              const link = (
                <Link
                  to={href}
                  className={cx(styles.link, active && styles.active)}
                  aria-current={active ? "page" : undefined}
                  aria-label={item.label}
                  onClick={onNavigate}
                >
                  <span className={styles.icon}>
                    <Icon name={item.icon} size={18} />
                  </span>
                  <span className={styles.label}>{item.label}</span>
                  {active && <span className={styles.marker} aria-hidden="true" />}
                </Link>
              );

              return (
                <li key={item.id} className={styles.item}>
                  {compact ? (
                    <Tooltip label={item.label} placement="right" className={styles.tooltip}>
                      {link}
                    </Tooltip>
                  ) : (
                    link
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
