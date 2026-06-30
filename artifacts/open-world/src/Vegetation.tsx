import React, { useMemo, useRef, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { getTerrainHeight, WORLD_SIZE, WATER_LEVEL, isInValley } from './worldUtils';

// Seeded pseudo-random to avoid Math.random in render and ensure stable output
function seededRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

function buildInstances(
  count: number,
  seed: number,
  filter: (x: number, z: number, y: number, rand: () => number) => THREE.Object3D | null
) {
  const rand = seededRand(seed);
  const half = WORLD_SIZE * 0.45;
  const tempObj = new THREE.Object3D();
  const matrices: THREE.Matrix4[] = [];

  // Try up to count*6 candidates — avoids infinite while-loop on tight filters
  const maxTries = count * 6;
  for (let i = 0; i < maxTries && matrices.length < count; i++) {
    const x = (rand() - 0.5) * 2 * half;
    const z = (rand() - 0.5) * 2 * half;
    const y = getTerrainHeight(x, z);
    const obj = filter(x, z, y, rand);
    if (obj) {
      obj.updateMatrix();
      matrices.push(obj.matrix.clone());
    }
  }

  // Pad remaining slots with scaled-to-zero matrices (hidden)
  tempObj.scale.set(0, 0, 0);
  tempObj.position.set(0, -9999, 0);
  tempObj.updateMatrix();
  while (matrices.length < count) matrices.push(tempObj.matrix.clone());

  return matrices;
}

export function Vegetation() {
  const TREE_COUNT = 1200;
  const ROCK_COUNT = 400;
  const GRASS_COUNT = 5000;

  // --- Trees ---
  const treeData = useMemo(() => {
    const rand = seededRand(42);
    const leafColors: THREE.Color[] = [];
    const trunkColors: THREE.Color[] = [];
    const matrices = buildInstances(TREE_COUNT, 42, (x, z, y, r) => {
      if (isInValley(x, z)) return null;
      if (y <= WATER_LEVEL + 4 || y >= 46) return null;
      const slope = Math.abs(y - getTerrainHeight(x + 2, z));
      if (slope >= 1.5) return null;
      const obj = new THREE.Object3D();
      const scale = 0.8 + r() * 2.2;
      obj.position.set(x, y, z);
      obj.rotation.set((r() - 0.5) * 0.1, r() * Math.PI * 2, (r() - 0.5) * 0.1);
      obj.scale.set(scale, scale * (0.8 + r() * 0.5), scale);
      leafColors.push(new THREE.Color().setHSL(0.28 + r() * 0.08, 0.5 + r() * 0.3, 0.15 + r() * 0.1));
      trunkColors.push(new THREE.Color().setHSL(0.08 + r() * 0.04, 0.4 + r() * 0.2, 0.1 + r() * 0.05));
      return obj;
    });
    return { matrices, leafColors, trunkColors };
  }, []);

  const leafGeo = useMemo(() => {
    const geo = new THREE.ConeGeometry(2.5, 12, 5);
    geo.translate(0, 7.5, 0);
    return geo;
  }, []);

  const trunkGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.4, 0.6, 3, 5);
    geo.translate(0, 1.5, 0);
    return geo;
  }, []);

  // --- Rocks ---
  const rockMatrices = useMemo(() =>
    buildInstances(ROCK_COUNT, 99, (x, z, y, r) => {
      if (y <= WATER_LEVEL - 2) return null;
      const obj = new THREE.Object3D();
      const scale = 0.3 + r() * 2.5;
      obj.position.set(x, y - 0.5 * scale, z);
      obj.scale.set(scale, scale * (0.5 + r() * 0.7), scale * (0.8 + r() * 0.4));
      obj.rotation.set(r() * Math.PI, r() * Math.PI, r() * Math.PI);
      return obj;
    }), []);

  // --- Grass ---
  const grassData = useMemo(() => {
    const grassColors: THREE.Color[] = [];
    const matrices = buildInstances(GRASS_COUNT, 77, (x, z, y, r) => {
      if (y <= WATER_LEVEL + 1 || y >= 38) return null;
      const obj = new THREE.Object3D();
      const scale = 0.5 + r() * 1.2;
      obj.position.set(x, y, z);
      obj.rotation.set((r() - 0.5) * 0.4, r() * Math.PI, (r() - 0.5) * 0.4);
      obj.scale.set(scale, scale * (0.5 + r() * 1.5), scale);
      grassColors.push(new THREE.Color().setHSL(0.24 + r() * 0.08, 0.6 + r() * 0.3, 0.2 + r() * 0.15));
      return obj;
    });
    return { matrices, grassColors };
  }, []);

  const grassGeo = useMemo(() => {
    const geo = new THREE.ConeGeometry(0.3, 2, 3);
    geo.translate(0, 1, 0);
    return geo;
  }, []);

  const leafMeshRef = useRef<THREE.InstancedMesh>(null);
  const trunkMeshRef = useRef<THREE.InstancedMesh>(null);
  const rockMeshRef = useRef<THREE.InstancedMesh>(null);
  const grassMeshRef = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const { matrices: tm, leafColors, trunkColors } = treeData;
    if (leafMeshRef.current && trunkMeshRef.current) {
      for (let i = 0; i < TREE_COUNT; i++) {
        leafMeshRef.current.setMatrixAt(i, tm[i]);
        trunkMeshRef.current.setMatrixAt(i, tm[i]);
        if (leafColors[i]) leafMeshRef.current.setColorAt(i, leafColors[i]);
        if (trunkColors[i]) trunkMeshRef.current.setColorAt(i, trunkColors[i]);
      }
      leafMeshRef.current.instanceMatrix.needsUpdate = true;
      trunkMeshRef.current.instanceMatrix.needsUpdate = true;
      if (leafMeshRef.current.instanceColor) leafMeshRef.current.instanceColor.needsUpdate = true;
      if (trunkMeshRef.current.instanceColor) trunkMeshRef.current.instanceColor.needsUpdate = true;
    }
    if (rockMeshRef.current) {
      for (let i = 0; i < ROCK_COUNT; i++) {
        rockMeshRef.current.setMatrixAt(i, rockMatrices[i]);
      }
      rockMeshRef.current.instanceMatrix.needsUpdate = true;
    }
    const { matrices: gm, grassColors } = grassData;
    if (grassMeshRef.current) {
      for (let i = 0; i < GRASS_COUNT; i++) {
        grassMeshRef.current.setMatrixAt(i, gm[i]);
        if (grassColors[i]) grassMeshRef.current.setColorAt(i, grassColors[i]);
      }
      grassMeshRef.current.instanceMatrix.needsUpdate = true;
      if (grassMeshRef.current.instanceColor) grassMeshRef.current.instanceColor.needsUpdate = true;
    }
  }, [treeData, rockMatrices, grassData]);

  return (
    <>
      <instancedMesh ref={leafMeshRef} args={[leafGeo, undefined, TREE_COUNT]} castShadow receiveShadow>
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={trunkMeshRef} args={[trunkGeo, undefined, TREE_COUNT]} castShadow receiveShadow>
        <meshStandardMaterial roughness={1.0} />
      </instancedMesh>

      <instancedMesh ref={rockMeshRef} args={[undefined, undefined, ROCK_COUNT]} castShadow receiveShadow>
        <dodecahedronGeometry args={[2, 1]} />
        <meshStandardMaterial color="#6a6d73" roughness={0.85} />
      </instancedMesh>

      <instancedMesh ref={grassMeshRef} args={[grassGeo, undefined, GRASS_COUNT]} receiveShadow>
        <meshStandardMaterial roughness={1.0} side={THREE.DoubleSide} />
      </instancedMesh>
    </>
  );
}
