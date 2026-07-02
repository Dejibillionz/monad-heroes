import { useEffect, useRef, useState, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { VALLEY_FLOOR_Y } from './worldUtils';

interface PlacedVoxel {
  statueIndex: number;
  voxel: { x: number; y: number; z: number };
  placedCount: number;
  total: number;
}

const POLL_MS = 1000;

const PEDESTAL_HEIGHT  = 6.3;
const PEDESTAL_BOTTOM_Y = VALLEY_FLOOR_Y + 0.6;        // world Y at base of plinth
const MODEL_BASE_Y     = PEDESTAL_BOTTOM_Y + PEDESTAL_HEIGHT; // world Y at top of pedestal
const TARGET_HEIGHT    = 22;                            // statue height in world units

// First 25 % of blocks build the pedestal; remaining 75 % reveal the statue.
const PEDESTAL_FRACTION = 0.25;

// Statue positions — 2 rows of 3 at the valley entrance, must match statueBuilder.ts
const STATUE_SLOTS = [
  { wx: 550, wz: -1230 },
  { wx: 700, wz: -1230 },
  { wx: 850, wz: -1230 },
  { wx: 550, wz: -1060 },
  { wx: 700, wz: -1060 },
  { wx: 850, wz: -1060 },
];

useGLTF.preload('/models/statue.glb');

// ─── helpers ────────────────────────────────────────────────────────────────

/** Break an overall 0-1 progress value into pedestal (0-1) and statue (0-1) phases. */
function splitProgress(overall: number) {
  const ped  = Math.min(overall / PEDESTAL_FRACTION, 1);
  const stat = Math.max(0, (overall - PEDESTAL_FRACTION) / (1 - PEDESTAL_FRACTION));
  return { pedestalProgress: ped, statueProgress: stat };
}

// ─── Marble Pedestal (builds bottom → top) ────────────────────────────────

function Pedestal({ x, z, progress }: { x: number; z: number; progress: number }) {
  // Clip plane in world space: visible where y ≤ constant
  // normal (0,-1,0), constant c → visible where -y + c ≥ 0 → y ≤ c
  const clipPlane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, -1, 0), PEDESTAL_BOTTOM_Y),
    [],
  );

  useEffect(() => {
    clipPlane.constant = PEDESTAL_BOTTOM_Y + progress * PEDESTAL_HEIGHT;
  }, [progress, clipPlane]);

  const cp = [clipPlane] as THREE.Plane[];
  const t1 = { color: '#ede9df', roughness: 0.30, metalness: 0.03, clippingPlanes: cp, clipShadows: true };
  const t2 = { color: '#e8e4da', roughness: 0.28, metalness: 0.03, clippingPlanes: cp, clipShadows: true };
  const t3 = { color: '#f2efe6', roughness: 0.32, metalness: 0.03, clippingPlanes: cp, clipShadows: true };

  return (
    <group position={[x, PEDESTAL_BOTTOM_Y, z]}>
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[12, 1.2, 12]} />
        <meshStandardMaterial {...t1} />
      </mesh>
      <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[9.5, 0.8, 9.5]} />
        <meshStandardMaterial {...t2} />
      </mesh>
      <mesh position={[0, 3.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.5, 3.5, 7.5]} />
        <meshStandardMaterial {...t3} />
      </mesh>
      <mesh position={[0, 5.9, 0]} castShadow receiveShadow>
        <boxGeometry args={[10, 0.8, 10]} />
        <meshStandardMaterial {...t2} />
      </mesh>
    </group>
  );
}

// ─── 3D Statue (GLB, reveals bottom → top) ────────────────────────────────

function StatueModel({ x, z, progress }: { x: number; z: number; progress: number }) {
  const { scene } = useGLTF('/models/statue.glb');

  const clonedScene = useMemo(() => scene.clone(true), [scene]);

  const clipPlane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, -1, 0), MODEL_BASE_Y),
    [],
  );

  const { scale, posY } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(clonedScene);
    const h = box.max.y - box.min.y;
    const s = h > 0 ? TARGET_HEIGHT / h : 1;
    const py = MODEL_BASE_Y - box.min.y * s;
    return { scale: s, posY: py };
  }, [clonedScene]);

  useEffect(() => {
    clonedScene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const apply = (mat: THREE.Material) => {
        mat.clippingPlanes = [clipPlane];
        mat.clipShadows = true;
        mat.needsUpdate = true;
      };
      Array.isArray(child.material)
        ? child.material.forEach(apply)
        : child.material && apply(child.material);
    });
  }, [clonedScene, clipPlane]);

  useEffect(() => {
    clipPlane.constant = MODEL_BASE_Y + progress * TARGET_HEIGHT;
  }, [progress, clipPlane]);

  return (
    <primitive
      object={clonedScene}
      position={[x, posY, z]}
      rotation={[0, Math.PI, 0]}
      scale={scale}
      castShadow
      receiveShadow
    />
  );
}

// ─── Poll + Render ─────────────────────────────────────────────────────────

const API_BASE = `${window.location.origin}/api-server/api`;

export function Statues() {
  const [voxels, setVoxels] = useState<PlacedVoxel[]>([]);
  const sinceRef   = useRef(-1);
  const timerRef   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  // Never let slot progress decrease — once a tier is built it stays built
  const slotMaxRef = useRef<number[]>(new Array(STATUE_SLOTS.length).fill(0));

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
          if (mountedRef.current) sinceRef.current = data.nextSince;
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

  // Compute per-slot overall progress (0–1) from the ring-buffer snapshot.
  // statueIndex is a global counter; slot = (statueIndex - 1) % N
  const slotProgress = useMemo(() => {
    const slotState = new Map<number, { latestIdx: number; maxPlaced: number; total: number }>();

    for (const pv of voxels) {
      const slotIdx = (pv.statueIndex - 1) % STATUE_SLOTS.length;
      const cur = slotState.get(slotIdx);
      if (!cur || pv.statueIndex > cur.latestIdx) {
        slotState.set(slotIdx, {
          latestIdx: pv.statueIndex,
          maxPlaced: pv.placedCount,
          total: pv.total,
        });
      } else if (pv.statueIndex === cur.latestIdx && pv.placedCount > cur.maxPlaced) {
        cur.maxPlaced = pv.placedCount;
        cur.total = pv.total;
      }
    }

    const result: number[] = slotMaxRef.current.slice(); // start from stored max
    for (const [slotIdx, { maxPlaced, total }] of slotState) {
      const p = total > 0 ? Math.min(maxPlaced / total, 1) : 0;
      if (p > result[slotIdx]) {
        result[slotIdx] = p;
        slotMaxRef.current[slotIdx] = p;
      }
    }
    return result;
  }, [voxels]);

  return (
    <group>
      {STATUE_SLOTS.map((slot, i) => {
        const overall = slotProgress[i];
        if (overall <= 0) return null; // nothing shown until first block lands

        const { pedestalProgress, statueProgress } = splitProgress(overall);
        return (
          <group key={i}>
            <Pedestal x={slot.wx} z={slot.wz} progress={pedestalProgress} />
            {statueProgress > 0 && (
              <StatueModel x={slot.wx} z={slot.wz} progress={statueProgress} />
            )}
          </group>
        );
      })}
    </group>
  );
}
