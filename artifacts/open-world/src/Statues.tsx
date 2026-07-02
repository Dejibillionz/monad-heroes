import { useEffect, useRef, useState } from 'react';
import { VALLEY_FLOOR_Y } from './worldUtils';

interface PlacedVoxel {
  statueIndex: number;
  voxel: { x: number; y: number; z: number };
}

const VOXEL_SCALE = 2.0;
const POLL_MS = 1000;

// Pedestal height in world units (plinth + step + column + cap)
const PEDESTAL_HEIGHT = 6.3;

// All statue slot positions — must match statueBuilder.ts STATUE_SLOTS
const STATUE_SLOTS = [
  { wx: 700, wz: -900 },
  { wx: 700, wz: -500 },
  { wx: 700, wz: -100 },
  { wx: 700, wz:  300 },
  { wx: 700, wz:  700 },
  { wx: 700, wz: 1100 },
];

const STATUE_COLORS = [
  '#b09070',
  '#8090a0',
  '#a08060',
  '#707880',
  '#c0a080',
  '#906858',
];
const statueColor = (index: number) =>
  STATUE_COLORS[(index - 1) % STATUE_COLORS.length];

const API_BASE = `${window.location.origin}/api-server/api`;

// ─── Marble Pedestal ──────────────────────────────────────────────────────────
// Classical 4-tier design: wide plinth → step → column → top cornice
// Inspired by a formal marble museum pedestal.
function Pedestal({ x, z }: { x: number; z: number }) {
  const baseY = VALLEY_FLOOR_Y + 0.6; // world Y at the valley floor

  // Marble: warm off-white, slightly polished
  const marbleProps = {
    color: '#ede9df' as const,
    roughness: 0.3,
    metalness: 0.03,
  };

  return (
    <group position={[x, baseY, z]}>
      {/* Tier 1 — Bottom plinth (widest, flat) */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[12, 1.2, 12]} />
        <meshStandardMaterial {...marbleProps} />
      </mesh>

      {/* Tier 2 — Transition step */}
      <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[9.5, 0.8, 9.5]} />
        <meshStandardMaterial {...marbleProps} color="#e8e4da" roughness={0.28} metalness={0.03} />
      </mesh>

      {/* Tier 3 — Main column body (tallest section) */}
      <mesh position={[0, 3.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.5, 3.5, 7.5]} />
        <meshStandardMaterial {...marbleProps} color="#f2efe6" roughness={0.32} metalness={0.02} />
      </mesh>

      {/* Tier 4 — Top cornice cap (wider than column, thin) */}
      <mesh position={[0, 5.9, 0]} castShadow receiveShadow>
        <boxGeometry args={[10, 0.8, 10]} />
        <meshStandardMaterial {...marbleProps} color="#e8e4da" roughness={0.25} metalness={0.03} />
      </mesh>
    </group>
  );
}

// ─── Statues ──────────────────────────────────────────────────────────────────
export function Statues() {
  const [voxels, setVoxels] = useState<PlacedVoxel[]>([]);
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
            setVoxels(data.voxels);
          } else if (data.voxels.length > 0) {
            setVoxels(prev => [...prev, ...data.voxels]);
          }
          if (mountedRef.current) {
            sinceRef.current = data.nextSince;
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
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
      {/* Pedestals — always present at every slot */}
      {STATUE_SLOTS.map((slot, i) => (
        <Pedestal key={`pedestal-${i}`} x={slot.wx} z={slot.wz} />
      ))}

      {/* Voxels — grow on top of the pedestal */}
      {voxels.map((pv, i) => {
        const { x, y, z } = pv.voxel;
        const worldY =
          VALLEY_FLOOR_Y + 0.6 + PEDESTAL_HEIGHT + y * VOXEL_SCALE + VOXEL_SCALE / 2;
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
