/**
 * How each exercise is done, as a start and an end pose for a small figure
 * (components/ExerciseDemo.tsx). A general guide to the movement, not coaching.
 *
 * The drawing is 200 wide, with the floor at y = 138. Most are seen from the
 * side, facing right. Angles are in degrees. For arms and legs, 0 points down,
 * 90 forward and 180 up. `lean` is the body's tilt: 0 upright, 90 face down,
 * -90 on the back.
 */
export type Point = readonly [x: number, y: number];
type Line = readonly [x1: number, y1: number, x2: number, y2: number];

export const BODY = { torso: 42, upperArm: 22, forearm: 21, thigh: 29, shin: 29 } as const;

export interface SidePose {
  hip: Point;
  lean: number;
  /** Where the hand is: a place, or measured from the shoulder, or as arm angles. */
  hand?: Point;
  grip?: Point;
  arm?: Point;
  /** The other hand, when it does something else. */
  hand2?: Point;
  foot?: Point;
  leg?: Point;
  foot2?: Point;
  /** Where the toes stay when the heel lifts. */
  toe?: Point;
  /** Shoulders pulled up. */
  lift?: number;
}

export interface FrontPose {
  shoulderY: number;
  hipY: number;
  /** Measured from the middle. Mirrored, unless `together`. */
  hand: Point;
  foot: Point;
}

export type Load = "plate" | "dumbbell" | "bar" | "handle" | "ball";

interface Shared {
  load?: Load;
  /** Where the load is. The hands unless it says otherwise. */
  at?: "shoulder" | "hip" | "foot";
  /** Cables run from here to the hands. */
  cable?: Point;
  /** A bar on a pivot, from here to the hands. */
  lever?: Point;
  pads?: readonly Line[];
  posts?: readonly Line[];
}
export interface SideMove extends Shared {
  view: "side";
  from: SidePose;
  to: SidePose;
  /** Elbows point the other way. */
  elbowsBack?: boolean;
}
export interface FrontMove extends Shared {
  view: "front";
  from: FrontPose;
  to: FrontPose;
  /** Both hands hold one thing. */
  together?: boolean;
}
export type Move = SideMove | FrontMove;

const FOOT: Point = [98, 134];
const STAND = { hip: [98, 77], lean: 0, foot: FOOT } as const;
const LIE = { hip: [112, 88], lean: -90, foot: [142, 134] } as const;
const INCLINE = { hip: [108, 102], lean: -50, foot: [142, 134] } as const;
const SIT = { hip: [94, 98], lean: 0, foot: [122, 134] } as const;

const BENCH = { pads: [[54, 98, 126, 98]], posts: [[64, 101, 64, 138], [116, 101, 116, 138]] } as const;
const INCLINE_BENCH = { pads: [[64, 74, 100, 107], [100, 111, 124, 111]], posts: [[78, 92, 78, 138], [114, 114, 114, 138]] } as const;
const SEAT = { pads: [[82, 109, 110, 109], [82, 62, 82, 104]], posts: [[96, 112, 96, 138]] } as const;

const side = (from: SidePose, to: SidePose, rest: Omit<SideMove, "view" | "from" | "to"> = {}): Move => ({ view: "side", from, to, ...rest });
const front = (from: FrontPose, to: FrontPose, rest: Omit<FrontMove, "view" | "from" | "to"> = {}): Move => ({ view: "front", from, to, ...rest });

const flatPress = (load: Load) => side({ ...LIE, hand: [74, 47] }, { ...LIE, hand: [80, 77] }, { load, ...BENCH });
const inclinePress = (load: Load) => side({ ...INCLINE, hand: [80, 34] }, { ...INCLINE, hand: [92, 66] }, { load, ...INCLINE_BENCH });
const curl = (load: Load) => side({ ...STAND, arm: [2, 8] }, { ...STAND, arm: [10, 142] }, { load });
const BENT: SidePose = { hip: [82, 86], lean: 62, foot: FOOT };

