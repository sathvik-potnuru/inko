/**
 * How a loaded barbell bends and bounces, for the showcase page.
 *
 * On a real bar the sleeves that hold the plates are stiff and only the shaft between
 * them bends. So one number describes the whole shape: the angle of the sleeves.
 *
 * Where the plates are comes from the scroll, but the bounce runs in real time. A bounce
 * tied to the scroll would freeze halfway whenever the finger stops.
 */

/** The sleeves' angle with every plate on, in radians. A little more than real, so it can be seen. */
export const FULL_BEND = 0.065;
/** How much further a landing pair pushes the bar before it swings back. */
const KICK = 0.022;

export interface Spring {
  angle: number;
  speed: number;
}

/** @param share how much of the weight is on, 0 to 1 */
export const bendFor = (share: number): number => FULL_BEND * share;

/** More weight swings more slowly. In radians a second. */
const pace = (share: number) => 2 * Math.PI * (4.4 - 1.8 * share);

/** A pair of plates lands (`way` 1) or leaves (-1). */
export function kick(spring: Spring, share: number, way: 1 | -1): Spring {
  return { ...spring, speed: spring.speed + way * KICK * pace(share) };
}

/**
 * Moves the bar on by `seconds`. Small steps inside, so a slow frame can't make it fly off.
 */
export function swing(spring: Spring, share: number, seconds: number): Spring {
  const w = pace(share);
  const steps = Math.max(1, Math.ceil(Math.min(seconds, 0.25) * 240));
  const dt = Math.min(seconds, 0.25) / steps;
  let { angle, speed } = spring;
  for (let i = 0; i < steps; i++) {
    speed += (-w * w * (angle - bendFor(share)) - 2 * 0.17 * w * speed) * dt;
    angle += speed * dt;
  }
  return { angle, speed };
}

/** Too little left to see. */
export const settled = ({ angle, speed }: Spring, share: number): boolean => Math.abs(angle - bendFor(share)) < 0.0002 && Math.abs(speed) < 0.004;

/**
 * The bent bar in a drawing's own units.
 *
 * @param half from the middle of the shaft to a sleeve
 * @returns the shaft's curve, how far the sleeves drop, and their angle in degrees
 */
export function barShape(centre: number, y: number, half: number, angle: number): { shaft: string; drop: number; degrees: number } {
  // A parabola that drops by `drop` at the ends has this slope there, so shaft and sleeve meet smoothly.
  const drop = (Math.tan(angle) * half) / 2;
  const [end, middle] = [(y + drop).toFixed(2), (y - drop).toFixed(2)];
  return { shaft: `M${centre - half} ${end}Q${centre} ${middle} ${centre + half} ${end}`, drop, degrees: (angle * 180) / Math.PI };
}
