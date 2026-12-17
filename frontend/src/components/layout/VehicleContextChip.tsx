import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { isModuleKey } from "../../content/modules";
import { useEscapeKey, useOutsidePointerDown } from "../../hooks/useOverlay";
import { cx } from "../../lib/cx";
import { useWorkspace } from "../../state/WorkspaceContext";
import { Icon } from "../ui/Icon";
import { Spinner } from "../ui/Spinner";
import styles from "./VehicleContextChip.module.css";

const MODULE_PATH = /^\/vehicles\/([^/]+)\/([^/]+)$/;

/**
 * Active-vehicle selector. On a module route the URL stays authoritative: the
 * selector promotes the chosen vehicle to the workspace default and moves the
 * route to the same module for that vehicle, so the URL never disagrees with
 * the context chip. On every other route the path is left untouched.
 */
export function VehicleContextChip() {
  const { summary, status, setActiveVehicle } = useWorkspace();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const active = summary.activeVehicle;

  const close = () => {
    setOpen(false);
    setError(null);
  };

  const closeAndRestoreFocus = () => {
    close();
    buttonRef.current?.focus({ preventScroll: true });
  };

  useOutsidePointerDown(wrapRef, open, close);
  useEscapeKey(open, closeAndRestoreFocus);

  useEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    if (!menu) return;

    const target =
      menu.querySelector<HTMLElement>('[aria-checked="true"]') ??
      menu.querySelector<HTMLElement>('[role="menuitemradio"]') ??
      menu.querySelector<HTMLElement>('[role="menuitem"]');

    target?.focus({ preventScroll: true });
  }, [open]);

  const handleSelect = async (vehicleId: string) => {
    if (vehicleId === active?.id) {
      closeAndRestoreFocus();
      return;
    }

    setPendingId(vehicleId);
    setError(null);

    try {
      await setActiveVehicle(vehicleId);
      close();
      buttonRef.current?.focus({ preventScroll: true });

      const moduleMatch = MODULE_PATH.exec(pathname);
      const moduleKey = moduleMatch?.[2];
      if (moduleMatch?.[1] && moduleKey && isModuleKey(moduleKey)) {
        navigate(`/vehicles/${vehicleId}/${moduleKey}`);
      }
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "The active vehicle was not changed.");
    } finally {
      setPendingId(null);
    }
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>(
        '[role="menuitemradio"]:not([disabled]), [role="menuitem"]',
      ) ?? [],
    );

    if (items.length === 0) return;

    const index = items.indexOf(document.activeElement as HTMLElement);

    const focusAt = (nextIndex: number) => {
      event.preventDefault();
      items[(nextIndex + items.length) % items.length]?.focus();
    };

    if (event.key === "ArrowDown") focusAt(index + 1);
    else if (event.key === "ArrowUp") focusAt(index - 1);
    else if (event.key === "Home") focusAt(0);
    else if (event.key === "End") focusAt(items.length - 1);
  };

  const triggerLabel = active
    ? `Active vehicle: ${active.name}. Change active vehicle`
    : "No active vehicle. Choose a vehicle";

  return (
    <div
      ref={wrapRef}
      className={styles.wrap}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close();
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={cx(styles.trigger, open && styles.triggerOpen)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={triggerLabel}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={styles.icon} aria-hidden="true">
          <Icon name="garage" size={16} />
        </span>
        <span className={styles.text}>
          <span className={styles.caption}>Active vehicle</span>
          <span className={styles.name}>
            {status === "loading" ? "Reading…" : (active?.name ?? "None selected")}
          </span>
        </span>
        <span className={cx(styles.chevron, open && styles.chevronOpen)} aria-hidden="true">
          <Icon name="chevron-down" size={14} />
        </span>
      </button>

      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label="Active vehicle"
          className={styles.menu}
          onKeyDown={handleMenuKeyDown}
        >
          <p className={styles.menuLabel}>Workspace vehicles</p>

          {summary.vehicles.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>No vehicles yet</p>
              <p className={styles.emptyBody}>
                Create a vehicle to give every module a shared context.
              </p>
              <Link
                to="/garage/new"
                role="menuitem"
                className={styles.emptyLink}
                onClick={close}
              >
                Add a vehicle
              </Link>
            </div>
          ) : (
            <ul className={styles.options} role="none">
              {summary.vehicles.map((vehicle) => {
                const isActive = active?.id === vehicle.id;
                return (
                  <li key={vehicle.id} role="none">
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={isActive}
                      className={cx(styles.option, isActive && styles.optionActive)}
                      onClick={() => void handleSelect(vehicle.id)}
                      disabled={pendingId !== null}
                    >
                      <span className={styles.optionName}>{vehicle.name}</span>
                      <span className={styles.optionState} aria-hidden="true">
                        {pendingId === vehicle.id ? (
                          <Spinner size={12} />
                        ) : isActive ? (
                          <Icon name="check" size={16} />
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <div className={styles.separator} role="none" />
          <Link to="/garage" role="menuitem" className={styles.manage} onClick={close}>
            Manage vehicles
            <Icon name="arrow-up-right" size={14} />
          </Link>
        </div>
      )}
    </div>
  );
}
