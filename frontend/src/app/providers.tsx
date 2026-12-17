import type { ReactNode } from "react";

import { PreferencesProvider } from "../state/PreferencesContext";
import { RepositoryBundleProvider } from "../state/RepositoryBundleContext";
import { RepositoryProvider } from "../state/RepositoryContext";
import { ThemeProvider } from "../state/ThemeProvider";
import { WorkspaceProvider } from "../state/WorkspaceContext";
import { repositoryBundle } from "../services/repositories/repositoryBundle";
import type { RepositoryBundle, WorkspaceRepository } from "../services/repositories/types";

export function AppProviders({
  children,
  repository,
  bundle,
}: {
  children: ReactNode;
  repository?: WorkspaceRepository;
  bundle?: RepositoryBundle;
}) {
  const repositories = bundle ?? (repository ? { ...repositoryBundle, workspace: repository } : repositoryBundle);

  return (
    <RepositoryBundleProvider bundle={repositories}>
      <RepositoryProvider repository={repositories.workspace}>
        <ThemeProvider>
          <PreferencesProvider>
            <WorkspaceProvider>{children}</WorkspaceProvider>
          </PreferencesProvider>
        </ThemeProvider>
      </RepositoryProvider>
    </RepositoryBundleProvider>
  );
}
