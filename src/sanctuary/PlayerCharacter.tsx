import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore, livePlayerState } from '../store/sanctuaryStore';

/**
 * Stylized 3D Traveler Character representing the user exploring Our Little World.
 * - Driven at 60fps via `livePlayerState` (zero React re-renders during movement)
 * - Smoothly animates walking, running, idle breathing, and seated resting poses
 * - Automatically hides in first-person camera mode
 */
export const PlayerCharacter: React.FC = () => {
  const cameraMode = useSanctuaryStore((s) => s.cameraMode);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const scarfTailRef = useRef<THREE.Mesh>(null);

  const stridePhase = useRef(0);
  const currentYaw = useRef(livePlayerState.yaw);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();

    if (!rootRef.current) return;

    const { x, y, z, yaw, speed, isResting } = livePlayerState;

    // Eye height is +1.7m standing, +1.15m seated
    const footY = isResting ? y - 1.15 : y - 1.7;
    rootRef.current.position.set(x, footY, z);

    // Shortest-arc smooth yaw rotation
    let diff = yaw - currentYaw.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    currentYaw.current += diff * Math.min(1, dt * 10);
    rootRef.current.rotation.y = currentYaw.current;

    if (isResting) {
      // Seated relaxed pose
      if (bodyRef.current) {
        bodyRef.current.position.y = -0.34 + Math.sin(t * 1.4) * 0.012;
        bodyRef.current.rotation.x = 0.05;
      }
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, -Math.PI * 0.46, dt * 8);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -Math.PI * 0.46, dt * 8);
      }
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -0.35, dt * 8);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -0.35, dt * 8);
      }
      if (headRef.current) {
        headRef.current.rotation.y = Math.sin(t * 0.6) * 0.08;
      }
      if (scarfTailRef.current) {
        scarfTailRef.current.rotation.x = 0.25 + Math.sin(t * 2.0) * 0.05;
      }
      return;
    }

    // Walking / Running / Idle gait
    const moveBlend = Math.min(1, speed / 4.5);
    const freq = speed > 7.5 ? 10.5 : 7.0;
    stridePhase.current += dt * freq * (0.2 + moveBlend * 0.9);
    const swing = Math.sin(stridePhase.current) * 0.62 * moveBlend;
    const bob = Math.abs(Math.cos(stridePhase.current)) * 0.055 * moveBlend + Math.sin(t * 2.0) * 0.012 * (1 - moveBlend);

    if (bodyRef.current) {
      bodyRef.current.position.y = bob;
      bodyRef.current.rotation.x = moveBlend * (speed > 7.5 ? 0.14 : 0.06);
    }

    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, swing, dt * 14);
      rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, -swing, dt * 14);
    }

    if (leftArmRef.current && rightArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -swing * 0.85, dt * 14);
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, swing * 0.85, dt * 14);
    }

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.8) * 0.04 * (1 - moveBlend);
    }

    if (scarfTailRef.current) {
      scarfTailRef.current.rotation.x = 0.18 + moveBlend * 0.45 + Math.sin(t * 3.5 + stridePhase.current) * 0.09;
    }
  });

  if (cameraMode === 'first_person') {
    return null;
  }

  return (
    <group ref={rootRef} name="player-character">
      <group ref={bodyRef}>
        {/* Torso: Warm Cream Traveler Sweater */}
        <mesh position={[0, 1.06, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[0.17, 0.34, 6, 12]} />
          <meshStandardMaterial color="#e8dfd1" roughness={0.85} />
        </mesh>

        {/* Sage-Olive Traveler Scarf Collar & Trailing Tail */}
        <mesh position={[0, 1.32, 0]} rotation={[0.08, 0, 0]} castShadow>
          <torusGeometry args={[0.145, 0.045, 8, 16]} />
          <meshStandardMaterial color="#4a7c59" roughness={0.88} />
        </mesh>
        <mesh ref={scarfTailRef} position={[0.06, 1.15, -0.17]} rotation={[0.25, 0, -0.08]} castShadow>
          <boxGeometry args={[0.1, 0.34, 0.035]} />
          <meshStandardMaterial color="#4a7c59" roughness={0.88} />
        </mesh>

        {/* Head & Hair (+Z is forward face) */}
        <group ref={headRef} position={[0, 1.54, 0]}>
          <mesh castShadow receiveShadow>
            <sphereGeometry args={[0.165, 16, 16]} />
            <meshStandardMaterial color="#e6bfa0" roughness={0.72} />
          </mesh>
          {/* Chestnut Hair Cap */}
          <mesh position={[0, 0.045, -0.02]} scale={[1.05, 0.95, 1.04]} castShadow>
            <sphereGeometry args={[0.168, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
            <meshStandardMaterial color="#3d2b22" roughness={0.88} />
          </mesh>
          {/* Eyes facing +Z */}
          <mesh position={[-0.055, 0.01, 0.148]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshStandardMaterial color="#1f1b18" roughness={0.4} />
          </mesh>
          <mesh position={[0.055, 0.01, 0.148]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshStandardMaterial color="#1f1b18" roughness={0.4} />
          </mesh>
        </group>

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.22, 1.24, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow>
            <capsuleGeometry args={[0.052, 0.32, 4, 8]} />
            <meshStandardMaterial color="#dfd4c4" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.39, 0]} castShadow>
            <sphereGeometry args={[0.048, 8, 8]} />
            <meshStandardMaterial color="#e6bfa0" roughness={0.72} />
          </mesh>
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.22, 1.24, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow>
            <capsuleGeometry args={[0.052, 0.32, 4, 8]} />
            <meshStandardMaterial color="#dfd4c4" roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.39, 0]} castShadow>
            <sphereGeometry args={[0.048, 8, 8]} />
            <meshStandardMaterial color="#e6bfa0" roughness={0.72} />
          </mesh>
        </group>

        {/* Left Leg & Leather Boot */}
        <group ref={leftLegRef} position={[-0.095, 0.76, 0]}>
          <mesh position={[0, -0.28, 0]} castShadow>
            <capsuleGeometry args={[0.068, 0.44, 4, 8]} />
            <meshStandardMaterial color="#2f3a45" roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.62, 0.035]} scale={[0.9, 0.75, 1.45]} castShadow>
            <boxGeometry args={[0.13, 0.14, 0.16]} />
            <meshStandardMaterial color="#5c3d28" roughness={0.88} />
          </mesh>
        </group>

        {/* Right Leg & Leather Boot */}
        <group ref={rightLegRef} position={[0.095, 0.76, 0]}>
          <mesh position={[0, -0.28, 0]} castShadow>
            <capsuleGeometry args={[0.068, 0.44, 4, 8]} />
            <meshStandardMaterial color="#2f3a45" roughness={0.86} />
          </mesh>
          <mesh position={[0, -0.62, 0.035]} scale={[0.9, 0.75, 1.45]} castShadow>
            <boxGeometry args={[0.13, 0.14, 0.16]} />
            <meshStandardMaterial color="#5c3d28" roughness={0.88} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
