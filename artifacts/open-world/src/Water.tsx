import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WORLD_SIZE, WATER_LEVEL } from './worldUtils';

export function Water() {
  const waterRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!waterRef.current) return;
    const positions = waterRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const time = state.clock.elapsedTime;

    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const z = positions.getY(i); // plane is rotated so Y stores Z
      const wave1 = Math.sin(x * 0.04 + time * 0.7) * 0.5;
      const wave2 = Math.cos(z * 0.06 + time * 0.5) * 0.4;
      positions.setZ(i, wave1 + wave2);
    }
    positions.needsUpdate = true;
    // No computeVertexNormals() — too expensive per frame; slight flat shading is acceptable
  });

  return (
    <mesh
      ref={waterRef}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, WATER_LEVEL, 0]}
      receiveShadow
    >
      {/* Lower segment count (30x30) keeps vertex updates fast */}
      <planeGeometry args={[WORLD_SIZE, WORLD_SIZE, 30, 30]} />
      <meshPhysicalMaterial
        color="#1a7a9a"
        transparent
        opacity={0.82}
        roughness={0.05}
        metalness={0.15}
        transmission={0.5}
        thickness={4}
      />
    </mesh>
  );
}
