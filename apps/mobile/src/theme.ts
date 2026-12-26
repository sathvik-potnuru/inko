/** Colours and type from the team's screen design: cream paper, navy ink. */
export const colors = {
  paper: "#FBF5E6",
  card: "#FFFFFF",
  ink: "#1B2850",
  muted: "#5F6785",
  line: "#DDD5BF",
  yellow: "#F9C940",
  yellowSoft: "#FDEFC0",
  red: "#D63031",
  green: "#1F7A4D",
  greenSoft: "#DDF0E2",
} as const;

export const fonts = { regular: "Baloo2_500Medium", bold: "Baloo2_700Bold" } as const;

/** Keeps the phone layout readable on a wide browser window. */
export const MAX_WIDTH = 520;
