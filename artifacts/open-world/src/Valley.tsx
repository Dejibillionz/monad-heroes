import React, { useMemo } from 'react';
import * as THREE from 'three';
import {
  VALLEY_CENTER_X, VALLEY_CENTER_Z,
  VALLEY_HALF_LENGTH, VALLEY_HALF_WIDTH,
  VALLEY_FLOOR_Y, VALLEY_CLIFF_HEIGHT, VALLEY_CLIFF_DEPTH,
} from './worldUtils';

// ── Seeded RNG (self-contained) ───────────────────────────────────────────────
function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

// ── Cliff geometry with geological colour strata ──────────────────────────────
function buildCliffGeometry(length: number, height: number, depth: number) {
  // Use several vertical segments so vertex colours can show strata
  const geo = new THREE.BoxGeometry(depth, height, length, 2, 12, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const c = new THREE.Color();
  const rust      = new THREE.Color('#6b2e14');
  const sandstone = new THREE.Color('#b8763a');
  const ochre     = new THREE.Color('#c99b52');
  const bleached  = new THREE.Color('#c4aea0');

  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) + height / 2) / height; // 0 = base, 1 = top
    if (t < 0.18) {
      c.copy(rust);
    } else if (t < 0.45) {
      c.copy(rust).lerp(sandstone, (t - 0.18) / 0.27);
    } else if (t < 0.72) {
      c.copy(sandstone).lerp(ochre, (t - 0.45) / 0.27);
    } else {
      c.copy(ochre).lerp(bleached, (t - 0.72) / 0.28);
    }
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geo.computeVertexNormals();
  return geo;
}

// ── Desert floor geometry with warm vertex colour variation ───────────────────
function buildFloorGeometry(width: number, length: number) {
  const segs = 80;
  const geo = new THREE.PlaneGeometry(width, length, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const rand = seededRand(77331);
  const c = new THREE.Color();
  const crack  = new THREE.Color('#7a5230');
  const pale   = new THREE.Color('#c9a462');
  const ochre  = new THREE.Color('#b07c3a');

  for (let i = 0; i < pos.count; i++) {
    // Blend between crack dark and pale sandy colours
    const t = rand();
    if (t < 0.12) {
      c.copy(crack);
    } else if (t < 0.55) {
      c.copy(ochre).lerp(pale, rand());
    } else {
      c.copy(pale).lerp(ochre, rand() * 0.5);
    }
    // Slightly darker near cliff walls (shadow suggestion)
    const localX = pos.getX(i); // relative to plane centre
    const edgeProximity = Math.max(0, (Math.abs(localX) / (width / 2)) - 0.6) / 0.4;
    c.multiplyScalar(1 - edgeProximity * 0.3);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
  geo.computeVertexNormals();
  return geo;
}

// ── Main component ────────────────────────────────────────────────────────────
export function Valley() {
  const valleyLength = VALLEY_HALF_LENGTH * 2;
  const valleyWidth  = VALLEY_HALF_WIDTH  * 2;
  const wallY        = VALLEY_FLOOR_Y + VALLEY_CLIFF_HEIGHT / 2;
  const leftWallX    = VALLEY_CENTER_X - VALLEY_HALF_WIDTH  - VALLEY_CLIFF_DEPTH / 2;
  const rightWallX   = VALLEY_CENTER_X + VALLEY_HALF_WIDTH  + VALLEY_CLIFF_DEPTH / 2;

  const cliffGeo = useMemo(
    () => buildCliffGeometry(valleyLength + VALLEY_CLIFF_DEPTH, VALLEY_CLIFF_HEIGHT, VALLEY_CLIFF_DEPTH),
    [],
  );
  const floorGeo = useMemo(() => buildFloorGeometry(valleyWidth, valleyLength), []);

  // Scattered boulders along cliff bases (pre-calculated)
  const boulderData = useMemo(() => {
    const rand = seededRand(55123);
    const items: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }[] = [];
    const count = 180;
    for (let i = 0; i < count; i++) {
      const side  = i % 2 === 0 ? -1 : 1;
      const baseX = VALLEY_CENTER_X + side * (VALLEY_HALF_WIDTH - 8 - rand() * 40);
      const baseZ = VALLEY_CENTER_Z + (rand() - 0.5) * valleyLength * 0.95;
      const scale = 1.5 + rand() * 5;
      items.push({
        x: baseX,
        y: VALLEY_FLOOR_Y + scale * 0.3,
        z: baseZ,
        sx: scale * (0.7 + rand() * 0.6),
        sy: scale * (0.4 + rand() * 0.5),
        sz: scale * (0.7 + rand() * 0.6),
        ry: rand() * Math.PI,
      });
    }
    return items;
  }, [valleyLength]);

  return (
    <group>
      {/* Desert floor — sits just above the carved terrain */}
      <mesh
        geometry={floorGeo}
        position={[VALLEY_CENTER_X, VALLEY_FLOOR_Y + 0.15, VALLEY_CENTER_Z]}
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.97} metalness={0} />
      </mesh>

      {/* Left cliff wall */}
      <mesh
        geometry={cliffGeo}
        position={[leftWallX, wallY, VALLEY_CENTER_Z]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.92} metalness={0} />
      </mesh>

      {/* Right cliff wall */}
      <mesh
        geometry={cliffGeo}
        position={[rightWallX, wallY, VALLEY_CENTER_Z]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.92} metalness={0} />
      </mesh>

      {/* Base boulders along cliff walls */}
      {boulderData.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]} rotation={[0, b.ry, 0]} scale={[b.sx, b.sy, b.sz]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1.6, 1]} />
          <meshStandardMaterial color="#8a6040" roughness={0.9} />
        </mesh>
      ))}

      {/* Warm desert haze plane — large translucent amber sheet low in the valley */}
      <mesh
        position={[VALLEY_CENTER_X, VALLEY_FLOOR_Y + 1.5, VALLEY_CENTER_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[valleyWidth, valleyLength]} />
        <meshBasicMaterial color="#d4883a" transparent opacity={0.04} depthWrite={false} />
      </mesh>
    </group>
  );
}
