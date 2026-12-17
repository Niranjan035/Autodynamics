import { Link } from "react-router-dom";

import { moduleHref } from "../../app/navigation";
import { cx } from "../../lib/cx";
import type { SimulationModule } from "../../content/modules";
import { Badge } from "../ui/Badge";
import { Icon } from "../ui/Icon";
import styles from "./ModuleCard.module.css";

interface ModuleCardProps {
  module: SimulationModule;
  vehicleId: string | null;
  className?: string;
}

export function ModuleCard({ module, vehicleId, className }: ModuleCardProps) {
  return (
    <Link
      to={moduleHref(module.key, vehicleId)}
      className={cx(styles.card, className)}
      aria-label={`${module.name} — open simulator`}
    >
      <span className={styles.top}>
        <span className={styles.index}>{module.index}</span>
        <span className={styles.name}>{module.name}</span>
        <Badge tone="success">Ready</Badge>
      </span>

      <span className={styles.question}>{module.question}</span>

      <span className={styles.facts}>
        <span className={styles.fact}>
          <span className={styles.factLabel}>Calculates</span>
          <span className={styles.factValue}>{module.calculates[0]}</span>
        </span>
        <span className={styles.fact}>
          <span className={styles.factLabel}>Takes</span>
          <span className={styles.factValue}>{module.inputSummary}</span>
        </span>
        <span className={styles.fact}>
          <span className={styles.factLabel}>Reveals</span>
          <span className={styles.factValue}>{module.reveals[0]}</span>
        </span>
      </span>

      <span className={styles.action}>
        <span>Run simulation</span>
        <span className={styles.arrow} aria-hidden="true">
          <Icon name="arrow-up-right" size={16} />
        </span>
      </span>
    </Link>
  );
}
