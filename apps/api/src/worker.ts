/**
 * What Cloudflare runs. The counter is exported here and not in index.ts,
 * because it needs Cloudflare's own modules, and the tests run without them.
 */
export { default } from "./index";
export { DailyUse } from "./dailyUse";
