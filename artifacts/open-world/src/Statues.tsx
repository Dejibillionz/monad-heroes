import { useEffect, useRef, useState, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VALLEY_FLOOR_Y } from './worldUtils';

interface PlacedVoxel {
  statueIndex: number;
  voxel: { x: number; y: number; z: number };
  placedCount: number;
  total: number;
}

const POLL_MS = 1000;

const PEDESTAL_HEIGHT   = 6.3;
const PEDESTAL_BOTTOM_Y = VALLEY_FLOOR_Y + 0.6;
const MODEL_BASE_Y      = PEDESTAL_BOTTOM_Y + PEDESTAL_HEIGHT;
const TARGET_HEIGHT     = 22;

// First 25 % of progress builds the pedestal; remaining 75 % reveals the statue.
const PEDESTAL_FRACTION = 0.25;

const STATUE_SLOTS = [
  { wx: 550, wz: -1230 },
  { wx: 700, wz: -1230 },
  { wx: 850, wz: -1230 },
  { wx: 550, wz: -1060 },
  { wx: 700, wz: -1060 },
  { wx: 850, wz: -1060 },
];

const N = STATUE_SLOTS.length;

useGLTF.preload('/models/statue.glb');

function splitProgress(overall: number) {
  const ped  = Math.min(overall / PEDESTAL_FRACTION, 1);
  const stat = Math.max(0, (overall - PEDESTAL_FRACTION) / (1 - PEDESTAL_FRACTION));
  return { pedestalProgress: ped, statueProgress: stat };
}

// ─── Marble Pedestal (reveals bottom → top via clip plane) ─────────────────

function Pedestal({ x, z, progress }: { x: number; z: number; progress: number }) {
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
      <mesh position={[0, 0.6,  0]} castShadow receiveShadow>
        <boxGeometry args={[12, 1.2, 12]} />
        <meshStandardMaterial {...t1} />
      </mesh>
      <mesh position={[0, 1.6,  0]} castShadow receiveShadow>
        <boxGeometry args={[9.5, 0.8, 9.5]} />
        <meshStandardMaterial {...t2} />
      </mesh>
      <mesh position={[0, 3.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.5, 3.5, 7.5]} />
        <meshStandardMaterial {...t3} />
      </mesh>
      <mesh position={[0, 5.9,  0]} castShadow receiveShadow>
        <boxGeometry args={[10, 0.8, 10]} />
        <meshStandardMaterial {...t2} />
      </mesh>
    </group>
  );
}

// ─── 3D Statue (reveals bottom → top via clip plane) ──────────────────────

function StatueModel({ x, z, progress }: { x: number; z: number; progress: number }) {
  const { scene } = useGLTF('/models/statue.glb');
  const clonedScene = useMemo(() => {
    const clone = scene.clone(true);
    // Deep-clone every material so instances don't share material objects.
    // Without this, applying a clip plane on one instance overwrites the
    // shared material on all other instances.
    clone.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      if (Array.isArray(child.material)) {
        child.material = child.material.map((m: THREE.Material) => m.clone());
      } else if (child.material) {
        child.material = child.material.clone();
      }
    });
    return clone;
  }, [scene]);

  const clipPlane = useMemo(
    () => new THREE.Plane(new THREE.Vector3(0, -1, 0), MODEL_BASE_Y),
    [],
  );

  const { scale, posY } = useMemo(() => {
    const box = new THREE.Box3().setFromObject(clonedScene);
    const h   = box.max.y - box.min.y;
    const s   = h > 0 ? TARGET_HEIGHT / h : 1;
    return { scale: s, posY: MODEL_BASE_Y - box.min.y * s };
  }, [clonedScene]);

  useEffect(() => {
    clonedScene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const apply = (mat: THREE.Material) => {
        mat.clippingPlanes = [clipPlane];
        mat.clipShadows    = true;
        mat.needsUpdate    = true;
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
      rotation={[0, Math.PI / 2, 0]}
      scale={scale}
      castShadow
      receiveShadow
    />
  );
}

// ─── Completion beam (golden light pillar when a statue finishes) ──────────

const BEAM_DURATION = 4.0; // seconds

function CompletionBeam({ x, z }: { x: number; z: number }) {
  const beamRef    = useRef<THREE.Mesh>(null);
  const glowRef    = useRef<THREE.Mesh>(null);
  const lightRef   = useRef<THREE.PointLight>(null);
  const startedAt  = useRef(performance.now() / 1000);

  useFrame(() => {
    const elapsed = performance.now() / 1000 - startedAt.current;
    const t       = Math.min(elapsed / BEAM_DURATION, 1);       // 0 → 1
    const fade    = 1 - t;                                       // 1 → 0
    const eased   = 1 - (1 - t) * (1 - t);                     // ease-in

    if (beamRef.current) {
      const mat = beamRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity             = fade * 0.85;
      beamRef.current.scale.y = 1 + eased * 2;   // beam stretches upward
    }
    if (glowRef.current) {
      const mat = glowRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity             = fade * 0.6;
      glowRef.current.scale.x = 1 + eased * 1.5;
      glowRef.current.scale.z = 1 + eased * 1.5;
    }
    if (lightRef.current) {
      lightRef.current.intensity = fade * 12;
    }
  });

  const BEAM_HEIGHT = 120;

  return (
    <group position={[x, MODEL_BASE_Y, z]}>
      {/* Vertical light pillar */}
      <mesh ref={beamRef} position={[0, BEAM_HEIGHT / 2, 0]}>
        <cylinderGeometry args={[1.2, 2.5, BEAM_HEIGHT, 12, 1, true]} />
        <meshBasicMaterial
          color="#ffe066"
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      {/* Base glow ring */}
      <mesh ref={glowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}>
        <ringGeometry args={[3, 10, 32]} />
        <meshBasicMaterial
          color="#ffcc00"
          transparent
          opacity={0.6}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Point light to illuminate surrounding geometry */}
      <pointLight
        ref={lightRef}
        color="#ffd060"
        intensity={12}
        distance={80}
        decay={2}
      />
    </group>
  );
}

