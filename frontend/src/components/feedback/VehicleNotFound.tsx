import { ButtonLink } from "../ui/Button";
import { EmptyState } from "./EmptyState";
import { PageHeader } from "../ui/PageHeader";

export function VehicleNotFound({ vehicleId }: { vehicleId: string }) {
  return (
    <div>
      <PageHeader
        eyebrow="Garage"
        title="Vehicle not found"
        description="This link points at a vehicle that is not stored in this browser. MOTTRIX does not create a substitute from the URL."
        actions={
          <>
            <ButtonLink to="/garage" variant="primary">
              Open garage
            </ButtonLink>
            <ButtonLink to="/" variant="secondary">
              Back to cockpit
            </ButtonLink>
          </>
        }
      />

      <EmptyState
        icon="garage"
        title="No matching vehicle record"
        description={`No vehicle with the identifier ${vehicleId} exists in the local workspace. It may have been deleted, or the link may belong to another browser.`}
      />
    </div>
  );
}
