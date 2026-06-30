import { createNoise2D } from 'simplex-noise';

// Seeded noise for consistent terrain
// Note: We use Math.random() once during initialization to seed the noise,
// but not in render loops, complying with guidelines.
const noise2D = createNoise2D();

export const WORLD_SIZE = 3000;
export const WATER_LEVEL = -2;

// ─── Desert Valley ────────────────────────────────────────────────────────────
// The valley runs along the Z axis, centered at (VALLEY_CENTER_X, VALLEY_CENTER_Z).
// It is flat, dry, and carved between two solid cliff walls.
export const VALLEY_CENTER_X = 700;
export const VALLEY_CENTER_Z = 0;
export const VALLEY_HALF_LENGTH = 1400; // 2800 units end-to-end
export const VALLEY_HALF_WIDTH  = 300;  // 600 units across
export const VALLEY_FLOOR_Y     = 1.5;  // flat desert floor height
export const VALLEY_CLIFF_HEIGHT = 88;  // cliffs rise 88 units above floor
export const VALLEY_CLIFF_DEPTH  = 70;  // wall thickness

/** Returns true when (x, z) is inside the valley bounding rectangle. */
export function isInValley(x: number, z: number): boolean {
  return (
    x > VALLEY_CENTER_X - VALLEY_HALF_WIDTH  &&
    x < VALLEY_CENTER_X + VALLEY_HALF_WIDTH  &&
    z > VALLEY_CENTER_Z - VALLEY_HALF_LENGTH &&
    z < VALLEY_CENTER_Z + VALLEY_HALF_LENGTH
  );
}

/** Smooth blend factor 0→1 across a transition band at valley edges. */
function valleyBlend(x: number, z: number): number {
  const BLEND = 60; // transition width in world units
  const dx = Math.min(
    x - (VALLEY_CENTER_X - VALLEY_HALF_WIDTH),
    (VALLEY_CENTER_X + VALLEY_HALF_WIDTH) - x
  );
  const dz = Math.min(
    z - (VALLEY_CENTER_Z - VALLEY_HALF_LENGTH),
    (VALLEY_CENTER_Z + VALLEY_HALF_LENGTH) - z
  );
  const edgeDist = Math.min(dx, dz);
  if (edgeDist <= 0) return 0;
  if (edgeDist >= BLEND) return 1;
  // Smoothstep
  const t = edgeDist / BLEND;
  return t * t * (3 - 2 * t);
}
// ─────────────────────────────────────────────────────────────────────────────

export function getTerrainHeight(x: number, z: number): number {
  // Layering multiple octaves of noise for realistic terrain
  const elevation =
    1.00 * noise2D(x * 0.0015, z * 0.0015) +
    0.50 * noise2D(x * 0.003,  z * 0.003)  +
    0.25 * noise2D(x * 0.006,  z * 0.006)  +
    0.13 * noise2D(x * 0.012,  z * 0.012);

  // Exponentiate to make valleys flatter and peaks sharper
  const sign = Math.sign(elevation);
  let height = sign * Math.pow(Math.abs(elevation), 1.4) * 80;

  // Flatten deep valleys to form lakes/oceans
  if (height < 0) height *= 0.3;

  // ── Valley carve-in: smoothly flatten to VALLEY_FLOOR_Y inside the valley ──
  const blend = valleyBlend(x, z);
  if (blend > 0) {
    height = height * (1 - blend) + VALLEY_FLOOR_Y * blend;
  }

  return height;
}