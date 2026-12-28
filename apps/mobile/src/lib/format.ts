import type { Unit } from "./types";

const LB_PER_KG = 2.20462;

/** Turns a weight in kg into the number shown in the person's unit. */
export function toDisplayWeight(kg: number, unit: Unit): number {
  const value = unit === "kg" ? kg : kg * LB_PER_KG;
  return Math.round(value * 10) / 10;
}

/** Turns a number typed in the person's unit back into kg for saving. */
export function fromDisplayWeight(value: number, unit: Unit): number {
  const kg = unit === "kg" ? value : value / LB_PER_KG;
  return Math.round(kg * 100) / 100;
}

/** "62.5", "60", never "60.0". */
export function formatNumber(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** "12,450". Written by hand because Hermes has limited locale support. */
export function formatThousands(n: number): string {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function formatWeight(kg: number, unit: Unit): string {
  return `${formatNumber(toDisplayWeight(kg, unit))} ${unit}`;
}

export function formatVolume(kg: number, unit: Unit): string {
  return `${formatThousands(toDisplayWeight(kg, unit))} ${unit}`;
}

/** 75 → "1:15", 3725 → "1:02:05". */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** 3725 → "1h 2m", 300 → "5m". */
export function formatDuration(totalSeconds: number): string {
  const m = Math.round(totalSeconds / 60);
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/**
 * How long a set took: "45s", "20 min", "2 min 30s". Under two minutes it stays in
 * seconds, which is how people count a plank.
 */
export function formatSeconds(seconds: number): string {
  if (seconds < 120) return `${seconds}s`;
  const rest = seconds % 60;
  return `${Math.floor(seconds / 60)} min${rest ? ` ${rest}s` : ""}`;
}

/** 90 → "1:30", 0 → "Off". */
export function formatRest(seconds: number): string {
  return seconds === 0 ? "Off" : formatClock(seconds);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function monthName(month: number): string {
  return MONTHS[month] ?? "";
}

/** "Fri, 26 Dec". */
export function formatDate(iso: string): string {
  const d = new Date(iso);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** "Today", "Yesterday", or "Fri, 26 Dec". */
export function formatRelativeDay(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return formatDate(iso);
}
