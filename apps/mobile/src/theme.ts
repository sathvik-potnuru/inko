/** Inko's dark theme. Every colour in the app comes from here. */
export const colors = {
  /** Around the phone-width app on a wide screen (web). */
  frame: "#040406",
  bg: "#0B0C10",
  card: "#15171D",
  cardRaised: "#1E2129",
  border: "#262A33",
  text: "#F4F5F7",
  textMuted: "#8F96A3",
  textFaint: "#5A606B",
  accent: "#FF7A4D",
  accentSoft: "rgba(255, 122, 77, 0.13)",
  onAccent: "#2B1206",
  success: "#6FCF5B",
  successSoft: "rgba(111, 207, 91, 0.13)",
  danger: "#F0605D",
  dangerSoft: "rgba(240, 96, 93, 0.13)",
  warmup: "#E8B04B",
  drop: "#6FA8F5",
  scrim: "rgba(0, 0, 0, 0.6)",
} as const;

/** The app never grows wider than a large phone. Wider screens show it centred. */
export const MAX_WIDTH = 440;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;

export const font = {
  title: { fontSize: 28, fontWeight: "800" as const, color: colors.text, letterSpacing: -0.6 },
  heading: { fontSize: 17, fontWeight: "700" as const, color: colors.text, letterSpacing: -0.2 },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  small: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  tiny: { fontSize: 11, color: colors.textMuted, fontWeight: "600" as const, letterSpacing: 0.4 },
  number: { fontVariant: ["tabular-nums" as const] },
};

/** Colour for each muscle group in charts and tags. */
export const muscleColors: Record<string, string> = {
  chest: "#FF7A4D",
  back: "#6FA8F5",
  legs: "#7BC74D",
  shoulders: "#E8B04B",
  arms: "#C58AF0",
  core: "#4CC9C0",
};
