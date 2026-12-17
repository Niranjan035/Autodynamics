import { Link, useLocation } from "react-router-dom";

import { buildBreadcrumbs } from "../../app/breadcrumbs";
import { usePreferences } from "../../state/PreferencesContext";
import { useWorkspace } from "../../state/WorkspaceContext";
import { Breadcrumb } from "../ui/Breadcrumb";
import { IconButton } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { Tooltip } from "../ui/Tooltip";
import { VehicleContextChip } from "./VehicleContextChip";
import styles from "./Topbar.module.css";

export function Topbar({ onOpenNavigation }: { onOpenNavigation: () => void }) {
  const { pathname } = useLocation();
  const { summary } = useWorkspace();
  const { preferences } = usePreferences();

  const breadcrumbs = buildBreadcrumbs(pathname, summary.vehicles);
  const unitName = preferences.unitSystem === "metric" ? "Metric (SI)" : "Imperial";

  return (
    <header className={styles.topbar}>
      <div className={styles.left}>
        <IconButton
          className={styles.menuButton}
          label="Open navigation"
          onClick={onOpenNavigation}
        >
          <Icon name="menu" size={20} />
        </IconButton>

        {breadcrumbs.length > 0 ? (
          <Breadcrumb items={breadcrumbs} className={styles.breadcrumb} />
        ) : (
          <span className={styles.home}>Cockpit</span>
        )}
      </div>

      <div className={styles.right}>
        <Tooltip label={`Units: ${unitName}. Open settings`}>
          <Link
            to="/settings"
            className={styles.units}
            aria-label={`Unit system: ${unitName}. Open settings`}
          >
            <span className={styles.unitsFull}>
              {preferences.unitSystem === "metric" ? "Metric" : "Imperial"}
            </span>
            <span className={styles.unitsShort} aria-hidden="true">
              {preferences.unitSystem === "metric" ? "SI" : "IMP"}
            </span>
          </Link>
        </Tooltip>

        <VehicleContextChip />
      </div>
    </header>
  );
}
