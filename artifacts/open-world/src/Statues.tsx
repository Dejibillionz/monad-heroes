import { useEffect, useRef, useState } from 'react';
import { VALLEY_FLOOR_Y } from './worldUtils';

interface PlacedVoxel {
  statueIndex: number;
  voxel: { x: number; y: number; z: number };
}

// Scale of each voxel box in world units
const VOXEL_SCALE = 2.0;

// Poll interval in ms — one request per second is plenty for ~1 block/sec
const POLL_MS = 1000;

// Stone-like colours per statue index so each looks distinct
const STATUE_COLORS = [
  '#b09070', // warm sandstone
  '#8090a0', // grey granite
  '#a08060', // ochre limestone
  '#707880', // slate
  '#c0a080', // pale travertine
  '#906858', // terracotta
];
const statueColor = (index: number) =>
  STATUE_COLORS[(index - 1) % STATUE_COLORS.length];

const API_BASE = `${window.location.origin}/api-server/api`;

export function Statues() {
  const [voxels, setVoxels] = useState<PlacedVoxel[]>([]);
  // Monotonic sequence cursor — -1 means "give me everything"
  const sinceRef   = useRef(-1);
  const timerRef   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    async function poll(signal: AbortSignal) {
      if (!mountedRef.current) return;
      try {
        const res = await fetch(
          `${API_BASE}/statues/updates?since=${sinceRef.current}`,
          { signal },
        );
        if (res.ok && mountedRef.current) {
          const data = await res.json() as {
            voxels: PlacedVoxel[];
            nextSince: number;
            resync?: boolean;
          };
          if (data.resync) {
            // Server rolled over the ring buffer past our cursor — full resync
            setVoxels(data.voxels);
          } else if (data.voxels.length > 0) {
            setVoxels(prev => [...prev, ...data.voxels]);
          }
          if (mountedRef.current) {
            sinceRef.current = data.nextSince;
          }
        }
      } catch (err: unknown) {
        // AbortError is expected on unmount — suppress it
        if (err instanceof Error && err.name === 'AbortError') return;
        // Other network errors: silent, will retry next tick
      }

      if (mountedRef.current) {
        timerRef.current = setTimeout(() => poll(signal), POLL_MS);
      }
    }

    const controller = new AbortController();
    poll(controller.signal);

    return () => {
      mountedRef.current = false;
      controller.abort();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <group>
      {voxels.map((pv, i) => {
        const { x, y, z } = pv.voxel;
        const worldY = VALLEY_FLOOR_Y + 0.6 + y * VOXEL_SCALE + VOXEL_SCALE / 2;
        return (
          <mesh key={i} position={[x, worldY, z]} castShadow receiveShadow>
            <boxGeometry args={[VOXEL_SCALE, VOXEL_SCALE, VOXEL_SCALE]} />
            <meshStandardMaterial
              color={statueColor(pv.statueIndex)}
              roughness={0.85}
              metalness={0.05}
            />
          </mesh>
        );
      })}
    </group>
  );
}
