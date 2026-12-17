import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { REFERENCE_COMPACT } from "../engine";
import { WORKSPACE_STORAGE_KEY } from "../services/repositories/localWorkspaceRepository";
import { renderRoute, seedWorkspace } from "./utils";

const referenceVehicle = {
  ...REFERENCE_COMPACT,
  id: "v1",
  name: "Reference Sports Coupe",
  version: 3,
  createdAt: "2026-04-01T10:00:00.000Z",
  updatedAt: "2026-04-20T10:00:00.000Z",
};

const hotHatch = {
  ...REFERENCE_COMPACT,
  id: "v2",
  name: "Hot Hatch",
  version: 1,
  createdAt: "2026-04-02T10:00:00.000Z",
  updatedAt: "2026-04-25T10:00:00.000Z",
};

const populatedDocument = seedWorkspace({
  vehicles: [referenceVehicle, hotHatch],
  activeVehicleId: "v1",
  runs: [{ id: "r1", module: "engine", createdAt: "2026-04-28T10:00:00.000Z" }],
});

describe("application shell", () => {
  it("renders the cockpit, workspace summary, navigation groups, and six module cards", async () => {
    renderRoute("/");

    expect(
      screen.getByRole("heading", { level: 1, name: "Welcome to MOTTRIX" }),
    ).toBeInTheDocument();

    const primary = screen.getByRole("navigation", { name: "Primary" });
    expect(within(primary).getByText("Main")).toBeInTheDocument();
    expect(within(primary).getByText("Engineering")).toBeInTheDocument();
    expect(within(primary).getByText("Workspace")).toBeInTheDocument();
    expect(within(primary).getByRole("link", { name: "Overview" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(primary).getByRole("link", { name: "Engine" })).toHaveAttribute(
      "href",
      "/garage?next=engine",
    );
    expect(within(primary).getByRole("link", { name: "Saved runs" })).toHaveAttribute(
      "href",
      "/runs",
    );

    expect(screen.getAllByRole("link", { name: /open simulator/i })).toHaveLength(6);
    expect(await screen.findByText("empty workspace")).toBeInTheDocument();
    expect(screen.getByText("No saved simulations yet")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /No active vehicle/ })).toBeInTheDocument();
  });

  it("surfaces a corrupt local document without inventing records", async () => {
    renderRoute("/", { document: "{not json" });

    expect(await screen.findByText("The stored workspace could not be parsed")).toBeInTheDocument();
    expect(screen.getByText("No saved simulations yet")).toBeInTheDocument();
  });

  it("uses the stored active vehicle for module links and the topbar context", async () => {
    renderRoute("/vehicles/v1/engine", { document: populatedDocument });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Engine performance" }, { timeout: 5000 }),
    ).toBeInTheDocument();

    const primary = screen.getByRole("navigation", { name: "Primary" });
    const engine = within(primary).getByRole("link", { name: "Engine" });
    expect(engine).toHaveAttribute("href", "/vehicles/v1/engine");
    expect(engine).toHaveAttribute("aria-current", "page");

    expect(
      screen.getByRole("button", { name: /Active vehicle: Reference Sports Coupe/ }),
    ).toBeInTheDocument();

    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(breadcrumb).toHaveTextContent("Garage");
    expect(breadcrumb).toHaveTextContent("Reference Sports Coupe");
    expect(breadcrumb).toHaveTextContent("Engine performance");

    expect(await screen.findByText("No result computed yet")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Validate and run" })).toBeInTheDocument();
    expect(await screen.findByLabelText("Curve samples (points)")).toHaveValue(41);
    expect(
      await screen.findByRole("region", { name: "What this module computes" }),
    ).toBeInTheDocument();
  });

  it("reports a missing vehicle instead of creating one from the URL", async () => {
    renderRoute("/vehicles/missing/engine", { document: populatedDocument });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Vehicle not found" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/No vehicle with the identifier missing exists/)).toBeInTheDocument();
  });

  it("moves a module route to the same module when the active vehicle changes", async () => {
    const user = userEvent.setup();
    renderRoute("/vehicles/v1/engine", { document: populatedDocument });

    await user.click(
      await screen.findByRole("button", { name: /Active vehicle: Reference Sports Coupe/ }),
    );

    const menu = screen.getByRole("menu", { name: "Active vehicle" });
    await user.click(within(menu).getByRole("menuitemradio", { name: /Hot Hatch/ }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Active vehicle: Hot Hatch/ }),
      ).toBeInTheDocument(),
    );

    await waitFor(() => {
      const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
      expect(breadcrumb).toHaveTextContent("Hot Hatch");
      expect(breadcrumb).toHaveTextContent("Engine performance");
    });

    const primary = screen.getByRole("navigation", { name: "Primary" });
    await waitFor(() =>
      expect(within(primary).getByRole("link", { name: "Engine" })).toHaveAttribute(
        "href",
        "/vehicles/v2/engine",
      ),
    );
  });

  it("shows a published topic placeholder and rejects an unknown topic", async () => {
    renderRoute("/learn/gearbox");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Gearbox analysis primer" }),
    ).toBeInTheDocument();
    expect(screen.getByText("This primer is not published yet")).toBeInTheDocument();

    cleanup();

    renderRoute("/learn/not-a-topic");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Page not found" }),
    ).toBeInTheDocument();
  });

  it("shows the garage empty state and explains a module deep link", async () => {
    renderRoute("/garage?next=engine");

    expect(await screen.findByText("No vehicles in your workspace")).toBeInTheDocument();
    expect(
      screen.getByText("Select or create a vehicle to open Engine performance"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create a vehicle" })).toHaveAttribute(
      "href",
      "/garage/new",
    );
  });
});

