import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore, livePlayerState } from '../store/sanctuaryStore';

/**
 * Articulated Human Traveler Character (~1.72m, ~7.5 heads tall):
 * - Anatomical head (jawline, ears, nose, brows, sclera+iris eyes, layered hair, neck)
 * - Sculpted shoulders, chest, waist/belt, collar & sage-olive scarf
 * - 2-segment arms (shoulder + elbow + hand) and 2-segment legs (hip + knee + shoe)
 * - Driven at 60fps via `livePlayerState` with natural walk/run/idle/seated animations
 */
export const PlayerCharacter: React.FC = () => {
  const cameraMode = useSanctuaryStore((s) => s.cameraMode);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const scarfTailRef = useRef<THREE.Mesh>(null);

  const leftShoulderRef = useRef<THREE.Group>(null);
  const rightShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);

  const leftHipRef = useRef<THREE.Group>(null);
  const rightHipRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);

  const stridePhase = useRef(0);
  const currentYaw = useRef(livePlayerState.yaw);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    if (!rootRef.current) return;

    const { x, y, z, yaw, speed, isResting } = livePlayerState;

    // Standing eye level is +1.70m; seated eye level is +1.15m
    const footY = isResting ? y - 1.15 : y - 1.7;
    rootRef.current.position.set(x, footY, z);

    // Shortest-arc smooth yaw rotation
    let diff = yaw - currentYaw.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    currentYaw.current += diff * Math.min(1, dt * 10);
    rootRef.current.rotation.y = currentYaw.current;

    if (isResting) {
      // Natural seated human posture: thighs forward, shins hanging down at the knees
      if (bodyRef.current) {
        bodyRef.current.position.y = -0.34 + Math.sin(t * 1.4) * 0.008;
      }
      if (torsoRef.current) {
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, 0.04, dt * 8);
        torsoRef.current.rotation.y = THREE.MathUtils.lerp(torsoRef.current.rotation.y, 0, dt * 8);
      }
      if (leftHipRef.current && rightHipRef.current) {
        leftHipRef.current.rotation.x = THREE.MathUtils.lerp(leftHipRef.current.rotation.x, -Math.PI * 0.46, dt * 8);
        rightHipRef.current.rotation.x = THREE.MathUtils.lerp(rightHipRef.current.rotation.x, -Math.PI * 0.46, dt * 8);
      }
      if (leftKneeRef.current && rightKneeRef.current) {
        leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, Math.PI * 0.44, dt * 8);
        rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, Math.PI * 0.44, dt * 8);
      }
      if (leftShoulderRef.current && rightShoulderRef.current) {
        leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.x, -0.26, dt * 8);
        rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.x, -0.26, dt * 8);
      }
      if (leftElbowRef.current && rightElbowRef.current) {
        leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, -0.45, dt * 8);
        rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, -0.45, dt * 8);
      }
      if (headRef.current) {
        headRef.current.rotation.y = Math.sin(t * 0.55) * 0.08;
      }
      if (scarfTailRef.current) {
        scarfTailRef.current.rotation.x = 0.22 + Math.sin(t * 2.0) * 0.04;
      }
      return;
    }

    // Walking / Running / Idle human gait
    const moveBlend = Math.min(1, speed / 4.5);
    const isRunning = speed > 7.5;
    const freq = isRunning ? 10.5 : 7.0;
    stridePhase.current += dt * freq * (0.18 + moveBlend * 0.92);

    const s = Math.sin(stridePhase.current);
    const c = Math.cos(stridePhase.current);
    const swing = s * (isRunning ? 0.72 : 0.52) * moveBlend;
    const bob =
      Math.abs(c) * (isRunning ? 0.065 : 0.04) * moveBlend +
      Math.sin(t * 2.1) * 0.009 * (1 - moveBlend);

    if (bodyRef.current) {
      bodyRef.current.position.y = bob;
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.x = moveBlend * (isRunning ? 0.14 : 0.05);
      torsoRef.current.rotation.y = -s * 0.06 * moveBlend;
    }

    if (leftHipRef.current && rightHipRef.current) {
      leftHipRef.current.rotation.x = THREE.MathUtils.lerp(leftHipRef.current.rotation.x, swing, dt * 14);
      rightHipRef.current.rotation.x = THREE.MathUtils.lerp(rightHipRef.current.rotation.x, -swing, dt * 14);
    }

    // Natural knee bend during stride (bent when leg swings forward/back)
    if (leftKneeRef.current && rightKneeRef.current) {
      const lKnee = Math.max(0.04, (isRunning ? 0.85 : 0.48) * Math.max(0, -s + 0.35) * moveBlend);
      const rKnee = Math.max(0.04, (isRunning ? 0.85 : 0.48) * Math.max(0, s + 0.35) * moveBlend);
      leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, lKnee, dt * 14);
      rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, rKnee, dt * 14);
    }

    if (leftShoulderRef.current && rightShoulderRef.current) {
      leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.x, -swing * 0.72, dt * 14);
      rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.x, swing * 0.72, dt * 14);
    }

    if (leftElbowRef.current && rightElbowRef.current) {
      const elbowRest = -0.14 - moveBlend * (isRunning ? 0.72 : 0.28);
      leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, elbowRest, dt * 12);
      rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, elbowRest, dt * 12);
    }

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.75) * 0.04 * (1 - moveBlend);
    }

    if (scarfTailRef.current) {
      scarfTailRef.current.rotation.x = 0.16 + moveBlend * 0.42 + Math.sin(t * 3.4 + stridePhase.current) * 0.08;
    }
  });

  if (cameraMode === 'first_person') {
    return null;
  }

  return (
    <group ref={rootRef} name="player-character">
      <group ref={bodyRef}>
        {/* Pelvis / Hip Block (y = 0.84m) */}
        <mesh position={[0, 0.84, 0]} scale={[1.15, 0.75, 0.82]} castShadow receiveShadow>
          <sphereGeometry args={[0.135, 12, 10]} />
          <meshStandardMaterial color="#2b3642" roughness={0.86} />
        </mesh>

        {/* Leather Belt & Brass Buckle */}
        <mesh position={[0, 0.905, 0]} scale={[1.18, 1, 0.85]} castShadow>
          <cylinderGeometry args={[0.13, 0.134, 0.045, 14]} />
          <meshStandardMaterial color="#3b281c" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.905, 0.114]}>
          <boxGeometry args={[0.045, 0.036, 0.015]} />
          <meshStandardMaterial color="#c9a55a" roughness={0.35} metalness={0.6} />
        </mesh>

        {/* Articulated Upper Torso, Neck, Head & Arms */}
        <group ref={torsoRef} position={[0, 0.91, 0]}>
          {/* Lower Waist -> Chest Tapered Jacket/Sweater */}
          <mesh position={[0, 0.21, 0]} scale={[1.22, 1, 0.82]} castShadow receiveShadow>
            <cylinderGeometry args={[0.148, 0.125, 0.42, 14]} />
            <meshStandardMaterial color="#e6ddd0" roughness={0.84} />
          </mesh>
          {/* Rounded Shoulder Yoke */}
          <mesh position={[0, 0.405, 0]} scale={[1.45, 0.48, 0.78]} castShadow receiveShadow>
            <sphereGeometry args={[0.145, 14, 10]} />
            <meshStandardMaterial color="#e6ddd0" roughness={0.84} />
          </mesh>

          {/* Sage-Olive Traveler Scarf */}
          <mesh position={[0, 0.455, 0]} rotation={[0.1, 0, 0]} castShadow>
            <torusGeometry args={[0.095, 0.036, 8, 16]} />
            <meshStandardMaterial color="#4a7c59" roughness={0.88} />
          </mesh>
          <mesh ref={scarfTailRef} position={[0.055, 0.31, -0.135]} rotation={[0.22, 0, -0.06]} castShadow>
            <boxGeometry args={[0.085, 0.3, 0.028]} />
            <meshStandardMaterial color="#4a7c59" roughness={0.88} />
          </mesh>

          {/* Human Neck */}
          <mesh position={[0, 0.495, 0.005]} castShadow>
            <cylinderGeometry args={[0.048, 0.056, 0.11, 10]} />
            <meshStandardMaterial color="#e3b896" roughness={0.72} />
          </mesh>

          {/* Human Head (+Z is forward face) */}
          <group ref={headRef} position={[0, 0.64, 0.01]}>
            {/* Cranium & Jawline */}
            <mesh scale={[0.9, 1.08, 0.96]} castShadow receiveShadow>
              <sphereGeometry args={[0.118, 18, 16]} />
              <meshStandardMaterial color="#e5bc9a" roughness={0.7} />
            </mesh>
            {/* Subtle Nose Bridge */}
            <mesh position={[0, -0.01, 0.112]} rotation={[0.18, 0, 0]} castShadow>
              <boxGeometry args={[0.022, 0.04, 0.026]} />
              <meshStandardMaterial color="#dba985" roughness={0.72} />
            </mesh>
            {/* Left & Right Ears */}
            <mesh position={[-0.106, -0.005, -0.005]} scale={[0.45, 0.85, 0.65]} castShadow>
              <sphereGeometry args={[0.028, 8, 8]} />
              <meshStandardMaterial color="#dba985" roughness={0.74} />
            </mesh>
            <mesh position={[0.106, -0.005, -0.005]} scale={[0.45, 0.85, 0.65]} castShadow>
              <sphereGeometry args={[0.028, 8, 8]} />
              <meshStandardMaterial color="#dba985" roughness={0.74} />
            </mesh>
            {/* Eyes (Sclera + Iris) & Brows */}
            {[-0.038, 0.038].map((ex, ei) => (
              <group key={`eye-${ei}`} position={[ex, 0.014, 0.102]}>
                <mesh scale={[1.15, 0.78, 0.5]}>
                  <sphereGeometry args={[0.015, 8, 8]} />
                  <meshStandardMaterial color="#f5f4f0" roughness={0.3} />
                </mesh>
                <mesh position={[0, 0, 0.005]}>
                  <sphereGeometry args={[0.009, 8, 8]} />
                  <meshStandardMaterial color="#2a211b" roughness={0.25} />
                </mesh>
                <mesh position={[0, 0.022, 0.002]} rotation={[0, 0, ei === 0 ? 0.08 : -0.08]}>
                  <boxGeometry args={[0.028, 0.007, 0.008]} />
                  <meshStandardMaterial color="#3b281e" roughness={0.85} />
                </mesh>
              </group>
            ))}
            {/* Layered Chestnut Hair (Crown + Back Nape) */}
            <mesh position={[0, 0.032, -0.014]} scale={[0.96, 1.0, 1.0]} castShadow>
              <sphereGeometry args={[0.123, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
              <meshStandardMaterial color="#38261d" roughness={0.86} />
            </mesh>
            <mesh position={[0, -0.015, -0.082]} scale={[0.94, 0.92, 0.55]} castShadow>
              <sphereGeometry args={[0.105, 12, 10]} />
              <meshStandardMaterial color="#38261d" roughness={0.86} />
            </mesh>
          </group>

          {/* Left Articulated Arm (Shoulder -> Elbow -> Hand) */}
          <group ref={leftShoulderRef} position={[-0.195, 0.405, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.048, 10, 10]} />
              <meshStandardMaterial color="#e6ddd0" roughness={0.84} />
            </mesh>
            <mesh position={[0, -0.135, 0]} castShadow>
              <cylinderGeometry args={[0.044, 0.038, 0.26, 10]} />
              <meshStandardMaterial color="#dfd5c5" roughness={0.84} />
            </mesh>
            <group ref={leftElbowRef} position={[0, -0.265, 0]}>
              <mesh position={[0, -0.115, 0]} castShadow>
                <cylinderGeometry args={[0.036, 0.03, 0.23, 10]} />
                <meshStandardMaterial color="#d8cdbc" roughness={0.84} />
              </mesh>
              <mesh position={[0, -0.245, 0.01]} scale={[0.85, 1.15, 0.7]} castShadow>
                <sphereGeometry args={[0.036, 8, 8]} />
                <meshStandardMaterial color="#e5bc9a" roughness={0.72} />
              </mesh>
            </group>
          </group>

          {/* Right Articulated Arm (Shoulder -> Elbow -> Hand) */}
          <group ref={rightShoulderRef} position={[0.195, 0.405, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.048, 10, 10]} />
              <meshStandardMaterial color="#e6ddd0" roughness={0.84} />
            </mesh>
            <mesh position={[0, -0.135, 0]} castShadow>
              <cylinderGeometry args={[0.044, 0.038, 0.26, 10]} />
              <meshStandardMaterial color="#dfd5c5" roughness={0.84} />
            </mesh>
            <group ref={rightElbowRef} position={[0, -0.265, 0]}>
              <mesh position={[0, -0.115, 0]} castShadow>
                <cylinderGeometry args={[0.036, 0.03, 0.23, 10]} />
                <meshStandardMaterial color="#d8cdbc" roughness={0.84} />
              </mesh>
              <mesh position={[0, -0.245, 0.01]} scale={[0.85, 1.15, 0.7]} castShadow>
                <sphereGeometry args={[0.036, 8, 8]} />
                <meshStandardMaterial color="#e5bc9a" roughness={0.72} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Left Articulated Leg (Hip -> Thigh -> Knee -> Shin -> Boot) */}
        <group ref={leftHipRef} position={[-0.088, 0.82, 0]}>
          <mesh position={[0, -0.195, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.056, 0.39, 10]} />
            <meshStandardMaterial color="#2f3b47" roughness={0.86} />
          </mesh>
          <group ref={leftKneeRef} position={[0, -0.39, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshStandardMaterial color="#2f3b47" roughness={0.86} />
            </mesh>
            <mesh position={[0, -0.185, 0]} castShadow>
              <cylinderGeometry args={[0.053, 0.042, 0.37, 10]} />
              <meshStandardMaterial color="#2a3540" roughness={0.86} />
            </mesh>
            {/* Leather Boot + Sole */}
            <group position={[0, -0.385, 0.03]}>
              <mesh position={[0, 0.01, 0]} castShadow>
                <boxGeometry args={[0.095, 0.075, 0.195]} />
                <meshStandardMaterial color="#5c3d28" roughness={0.84} />
              </mesh>
              <mesh position={[0, -0.032, 0]} castShadow>
                <boxGeometry args={[0.1, 0.022, 0.205]} />
                <meshStandardMaterial color="#261b14" roughness={0.92} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Right Articulated Leg (Hip -> Thigh -> Knee -> Shin -> Boot) */}
        <group ref={rightHipRef} position={[0.088, 0.82, 0]}>
          <mesh position={[0, -0.195, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.056, 0.39, 10]} />
            <meshStandardMaterial color="#2f3b47" roughness={0.86} />
          </mesh>
          <group ref={rightKneeRef} position={[0, -0.39, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.055, 8, 8]} />
              <meshStandardMaterial color="#2f3b47" roughness={0.86} />
            </mesh>
            <mesh position={[0, -0.185, 0]} castShadow>
              <cylinderGeometry args={[0.053, 0.042, 0.37, 10]} />
              <meshStandardMaterial color="#2a3540" roughness={0.86} />
            </mesh>
            {/* Leather Boot + Sole */}
            <group position={[0, -0.385, 0.03]}>
              <mesh position={[0, 0.01, 0]} castShadow>
                <boxGeometry args={[0.095, 0.075, 0.195]} />
                <meshStandardMaterial color="#5c3d28" roughness={0.84} />
              </mesh>
              <mesh position={[0, -0.032, 0]} castShadow>
                <boxGeometry args={[0.1, 0.022, 0.205]} />
                <meshStandardMaterial color="#261b14" roughness={0.92} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
