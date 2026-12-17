import { createContext, useContext, useEffect, type ReactNode } from "react";

export type Theme = "dark";

interface ThemeContextValue {
  theme: Theme;
  /** Light is implemented as tokens but not exposed until Phase 11 verification. */
  lightAvailable: false;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.dataset.theme = "dark";
  }, []);

  return (
    <ThemeContext.Provider value={{ theme: "dark", lightAvailable: false }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider.");
  return value;
}
