import { defineConfig } from "vitest/config";

// Kept apart from the normal tests, because evals call Sarvam and use credits.
// "verbose" keeps the score visible on a pass, which some reporters hide.
export default defineConfig({
  test: { include: ["evals/**/*.eval.ts"], reporters: ["verbose"] },
});
