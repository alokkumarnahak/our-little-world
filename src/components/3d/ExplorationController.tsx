import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useKeyboardControls } from '../../hooks/useKeyboardControls';
import { getTerrainHeight, WATER_LEVEL } from '../../utils/terrainMath';
import { useWorldStore } from '../../store/worldStore';

export const ExplorationController: React.FC = () => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const keys = useKeyboardControls();

  const cameraMode = useWorldStore((state) => state.settings.cameraMode);
  const setCameraMode = useWorldStore((state) => state.setCameraMode);
  const updateLocalPlayer = useWorldStore((state) => state.updateLocalPlayer);

  // Player position vector in the valley
  const playerPos = useRef(new THREE.Vector3(0, 4.2, 15));
  const velocity = useRef(new THREE.Vector3());
  const cameraAngle = useRef(0);

  // Listen for 'KeyC' to toggle camera modes
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyC') {
        const modes = ['explore_walk', 'first_person', 'cinematic_glide'] as const;
        const currentIdx = modes.indexOf(cameraMode as any);
        const nextMode = modes[(currentIdx + 1) % modes.length];
        setCameraMode(nextMode);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cameraMode, setCameraMode]);

  // Frame update: calculate movement & terrain alignment
  useFrame((_state, delta) => {
    const clampedDelta = Math.min(delta, 0.1);
    const speed = keys.run ? 14.0 : 6.0;

    // Movement direction vector
    const moveDir = new THREE.Vector3();

    // Get camera's forward horizontal direction
    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();

    // Right vector
    const right = new THREE.Vector3();
    right.crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

    if (keys.forward) moveDir.add(forward);
    if (keys.backward) moveDir.sub(forward);
    if (keys.right) moveDir.add(right);
    if (keys.left) moveDir.sub(right);

    const isMoving = moveDir.lengthSq() > 0;
    if (isMoving) {
      moveDir.normalize();
      velocity.current.lerp(moveDir.multiplyScalar(speed), clampedDelta * 7);
    } else {
      velocity.current.lerp(new THREE.Vector3(0, 0, 0), clampedDelta * 9);
    }

    // Apply horizontal velocity
    playerPos.current.x += velocity.current.x * clampedDelta;
    playerPos.current.z += velocity.current.z * clampedDelta;

    // Sample terrain elevation at current (x, z)
    const groundHeight = getTerrainHeight(playerPos.current.x, playerPos.current.z);
    
    // Prevent sinking into deep water below water level
    const effectiveHeight = Math.max(groundHeight, WATER_LEVEL - 0.2);

    // Smoothly adjust player Y to terrain height
    const targetY = effectiveHeight + 1.7; // 1.7m eye/standing level
    playerPos.current.y = THREE.MathUtils.lerp(playerPos.current.y, targetY, clampedDelta * 10);

    // Keep global store updated for UI and future multiplayer sync
    updateLocalPlayer({
      position: [playerPos.current.x, playerPos.current.y, playerPos.current.z],
      isMoving,
      isRunning: keys.run,
    });

    // Handle different camera modes
    if (controlsRef.current) {
      if (cameraMode === 'cinematic_glide') {
        // Slow cinematic orbit tracking
        cameraAngle.current += clampedDelta * 0.15;
        const glideRadius = 35;
        const glideX = playerPos.current.x + Math.cos(cameraAngle.current) * glideRadius;
        const glideZ = playerPos.current.z + Math.sin(cameraAngle.current) * glideRadius;
        const glideY = playerPos.current.y + 12;

        camera.position.lerp(new THREE.Vector3(glideX, glideY, glideZ), clampedDelta * 3);
        controlsRef.current.target.lerp(playerPos.current, clampedDelta * 5);
      } else if (cameraMode === 'first_person') {
        // First person: camera at player eye level
        controlsRef.current.target.copy(playerPos.current);
        controlsRef.current.minDistance = 0.1;
        controlsRef.current.maxDistance = 1.0;
      } else {
        // explore_walk (Third-person follow / orbit)
        controlsRef.current.minDistance = 2.5;
        controlsRef.current.maxDistance = 25.0;
        
        // Target player with smooth damping
        controlsRef.current.target.lerp(playerPos.current, clampedDelta * 8);

        // Keep camera above ground level
        const camGround = getTerrainHeight(camera.position.x, camera.position.z);
        if (camera.position.y < camGround + 1.2) {
          camera.position.y = camGround + 1.2;
        }
      }

      controlsRef.current.update();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.06}
      maxPolarAngle={Math.PI / 2 - 0.02} // Do not clip beneath the valley ground
      minDistance={1.5}
      maxDistance={40.0}
    />
  );
};
