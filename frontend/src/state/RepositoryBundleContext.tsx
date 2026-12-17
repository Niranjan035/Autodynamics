import { createContext, useContext, type ReactNode } from "react";

import { repositoryBundle as defaultBundle } from "../services/repositories/repositoryBundle";
import type { RepositoryBundle } from "../services/repositories/types";

const RepositoryBundleContext = createContext<RepositoryBundle>(defaultBundle);

export function RepositoryBundleProvider({
  bundle = defaultBundle,
  children,
}: {
  bundle?: RepositoryBundle;
  children: ReactNode;
}) {
  return (
    <RepositoryBundleContext.Provider value={bundle}>
      {children}
    </RepositoryBundleContext.Provider>
  );
}

export function useRepositories(): RepositoryBundle {
  return useContext(RepositoryBundleContext);
}
