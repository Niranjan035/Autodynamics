import type { BreadcrumbItem } from "../components/ui/Breadcrumb";
import { MODULE_BY_KEY, isModuleKey } from "../content/modules";
import type { VehicleRef } from "../services/repositories/types";

const VEHICLE_MODULE = /^\/vehicles\/([^/]+)\/([^/]+)$/;
const VEHICLE_EDIT = /^\/vehicles\/([^/]+)\/edit$/;

function vehicleName(vehicles: readonly VehicleRef[], id: string): string {
  return vehicles.find((vehicle) => vehicle.id === id)?.name ?? "Unknown vehicle";
}

/** Mirrors docs/architecture/navigation-and-routes.md §7. */
export function buildBreadcrumbs(
  pathname: string,
  vehicles: readonly VehicleRef[],
): BreadcrumbItem[] {
  if (pathname === "/") return [];

  if (pathname === "/garage") return [{ label: "Garage" }];
  if (pathname === "/garage/new") {
    return [{ label: "Garage", to: "/garage" }, { label: "New vehicle" }];
  }
  if (pathname === "/simulations") return [{ label: "Simulations" }];
  if (pathname === "/runs") return [{ label: "Saved runs" }];
  if (pathname === "/learn") return [{ label: "Learn" }];
  if (pathname.startsWith("/learn/")) {
    return [{ label: "Learn", to: "/learn" }, { label: "Topic" }];
  }
  if (pathname === "/settings") return [{ label: "Settings" }];

  const editMatch = VEHICLE_EDIT.exec(pathname);
  if (editMatch?.[1]) {
    return [
      { label: "Garage", to: "/garage" },
      { label: vehicleName(vehicles, editMatch[1]) },
      { label: "Edit" },
    ];
  }

  const moduleMatch = VEHICLE_MODULE.exec(pathname);
  const moduleKey = moduleMatch?.[2];
  if (moduleMatch?.[1] && moduleKey && isModuleKey(moduleKey)) {
    return [
      { label: "Garage", to: "/garage" },
      { label: vehicleName(vehicles, moduleMatch[1]) },
      { label: MODULE_BY_KEY[moduleKey].name },
    ];
  }

  return [{ label: "Not found" }];
}
