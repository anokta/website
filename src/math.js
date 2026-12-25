/**
 * Smoothly moves a value towards a target, at the same pace regardless of the frame rate.
 * @param {number} value
 * @param {number} target
 * @param {number} speed
 * @param {number} dt
 * @return {number}
 */
export function damp(value, target, speed, dt) {
  return target + (value - target) * Math.exp(-speed * dt);
}
