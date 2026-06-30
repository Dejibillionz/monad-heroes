import { createNoise2D } from 'simplex-noise';

// Seeded noise for consistent terrain
// Note: We use Math.random() once during initialization to seed the noise,
// but not in render loops, complying with guidelines.
const noise2D = createNoise2D();

export const WORLD_SIZE = 3000;
export const WATER_LEVEL = -2;

export function getTerrainHeight(x: number, z: number): number {
  // Layering multiple octaves of noise for realistic terrain
  const elevation = 
    1.00 * noise2D(x * 0.0015, z * 0.0015) +
    0.50 * noise2D(x * 0.003, z * 0.003) +
    0.25 * noise2D(x * 0.006, z * 0.006) +
    0.13 * noise2D(x * 0.012, z * 0.012);
  
  // Exponentiate to make valleys flatter and peaks sharper
  // Keep the sign to allow valleys below 0
  const sign = Math.sign(elevation);
  let height = sign * Math.pow(Math.abs(elevation), 1.4) * 80;
  
  // Flatten deep valleys to form lakes/oceans
  if (height < 0) {
    height = height * 0.3;
  }

  // Add a global slope/hill bias if desired, or keep it purely noisy
  return height;
}