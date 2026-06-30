// monad-listener/statueBuilder.js
//
// Tracks the current statue being built. Each call to placeNextVoxel()
// (triggered by one new block arriving) pops the next voxel off the
// queue for the current shape and logs it. When a shape completes,
// automatically starts a new one.
//
// This is the "what should the statue do when a block arrives" layer,
// kept separate from the chain listener so the two can be tested
// independently.

const { generateShape } = require('./voxelShape');

let currentShapeName = null;
let voxelQueue = [];
let placedVoxels = [];
let statueIndex = 0; // increments each time a statue completes

function startNewStatue() {
  statueIndex += 1;
  currentShapeName = `Statue #${statueIndex} (placeholder)`;
  voxelQueue = generateShape();
  placedVoxels = [];
  console.log(
    `\n=== Starting ${currentShapeName} — ${voxelQueue.length} voxels total ===\n`
  );
}

// Call this once per new block. Returns info about what happened,
// in case a caller (like the listener) wants to do something with it
// beyond logging (e.g. later: broadcast to connected clients).
function placeNextVoxel(blockInfo) {
  if (voxelQueue.length === 0) {
    startNewStatue();
  }

  const voxel = voxelQueue.shift();
  placedVoxels.push(voxel);

  const total = placedVoxels.length + voxelQueue.length;
  const placedCount = placedVoxels.length;

  console.log(
    `  -> Placing voxel ${placedCount}/${total} at (${voxel.x}, ${voxel.y}, ${voxel.z})` +
      (blockInfo ? ` [from block #${blockInfo.blockNumberDecimal}]` : '')
  );

  const justCompleted = voxelQueue.length === 0;
  if (justCompleted) {
    console.log(`\n*** ${currentShapeName} complete! (${total}/${total} voxels) ***`);
  }

  return {
    shapeName: currentShapeName,
    voxel,
    placedCount,
    total,
    justCompleted,
  };
}

module.exports = { placeNextVoxel, startNewStatue };
