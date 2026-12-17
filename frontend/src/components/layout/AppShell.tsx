import { Suspense, useEffect, useRef, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";

import { Spinner } from "../ui/Spinner";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { usePreferences } from "../../state/PreferencesContext";
import { useWorkspace } from "../../state/WorkspaceContext";
import { MobileDrawer } from "./MobileDrawer";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import styles from "./AppShell.module.css";

export function AppShell() {
  const { pathname } = useLocation();
  const { summary } = useWorkspace();
  const { preferences, setSidebarCollapsed } = usePreferences();

  const isMobile = useMediaQuery("(max-width: 959px)");
  const isNarrow = useMediaQuery("(max-width: 1279px)");
  const compact = isNarrow || preferences.sidebarCollapsed;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const lastPath = useRef(pathname);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    setDrawerOpen(false);
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className={styles.shell} data-compact={compact ? "true" : "false"}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      {!isMobile && (
        <Sidebar
          compact={compact}
          collapsedPreference={preferences.sidebarCollapsed}
          showCollapseToggle={!isNarrow}
          activeVehicleId={summary.activeVehicle?.id ?? null}
          vehicleCount={summary.vehicleCount}
          onToggleCollapsed={setSidebarCollapsed}
        />
      )}

      <div className={styles.main}>
        <Topbar onOpenNavigation={() => setDrawerOpen(true)} />

        <main id="main-content" ref={mainRef} className={styles.content} tabIndex={-1}>
          <div className={styles.container}>
            <Suspense fallback={<RouteFallback />}>
              <Outlet />
            </Suspense>
          </div>
        </main>

        <footer className={styles.footer}>
          <div className={styles.footerInner}>
            <span>MOTTRIX v{__APP_VERSION__}</span>
            <span>Local-first · no account</span>
          </div>
        </footer>
      </div>

      <MobileDrawer
        open={isMobile && drawerOpen}
        onClose={() => setDrawerOpen(false)}
        activeVehicleId={summary.activeVehicle?.id ?? null}
        vehicleCount={summary.vehicleCount}
      />
    </div>
  );
}

function RouteFallback() {
  return (
    <div className={styles.routeFallback} role="status">
      <Spinner label="Loading view" />
      <span>Loading view…</span>
    </div>
  );
}
