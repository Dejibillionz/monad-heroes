import { generateShape, type Voxel } from './voxelShape.js';

export interface PlacedVoxel {
  statueIndex: number;
  statueName: string;
  voxel: Voxel;
  placedCount: number;
  total: number;
  justCompleted: boolean;
}

// Pre-defined statue positions inside the valley (world coords).
// 2 rows of 3 at the valley entrance — player spawns at z≈-1340 facing +Z.
const STATUE_SLOTS = [
  { wx: 550, wz: -1230 }, // front-left
  { wx: 700, wz: -1230 }, // front-center
  { wx: 850, wz: -1230 }, // front-right
  { wx: 550, wz: -1060 }, // back-left
  { wx: 700, wz: -1060 }, // back-center
  { wx: 850, wz: -1060 }, // back-right
];

let statueIndex = 0;
let voxelQueue: Voxel[] = [];
let placedCount = 0;

function currentSlot() {
  return STATUE_SLOTS[(statueIndex - 1) % STATUE_SLOTS.length];
}

function startNextStatue() {
  statueIndex += 1;
  voxelQueue = generateShape();
  placedCount = 0;
  console.log(`\n=== Starting Statue #${statueIndex} — ${voxelQueue.length} voxels ===\n`);
}

export function placeNextVoxel(blockInfo: { blockNumberDecimal: number }): PlacedVoxel | null {
  if (voxelQueue.length === 0) {
    startNextStatue();
  }

  const voxel = voxelQueue.shift()!;
  placedCount += 1;
  const total = placedCount + voxelQueue.length;
  const justCompleted = voxelQueue.length === 0;
  const slot = currentSlot();

  const result: PlacedVoxel = {
    statueIndex,
    statueName: `Statue #${statueIndex}`,
    voxel: {
      // Translate relative voxel coords into world coords
      x: slot.wx + voxel.x,
      y: voxel.y,          // frontend adds floor offset
      z: slot.wz + voxel.z,
    },
    placedCount,
    total,
    justCompleted,
  };

  console.log(
    `  -> Statue #${statueIndex} voxel ${placedCount}/${total} ` +
    `at (${result.voxel.x}, ${result.voxel.y}, ${result.voxel.z}) ` +
    `[block #${blockInfo.blockNumberDecimal}]`
  );

  if (justCompleted) {
    console.log(`\n*** Statue #${statueIndex} complete! ***\n`);
  }

  return result;
}
