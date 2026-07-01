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
// Each statue is placed at a different spot along the valley length.
const STATUE_SLOTS = [
  { wx: 700, wz: -900 },
  { wx: 700, wz: -500 },
  { wx: 700, wz: -100 },
  { wx: 700, wz:  300 },
  { wx: 700, wz:  700 },
  { wx: 700, wz: 1100 },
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
