import React, { useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import { getTerrainHeight } from './worldUtils';

interface PlayerProps {
  setIsLocked: (locked: boolean) => void;
}

export function Player({ setIsLocked }: PlayerProps) {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  
  const moveState = useRef({
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false
  });
  
  const direction = useRef(new THREE.Vector3());

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': moveState.current.forward = true; break;
        case 'KeyS': case 'ArrowDown': moveState.current.backward = true; break;
        case 'KeyA': case 'ArrowLeft': moveState.current.left = true; break;
        case 'KeyD': case 'ArrowRight': moveState.current.right = true; break;
        case 'ShiftLeft': case 'ShiftRight': moveState.current.sprint = true; break;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': moveState.current.forward = false; break;
        case 'KeyS': case 'ArrowDown': moveState.current.backward = false; break;
        case 'KeyA': case 'ArrowLeft': moveState.current.left = false; break;
        case 'KeyD': case 'ArrowRight': moveState.current.right = false; break;
        case 'ShiftLeft': case 'ShiftRight': moveState.current.sprint = false; break;
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Initialize camera position
  useEffect(() => {
    // Start somewhere interesting (0,0 might be deep water)
    let startX = 0;
    let startZ = 0;
    let y = getTerrainHeight(startX, startZ);
    // basic loop to find land
    while (y < 2) {
      startX += 50;
      startZ += 50;
      y = getTerrainHeight(startX, startZ);
    }
    
    camera.position.set(startX, y + 2, startZ);
  }, [camera]);

  useFrame((state, delta) => {
    if (!controlsRef.current?.isLocked) return;
    
    // Clamp delta to prevent massive jumps on frame drops
    const dt = Math.min(delta, 0.1);
    
    const speed = moveState.current.sprint ? 50.0 : 18.0;
    
    const fb = (moveState.current.forward ? 1 : 0) - (moveState.current.backward ? 1 : 0);
    const lr = (moveState.current.right ? 1 : 0) - (moveState.current.left ? 1 : 0);
    
    direction.current.set(lr, 0, fb).normalize();

    if (fb !== 0) {
      controlsRef.current.moveForward(direction.current.z * speed * dt);
    }
    if (lr !== 0) {
      controlsRef.current.moveRight(direction.current.x * speed * dt);
    }
    
    // Smooth ground following
    const terrainHeight = getTerrainHeight(camera.position.x, camera.position.z);
    // Ensure we don't sink below water
    const floorHeight = Math.max(terrainHeight, -2);
    const targetY = floorHeight + 2.0; // Player eye level
    
    // Interpolate Y for smooth stairs/hills effect
    camera.position.y += (targetY - camera.position.y) * 10 * dt;
  });

  return (
    <PointerLockControls 
      ref={controlsRef} 
      onLock={() => setIsLocked(true)} 
      onUnlock={() => setIsLocked(false)} 
    />
  );
}