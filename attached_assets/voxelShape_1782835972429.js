// monad-listener/voxelShape.js
//
// Generates a placeholder "statue" shape as a list of voxel coordinates,
// ordered bottom-up so it looks like it's growing/being constructed
// as voxels are placed in sequence.
//
// This is a stand-in for a real voxelized GLB model. Swap generateShape()
// for a real mesh->voxel converter later without touching the queue logic
// in statueBuilder.js.

// Produces a simple humanoid-ish blob: a wider base (legs/torso) tapering
// to a smaller top (head), built from stacked horizontal layers.
// Each "voxel" is a {x, y, z} integer grid coordinate.
function generateShape() {
  const voxels = [];

  // layer definitions: [yHeight, radius] from bottom to top
  // (a crude humanoid silhouette: legs -> torso -> shoulders -> head)
  const layers = [
    { y: 0, radius: 1.5 },  // feet
    { y: 1, radius: 1.5 },  // legs
    { y: 2, radius: 1.5 },  // legs
    { y: 3, radius: 2.0 },  // hips
    { y: 4, radius: 2.2 },  // torso
    { y: 5, radius: 2.2 },  // torso
    { y: 6, radius: 2.5 },  // shoulders
    { y: 7, radius: 1.3 },  // neck
    { y: 8, radius: 1.6 },  // head
    { y: 9, radius: 1.6 },  // head
    { y: 10, radius: 1.2 }, // head top
  ];

  for (const layer of layers) {
    const r = layer.radius;
    const rCeil = Math.ceil(r);
    for (let x = -rCeil; x <= rCeil; x++) {
      for (let z = -rCeil; z <= rCeil; z++) {
        const dist = Math.sqrt(x * x + z * z);
        if (dist <= r) {
          voxels.push({ x, y: layer.y, z });
        }
      }
    }
  }

  // Sort bottom-up (by y), and within each layer, sort outward-in
  // by distance from center so each layer fills in a pleasing ring pattern.
  voxels.sort((a, b) => {
    if (a.y !== b.y) return a.y - b.y;
    const distA = Math.sqrt(a.x * a.x + a.z * a.z);
    const distB = Math.sqrt(b.x * b.x + b.z * b.z);
    return distB - distA; // outer ring first, center last
  });

  return voxels;
}

module.exports = { generateShape };
