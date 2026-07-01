export interface Voxel {
  x: number;
  y: number;
  z: number;
}

// Humanoid silhouette: 11 stacked layers, feet to head-top.
// ~115 voxels total, ordered bottom-up so the statue appears to grow.
export function generateShape(): Voxel[] {
  const layers: { y: number; radius: number }[] = [
    { y: 0,  radius: 1.5 }, // feet
    { y: 1,  radius: 1.5 }, // legs
    { y: 2,  radius: 1.5 }, // legs
    { y: 3,  radius: 2.0 }, // hips
    { y: 4,  radius: 2.2 }, // torso
    { y: 5,  radius: 2.2 }, // torso
    { y: 6,  radius: 2.5 }, // shoulders
    { y: 7,  radius: 1.3 }, // neck
    { y: 8,  radius: 1.6 }, // head
    { y: 9,  radius: 1.6 }, // head
    { y: 10, radius: 1.2 }, // head top
  ];

  const voxels: Voxel[] = [];

  for (const layer of layers) {
    const rCeil = Math.ceil(layer.radius);
    for (let x = -rCeil; x <= rCeil; x++) {
      for (let z = -rCeil; z <= rCeil; z++) {
        if (Math.sqrt(x * x + z * z) <= layer.radius) {
          voxels.push({ x, y: layer.y, z });
        }
      }
    }
  }

  // Sort bottom-up; within each layer outer ring first, center last
  voxels.sort((a, b) => {
    if (a.y !== b.y) return a.y - b.y;
    return Math.sqrt(b.x * b.x + b.z * b.z) - Math.sqrt(a.x * a.x + a.z * a.z);
  });

  return voxels;
}