export const MOVES: Readonly<Record<string, Move>> = {
  flat_barbell_bench: flatPress("plate"),
  incline_barbell_bench: inclinePress("plate"),
  flat_dumbbell_press: flatPress("dumbbell"),
  incline_dumbbell_press: inclinePress("dumbbell"),
  // Seen from above, on the bench.
  chest_fly: front(
    { shoulderY: 38, hipY: 80, hand: [53, 32], foot: [15, 136] },
    { shoulderY: 38, hipY: 80, hand: [9, 40], foot: [15, 136] },
    { load: "dumbbell", pads: [[89, 10, 89, 94], [96, 10, 96, 94], [104, 10, 104, 94], [111, 10, 111, 94]] },
  ),
  cable_crossover: front(
    { shoulderY: 35, hipY: 77, hand: [51, 22], foot: [14, 134] },
    { shoulderY: 35, hipY: 77, hand: [8, 74], foot: [14, 134] },
    { load: "handle", cable: [88, -16], posts: [[12, -18, 12, 138], [188, -18, 188, 138]] },
  ),
  push_up: side(
    { hip: [100.7, 110.3], lean: 67.5, hand: [142, 134], foot: [48, 132] },
    { hip: [104.6, 125], lean: 83, hand: [142, 134], foot: [48, 132] },
  ),
  pike_push_up: side(
    { hip: [96, 78], lean: 135, hand: [155, 134], foot: [78, 132] },
    { hip: [102, 84], lean: 132, hand: [155, 134], foot: [78, 132] },
  ),
  bench_dip: side(
    { hip: [96, 95], lean: 0, hand: [88, 95], foot: [139, 134] },
    { hip: [97, 116], lean: 0, hand: [88, 95], foot: [139, 134] },
    { elbowsBack: true, pads: [[52, 100, 86, 100]], posts: [[58, 103, 58, 138], [80, 103, 80, 138]] },
  ),
  inverted_row: side(
    { hip: [90.7, 123.7], lean: -80.8, hand: [52, 75], foot: [148, 133] },
    { hip: [95.6, 108.1], lean: -64.5, hand: [52, 75], foot: [148, 133] },
    { load: "bar", posts: [[52, 75, 52, 138]] },
  ),
  bodyweight_squat: side({ ...STAND, arm: [70, 80] }, { hip: [76, 106], lean: 38, foot: FOOT, arm: [88, 92] }),
  glute_bridge: side(
    { hip: [104, 131], lean: -90, hand: [104.5, 133], foot: [138, 134] },
    { hip: [101, 112], lean: -117, hand: [105.5, 133], foot: [138, 134] },
  ),
  wall_sit: side({ hip: [86, 84], lean: 0, foot: [115, 134], arm: [8, 16] }, { hip: [86, 105], lean: 0, foot: [115, 134], arm: [8, 16] }, { posts: [[75, 24, 75, 138]] }),
  mountain_climber: side(
    { hip: [100.7, 108], lean: 67.5, hand: [142, 134], foot: [48, 132], foot2: [114, 126] },
    { hip: [100.7, 108], lean: 67.5, hand: [142, 134], foot: [114, 126], foot2: [48, 132] },
  ),
  dip: side(
    { hip: [96, 82], lean: 6, hand: [101, 82], leg: [12, -95] },
    { hip: [94, 104], lean: 18, hand: [101, 82], leg: [12, -95] },
    { posts: [[70, 84, 132, 84], [128, 84, 128, 138], [76, 84, 76, 138]] },
  ),
  deadlift: side({ hip: [76, 98], lean: 56, hand: [108, 118], foot: FOOT }, { ...STAND, hand: [103, 77] }, { load: "plate" }),
  barbell_row: side({ ...BENT, hand: [118, 108] }, { ...BENT, hand: [100, 82] }, { load: "plate" }),
  dumbbell_row: side(
    { hip: [82, 84], lean: 72, hand: [120, 113], hand2: [140, 106], foot: FOOT },
    { hip: [82, 84], lean: 72, hand: [102, 84], hand2: [140, 106], foot: FOOT },
    { load: "dumbbell", pads: [[128, 111, 172, 111]], posts: [[136, 114, 136, 138], [164, 114, 164, 138]] },
  ),
  lat_pulldown: side(
    { ...SIT, lean: -4, hand: [104, 16] },
    { ...SIT, lean: -14, hand: [101, 52] },
    { load: "bar", cable: [104, -18], pads: [[80, 109, 110, 109], [108, 86, 122, 86]], posts: [[96, 112, 96, 138], [150, -18, 150, 138], [104, -18, 150, -18]] },
  ),
  pull_up: side(
    { hip: [98, 78], lean: 0, hand: [100, -6], leg: [4, -14] },
    { hip: [94, 52], lean: -4, hand: [100, -6], leg: [14, -30] },
    { load: "bar", posts: [[60, -6, 140, -6], [60, -6, 60, 138], [140, -6, 140, 138]] },
  ),
  chin_up: side(
    { hip: [98, 78], lean: 0, hand: [100, -6], leg: [4, -14] },
    { hip: [94, 52], lean: -4, hand: [100, -6], leg: [14, -30] },
    { load: "bar", posts: [[60, -6, 140, -6], [60, -6, 60, 138], [140, -6, 140, 138]] },
  ),
  seated_cable_row: side(
    { hip: [74, 108], lean: 22, hand: [130, 80], foot: [129, 116] },
    { hip: [74, 108], lean: -4, hand: [90, 88], foot: [129, 116] },
    { load: "handle", cable: [180, 86], pads: [[54, 119, 100, 119]], posts: [[64, 122, 64, 138], [92, 122, 92, 138], [138, 98, 138, 138], [180, 60, 180, 138]] },
  ),
  t_bar_row: side({ ...BENT, hand: [120, 106] }, { ...BENT, hand: [106, 84] }, { load: "plate", lever: [24, 134] }),
  back_squat: side({ ...STAND, lean: 4, grip: [5, 3] }, { hip: [74, 108], lean: 42, foot: FOOT, grip: [5, 3] }, { load: "plate", at: "shoulder" }),
  front_squat: side({ ...STAND, grip: [9, 0] }, { hip: [78, 110], lean: 24, foot: FOOT, grip: [9, 0] }, { load: "plate" }),
  leg_press: side(
    { hip: [76, 112], lean: -42, hand: [74, 108], foot: [100, 86] },
    { hip: [76, 112], lean: -42, hand: [74, 108], foot: [116, 71] },
    { load: "plate", at: "foot", pads: [[38, 82, 66, 116], [66, 121, 88, 121]], posts: [[92, 138, 172, 54], [60, 122, 60, 138], [40, 138, 120, 138]] },
  ),
  lunge: side(
    { hip: [98, 80], lean: 0, grip: [2, 42], foot: [122, 134], foot2: [74, 134] },
    { hip: [98, 104], lean: 2, grip: [2, 42], foot: [124, 134], foot2: [64, 130] },
    { load: "dumbbell" },
  ),
  romanian_deadlift: side({ ...STAND, hand: [103, 77] }, { hip: [76, 84], lean: 76, hand: [110, 114], foot: FOOT }, { load: "plate" }),
  leg_extension: side(
    { hip: [82, 92], lean: -8, hand: [84, 100], leg: [90, 0] },
    { hip: [82, 92], lean: -8, hand: [84, 100], leg: [90, 86] },
    { load: "handle", at: "foot", pads: [[70, 103, 108, 103], [64, 50, 70, 98]], posts: [[88, 106, 88, 138]] },
  ),
  leg_curl: side(
    { hip: [96, 88], lean: 90, hand: [146, 112], leg: [-90, -92] },
    { hip: [96, 88], lean: 90, hand: [146, 112], leg: [-90, -195] },
    { load: "handle", at: "foot", pads: [[74, 98, 150, 98]], posts: [[84, 101, 84, 138], [142, 101, 142, 138]] },
  ),
  calf_raise: side(
    { hip: [98, 74], lean: 0, grip: [9, 4], foot: [98, 131], toe: [110, 128] },
    { hip: [98, 60], lean: 0, grip: [9, 4], foot: [100, 117], toe: [110, 128] },
    { load: "plate", at: "shoulder", posts: [[106, 133, 122, 133]] },
  ),
  hip_thrust: side(
    { hip: [98.4, 112], lean: -60, hand: [97, 102], foot: [136, 134] },
    { hip: [104, 91], lean: -90, hand: [100, 82], foot: [136, 134] },
    { load: "plate", at: "hip", pads: [[36, 102, 68, 102]], posts: [[42, 105, 42, 138], [62, 105, 62, 138]] },
  ),
  overhead_press: side({ ...STAND, hand: [106, 31] }, { ...STAND, hand: [101, -6] }, { load: "plate" }),
  dumbbell_shoulder_press: side({ ...SIT, hand: [104, 48] }, { ...SIT, hand: [98, 15] }, { load: "dumbbell", ...SEAT }),
  lateral_raise: front(
    { shoulderY: 35, hipY: 77, hand: [20, 77], foot: [12, 134] },
    { shoulderY: 35, hipY: 77, hand: [57, 34], foot: [12, 134] },
    { load: "dumbbell" },
  ),
  front_raise: side({ ...STAND, arm: [3, 6] }, { ...STAND, arm: [92, 92] }, { load: "dumbbell" }),
  // Bent forward, seen from the front.
  rear_delt_fly: front(
    { shoulderY: 64, hipY: 80, hand: [9, 105], foot: [14, 134] },
    { shoulderY: 64, hipY: 80, hand: [56, 60], foot: [14, 134] },
    { load: "dumbbell" },
  ),
  face_pull: side({ ...STAND, hand: [139, 30] }, { ...STAND, hand: [111, 23] }, { load: "handle", cable: [184, 28], posts: [[184, -18, 184, 138]], elbowsBack: true }),
  shrug: side({ ...STAND, arm: [3, 4] }, { ...STAND, arm: [3, 4], lift: 8 }, { load: "dumbbell" }),
  barbell_curl: curl("plate"),
  dumbbell_curl: curl("dumbbell"),
  hammer_curl: curl("dumbbell"),
  preacher_curl: side(
    { hip: [74, 100], lean: 16, arm: [52, 56], foot: [100, 134] },
    { hip: [74, 100], lean: 16, arm: [52, 165], foot: [100, 134] },
    { load: "plate", pads: [[60, 111, 88, 111], [94, 70, 116, 87]], posts: [[74, 114, 74, 138], [108, 86, 108, 138]] },
  ),
  triceps_pushdown: side({ ...STAND, lean: 8, arm: [4, 118] }, { ...STAND, lean: 8, arm: [4, 12] }, { load: "bar", cable: [136, -18], posts: [[164, -18, 164, 138], [136, -18, 164, -18]] }),
  overhead_triceps_extension: side({ ...STAND, arm: [172, 322] }, { ...STAND, arm: [176, 180] }, { load: "dumbbell" }),
  skull_crusher: side({ ...LIE, arm: [180, 180] }, { ...LIE, arm: [188, 285] }, { load: "plate", ...BENCH }),
  plank: side(
    { hip: [103.8, 119.5], lean: 78.3, arm: [2, 90], foot: [48, 131] },
    { hip: [103.8, 117.5], lean: 78.3, arm: [2, 90], foot: [48, 131] },
  ),
  crunch: side(
    { hip: [98, 129], lean: -90, grip: [-9, -7], foot: [134, 134] },
    { hip: [98, 129], lean: -54, grip: [-5, -13], foot: [134, 134] },
  ),
  leg_raise: side({ hip: [98, 129], lean: -90, hand: [99, 131], leg: [90, 91] }, { hip: [98, 129], lean: -90, hand: [99, 131], leg: [172, 174] }),
  russian_twist: front(
    { shoulderY: 84, hipY: 126, hand: [-38, 116], foot: [22, 134] },
    { shoulderY: 84, hipY: 126, hand: [38, 116], foot: [22, 134] },
    { load: "ball", together: true },
  ),
};

