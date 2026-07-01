import { Router, type Request, type Response } from 'express';
import { getUpdates, getOldestSeq } from '../statueStore.js';

const router = Router();

// GET /api/statues/updates?since=<seq>
// Returns voxels placed after sequence number `since`.
// `since` defaults to -1 (return everything retained in the ring buffer).
// Response: { voxels: PlacedVoxel[], nextSince: number, resync?: true }
//   resync=true means the cursor was too old and was reset to the oldest retained entry.
router.get('/updates', (req: Request, res: Response) => {
  const rawSince = req.query.since;
  let since = rawSince !== undefined ? parseInt(rawSince as string, 10) : -1;
  if (isNaN(since)) since = -1;

  let resync = false;
  const oldest = getOldestSeq();
  if (since !== -1 && since < oldest - 1) {
    // Client cursor is older than what we have retained — reset to oldest
    since = oldest - 1;
    resync = true;
  }

  const { voxels, nextSeq } = getUpdates(since);
  res.json({ voxels, nextSince: nextSeq - 1, resync });
});

export default router;
