import type { ReactNode, SVGProps } from "react";

export type IconName =
  | "cockpit"
  | "garage"
  | "simulations"
  | "engine"
  | "gearbox"
  | "acceleration"
  | "braking"
  | "fuel"
  | "road"
  | "runs"
  | "settings"
  | "learn"
  | "menu"
  | "close"
  | "chevron-down"
  | "arrow-up-right"
  | "check"
  | "plus"
  | "info"
  | "warning"
  | "error"
  | "help"
  | "panel-left"
  | "database";

interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name"> {
  name: IconName;
  size?: 14 | 16 | 18 | 20 | 24;
}

/**
 * Curated 24px grid icon set. 1.5px stroke, square caps, miter joins.
 * Icons are functional only; decorative use is prohibited by the design system.
 */
export function Icon({ name, size = 20, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}

const paths: Record<IconName, ReactNode> = {
  cockpit: (
    <>
      <path d="M4.2 15.5a8 8 0 1 1 15.6 0" />
      <path d="M12 15.5 15.8 10" />
      <circle cx="12" cy="15.6" r="1.4" />
    </>
  ),
  garage: (
    <>
      <path d="M3.5 16.5v-3l2-1 2.5-4h8l2.5 4 2 1v3" />
      <path d="M3 16.5h18" />
      <circle cx="7" cy="17.5" r="1.5" />
      <circle cx="17" cy="17.5" r="1.5" />
    </>
  ),
  simulations: <path d="M3 12h3.2l2.2-6 3.2 12 2.2-7 1.6 4H21" />,
  engine: (
    <>
      <rect x="8" y="3" width="8" height="6" />
      <path d="M12 9v3.5" />
      <path d="m12 12.5 2.6 4.5" />
      <circle cx="12" cy="19" r="1.8" />
      <path d="M5 6h3M16 6h3" />
    </>
  ),
  gearbox: (
    <>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="0.8" />
      <path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4" />
      <path d="m5.5 5.5 1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7" />
    </>
  ),
  acceleration: (
    <>
      <path d="M4 18.5 11 11l3.5 3.5L20 8" />
      <path d="M14.5 7.5H20V13" />
    </>
  ),
  braking: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M16.5 4.5h3v6h-3z" />
    </>
  ),
  fuel: (
    <>
      <path d="M12 3.5c3.2 3.6 5.5 6.5 5.5 9.3a5.5 5.5 0 0 1-11 0c0-2.8 2.3-5.7 5.5-9.3Z" />
      <path d="M9.5 14.5h5" />
    </>
  ),
  road: (
    <>
      <path d="M4 21 8.5 3M20 21 15.5 3" />
      <path d="M12 6v3M12 12v3M12 18v3" />
    </>
  ),
  runs: (
    <>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
      <path d="M3.5 4.5V10h5.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  settings: (
    <>
      <path d="M3.5 7.5h9M17 7.5h3.5M3.5 16.5h4M11.5 16.5h9" />
      <circle cx="15" cy="7.5" r="2" />
      <circle cx="9.5" cy="16.5" r="2" />
    </>
  ),
  learn: (
    <>
      <path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4Z" />
      <path d="M20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6Z" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  "chevron-down": <path d="m6 9 6 6 6-6" />,
  "arrow-up-right": <path d="M7 17 17 7M8 7h9v9" />,
  check: <path d="m4.5 12.5 4.5 4.5 10-10" />,
  plus: <path d="M12 4.5v15M4.5 12h15" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.7v.3" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3.5 21 20H3z" />
      <path d="M12 9v5M12 17.2v.3" />
    </>
  ),
  error: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.8 8.8 6.4 6.4M15.2 8.8l-6.4 6.4" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.7 9.2a2.4 2.4 0 1 1 3.5 2.2c-.9.5-1.2 1-1.2 2.1" />
      <path d="M12 17.2v.3" />
    </>
  ),
  "panel-left": (
    <>
      <rect x="3" y="4" width="18" height="16" rx="1" />
      <path d="M9 4v16" />
      <path d="m15 9.5-2 2.5 2 2.5" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6" rx="7.5" ry="3" />
      <path d="M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6" />
      <path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3" />
    </>
  ),
};
