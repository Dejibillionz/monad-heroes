import React, { useRef } from 'react';
import { Sky, Clouds, Cloud } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export function Atmosphere() {
  const cloudsRef = useRef<THREE.Group>(null);
  
  useFrame((state, delta) => {
    if (cloudsRef.current) {
      cloudsRef.current.rotation.y += delta * 0.005;
    }
  });

  return (
    <>
      <Sky 
        distance={450000} 
        sunPosition={[200, 40, -100]} 
        inclination={0.2} 
        azimuth={0.25} 
        mieCoefficient={0.005}
        mieDirectionalG={0.8}
        rayleigh={1.2}
        turbidity={4}
      />
      <ambientLight intensity={0.5} />
      <directionalLight 
        position={[200, 40, -100]} 
        intensity={1.8} 
        castShadow 
        shadow-bias={-0.0001}
        shadow-camera-near={0.1}
        shadow-camera-far={2000}
        shadow-camera-left={-1000}
        shadow-camera-right={1000}
        shadow-camera-top={1000}
        shadow-camera-bottom={-1000}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
      />
      
      <group ref={cloudsRef} position={[0, 300, 0]}>
        <Clouds material={THREE.MeshLambertMaterial} limit={400} range={2000}>
          <Cloud position={[200, 50, 200]} volume={500} opacity={0.6} color="#ffffff" bounds={[200, 50, 200]} speed={0.2} seed={1} />
          <Cloud position={[-300, 20, -400]} volume={400} opacity={0.7} color="#f0f0f0" bounds={[150, 50, 150]} speed={0.1} seed={2} />
          <Cloud position={[400, 100, -500]} volume={600} opacity={0.5} color="#ffffff" bounds={[200, 50, 200]} speed={0.3} seed={3} />
          <Cloud position={[-500, 40, 500]} volume={800} opacity={0.8} color="#e0e0e0" bounds={[300, 50, 300]} speed={0.15} seed={4} />
          <Cloud position={[0, 80, 0]} volume={600} opacity={0.6} color="#ffffff" bounds={[400, 50, 400]} speed={0.25} seed={5} />
        </Clouds>
      </group>
      
      {/* Light blue haze blending into the sky */}
      <fog attach="fog" args={['#a4b9c9', 200, 1500]} />
    </>
  );
}