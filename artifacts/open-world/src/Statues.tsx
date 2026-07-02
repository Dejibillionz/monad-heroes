import { useEffect, useRef, useState, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { VALLEY_FLOOR_Y } from './worldUtils';

interface PlacedVoxel {
  statueIndex: number;
  voxel: { x: number; y: number; z: number };
  placedCount: number;
  total: number;
}

const POLL_MS = 1000;

// Pedestal dimensions — must match the Pedestal component below
const PEDESTAL_HEIGHT = 6.3;

// World Y where the model base sits (top of pedestal)
const MODEL_BASE_Y = VALLEY_FLOOR_Y + 0.6 + PEDESTAL_HEIGHT;

// How tall the model should be in world units
const TARGET_HEIGHT = 22;

// Total voxels per statue (mirrors voxelShape.ts generateShape output)
const TOTAL_VOXELS = 115;

// Statue positions — 2 rows of 3 at the valley entrance, must match statueBuilder.ts
// Player spawns at z≈-1340 facing +Z, so these sit right at the beginning.
// Left/center/right spread across the valley (X: 400-1000), two rows deep.
const STATUE_SLOTS = [
  { wx: 550, wz: -1230 }, // front-left
  { wx: 700, wz: -1230 }, // front-center
  { wx: 850, wz: -1230 }, // front-right
  { wx: 550, wz: -1060 }, // back-left
  { wx: 700, wz: -1060 }, // back-center
  { wx: 850, wz: -1060 }, // back-right
];

// Kick off preloading as soon as this module is imported (uses the Draco
// decoder path already set in main.tsx via useGLTF.setDecoderPath)
useGLTF.preload('/models/statue.glb');

// ─── Marble Pedestal ──────────────────────────────────────────────────────────
function Pedestal({ x, z }: { x: number; z: number }) {
  const baseY = VALLEY_FLOOR_Y + 0.6;
  const mp = { color: '#ede9df' as const, roughness: 0.3, metalness: 0.03 };
  return (
    <group position={[x, baseY, z]}>
      {/* Tier 1 — wide bottom plinth */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[12, 1.2, 12]} />
        <meshStandardMaterial {...mp} />
      </mesh>
      {/* Tier 2 — transition step */}
      <mesh position={[0, 1.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[9.5, 0.8, 9.5]} />
        <meshStandardMaterial {...mp} color="#e8e4da" roughness={0.28} />
      </mesh>
      {/* Tier 3 — main column */}
      <mesh position={[0, 3.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.5, 3.5, 7.5]} />
        <meshStandardMaterial {...mp} color="#f2efe6" roughness={0.32} />
      </mesh>
      {/* Tier 4 — top cornice cap */}
      <mesh position={[0, 5.9, 0]} castShadow receiveShadow>
        <boxGeometry args={[10, 0.8, 10]} />
        <meshStandardMaterial {...mp} color="#e8e4da" roughness={0.25} />
      </mesh>
    </group>
  );
}

// ─── 3D Statue (GLB, Draco-compressed) ───────────────────────────────────────
//
// The model is revealed from bottom to top as blocks arrive.
// A per-instance THREE.Plane clip plane (in world space) handles the reveal:
//   plane normal = (0, -1, 0), constant = revealY
//   → visible where: dot((0,-1,0), P) + revealY >= 0  →  P.y <= revealY
// So increasing revealY from MODEL_BASE_Y → MODEL_BASE_Y+TARGET_HEIGHT
// progressively exposes the full model.
//
function StatueModel({
  x,
  z,
  progress,
}: {
  x: number;
  z: number;
  progress: number;
}) {
  const { scene } = useGLTF('/models/statue.glb');
  const { gl } = useThree();

  // Clone so every slot gets an independent Three.js object graph
  const clonedScene = useMemo(() => scene.clone(true), [scene]);

  // One clip plane per instance — defined in world space
  const clipPlane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, -1, 0), MODEL_BASE_Y),
    [],
  );

  // Enable per-material (local) clipping on the renderer
  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);

  // Derive scale & Y position from the model's own bounding box so it fits
  // exactly between MODEL_BASE_Y and MODEL_BASE_Y + TARGET_HEIGHT
  const { scale, posY } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(clonedScene);
    const modelH = box.max.y - box.min.y;
    const s = modelH > 0 ? TARGET_HEIGHT / modelH : 1;
    // Shift up so the model's lowest point touches the pedestal top
    const py = MODEL_BASE_Y - box.min.y * s;
    return { scale: s, posY: py };
  }, [clonedScene]);

  // Attach the clip plane to every mesh material in this clone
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

  // Slide the clip plane upward as more blocks arrive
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

// ─── Poll + Render ────────────────────────────────────────────────────────────
const API_BASE = `${window.location.origin}/api-server/api`;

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

  // statueIndex is a global counter (1, 2, 3 ... ∞).
  // Slot mapping: slotIndex = (statueIndex - 1) % STATUE_SLOTS.length
  // Per slot, keep only the LATEST statueIndex and use placedCount/total for progress.
  const progressBySlot = useMemo(() => {
    // slot → { latestStatueIndex, maxPlacedCount, total }
    const slotState = new Map<number, { latestIdx: number; maxPlaced: number; total: number }>();

    for (const pv of voxels) {
      const slotIdx = (pv.statueIndex - 1) % STATUE_SLOTS.length;
      const cur = slotState.get(slotIdx);
      if (!cur || pv.statueIndex > cur.latestIdx) {
        // New statue started on this slot — reset tracking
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

    const result = new Map<number, number>();
    for (const [slotIdx, { maxPlaced, total }] of slotState) {
      result.set(slotIdx, total > 0 ? Math.min(maxPlaced / total, 1) : 0);
    }
    return result;
  }, [voxels]);

  return (
    <group>
      {STATUE_SLOTS.map((slot, i) => {
        const progress = progressBySlot.get(i) ?? 0;
        return (
          <group key={i}>
            <Pedestal x={slot.wx} z={slot.wz} />
            {/* Only mount the model once at least one block has landed */}
            {progress > 0 && (
              <StatueModel x={slot.wx} z={slot.wz} progress={progress} />
            )}
          </group>
        );
      })}
    </group>
  );
}
