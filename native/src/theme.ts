export const dark = {
  bg: "#0c1210",
  surface: "#151e1a",
  raised: "#1d2923",
  fg: "#f3eee4",
  muted: "#8f9a90",
  primary: "#e2b441",
  primaryFg: "#1a1406",
  cheap: "#5fd09a",
  dear: "#e07a68",
  border: "#2a3831",
};

export const light = {
  bg: "#e6ddd0",
  surface: "#f2ebe0",
  raised: "#d9cfc0",
  fg: "#14110c",
  muted: "#4f4a41",
  primary: "#8a6208",
  primaryFg: "#fff8e8",
  cheap: "#146846",
  dear: "#b13222",
  border: "#b9ad9a",
};

export type Palette = typeof dark;

export function palette(theme: "dark" | "light"): Palette {
  return theme === "light" ? light : dark;
}
