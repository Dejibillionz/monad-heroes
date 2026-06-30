import React, { useMemo } from 'react';
import * as THREE from 'three';
import {
  VALLEY_CENTER_X, VALLEY_CENTER_Z,
  VALLEY_HALF_LENGTH, VALLEY_HALF_WIDTH,
  VALLEY_FLOOR_Y,
} from './worldUtils';

// ── Seeded RNG ────────────────────────────────────────────────────────────────
function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

// ── Desert floor geometry with warm vertex colour variation ───────────────────
function buildFloorGeometry(width: number, length: number) {
  const geo = new THREE.PlaneGeometry(width, length, 80, 80);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors: number[] = [];
  const rand = seededRand(77331);
  const c = new THREE.Color();
  const crack = new THREE.Color('#7a5230');
  const pale  = new THREE.Color('#c9a462');
  const ochre = new THREE.Color('#b07c3a');

  for (let i = 0; i < pos.count; i++) {
    const t = rand();
    if (t < 0.12) {
      c.copy(crack);
    } else if (t < 0.55) {
      c.copy(ochre).lerp(pale, rand());
    } else {
      c.copy(pale).lerp(ochre, rand() * 0.5);
    }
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

  const floorGeo = useMemo(() => buildFloorGeometry(valleyWidth, valleyLength), []);

  // Scattered boulders across the valley floor
  const boulderData = useMemo(() => {
    const rand = seededRand(55123);
    const items: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }[] = [];
    for (let i = 0; i < 180; i++) {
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
      {/* Desert floor — sits clearly above the terrain mesh to prevent Z-fighting */}
      <mesh
        geometry={floorGeo}
        position={[VALLEY_CENTER_X, VALLEY_FLOOR_Y + 0.6, VALLEY_CENTER_Z]}
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.97} metalness={0} />
      </mesh>

      {/* Scattered boulders */}
      {boulderData.map((b, i) => (
        <mesh key={i} position={[b.x, b.y, b.z]} rotation={[0, b.ry, 0]} scale={[b.sx, b.sy, b.sz]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1.6, 1]} />
          <meshStandardMaterial color="#8a6040" roughness={0.9} />
        </mesh>
      ))}

      {/* Warm desert haze */}
      <mesh position={[VALLEY_CENTER_X, VALLEY_FLOOR_Y + 1.5, VALLEY_CENTER_Z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[valleyWidth, valleyLength]} />
        <meshBasicMaterial color="#d4883a" transparent opacity={0.04} depthWrite={false} />
      </mesh>
    </group>
  );
}
