import type { IconName } from "../components/ui/Icon";
import { SIMULATION_MODULES, type ModuleKey } from "../content/modules";

export type NavItem =
  | { id: string; label: string; icon: IconName; kind: "route"; to: string }
  | { id: string; label: string; icon: IconName; kind: "module"; moduleKey: ModuleKey };

export interface NavGroup {
  id: "main" | "engineering" | "workspace";
  label: string;
  items: readonly NavItem[];
}

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: "main",
    label: "Main",
    items: [
      { id: "overview", label: "Overview", icon: "cockpit", kind: "route", to: "/" },
      { id: "garage", label: "My vehicles", icon: "garage", kind: "route", to: "/garage" },
      {
        id: "simulations",
        label: "Simulations",
        icon: "simulations",
        kind: "route",
        to: "/simulations",
      },
    ],
  },
  {
    id: "engineering",
    label: "Engineering",
    items: SIMULATION_MODULES.map((module) => ({
      id: `module-${module.key}`,
      label: module.shortName,
      icon: module.icon,
      kind: "module" as const,
      moduleKey: module.key,
    })),
  },
  {
    id: "workspace",
    label: "Workspace",
    items: [
      { id: "runs", label: "Saved runs", icon: "runs", kind: "route", to: "/runs" },
      { id: "learn", label: "Learn", icon: "learn", kind: "route", to: "/learn" },
      { id: "settings", label: "Settings", icon: "settings", kind: "route", to: "/settings" },
    ],
  },
];

export function moduleHref(moduleKey: ModuleKey, vehicleId: string | null): string {
  return vehicleId ? `/vehicles/${vehicleId}/${moduleKey}` : `/garage?next=${moduleKey}`;
}

export function navItemHref(item: NavItem, vehicleId: string | null): string {
  return item.kind === "route" ? item.to : moduleHref(item.moduleKey, vehicleId);
}

export function isNavItemActive(item: NavItem, pathname: string): boolean {
  if (item.kind === "module") {
    return new RegExp(`^/vehicles/[^/]+/${item.moduleKey}$`).test(pathname);
  }

  switch (item.to) {
    case "/":
      return pathname === "/";
    case "/garage":
      return (
        pathname === "/garage" ||
        pathname === "/garage/new" ||
        /^\/vehicles\/[^/]+(\/edit)?$/.test(pathname)
      );
    case "/simulations":
      return pathname === "/simulations";
    case "/runs":
      return pathname === "/runs" || pathname.startsWith("/runs/");
    case "/learn":
      return pathname === "/learn" || pathname.startsWith("/learn/");
    case "/settings":
      return pathname === "/settings";
    default:
      return false;
  }
}
