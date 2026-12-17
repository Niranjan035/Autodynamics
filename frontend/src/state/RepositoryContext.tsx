import { createContext, useContext, type ReactNode } from "react";

import { localWorkspaceRepository } from "../services/repositories/localWorkspaceRepository";
import type { WorkspaceRepository } from "../services/repositories/types";

const RepositoryContext = createContext<WorkspaceRepository>(localWorkspaceRepository);

export function RepositoryProvider({
  repository,
  children,
}: {
  repository: WorkspaceRepository;
  children: ReactNode;
}) {
  return <RepositoryContext.Provider value={repository}>{children}</RepositoryContext.Provider>;
}

export function useRepository(): WorkspaceRepository {
  return useContext(RepositoryContext);
}