/** What to look at in the movement, in a few words. */
export const CUES: Readonly<Record<string, string>> = {
  flat_barbell_bench: "Lower to your chest, then press up",
  incline_barbell_bench: "Lower to your upper chest, then press up",
  flat_dumbbell_press: "Lower beside your chest, then press up",
  incline_dumbbell_press: "Lower beside your upper chest, then press up",
  chest_fly: "Open wide with soft elbows, then close",
  cable_crossover: "Bring your hands down and together",
  push_up: "Keep your body straight, chest to the floor",
  pike_push_up: "Hips high, lower your head towards the floor",
  bench_dip: "Hands on the bench, lower until your elbows bend",
  inverted_row: "Body straight, pull your chest to the bar",
  chin_up: "Palms facing you, pull your chin over the bar",
  bodyweight_squat: "Sit back and down, then stand",
  glute_bridge: "Push through your heels and lift your hips",
  wall_sit: "Back on the wall, knees at a right angle, hold",
  mountain_climber: "Hold a push-up, bring your knees in one by one",
  dip: "Lower until your elbows bend, then push up",
  deadlift: "Flat back, push the floor away and stand",
  barbell_row: "Stay bent over, pull to your stomach",
  dumbbell_row: "One hand on the bench, pull to your hip",
  lat_pulldown: "Pull the bar to your upper chest",
  pull_up: "Hang, then pull your chin over the bar",
  seated_cable_row: "Sit tall, pull to your stomach",
  t_bar_row: "Stay bent over, pull to your chest",
  back_squat: "Sit down between your knees, then stand",
  front_squat: "Elbows high, sit down, then stand",
  leg_press: "Bend your knees, then push the plate away",
  lunge: "Drop your back knee, then push up",
  romanian_deadlift: "Push your hips back, soft knees",
  leg_extension: "Straighten your knees, lower slowly",
  leg_curl: "Bring your heels up, lower slowly",
  calf_raise: "Rise onto your toes, lower slowly",
  hip_thrust: "Back on the bench, lift your hips",
  overhead_press: "Press from your shoulders to overhead",
  dumbbell_shoulder_press: "Press from your shoulders to overhead",
  lateral_raise: "Lift out to shoulder height",
  front_raise: "Lift in front to shoulder height",
  rear_delt_fly: "Bend forward, lift out to the sides",
  face_pull: "Pull to your face, elbows high",
  shrug: "Lift your shoulders to your ears",
  barbell_curl: "Keep your elbows still, curl up",
  dumbbell_curl: "Keep your elbows still, curl up",
  hammer_curl: "Palms facing each other, curl up",
  preacher_curl: "Arms on the pad, curl up",
  triceps_pushdown: "Keep your elbows still, push down",
  overhead_triceps_extension: "Lower behind your head, then straighten",
  skull_crusher: "Lower towards your forehead, then straighten",
  plank: "Hold your body straight and breathe",
  crunch: "Lift your shoulders off the floor",
  leg_raise: "Lift straight legs, lower slowly",
  russian_twist: "Lean back, turn from side to side",
};

