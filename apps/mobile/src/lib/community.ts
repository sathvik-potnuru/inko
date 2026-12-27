/**
 * Sample data for the Community feed. Following people and groups needs
 * sign-in and Supabase, which come later; until then the feed shows these
 * made-up people so the screen can be designed and tried. Replace
 * `communityFeed()` with a Supabase query when friends are built. The person's
 * own posts are real, and are kept on this phone (`posts` in the store).
 */
import type { MuscleGroup } from "@inko/shared";

/** `tint` picks a colour from the theme's muscle colours, so it suits light and dark. */
export type Person = { id: string; name: string; tint: MuscleGroup };
export type Group = { id: string; name: string; members: number; tint: MuscleGroup };
export type FeedExercise = { exerciseId: string; sets: number; best: string };
export type FeedPost = {
  id: string;
  person: Person;
  /** Set when the post shows up because of a group rather than following. */
  group: Group | null;
  at: string;
  title: string;
  minutes: number;
  volumeKg: number;
  sets: number;
  prs: number;
  exercises: FeedExercise[];
  likes: number;
  comments: number;
  note?: string;
};

const PEOPLE: Person[] = [
  { id: "p1", name: "Aarav Mehta", tint: "back" },
  { id: "p2", name: "Priya Nair", tint: "arms" },
  { id: "p3", name: "Rohan Gupta", tint: "core" },
  { id: "p4", name: "Meera Iyer", tint: "shoulders" },
  { id: "p5", name: "Kabir Singh", tint: "legs" },
];

export const GROUPS: Group[] = [
  { id: "g1", name: "6 AM Crew", members: 12, tint: "chest" },
  { id: "g2", name: "Office Lifters", members: 8, tint: "back" },
  { id: "g3", name: "Leg Day Never Skip", members: 23, tint: "legs" },
];

const hoursAgo = (now: number, h: number) => new Date(now - h * 3_600_000).toISOString();

export function communityFeed(now = Date.now()): FeedPost[] {
  const [aarav, priya, rohan, meera, kabir] = PEOPLE as [Person, Person, Person, Person, Person];
  const [crew, office, legs] = GROUPS as [Group, Group, Group];
  return [
    {
      id: "f1",
      person: priya,
      group: null,
      at: hoursAgo(now, 1.5),
      title: "Push 1",
      minutes: 58,
      volumeKg: 6240,
      sets: 16,
      prs: 2,
      note: "Bench finally moved! 🔥",
      exercises: [
        { exerciseId: "flat_barbell_bench", sets: 4, best: "50 kg × 6" },
        { exerciseId: "overhead_press", sets: 3, best: "30 kg × 8" },
        { exerciseId: "lateral_raise", sets: 3, best: "7.5 kg × 12" },
      ],
      likes: 14,
      comments: 3,
    },
    {
      id: "f2",
      person: aarav,
      group: crew,
      at: hoursAgo(now, 4),
      title: "Legs",
      minutes: 72,
      volumeKg: 11850,
      sets: 18,
      prs: 1,
      exercises: [
        { exerciseId: "back_squat", sets: 4, best: "100 kg × 5" },
        { exerciseId: "romanian_deadlift", sets: 3, best: "80 kg × 8" },
        { exerciseId: "leg_press", sets: 4, best: "180 kg × 10" },
      ],
      likes: 9,
      comments: 1,
    },
    {
      id: "f3",
      person: rohan,
      group: office,
      at: hoursAgo(now, 9),
      title: "Pull 1",
      minutes: 51,
      volumeKg: 7420,
      sets: 15,
      prs: 0,
      exercises: [
        { exerciseId: "deadlift", sets: 3, best: "140 kg × 3" },
        { exerciseId: "lat_pulldown", sets: 4, best: "60 kg × 10" },
        { exerciseId: "barbell_curl", sets: 3, best: "25 kg × 10" },
      ],
      likes: 6,
      comments: 0,
    },
    {
      id: "f4",
      person: meera,
      group: null,
      at: hoursAgo(now, 22),
      title: "Upper body",
      minutes: 45,
      volumeKg: 4310,
      sets: 14,
      prs: 3,
      note: "Short one before work.",
      exercises: [
        { exerciseId: "incline_dumbbell_press", sets: 3, best: "16 kg × 10" },
        { exerciseId: "barbell_row", sets: 3, best: "40 kg × 10" },
        { exerciseId: "triceps_pushdown", sets: 3, best: "20 kg × 12" },
      ],
      likes: 21,
      comments: 5,
    },
    {
      id: "f5",
      person: kabir,
      group: legs,
      at: hoursAgo(now, 30),
      title: "Leg day",
      minutes: 66,
      volumeKg: 13200,
      sets: 17,
      prs: 1,
      exercises: [
        { exerciseId: "back_squat", sets: 5, best: "120 kg × 5" },
        { exerciseId: "leg_curl", sets: 3, best: "45 kg × 12" },
        { exerciseId: "calf_raise", sets: 4, best: "80 kg × 15" },
      ],
      likes: 17,
      comments: 2,
    },
  ];
}

export function initials(name: string): string {
  return name
    .split(" ")
    .map((w) => w.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function timeAgo(iso: string, now = Date.now()): string {
  const min = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "Yesterday" : `${d}d ago`;
}