describe("garage interactions", () => {
  it("completes a module deep link after a vehicle is activated", async () => {
    const user = userEvent.setup();
    renderRoute("/garage?next=engine", { document: populatedDocument });

    expect(
      await screen.findByText("Select or create a vehicle to open Engine performance"),
    ).toBeInTheDocument();

    const hotHatchCard = (await screen.findByText("Hot Hatch")).closest("li");
    expect(hotHatchCard).not.toBeNull();
    await user.click(within(hotHatchCard as HTMLElement).getByRole("button", { name: "Set active" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Engine performance" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent("Hot Hatch");
  });

  it("filters vehicles and changes the active vehicle", async () => {
    const user = userEvent.setup();
    renderRoute("/garage", { document: populatedDocument });

    expect(await screen.findByText("Hot Hatch")).toBeInTheDocument();

    const search = screen.getByLabelText("Search vehicles");
    await user.type(search, "Hot Hatch");

    await waitFor(() => {
      const inventoryAfterFilter = screen.getByRole("region", { name: "Vehicle records" });
      expect(within(inventoryAfterFilter).queryByText("Reference Sports Coupe")).not.toBeInTheDocument();
      expect(within(inventoryAfterFilter).getByText("Hot Hatch")).toBeInTheDocument();
    });

    await user.clear(search);
    await waitFor(() => {
      const inventoryAfterClear = screen.getByRole("region", { name: "Vehicle records" });
      expect(within(inventoryAfterClear).getByText("Reference Sports Coupe")).toBeInTheDocument();
      expect(within(inventoryAfterClear).getByText("Hot Hatch")).toBeInTheDocument();
    });

    const hotHatchCard = screen.getByText("Hot Hatch").closest("li");
    expect(hotHatchCard).not.toBeNull();
    await user.click(within(hotHatchCard as HTMLElement).getByRole("button", { name: "Set active" }));

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Active vehicle: Hot Hatch/ }),
      ).toBeInTheDocument(),
    );
  });
});

describe("settings", () => {
  it("persists the unit system through the repository", async () => {
    const user = userEvent.setup();
    const { storage } = renderRoute("/settings", { document: seedWorkspace() });

    const unitSelect = await screen.findByLabelText("Unit system");
    await waitFor(() => expect(unitSelect).not.toBeDisabled());

    await user.selectOptions(unitSelect, "imperial");

    await waitFor(() => {
      const stored = JSON.parse(storage.read(WORKSPACE_STORAGE_KEY) ?? "{}") as {
        preferences?: { unitSystem?: string };
      };
      expect(stored.preferences?.unitSystem).toBe("imperial");
    });

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(/Saved/));
  });

  it("requires confirmation before clearing local data", async () => {
    const user = userEvent.setup();
    const { storage } = renderRoute("/settings", { document: populatedDocument });

    await user.click(await screen.findByRole("button", { name: "Clear local data" }));

    const dialog = await screen.findByRole("alertdialog", { name: "Clear the local workspace?" });
    expect(dialog).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Keep my data" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(storage.read(WORKSPACE_STORAGE_KEY)).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Clear local data" }));
    await user.click(screen.getByRole("button", { name: "Clear everything" }));

    await waitFor(() => expect(storage.read(WORKSPACE_STORAGE_KEY)).toBeNull());
    expect(await screen.findByText("Local workspace cleared")).toBeInTheDocument();
  });

  it("renders a not-found page for an unregistered route", async () => {
    renderRoute("/compare");

    expect(await screen.findByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
  });
});
