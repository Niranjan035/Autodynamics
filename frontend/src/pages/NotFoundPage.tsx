import { ButtonLink } from "../components/ui/Button";
import { EmptyState } from "../components/feedback/EmptyState";
import { PageHeader } from "../components/ui/PageHeader";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import styles from "./NotFoundPage.module.css";

export function NotFoundPage() {
  useDocumentTitle("Page not found");

  return (
    <div className={styles.page}>
      <PageHeader
        eyebrow="404 · Route"
        title="Page not found"
        description="This address does not match a registered MOTTRIX route. Planned modules and topics are never faked into existence."
        actions={
          <>
            <ButtonLink to="/" variant="primary">
              Back to cockpit
            </ButtonLink>
            <ButtonLink to="/garage" variant="secondary">
              Open garage
            </ButtonLink>
          </>
        }
      />

      <div className={styles.body}>
        <EmptyState
          plain
          icon="help"
          title="Nothing is stored at this address"
          description="Check the link, or start from the Cockpit. Module routes only resolve for a stored vehicle, and reference topics arrive with the module that owns them."
          actions={
            <ButtonLink to="/simulations" variant="ghost">
              Browse module briefs
            </ButtonLink>
          }
        />
        <div className={styles.code} aria-hidden="true">
          404
        </div>
      </div>
    </div>
  );
}
