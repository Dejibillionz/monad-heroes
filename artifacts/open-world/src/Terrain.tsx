import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getTerrainHeight, WORLD_SIZE, WATER_LEVEL } from './worldUtils';

export function Terrain() {
  const { positions, colors, indices } = useMemo(() => {
    const size = WORLD_SIZE;
    const segments = 300; // 300x300 = 90k vertices
    const halfSize = size / 2;
    
    const positions = [];
    const colors = [];
    const indices = [];

    const colorGrass = new THREE.Color('#385227');
    const colorDirt = new THREE.Color('#4a3e35');
    const colorRock = new THREE.Color('#6c7075');
    const colorSnow = new THREE.Color('#eef2f5');
    const colorSand = new THREE.Color('#a89b74');
    const colorDeepSand = new THREE.Color('#786f55');
    
    // Generate vertices
    for (let i = 0; i <= segments; i++) {
      for (let j = 0; j <= segments; j++) {
        const x = (i / segments) * size - halfSize;
        const z = (j / segments) * size - halfSize;
        const y = getTerrainHeight(x, z);
        
        positions.push(x, y, z);
        
        // Color based on height and slope
        let c = colorGrass.clone();
        if (y < WATER_LEVEL - 5) {
          c = colorDeepSand.clone();
        } else if (y < WATER_LEVEL + 2) {
          c = colorSand.clone().lerp(colorGrass, (y - (WATER_LEVEL - 5)) / 7);
        } else if (y > 70) {
          c = colorSnow.clone();
        } else if (y > 50) {
          c = colorRock.clone().lerp(colorSnow, (y - 50)/20);
        } else if (y > 35) {
          c = colorGrass.clone().lerp(colorRock, (y - 35)/15);
        }
        
        // Add tiny random variation to break tiling
        // Not using Math.random() in render, this is inside useMemo (init only)
        const variation = (Math.random() - 0.5) * 0.05;
        c.r = Math.max(0, Math.min(1, c.r + variation));
        c.g = Math.max(0, Math.min(1, c.g + variation));
        c.b = Math.max(0, Math.min(1, c.b + variation));
        
        colors.push(c.r, c.g, c.b);
      }
    }
    
    // Generate indices
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < segments; j++) {
        const a = i * (segments + 1) + j;
        const b = i * (segments + 1) + j + 1;
        const c = (i + 1) * (segments + 1) + j;
        const d = (i + 1) * (segments + 1) + j + 1;
        
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }
    
    return {
      positions: new Float32Array(positions),
      colors: new Float32Array(colors),
      indices: new Uint32Array(indices)
    };
  }, []);

  const geometry = useMemo(() => {
     const geo = new THREE.BufferGeometry();
     geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
     geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
     geo.setIndex(new THREE.BufferAttribute(indices, 1));
     geo.computeVertexNormals(); // Crucial for lighting
     return geo;
  }, [positions, colors, indices]);

  return (
    <mesh receiveShadow castShadow geometry={geometry}>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.85} />
    </mesh>
  );
}