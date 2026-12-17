import { lazy } from "react";
import { Route, Routes } from "react-router-dom";

import { AppShell } from "../components/layout/AppShell";
import { DashboardPage } from "../pages/DashboardPage";
import { EditVehiclePage } from "../pages/EditVehiclePage";
import { GaragePage } from "../pages/GaragePage";
import { LearnPage } from "../pages/LearnPage";
import { LearnTopicPage } from "../pages/LearnTopicPage";
import { NewVehiclePage } from "../pages/NewVehiclePage";
import { NotFoundPage } from "../pages/NotFoundPage";
import { SavedRunsPage } from "../pages/SavedRunsPage";
import { SettingsPage } from "../pages/SettingsPage";
import { SimulationsPage } from "../pages/SimulationsPage";
import { VehicleDetailPage } from "../pages/VehicleDetailPage";

// The simulator and snapshot detail route pull in Recharts. Keep them out of
// the initial bundle so the cockpit and garage stay fast on first paint.
const SimulationWorkspacePage = lazy(() =>
  import("../pages/SimulationPage").then((module) => ({ default: module.SimulationWorkspacePage })),
);
const RunDetailPage = lazy(() =>
  import("../pages/RunDetailPage").then((module) => ({ default: module.RunDetailPage })),
);

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<DashboardPage />} />
        <Route path="garage" element={<GaragePage />} />
        <Route path="garage/new" element={<NewVehiclePage />} />
        <Route path="simulations" element={<SimulationsPage />} />
        <Route path="runs" element={<SavedRunsPage />} />
        <Route path="runs/:runId" element={<RunDetailPage />} />
        <Route path="learn" element={<LearnPage />} />
        <Route path="learn/:slug" element={<LearnTopicPage />} />
        <Route path="vehicles/:vehicleId" element={<VehicleDetailPage />} />
        <Route path="vehicles/:vehicleId/edit" element={<EditVehiclePage />} />
        <Route path="vehicles/:vehicleId/:moduleKey" element={<SimulationWorkspacePage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
