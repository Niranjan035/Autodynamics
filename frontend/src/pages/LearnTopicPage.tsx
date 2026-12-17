import { useParams } from "react-router-dom";

import { EmptyState } from "../components/feedback/EmptyState";
import { ButtonLink } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { SIMULATION_MODULES } from "../content/modules";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { NotFoundPage } from "./NotFoundPage";
import styles from "./LearnTopicPage.module.css";

export function LearnTopicPage() {
  const { slug } = useParams<{ slug: string }>();
  const module = SIMULATION_MODULES.find((entry) => entry.key === slug);

  useDocumentTitle(module ? `${module.name} primer` : "Topic not found");

  if (!module) return <NotFoundPage />;

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="Reference · Learn"
        title={`${module.name} primer`}
        description={module.question}
        actions={
          <>
            <ButtonLink to="/learn" variant="secondary">
              Back to Learn
            </ButtonLink>
            <ButtonLink to="/simulations" variant="ghost">
              Browse modules
            </ButtonLink>
          </>
        }
        meta={
          <>
            <span>Planned · Phase {String(module.phase).padStart(2, "0")}</span>
            <span className={styles.separator} aria-hidden="true" />
            <span>Primer not yet written</span>
          </>
        }
      />

      <EmptyState
        icon="learn"
        title="This primer is not published yet"
        description={`The ${module.name} primer — its governing equations, symbols, assumptions, and worked example — ships with the module in Phase ${String(
          module.phase,
        ).padStart(2, "0")}. Until then the module brief is the authoritative description of scope.`}
        actions={
          <>
            <ButtonLink to="/learn" variant="secondary">
              Read the principles
            </ButtonLink>
            <ButtonLink to="/simulations" variant="ghost">
              See all module briefs
            </ButtonLink>
          </>
        }
      />
    </div>
  );
}