export interface Joints {
  shoulder: Point;
  elbow: Point;
  hand: Point;
  hip: Point;
  knee: Point;
  foot: Point;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mixPoint = (a: Point | undefined, b: Point | undefined, t: number): Point | undefined => a && b && [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** Two bones from a to b. If b is too far, it's moved to where the bones reach. `side` picks which way the joint bends. */
export function reach(a: Point, b: Point, first: number, second: number, side: 1 | -1): { joint: Point; end: Point } {
  const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01;
  const d = Math.min(Math.max(far, Math.abs(first - second) + 0.01), first + second - 0.01);
  const x = (b[0] - a[0]) / far;
  const y = (b[1] - a[1]) / far;
  const along = (first * first - second * second + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, first * first - along * along)) * side;
  return { joint: [a[0] + x * along - y * out, a[1] + y * along + x * out], end: [a[0] + x * d, a[1] + y * d] };
}

const swing = (from: Point, angle: number, length: number): Point => {
  const a = (angle * Math.PI) / 180;
  return [from[0] + Math.sin(a) * length, from[1] + Math.cos(a) * length];
};

/** The figure at t, from 0 (start) to 1 (end), seen from the side. */
export function sideJoints(move: SideMove, t: number): Joints & { hand2?: Point; elbow2?: Point; foot2?: Point; knee2?: Point; head: Point; toe?: Point } {
  const { from, to } = move;
  const hip = mixPoint(from.hip, to.hip, t)!;
  const lean = (mix(from.lean, to.lean, t) * Math.PI) / 180;
  const lift = mix(from.lift ?? 0, to.lift ?? 0, t);
  const up = (n: number): Point => [hip[0] + Math.sin(lean) * n, hip[1] - Math.cos(lean) * n];
  const shoulder = up(BODY.torso + lift);
  const bend = move.elbowsBack ? -1 : 1;

  const arm = mixPoint(from.arm, to.arm, t);
  const grip = mixPoint(from.grip, to.grip, t);
  const target = mixPoint(from.hand, to.hand, t) ?? (grip && ([shoulder[0] + grip[0], shoulder[1] + grip[1]] as const)) ?? shoulder;
  const byAngle = arm && swing(shoulder, arm[0], BODY.upperArm);
  const hands = byAngle ? { joint: byAngle, end: swing(byAngle, arm[1], BODY.forearm) } : reach(shoulder, target, BODY.upperArm, BODY.forearm, bend);

  const leg = mixPoint(from.leg, to.leg, t);
  const kneeAt = leg && swing(hip, leg[0], BODY.thigh);
  const legs = kneeAt ? { joint: kneeAt, end: swing(kneeAt, leg[1], BODY.shin) } : reach(hip, mixPoint(from.foot, to.foot, t) ?? hip, BODY.thigh, BODY.shin, -1);

  const hand2 = mixPoint(from.hand2, to.hand2, t);
  const other = hand2 && reach(shoulder, hand2, BODY.upperArm, BODY.forearm, bend);
  const foot2 = mixPoint(from.foot2, to.foot2, t);
  const back = foot2 && reach(hip, foot2, BODY.thigh, BODY.shin, -1);
  return {
    hip,
    shoulder,
    head: up(BODY.torso + 15),
    elbow: hands.joint,
    hand: hands.end,
    knee: legs.joint,
    foot: legs.end,
    elbow2: other?.joint,
    hand2: other?.end,
    knee2: back?.joint,
    foot2: back?.end,
    toe: mixPoint(from.toe, to.toe, t),
  };
}

/** One side of the figure from the front: `flip` is 1 for the right of the picture, -1 for the left. */
export function frontJoints(move: FrontMove, t: number, flip: 1 | -1): Joints {
  const { from, to } = move;
  const x = 100;
  const shoulder: Point = [x + 14 * flip, mix(from.shoulderY, to.shoulderY, t) + 2];
  const hip: Point = [x + 7 * flip, mix(from.hipY, to.hipY, t)];
  const hand = mixPoint(from.hand, to.hand, t)!;
  const foot = mixPoint(from.foot, to.foot, t)!;
  const target: Point = move.together ? [x + hand[0], hand[1]] : [x + hand[0] * flip, hand[1]];
  const arms = reach(shoulder, target, BODY.upperArm, BODY.forearm, flip === 1 ? -1 : 1);
  const legs = reach(hip, [x + foot[0] * flip, foot[1]], BODY.thigh, BODY.shin, flip === 1 ? -1 : 1);
  return { shoulder, hip, elbow: arms.joint, hand: arms.end, knee: legs.joint, foot: legs.end };
}
