import { Notice } from "../components/feedback/Notice";
import { ModuleCard } from "../components/modules/ModuleCard";
import { ButtonLink } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { SectionHeader } from "../components/ui/SectionHeader";
import { SIMULATION_MODULES } from "../content/modules";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useWorkspace } from "../state/WorkspaceContext";
import styles from "./SimulationsPage.module.css";

const LIFECYCLE = [
  {
    title: "Context",
    body: "The vehicle comes from the route. A module never silently borrows a different car.",
  },
  {
    title: "Parameters",
    body: "Inputs are grouped and validated before the engine runs; invalid data suppresses results.",
  },
  {
    title: "Result",
    body: "Curves, events, and breakdowns appear beside the assumptions that produced them.",
  },
  {
    title: "Snapshot",
    body: "A saved run records inputs, results, units, timestamp, and engine version together.",
  },
];

export function SimulationsPage() {
  useDocumentTitle("Simulations");
  const { summary } = useWorkspace();

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Engineering · Simulate"
        title="Simulations"
        description="Six connected modules answer six different questions about the same vehicle. Start with the question, not the chart."
        actions={
          <ButtonLink to="/" variant="secondary">
            Back to cockpit
          </ButtonLink>
        }
        meta={
          <>
            <span>6 modules</span>
            <span className={styles.dot} aria-hidden="true" />
            <span>Local computation</span>
            <span className={styles.dot} aria-hidden="true" />
            <span>Results ship per phase</span>
          </>
        }
      />

      {!summary.activeVehicle && (
        <Notice
          tone="info"
          title="No active vehicle yet"
          action={
            <ButtonLink to="/garage" variant="secondary" size="sm">
              Open garage
            </ButtonLink>
          }
        >
          Module links currently lead to the garage so you can choose a vehicle. In Phase 03 the
          first vehicle will make every link resolve directly.
        </Notice>
      )}

      <Notice tone="info" title="Briefs are published; simulators are not">
        Each card below opens a real module brief with its inputs, calculation, and learning
        outcomes. No page in this phase computes or displays a performance number.
      </Notice>

      <section className={styles.section} aria-labelledby="module-list-heading">
        <SectionHeader
          id="module-list-heading"
          index="01"
          title="All six modules"
          description="Ordered by dependency: engine and gearbox produce the forces every later module consumes."
        />
        <div className={styles.grid}>
          {SIMULATION_MODULES.map((module) => (
            <ModuleCard
              key={module.key}
              module={module}
              vehicleId={summary.activeVehicle?.id ?? null}
            />
          ))}
        </div>
      </section>

      <Panel
        eyebrow="Anatomy"
        title="How a module page is built"
        description="The same structure at every phase, so results never appear without their context."
      >
        <ol className={styles.lifecycle}>
          {LIFECYCLE.map((item, index) => (
            <li key={item.title} className={styles.lifecycleItem}>
              <span className={styles.lifecycleIndex} aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className={styles.lifecycleTitle}>{item.title}</h3>
              <p className={styles.lifecycleBody}>{item.body}</p>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}
