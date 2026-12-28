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
  /** Leans the upper body towards the right of the picture. */
  sway?: number;
}

/** `barbell` is a whole bar with its plates, for moves seen from the front. */
export type Load = "plate" | "dumbbell" | "bar" | "handle" | "ball" | "kettlebell" | "barbell";

interface Shared {
  load?: Load;
  /** Where the load is. The hands unless it says otherwise. */
  at?: "shoulder" | "hip" | "foot";
  /** Cables run from here to the hands, or to the foot if the load is there. */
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

const CABLE_POSTS = [[12, -18, 12, 138], [188, -18, 188, 138]] as const;
const HANG_BAR = { load: "bar", posts: [[60, -6, 140, -6], [60, -6, 60, 138], [140, -6, 140, 138]] } as const;
const LOW_PULLEY = { cable: [160, 130], posts: [[160, 124, 160, 138], [176, -18, 176, 138], [160, 130, 176, 130]] } as const;
const DECLINE = { hip: [106, 86], lean: -108, foot: [140, 104] } as const;
const DECLINE_BENCH = { pads: [[48, 116, 112, 97], [130, 114, 142, 114]], posts: [[60, 116, 60, 138], [104, 102, 104, 138], [136, 117, 136, 138]] } as const;
const declinePress = (load: Load) => side({ ...DECLINE, hand: [68, 58] }, { ...DECLINE, hand: [76, 88] }, { load, ...DECLINE_BENCH });
/** Rails on both sides of the hands, like a Smith machine's. */
const smith = (x: number) => [[x, -18, x, 138], [x - 14, -18, x + 14, -18]] as const;
/** On an upright seat, arms open to the sides or closed in front. */
const OPEN: FrontPose = { shoulderY: 50, hipY: 92, hand: [54, 48], foot: [18, 134] };
const CLOSED: FrontPose = { ...OPEN, hand: [8, 54] };
const FRONT_SEAT = { load: "handle", pads: [[82, 101, 118, 101]], posts: [[100, 28, 100, 138]] } as const;
/** On the knees, seen from the side. */
const KNEEL = { hip: [92, 100], leg: [0, -90] } as const;
const GRIP_SIDES: Point = [2, 42];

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
    // Hands behind the body on the edge, so the elbows bend backwards.
    { hip: [102, 92], lean: -20, hand: [84, 95], foot: [142, 134], toe: [148, 126] },
    { hip: [97, 118], lean: 5, hand: [84, 95], foot: [142, 134], toe: [148, 126] },
    { pads: [[52, 100, 86, 100]], posts: [[58, 103, 58, 138], [80, 103, 80, 138]] },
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
  decline_barbell_bench: declinePress("plate"),
  decline_dumbbell_press: declinePress("dumbbell"),
  machine_chest_press: side({ ...SIT, hand: [112, 66] }, { ...SIT, hand: [134, 62] }, { load: "handle", lever: [146, -10], ...SEAT, posts: [...SEAT.posts, [146, -10, 146, 138]] }),
  pec_deck: front(OPEN, CLOSED, FRONT_SEAT),
  // Seen from above, on the bench.
  incline_dumbbell_fly: front(
    { shoulderY: 38, hipY: 80, hand: [53, 26], foot: [15, 136] },
    { shoulderY: 38, hipY: 80, hand: [9, 24], foot: [15, 136] },
    { load: "dumbbell", pads: [[89, 10, 89, 94], [96, 10, 96, 94], [104, 10, 104, 94], [111, 10, 111, 94]] },
  ),
  smith_bench: side({ ...LIE, hand: [75, 47] }, { ...LIE, hand: [77, 77] }, { load: "plate", ...BENCH, posts: [...BENCH.posts, ...smith(76)] }),
  smith_incline_bench: side({ ...INCLINE, hand: [87, 35] }, { ...INCLINE, hand: [89, 66] }, { load: "plate", ...INCLINE_BENCH, posts: [...INCLINE_BENCH.posts, ...smith(88)] }),
  incline_push_up: side(
    { hip: [92.9, 96.9], lean: 52, hand: [142, 108], foot: [48, 132] },
    { hip: [98.3, 105.2], lean: 62, hand: [142, 108], foot: [48, 132] },
    { pads: [[132, 113, 176, 113]], posts: [[140, 116, 140, 138], [168, 116, 168, 138]] },
  ),
  decline_push_up: side(
    { hip: [104.7, 98], lean: 84, hand: [146, 134], foot: [48, 104] },
    { hip: [104.4, 111], lean: 97, hand: [146, 134], foot: [48, 104] },
    { pads: [[24, 113, 58, 113]], posts: [[32, 116, 32, 138], [52, 116, 52, 138]] },
  ),
  dumbbell_pullover: side({ ...LIE, arm: [184, 186] }, { ...LIE, arm: [245, 262] }, { load: "dumbbell", ...BENCH }),
  dand: side(
    { hip: [86, 90], lean: 112, hand: [146, 134], foot: [48, 132] },
    { hip: [102, 122], lean: 48, hand: [146, 134], foot: [48, 132] },
  ),
  back_extension: side(
    { hip: [104, 92], lean: 122, grip: [6, 12], foot: [58, 118] },
    { hip: [104, 92], lean: 60, grip: [12, 8], foot: [58, 118] },
    { pads: [[94, 108, 112, 100], [50, 130, 64, 130]], posts: [[102, 107, 102, 138], [56, 133, 56, 138]] },
  ),
  straight_arm_pulldown: side(
    { hip: [92, 78], lean: 16, foot: FOOT, arm: [116, 118] },
    { hip: [92, 78], lean: 16, foot: FOOT, arm: [8, 12] },
    { load: "bar", cable: [150, -18], posts: [[172, -18, 172, 138], [150, -18, 172, -18]] },
  ),
  seated_machine_row: side(
    { ...SIT, hand: [134, 62] },
    { ...SIT, lean: -3, hand: [106, 68] },
    { load: "handle", lever: [150, 132], pads: [[82, 109, 110, 109], [113, 66, 113, 92]], posts: [[96, 112, 96, 138], [113, 92, 113, 138]] },
  ),
  close_grip_lat_pulldown: side(
    { ...SIT, lean: -4, hand: [106, 18] },
    { ...SIT, lean: -16, hand: [100, 62] },
    { load: "handle", cable: [106, -18], pads: [[80, 109, 110, 109], [108, 86, 122, 86]], posts: [[96, 112, 96, 138], [150, -18, 150, 138], [106, -18, 150, -18]] },
  ),
  rack_pull: side({ hip: [80, 88], lean: 44, hand: [108, 99], foot: FOOT }, { ...STAND, hand: [103, 77] }, { load: "plate", posts: [[130, 60, 130, 138], [108, 115, 130, 115]] }),
  pendlay_row: side({ hip: [80, 84], lean: 78, hand: [118, 122], foot: FOOT }, { hip: [80, 84], lean: 78, hand: [104, 88], foot: FOOT }, { load: "plate" }),
  chest_supported_row: side(
    { hip: [78, 100], lean: 50, hand: [114, 114], foot: [52, 134] },
    { hip: [78, 100], lean: 50, hand: [96, 92], foot: [52, 134] },
    { load: "dumbbell", pads: [[84, 112, 122, 80]], posts: [[104, 98, 104, 138]] },
  ),
  good_morning: side({ ...STAND, lean: 4, grip: [5, 3] }, { hip: [78, 84], lean: 74, foot: FOOT, grip: [5, 3] }, { load: "plate", at: "shoulder" }),
  trap_bar_deadlift: side({ hip: [80, 102], lean: 36, hand: [101, 110], foot: FOOT }, { ...STAND, hand: [99, 77] }, { load: "plate" }),
  muscle_up: side(
    { hip: [98, 104], lean: 0, hand: [102, 20], leg: [50, -70] },
    { hip: [92, 41], lean: 10, hand: [102, 20], leg: [8, -10] },
    { load: "bar", posts: [[60, 20, 144, 20], [60, 20, 60, 138], [144, 20, 144, 138]] },
  ),
  power_clean: side({ hip: [76, 98], lean: 56, hand: [108, 118], foot: FOOT }, { hip: [94, 80], lean: 2, hand: [107, 40], foot: FOOT }, { load: "plate" }),
  bulgarian_split_squat: side(
    { hip: [96, 80], lean: 4, grip: GRIP_SIDES, foot: [112, 134], foot2: [60, 112] },
    { hip: [94, 104], lean: 12, grip: GRIP_SIDES, foot: [112, 134], foot2: [60, 112] },
    { load: "dumbbell", pads: [[36, 119, 66, 119]], posts: [[42, 122, 42, 138], [60, 122, 60, 138]] },
  ),
  hack_squat: side(
    { hip: [88, 82], lean: -20, grip: [10, 2], foot: [114, 131] },
    { hip: [97, 107], lean: -20, grip: [10, 2], foot: [114, 131] },
    { load: "plate", at: "shoulder", posts: [[46, -6, 98, 136], [98, 136, 134, 136]] },
  ),
  goblet_squat: side({ ...STAND, grip: [13, 9] }, { hip: [78, 110], lean: 24, foot: FOOT, grip: [13, 9] }, { load: "dumbbell" }),
  sumo_deadlift: front(
    { shoulderY: 62, hipY: 102, hand: [9, 104], foot: [40, 134] },
    { shoulderY: 38, hipY: 80, hand: [9, 80], foot: [40, 134] },
    { load: "barbell" },
  ),
  stiff_legged_deadlift: side({ ...STAND, hand: [103, 77] }, { hip: [86, 79], lean: 84, hand: [122, 115], foot: FOOT }, { load: "plate" }),
  hip_abduction: front({ ...OPEN, hand: [24, 88], foot: [8, 134] }, { ...OPEN, hand: [24, 88], foot: [42, 130] }, { pads: [[82, 101, 118, 101]], posts: [[100, 28, 100, 138]] }),
  hip_adduction: front({ ...OPEN, hand: [24, 88], foot: [42, 130] }, { ...OPEN, hand: [24, 88], foot: [8, 134] }, { pads: [[82, 101, 118, 101]], posts: [[100, 28, 100, 138]] }),
  step_up: side(
    { hip: [88, 80], lean: 12, grip: GRIP_SIDES, foot: [122, 104], foot2: [84, 134] },
    { hip: [120, 48], lean: 0, grip: GRIP_SIDES, foot: [122, 104], foot2: [116, 102] },
    { load: "dumbbell", pads: [[112, 110, 156, 110]], posts: [[118, 113, 118, 138], [150, 113, 150, 138]] },
  ),
  seated_calf_raise: side(
    { hip: [80, 100], lean: 8, hand: [110, 90], foot: [112, 131], toe: [124, 128] },
    { hip: [80, 100], lean: 8, hand: [112, 82], foot: [114, 122], toe: [124, 128] },
    { load: "plate", pads: [[62, 111, 92, 111]], posts: [[76, 114, 76, 138], [118, 133, 136, 133]] },
  ),
  smith_squat: side({ ...STAND, lean: 2, grip: [5, 3] }, { hip: [84, 108], lean: 22, foot: FOOT, grip: [5, 3] }, { load: "plate", at: "shoulder", posts: smith(95) }),
  walking_lunge: side(
    { hip: [82, 79], lean: 0, grip: GRIP_SIDES, foot: [84, 134], foot2: [72, 134] },
    { hip: [102, 104], lean: 2, grip: GRIP_SIDES, foot: [128, 134], foot2: [68, 130] },
    { load: "dumbbell" },
  ),
  glute_kickback: side(
    { hip: [92, 78], lean: 26, hand: [142, 54], foot: [104, 131], foot2: [92, 134] },
    { hip: [92, 78], lean: 32, hand: [142, 54], foot: [44, 104], foot2: [92, 134] },
    { load: "handle", at: "foot", cable: [164, 130], posts: [[164, -18, 164, 138], [142, 54, 164, 54]] },
  ),
  cable_pull_through: side(
    { hip: [78, 84], lean: 72, hand: [90, 101], foot: FOOT },
    { ...STAND, hand: [106, 75] },
    { load: "handle", cable: [22, 126], posts: [[22, -18, 22, 138]] },
  ),
  single_leg_romanian_deadlift: side(
    { ...STAND, hand: [102, 77], foot2: [92, 133] },
    { hip: [92, 80], lean: 78, foot: FOOT, hand: [131, 112], foot2: [38, 70] },
    { load: "dumbbell" },
  ),
  nordic_curl: side(
    { hip: [86, 102], lean: 0, leg: [0, -90], grip: [12, 12] },
    { hip: [108.2, 112.4], lean: 52, leg: [-50, -90], grip: [22, 20] },
    { pads: [[48, 122, 66, 122]], posts: [[44, 122, 44, 138]] },
  ),
  pistol_squat: side({ ...STAND, arm: [70, 80], foot2: [114, 128] }, { hip: [78, 107], lean: 40, foot: FOOT, arm: [88, 92], foot2: [134, 108] }),
  baithak: side({ ...STAND, arm: [70, 80], toe: [110, 135] }, { hip: [84, 107], lean: 18, foot: [98, 127], arm: [-10, -4], toe: [110, 135] }),
  kettlebell_swing: side({ hip: [78, 88], lean: 60, hand: [92, 104], foot: FOOT }, { ...STAND, hand: [140, 40] }, { load: "kettlebell" }),
  box_jump: side(
    { hip: [66, 99], lean: 38, foot: [84, 134], arm: [-30, -20] },
    { hip: [140, 62], lean: 24, foot: [152, 104], arm: [70, 84] },
    { pads: [[132, 110, 180, 110]], posts: [[138, 113, 138, 138], [174, 113, 174, 138]] },
  ),
  burpee: side({ ...STAND, hand: [104, -6] }, { hip: [100.7, 110.3], lean: 67.5, hand: [142, 134], foot: [48, 132] }),
  arnold_press: side({ ...SIT, hand: [111, 54] }, { ...SIT, hand: [98, 15] }, { load: "dumbbell", ...SEAT }),
  machine_shoulder_press: side({ ...SIT, hand: [110, 48] }, { ...SIT, hand: [104, 16] }, { load: "handle", lever: [160, 44], ...SEAT, posts: [...SEAT.posts, [160, 44, 160, 138]] }),
  upright_row: front(
    { shoulderY: 35, hipY: 77, hand: [10, 77], foot: [12, 134] },
    { shoulderY: 35, hipY: 77, hand: [10, 44], foot: [12, 134] },
    { load: "barbell" },
  ),
  cable_lateral_raise: front(
    { shoulderY: 35, hipY: 77, hand: [20, 77], foot: [12, 134] },
    { shoulderY: 35, hipY: 77, hand: [57, 34], foot: [12, 134] },
    { load: "handle", cable: [88, 128], posts: CABLE_POSTS },
  ),
  reverse_pec_deck: front(CLOSED, OPEN, FRONT_SEAT),
  push_press: side({ hip: [92, 85], lean: 2, hand: [103, 40], foot: FOOT }, { ...STAND, hand: [101, -6] }, { load: "plate" }),
  landmine_press: side({ ...STAND, lean: 8, hand: [118, 42] }, { ...STAND, lean: 8, hand: [134, 10] }, { load: "plate", lever: [186, 134] }),
  handstand_push_up: side(
    { hip: [104, 53], lean: 180, hand: [110, 134], leg: [180, 180] },
    { hip: [104, 71], lean: 180, hand: [110, 134], leg: [180, 180] },
    { posts: [[88, -18, 88, 138]] },
  ),
  close_grip_bench: flatPress("plate"),
  incline_dumbbell_curl: side({ ...INCLINE, arm: [4, 6] }, { ...INCLINE, arm: [8, 142] }, { load: "dumbbell", ...INCLINE_BENCH }),
  concentration_curl: side(
    { hip: [74, 100], lean: 42, arm: [14, 18], foot: [106, 134] },
    { hip: [74, 100], lean: 42, arm: [14, 150], foot: [106, 134] },
    { load: "dumbbell", pads: [[54, 111, 88, 111]], posts: [[62, 114, 62, 138], [80, 114, 80, 138]] },
  ),
  cable_curl: side({ ...STAND, arm: [2, 14] }, { ...STAND, arm: [10, 142] }, { load: "bar", ...LOW_PULLEY }),
  triceps_kickback: side({ ...BENT, lean: 70, arm: [-74, 0] }, { ...BENT, lean: 70, arm: [-74, -78] }, { load: "dumbbell" }),
  reverse_curl: curl("plate"),
  ez_bar_curl: curl("plate"),
  machine_biceps_curl: side(
    { hip: [74, 100], lean: 16, arm: [52, 60], foot: [100, 134] },
    { hip: [74, 100], lean: 16, arm: [52, 165], foot: [100, 134] },
    { load: "handle", lever: [106, 76], pads: [[60, 111, 88, 111], [94, 70, 116, 87]], posts: [[74, 114, 74, 138], [108, 86, 108, 138]] },
  ),
  wrist_curl: side(
    { hip: [76, 100], lean: 26, arm: [10, 78], foot: [106, 134] },
    { hip: [76, 100], lean: 26, arm: [10, 104], foot: [106, 134] },
    { load: "plate", pads: [[58, 111, 90, 111]], posts: [[66, 114, 66, 138], [82, 114, 82, 138]] },
  ),
  close_grip_push_up: side(
    { hip: [100.7, 110.3], lean: 67.5, hand: [138, 134], foot: [48, 132] },
    { hip: [104.6, 125], lean: 83, hand: [138, 134], foot: [48, 132] },
  ),
  farmers_walk: side(
    { hip: [98, 79], lean: 0, grip: GRIP_SIDES, foot: [112, 133], foot2: [82, 132] },
    { hip: [98, 79], lean: 0, grip: GRIP_SIDES, foot: [82, 132], foot2: [112, 133] },
    { load: "dumbbell" },
  ),
  hanging_leg_raise: side({ hip: [100, 78], lean: 0, hand: [100, -6], leg: [4, -8] }, { hip: [98, 77], lean: -6, hand: [100, -6], leg: [92, 88] }, HANG_BAR),
  cable_crunch: side({ ...KNEEL, lean: 12, grip: [12, -12] }, { ...KNEEL, lean: 78, grip: [14, 4] }, { load: "handle", cable: [150, -18], posts: [[172, -18, 172, 138], [150, -18, 172, -18]] }),
  sit_up: side(
    { hip: [98, 129], lean: -90, grip: [-9, -7], foot: [134, 134] },
    { hip: [98, 127], lean: 6, grip: [6, -10], foot: [134, 134] },
  ),
  side_plank: side(
    { hip: [100, 115], lean: 73, hand: [156, 133], hand2: [140, 62], foot: [46, 132] },
    { hip: [100, 113], lean: 73, hand: [156, 133], hand2: [140, 60], foot: [46, 132] },
  ),
  ab_wheel: side(
    { hip: [78, 104.1], lean: 75, leg: [-16, -90], hand: [126, 129] },
    { hip: [95.6, 118.4], lean: 82, leg: [-62, -90], hand: [172, 129] },
    { load: "ball" },
  ),
  bicycle_crunch: side(
    { hip: [98, 129], lean: -58, grip: [-5, -13], foot: [112, 98], foot2: [152, 116] },
    { hip: [98, 129], lean: -58, grip: [-5, -13], foot: [152, 116], foot2: [112, 98] },
  ),
  dead_bug: side(
    { hip: [98, 129], lean: -90, hand: [58, 88], hand2: [58, 88], foot: [127, 100], foot2: [127, 100] },
    { hip: [98, 129], lean: -90, hand: [58, 88], hand2: [18, 116], foot: [127, 100], foot2: [153, 120] },
  ),
  cable_wood_chop: front(
    { shoulderY: 35, hipY: 77, hand: [17, 8], foot: [18, 134] },
    { shoulderY: 37, hipY: 79, hand: [-14, 71], foot: [18, 134] },
    { load: "handle", together: true, cable: [86, -14], posts: [[186, -18, 186, 138]] },
  ),
  pallof_press: side({ ...STAND, hand: [110, 52] }, { ...STAND, hand: [139, 42] }, { load: "handle", cable: [184, 46], posts: [[184, -18, 184, 138]] }),
  dumbbell_side_bend: front(
    { shoulderY: 35, hipY: 77, hand: [20, 77], foot: [12, 134], sway: -3 },
    { shoulderY: 38, hipY: 77, hand: [20, 80], foot: [12, 134], sway: 16 },
    { load: "dumbbell" },
  ),
  // The body stays in place and the legs swap, like on the belt.
  treadmill: side(
    { hip: [92, 73], lean: 8, arm: [-38, 40], foot: [114, 124], foot2: [62, 118] },
    { hip: [92, 73], lean: 8, arm: [34, 112], foot: [62, 118], foot2: [114, 124] },
    { pads: [[34, 134, 146, 134]], posts: [[142, 132, 152, 52], [152, 54, 130, 60]] },
  ),
  cycling: side(
    { hip: [82, 72], lean: 30, hand: [136, 56], foot: [104, 122], foot2: [106, 100] },
    { hip: [82, 72], lean: 30, hand: [136, 56], foot: [106, 100], foot2: [104, 122] },
    { pads: [[68, 81, 92, 81]], posts: [[80, 84, 100, 114], [100, 114, 140, 112], [140, 112, 136, 58], [100, 114, 72, 137], [140, 112, 156, 137], [56, 137, 88, 137], [142, 137, 170, 137]] },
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
  decline_barbell_bench: "Lower to your lower chest, then press up",
  decline_dumbbell_press: "Lower beside your lower chest, then press up",
  machine_chest_press: "Back on the pad, push the handles forward",
  pec_deck: "Bring the handles together, open slowly",
  incline_dumbbell_fly: "Bench tilted up, open wide, then close",
  smith_bench: "Bar over your chest, lower, then press up",
  smith_incline_bench: "Bar over your upper chest, lower, then press",
  incline_push_up: "Hands on the bench, body straight",
  decline_push_up: "Feet on the bench, chest to the floor",
  dumbbell_pullover: "Lower behind your head, then pull back over",
  dand: "From hips high, sweep low, then chest up",
  back_extension: "Bend at your hips, rise until you're straight",
  straight_arm_pulldown: "Arms nearly straight, pull to your thighs",
  seated_machine_row: "Chest on the pad, pull your elbows back",
  close_grip_lat_pulldown: "Hands close, pull to your upper chest",
  rack_pull: "Start at knee height, flat back, stand",
  pendlay_row: "Start each rep on the floor, pull to your chest",
  chest_supported_row: "Chest on the bench, pull to your sides",
  good_morning: "Bar on your back, push your hips back",
  trap_bar_deadlift: "Stand inside the bar, push the floor away",
  muscle_up: "Pull up fast, then push over the bar",
  power_clean: "Stand up fast, catch the bar on your shoulders",
  bulgarian_split_squat: "Back foot on the bench, drop straight down",
  hack_squat: "Back on the pad, bend, then push up",
  goblet_squat: "Hold it at your chest, sit down, then stand",
  sumo_deadlift: "Feet wide, hands inside your knees, stand",
  stiff_legged_deadlift: "Legs nearly straight, hips back, flat back",
  hip_abduction: "Push your knees apart, close slowly",
  hip_adduction: "Squeeze your knees together, open slowly",
  step_up: "Whole foot on the bench, stand up on it",
  seated_calf_raise: "Weight on your knees, lift your heels",
  smith_squat: "Feet slightly forward, sit down, then stand",
  walking_lunge: "Step forward, drop your back knee, step again",
  glute_kickback: "Push one leg back, keep your back still",
  cable_pull_through: "Hips back, then push them forward to stand",
  single_leg_romanian_deadlift: "One leg goes back as you lean forward",
  nordic_curl: "Feet held, lean forward as slowly as you can",
  pistol_squat: "One leg out in front, sit down on the other",
  baithak: "Squat onto your toes, arms swing back",
  kettlebell_swing: "Push your hips forward, arms stay loose",
  box_jump: "Land softly, stand up, then step down",
  burpee: "Down to a push-up, back up, then jump",
  arnold_press: "Start palms facing you, turn as you press",
  machine_shoulder_press: "Back on the pad, press overhead",
  upright_row: "Pull up along your body, elbows out",
  cable_lateral_raise: "Lift out to shoulder height, lower slowly",
  reverse_pec_deck: "Face the pad, open your arms wide",
  push_press: "Dip your knees, then drive the bar overhead",
  landmine_press: "Press the end of the bar up and forward",
  handstand_push_up: "Against a wall, lower your head to the floor",
  close_grip_bench: "Hands shoulder width, elbows close",
  incline_dumbbell_curl: "Lean back, arms hang down, curl up",
  concentration_curl: "Elbow on your thigh, curl up slowly",
  cable_curl: "Keep your elbows still, curl up",
  triceps_kickback: "Upper arm still, straighten your elbow back",
  reverse_curl: "Palms down, elbows still, curl up",
  ez_bar_curl: "Hands on the angled grips, curl up",
  machine_biceps_curl: "Arms on the pad, curl the handles up",
  wrist_curl: "Forearms on your thighs, move only your wrists",
  close_grip_push_up: "Hands close together, elbows by your sides",
  farmers_walk: "Stand tall and walk. One length is one rep",
  hanging_leg_raise: "Hang still, lift your legs, lower slowly",
  cable_crunch: "Kneel, curl your chest towards your hips",
  sit_up: "Sit all the way up, lower slowly",
  side_plank: "On one forearm, body straight, hold",
  ab_wheel: "Roll out as far as your back stays flat",
  bicycle_crunch: "Elbow to the opposite knee, switch sides",
  dead_bug: "Lower back down, opposite arm and leg out",
  cable_wood_chop: "Pull down across your body, turn your chest",
  pallof_press: "Press out and don't let the cable turn you",
  dumbbell_side_bend: "Lean to one side, then stand straight",
  treadmill: "Stand tall, land softly, let your arms swing",
  cycling: "Saddle at hip height, keep a soft bend in your knee",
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
  const sway = mix(from.sway ?? 0, to.sway ?? 0, t);
  // The side it leans to drops, and the other one rises.
  const drop = sway * flip * 0.4;
  const shoulder: Point = [x + 14 * flip + sway, mix(from.shoulderY, to.shoulderY, t) + 2 + drop];
  const hip: Point = [x + 7 * flip, mix(from.hipY, to.hipY, t)];
  const hand = mixPoint(from.hand, to.hand, t)!;
  const foot = mixPoint(from.foot, to.foot, t)!;
  const target: Point = move.together ? [x + hand[0], hand[1]] : [x + hand[0] * flip + sway, hand[1] + drop];
  const arms = reach(shoulder, target, BODY.upperArm, BODY.forearm, flip === 1 ? -1 : 1);
  const legs = reach(hip, [x + foot[0] * flip, foot[1]], BODY.thigh, BODY.shin, flip === 1 ? -1 : 1);
  return { shoulder, hip, elbow: arms.joint, hand: arms.end, knee: legs.joint, foot: legs.end };
}