// ─── Polling + session-aware progress tracking ─────────────────────────────
//
// We only track the CURRENTLY ACTIVE statue in this browser session.
// Historical completed statues in the ring buffer are intentionally ignored
// so that only ONE slot builds at a time — sequentially, in order.
//
// When a statue completes, its slot stays at 1.0 forever (within this session)
// and the next slot begins building from 0.
//
const API_BASE = `${window.location.origin}/api-server/api`;

// Each entry: { id: unique key, slotIdx } — rendered until BEAM_DURATION elapses
interface BeamEntry { id: number; slotIdx: number }
let beamIdCounter = 0;

export function Statues() {
  // Per-slot progress for this session (0 = empty, 1 = complete)
  const [slotProgress, setSlotProgress] = useState<number[]>(new Array(N).fill(0));
  const prevProgressRef = useRef<number[]>(new Array(N).fill(0));

  // Active completion beams
  const [beams, setBeams] = useState<BeamEntry[]>([]);

  // The statueIndex we are currently watching build
  const currentStatueRef = useRef<number | null>(null);
  const sinceRef         = useRef(-1);
  const timerRef         = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef       = useRef(true);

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

          const batch = data.voxels;
          sinceRef.current = data.nextSince;

          if (batch.length > 0) {
            // Detect API server restart: if the highest incoming statueIndex is
            // far below what we've seen, the server has been reset — start fresh.
            const maxInBatch = Math.max(...batch.map(pv => pv.statueIndex));
            const isReset =
              currentStatueRef.current !== null &&
              maxInBatch < currentStatueRef.current - N;

            if (isReset || data.resync) {
              currentStatueRef.current = null;
            }

            // Advance to the highest statueIndex seen so far
            if (
              currentStatueRef.current === null ||
              maxInBatch > currentStatueRef.current
            ) {
              currentStatueRef.current = maxInBatch;
            }

            const currentIdx = currentStatueRef.current!;
            const currentSlot = (currentIdx - 1) % N;

            // Compute the best progress for the current statue from this batch
            let maxPlaced = 0;
            let total = 115;
            for (const pv of batch) {
              if (pv.statueIndex === currentIdx && pv.placedCount > maxPlaced) {
                maxPlaced = pv.placedCount;
                total     = pv.total;
              }
            }

            if (maxPlaced > 0) {
              const progress = Math.min(maxPlaced / total, 1);
              setSlotProgress(prev => {
                if (progress <= prev[currentSlot]) return prev; // no change
                const next = [...prev];
                next[currentSlot] = progress;
                return next;
              });
            }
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

  // Detect 0→1 transitions and fire a completion beam for each
  useEffect(() => {
    const newBeams: BeamEntry[] = [];
    for (let i = 0; i < N; i++) {
      if (slotProgress[i] >= 1 && prevProgressRef.current[i] < 1) {
        newBeams.push({ id: beamIdCounter++, slotIdx: i });
      }
    }
    prevProgressRef.current = [...slotProgress];

    if (newBeams.length === 0) return;
    setBeams(prev => [...prev, ...newBeams]);

    // Remove each beam after it finishes animating
    const timer = setTimeout(() => {
      const ids = new Set(newBeams.map(b => b.id));
      setBeams(prev => prev.filter(b => !ids.has(b.id)));
    }, (BEAM_DURATION + 0.2) * 1000);

    return () => clearTimeout(timer);
  }, [slotProgress]);

  return (
    <group>
      {STATUE_SLOTS.map((slot, i) => {
        const overall = slotProgress[i];
        if (overall <= 0) return null;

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

      {/* Completion beams — one per slot that just hit 1.0 */}
      {beams.map(beam => {
        const slot = STATUE_SLOTS[beam.slotIdx];
        return (
          <CompletionBeam key={beam.id} x={slot.wx} z={slot.wz} />
        );
      })}
    </group>
  );
}
