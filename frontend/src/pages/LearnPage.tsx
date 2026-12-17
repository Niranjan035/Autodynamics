import { Link } from "react-router-dom";

import { moduleHref } from "../app/navigation";
import { Notice } from "../components/feedback/Notice";
import { Badge } from "../components/ui/Badge";
import { ButtonLink } from "../components/ui/Button";
import { Icon } from "../components/ui/Icon";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { SectionHeader } from "../components/ui/SectionHeader";
import { SIMULATION_MODULES } from "../content/modules";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useWorkspace } from "../state/WorkspaceContext";
import styles from "./LearnPage.module.css";

const PRINCIPLES = [
  {
    title: "SI internally, units at the boundary",
    body: "Every calculation runs in metres, kilograms, newtons, and seconds. Imperial input is converted once, on the way in; displayed results are converted once, on the way out.",
  },
  {
    title: "Derived curves are labelled",
    body: "When only nameplate peaks exist, the curve is marked as derived. MOTTRIX never presents an interpolated shape as manufacturer data.",
  },
  {
    title: "Assumptions travel with results",
    body: "Drag coefficient, rolling resistance, grip, and efficiency are inputs, not hidden constants. A saved run keeps the values that produced it.",
  },
  {
    title: "No result without a vehicle",
    body: "Modules resolve their context from the route. A missing vehicle is an explicit not-found state, never a silent fallback to a different car.",
  },
];

export function LearnPage() {
  useDocumentTitle("Learn");
  const { summary } = useWorkspace();

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Reference · Learn"
        title="Learn"
        description="Plain-language primers on how MOTTRIX models a vehicle, and what each module is allowed to claim. Written to be read before the charts arrive."
        actions={
          <ButtonLink to="/simulations" variant="secondary">
            Browse modules
          </ButtonLink>
        }
      />

      <div className={styles.reading}>
        <h2 className={styles.heading}>The model is the product</h2>
        <p className={styles.paragraph}>
          A performance number on its own is trivia. MOTTRIX is built around the chain that produces
          it: the engine curve feeds the gearbox, the gearbox feeds wheel force, and wheel force
          meets mass, drag, rolling resistance, grip, and gradient. Change one assumption and the
          whole result should move for a reason you can name.
        </p>
        <p className={styles.paragraph}>
          This reference section grows with the engine. Each module publishes its equations, symbols,
          assumptions, and limitations alongside its simulator, so a result can always be traced
          back to the model that produced it.
        </p>
      </div>

      <section className={styles.section} aria-labelledby="principles-heading">
        <SectionHeader
          id="principles-heading"
          index="01"
          title="Principles that do not change"
          description="These constraints are architectural, not stylistic."
        />
        <ul className={styles.principles}>
          {PRINCIPLES.map((principle) => (
            <li key={principle.title} className={styles.principle}>
              <h3 className={styles.principleTitle}>{principle.title}</h3>
              <p className={styles.principleBody}>{principle.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="primers-heading">
        <SectionHeader
          id="primers-heading"
          index="02"
          title="Module primers"
          description="Each module owns a primer. Until it ships, the module brief is the authoritative description of scope."
        />
        <ul className={styles.primers}>
          {SIMULATION_MODULES.map((module) => (
            <li key={module.key}>
              <Link
                to={moduleHref(module.key, summary.activeVehicle?.id ?? null)}
                className={styles.primer}
              >
                <span className={styles.primerIndex}>{module.index}</span>
                <span className={styles.primerCopy}>
                  <span className={styles.primerTitle}>{module.name}</span>
                  <span className={styles.primerQuestion}>{module.question}</span>
                </span>
                <span className={styles.primerMeta}>
                  <Badge tone="neutral">Primer · Phase {String(module.phase).padStart(2, "0")}</Badge>
                  <span className={styles.primerArrow} aria-hidden="true">
                    <Icon name="arrow-up-right" size={16} />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Notice tone="info" title="Content is deliberately thin in Phase 02">
        The reading layout, navigation, and module contracts are finished. Equations and worked
        examples are written with each engine module, starting with Engine and Gearbox in Phase 05.
      </Notice>

      <Panel eyebrow="Scope" title="What Learn will contain">
        <ul className={styles.scopeList}>
          <li>A plain-language explanation of the question each module answers.</li>
          <li>The governing equation with every symbol defined.</li>
          <li>Assumptions, valid ranges, and known limitations.</li>
          <li>A worked example tied to a reference vehicle.</li>
          <li>A link back to the module that uses the model.</li>
        </ul>
      </Panel>
    </div>
  );
}
