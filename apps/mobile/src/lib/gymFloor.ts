/**
 * The gym drawn on Train: where each piece stands and which equipment it is for.
 * The floor is seen from above at an angle. x runs to the lower right, y to the
 * lower left and z up (components/GymFloor.tsx draws it).
 */
import { equipmentOf, type Equipment } from "./equipment";
import { allExercises } from "./exercises";

export type StationId = "rack" | "dumbbells" | "cable" | "legs" | "bars" | "mat";

export interface Station {
  id: StationId;
  label: string;
  /** How it reads inside a sentence. */
  name: string;
  equipment: readonly Equipment[];
  /** Its corner on the floor nearest the back. */
  x: number;
  y: number;
  /** How tall it is, for the area to tap. */
  height: number;
}

export const FLOOR = { width: 252, depth: 188 };
export const PLACE = { width: 84, depth: 94 };
export const VIEW = { width: 400, height: 322 };

/** From back to front, so the nearer ones are drawn over the others. */
export const STATIONS: readonly Station[] = [
  { id: "bars", label: "Pull-up and dip bars", name: "bars", equipment: ["pull_up_bar", "dip_bars"], x: 0, y: 0, height: 78 },
  { id: "rack", label: "Barbells", name: "barbells", equipment: ["barbell", "ez_bar", "t_bar", "smith"], x: 84, y: 0, height: 66 },
  { id: "cable", label: "Cables", name: "cables", equipment: ["cable"], x: 168, y: 0, height: 72 },
  { id: "dumbbells", label: "Dumbbells", name: "dumbbells", equipment: ["dumbbell", "kettlebell"], x: 0, y: 94, height: 34 },
  { id: "legs", label: "Machines", name: "machines", equipment: ["leg_press", "leg_machine", "machine", "treadmill", "bike"], x: 84, y: 94, height: 46 },
  { id: "mat", label: "Mat and ball", name: "a mat", equipment: ["mat", "ball", "ab_wheel"], x: 168, y: 94, height: 12 },
];

const COS = Math.cos(Math.PI / 6);

/** A place in the gym as a point on the drawing. */
export function project(x: number, y: number, z = 0): [number, number] {
  return [VIEW.width / 2 + (x - y) * COS - ((FLOOR.width - FLOOR.depth) * COS) / 2, 86 + (x + y) / 2 - z];
}

/** The part of the drawing that a tap on this piece covers. */
export function tapArea({ x, y, height }: Station) {
  const [cx, cy] = project(x + PLACE.width / 2, y + PLACE.depth / 2);
  const width = 96;
  const top = cy - height - 8;
  return { left: cx - width / 2, top, width, height: cy + 34 - top };
}

export const stationById = (id: string | undefined) => STATIONS.find((s) => s.id === id) ?? null;

/** Where an exercise is done, or null for one the app doesn't know. */
export function stationOf(exerciseId: string): StationId | null {
  const kind = equipmentOf(exerciseId);
  return (kind && STATIONS.find((s) => s.equipment.includes(kind))?.id) ?? null;
}

/** The pieces these exercises use, in the order they're reached. */
export function stationsFor(exerciseIds: readonly string[]): StationId[] {
  return [...new Set(exerciseIds.map(stationOf).filter((s) => s !== null))];
}

export const exercisesAt = (id: StationId) => allExercises().filter((e) => stationOf(e.id) === id);

/** "barbells, dumbbells and cables" */
export function namesOf(ids: readonly StationId[]): string {
  const names = ids.map((id) => stationById(id)!.name);
  return names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
