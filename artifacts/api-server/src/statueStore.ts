import type { PlacedVoxel } from './monad/statueBuilder.js';

// Ring buffer: 6 statue slots × 115 voxels each
const HISTORY_CAP = 6 * 115;

interface StoredVoxel {
  seq: number;   // monotonically increasing, never wraps
  voxel: PlacedVoxel;
}

const history: StoredVoxel[] = [];
let nextSeq = 0; // next sequence number to assign

export function addVoxel(voxel: PlacedVoxel): void {
  const seq = nextSeq++;
  history.push({ seq, voxel });
  if (history.length > HISTORY_CAP) history.shift();
}

/** Returns all stored voxels with seq > sinceSeq, plus the next cursor to use. */
export function getUpdates(sinceSeq: number): { voxels: PlacedVoxel[]; nextSeq: number } {
  const slice = history.filter(e => e.seq > sinceSeq).map(e => e.voxel);
  return { voxels: slice, nextSeq };
}

/** Returns the oldest retained seq (for stale-cursor detection). */
export function getOldestSeq(): number {
  return history.length > 0 ? history[0].seq : 0;
}

/** Alias kept for backward compat — Monad listener calls this */
export function broadcastVoxel(voxel: PlacedVoxel): void {
  addVoxel(voxel);
}
