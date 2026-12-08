import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore, livePlayerState } from '../store/sanctuaryStore';

/**
 * Realistic Articulated Human Traveler (~1.72m):
 * - Sculpted cranium + tapered jawline/chin, ears, nose, brows, blinking eyes, mouth, and swept hair locks
 * - Natural trapezius shoulder slope, layered open overshirt over tee, belt, and soft scarf
 * - Articulated 2-segment arms (angled naturally from shoulders, thumb+finger hand silhouette)
 * - Articulated 2-segment legs (thigh + tapered calf + sneaker with rounded toe & sole)
 * - Natural contrapposto idle breathing, blink cycle, walk/run gait, and seated resting pose
 */
export const PlayerCharacter: React.FC = () => {
  const cameraMode = useSanctuaryStore((s) => s.cameraMode);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Group>(null);
  const rightEyeRef = useRef<THREE.Group>(null);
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

    const footY = isResting ? y - 1.15 : y - 1.7;
    rootRef.current.position.set(x, footY, z);

    // Shortest-arc smooth yaw rotation
    let diff = yaw - currentYaw.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    currentYaw.current += diff * Math.min(1, dt * 10);
    rootRef.current.rotation.y = currentYaw.current;

    // Periodic natural eye blink every ~4.2s
    const blinkCycle = t % 4.2;
    const blinkScaleY = blinkCycle > 4.04 ? Math.max(0.12, Math.abs(Math.cos((blinkCycle - 4.04) * 20))) : 1;
    if (leftEyeRef.current && rightEyeRef.current) {
      leftEyeRef.current.scale.y = blinkScaleY;
      rightEyeRef.current.scale.y = blinkScaleY;
    }

    if (isResting) {
      if (bodyRef.current) {
        bodyRef.current.position.y = -0.34 + Math.sin(t * 1.4) * 0.008;
        bodyRef.current.rotation.z = 0;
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
        leftShoulderRef.current.rotation.z = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.z, -0.08, dt * 8);
        rightShoulderRef.current.rotation.z = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.z, 0.08, dt * 8);
      }
      if (leftElbowRef.current && rightElbowRef.current) {
        leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, -0.48, dt * 8);
        rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, -0.48, dt * 8);
      }
      if (headRef.current) {
        headRef.current.rotation.y = Math.sin(t * 0.55) * 0.09;
        headRef.current.rotation.x = Math.sin(t * 0.4) * 0.03;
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
      Math.abs(c) * (isRunning ? 0.065 : 0.038) * moveBlend +
      Math.sin(t * 1.9) * 0.008 * (1 - moveBlend);

    if (bodyRef.current) {
      bodyRef.current.position.y = bob;
      // Subtle human weight-shift sway when idle, steady when moving
      bodyRef.current.rotation.z = Math.sin(t * 0.9) * 0.014 * (1 - moveBlend);
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.x = moveBlend * (isRunning ? 0.14 : 0.05) + Math.sin(t * 1.9) * 0.015 * (1 - moveBlend);
      torsoRef.current.rotation.y = -s * 0.065 * moveBlend;
    }

    if (leftHipRef.current && rightHipRef.current) {
      leftHipRef.current.rotation.x = THREE.MathUtils.lerp(leftHipRef.current.rotation.x, swing, dt * 14);
      rightHipRef.current.rotation.x = THREE.MathUtils.lerp(rightHipRef.current.rotation.x, -swing, dt * 14);
    }

    if (leftKneeRef.current && rightKneeRef.current) {
      const lKnee = Math.max(0.05, (isRunning ? 0.85 : 0.48) * Math.max(0, -s + 0.35) * moveBlend);
      const rKnee = Math.max(0.05, (isRunning ? 0.85 : 0.48) * Math.max(0, s + 0.35) * moveBlend);
      leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, lKnee, dt * 14);
      rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, rKnee, dt * 14);
    }

    if (leftShoulderRef.current && rightShoulderRef.current) {
      leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.x, -swing * 0.72, dt * 14);
      rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.x, swing * 0.72, dt * 14);
      // Natural relaxed outward arm hang (never pinned flat to sides)
      leftShoulderRef.current.rotation.z = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.z, -0.09, dt * 10);
      rightShoulderRef.current.rotation.z = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.z, 0.09, dt * 10);
    }

    if (leftElbowRef.current && rightElbowRef.current) {
      const elbowRest = -0.18 - moveBlend * (isRunning ? 0.74 : 0.28);
      leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, elbowRest, dt * 12);
      rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, elbowRest, dt * 12);
    }

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.7) * 0.06 * (1 - moveBlend);
      headRef.current.rotation.x = Math.sin(t * 0.5) * 0.025 * (1 - moveBlend);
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
        {/* Pelvis / Hips */}
        <mesh position={[0, 0.84, 0]} scale={[1.1, 0.78, 0.82]} castShadow receiveShadow>
          <sphereGeometry args={[0.132, 14, 12]} />
          <meshStandardMaterial color="#2a3542" roughness={0.86} />
        </mesh>

        {/* Leather Belt & Brass Buckle */}
        <mesh position={[0, 0.905, 0]} scale={[1.14, 1, 0.85]} castShadow>
          <cylinderGeometry args={[0.128, 0.132, 0.042, 14]} />
          <meshStandardMaterial color="#3f2b1d" roughness={0.78} />
        </mesh>
        <mesh position={[0, 0.905, 0.112]}>
          <boxGeometry args={[0.042, 0.034, 0.015]} />
          <meshStandardMaterial color="#c9a55a" roughness={0.35} metalness={0.6} />
        </mesh>

        {/* Articulated Upper Torso, Layered Overshirt, Neck, Head & Arms */}
        <group ref={torsoRef} position={[0, 0.91, 0]}>
          {/* Inner Cream Tee */}
          <mesh position={[0, 0.22, 0.008]} scale={[1.16, 1, 0.78]} castShadow receiveShadow>
            <cylinderGeometry args={[0.142, 0.122, 0.43, 14]} />
            <meshStandardMaterial color="#efe8dc" roughness={0.86} />
          </mesh>

          {/* Layered Casual Open Overshirt / Jacket (Left & Right Panels + Back) */}
          <mesh position={[0, 0.215, -0.024]} scale={[1.22, 1, 0.62]} castShadow receiveShadow>
            <cylinderGeometry args={[0.15, 0.128, 0.42, 14]} />
            <meshStandardMaterial color="#586f64" roughness={0.84} />
          </mesh>
          <mesh position={[-0.088, 0.215, 0.038]} rotation={[0, -0.18, 0]} castShadow>
            <boxGeometry args={[0.105, 0.41, 0.095]} />
            <meshStandardMaterial color="#586f64" roughness={0.84} />
          </mesh>
          <mesh position={[0.088, 0.215, 0.038]} rotation={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.105, 0.41, 0.095]} />
            <meshStandardMaterial color="#586f64" roughness={0.84} />
          </mesh>

          {/* Natural Trapezius Slope & Shoulder Line */}
          <mesh position={[0, 0.425, 0]} scale={[1.28, 0.55, 0.72]} castShadow>
            <cylinderGeometry args={[0.055, 0.148, 0.11, 14]} />
            <meshStandardMaterial color="#586f64" roughness={0.84} />
          </mesh>

          {/* Soft Draped Sage-Olive Scarf */}
          <mesh position={[0, 0.445, 0.006]} rotation={[0.14, 0, 0]} castShadow>
            <torusGeometry args={[0.086, 0.03, 8, 16]} />
            <meshStandardMaterial color="#3d614a" roughness={0.88} />
          </mesh>
          <mesh ref={scarfTailRef} position={[0.05, 0.305, -0.125]} rotation={[0.22, 0, -0.06]} castShadow>
            <boxGeometry args={[0.075, 0.28, 0.024]} />
            <meshStandardMaterial color="#3d614a" roughness={0.88} />
          </mesh>

          {/* Human Neck */}
          <mesh position={[0, 0.495, 0.006]} castShadow>
            <cylinderGeometry args={[0.044, 0.052, 0.11, 12]} />
            <meshStandardMaterial color="#e4b895" roughness={0.72} />
          </mesh>

          {/* Human Head (+Z is forward face) */}
          <group ref={headRef} position={[0, 0.635, 0.012]}>
            {/* Upper Cranium */}
            <mesh position={[0, 0.015, -0.004]} scale={[0.9, 1.0, 0.96]} castShadow receiveShadow>
              <sphereGeometry args={[0.112, 18, 16]} />
              <meshStandardMaterial color="#e6bc99" roughness={0.68} />
            </mesh>
            {/* Tapered Lower Jaw & Chin */}
            <mesh position={[0, -0.055, 0.016]} scale={[0.76, 0.72, 0.84]} castShadow>
              <sphereGeometry args={[0.092, 14, 12]} />
              <meshStandardMaterial color="#e3b692" roughness={0.7} />
            </mesh>

            {/* Nose Bridge & Tip */}
            <mesh position={[0, -0.008, 0.108]} rotation={[0.2, 0, 0]} castShadow>
              <boxGeometry args={[0.018, 0.036, 0.024]} />
              <meshStandardMaterial color="#dba782" roughness={0.72} />
            </mesh>

            {/* Subtle Natural Smile / Mouth */}
            <mesh position={[0, -0.056, 0.095]} rotation={[0.05, 0, 0]}>
              <boxGeometry args={[0.032, 0.006, 0.008]} />
              <meshStandardMaterial color="#b87664" roughness={0.75} />
            </mesh>

            {/* Left & Right Ears */}
            <mesh position={[-0.099, -0.005, -0.005]} scale={[0.42, 0.85, 0.65]} castShadow>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshStandardMaterial color="#dba782" roughness={0.74} />
            </mesh>
            <mesh position={[0.099, -0.005, -0.005]} scale={[0.42, 0.85, 0.65]} castShadow>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshStandardMaterial color="#dba782" roughness={0.74} />
            </mesh>

            {/* Blinking Eyes (Sclera + Iris) & Brows */}
            {[-0.036, 0.036].map((ex, ei) => (
              <group key={`eye-${ei}`} position={[ex, 0.015, 0.096]}>
                <group ref={ei === 0 ? leftEyeRef : rightEyeRef}>
                  <mesh scale={[1.15, 0.75, 0.5]}>
                    <sphereGeometry args={[0.014, 8, 8]} />
                    <meshStandardMaterial color="#f6f5f2" roughness={0.3} />
                  </mesh>
                  <mesh position={[0, 0, 0.005]}>
                    <sphereGeometry args={[0.0085, 8, 8]} />
                    <meshStandardMaterial color="#2a201a" roughness={0.25} />
                  </mesh>
                </group>
                <mesh position={[0, 0.021, 0.002]} rotation={[0, 0, ei === 0 ? 0.08 : -0.08]}>
                  <boxGeometry args={[0.027, 0.0065, 0.008]} />
                  <meshStandardMaterial color="#38251b" roughness={0.85} />
                </mesh>
              </group>
            ))}

            {/* Natural Layered Chestnut Hair (Crown, Swept Forehead Locks, Sideburns, Nape) */}
            <mesh position={[0, 0.034, -0.012]} scale={[0.96, 1.0, 1.0]} castShadow>
              <sphereGeometry args={[0.118, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
              <meshStandardMaterial color="#36241b" roughness={0.86} />
            </mesh>
            {/* Swept Front Bangs */}
            <mesh position={[-0.024, 0.072, 0.078]} rotation={[0.35, -0.2, 0.25]} scale={[1.2, 0.55, 0.75]} castShadow>
              <sphereGeometry args={[0.048, 10, 8]} />
              <meshStandardMaterial color="#3b271d" roughness={0.86} />
            </mesh>
            <mesh position={[0.034, 0.07, 0.074]} rotation={[0.35, 0.25, -0.2]} scale={[1.1, 0.52, 0.72]} castShadow>
              <sphereGeometry args={[0.042, 10, 8]} />
              <meshStandardMaterial color="#36241b" roughness={0.86} />
            </mesh>
            {/* Back Hair Taper */}
            <mesh position={[0, -0.012, -0.078]} scale={[0.92, 0.92, 0.54]} castShadow>
              <sphereGeometry args={[0.102, 12, 10]} />
              <meshStandardMaterial color="#36241b" roughness={0.86} />
            </mesh>
          </group>

          {/* Left Articulated Arm (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand) */}
          <group ref={leftShoulderRef} position={[-0.185, 0.405, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.046, 10, 10]} />
              <meshStandardMaterial color="#586f64" roughness={0.84} />
            </mesh>
            <mesh position={[0, -0.13, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.036, 0.25, 10]} />
              <meshStandardMaterial color="#53695e" roughness={0.84} />
            </mesh>
            <group ref={leftElbowRef} position={[0, -0.255, 0]}>
              <mesh position={[0, -0.11, 0]} castShadow>
                <cylinderGeometry args={[0.034, 0.028, 0.22, 10]} />
                <meshStandardMaterial color="#4e6359" roughness={0.84} />
              </mesh>
              {/* Wrist & Natural Hand Silhouette */}
              <mesh position={[0, -0.232, 0.01]} scale={[0.78, 1.25, 0.58]} castShadow>
                <sphereGeometry args={[0.034, 10, 8]} />
                <meshStandardMaterial color="#e4b895" roughness={0.72} />
              </mesh>
            </group>
          </group>

          {/* Right Articulated Arm (Shoulder -> Upper Arm -> Elbow -> Forearm -> Hand) */}
          <group ref={rightShoulderRef} position={[0.185, 0.405, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.046, 10, 10]} />
              <meshStandardMaterial color="#586f64" roughness={0.84} />
            </mesh>
            <mesh position={[0, -0.13, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.036, 0.25, 10]} />
              <meshStandardMaterial color="#53695e" roughness={0.84} />
            </mesh>
            <group ref={rightElbowRef} position={[0, -0.255, 0]}>
              <mesh position={[0, -0.11, 0]} castShadow>
                <cylinderGeometry args={[0.034, 0.028, 0.22, 10]} />
                <meshStandardMaterial color="#4e6359" roughness={0.84} />
              </mesh>
              {/* Wrist & Natural Hand Silhouette */}
              <mesh position={[0, -0.232, 0.01]} scale={[0.78, 1.25, 0.58]} castShadow>
                <sphereGeometry args={[0.034, 10, 8]} />
                <meshStandardMaterial color="#e4b895" roughness={0.72} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Left Articulated Leg (Hip -> Thigh -> Knee -> Tapered Calf -> Sneaker) */}
        <group ref={leftHipRef} position={[-0.085, 0.82, 0]}>
          <mesh position={[0, -0.195, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.054, 0.39, 12]} />
            <meshStandardMaterial color="#2e3a47" roughness={0.86} />
          </mesh>
          <group ref={leftKneeRef} position={[0, -0.39, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.054, 10, 10]} />
              <meshStandardMaterial color="#2e3a47" roughness={0.86} />
            </mesh>
            <mesh position={[0, -0.185, 0]} castShadow>
              <cylinderGeometry args={[0.052, 0.038, 0.37, 12]} />
              <meshStandardMaterial color="#293440" roughness={0.86} />
            </mesh>
            {/* Casual Sneaker with Cream Sole */}
            <group position={[0, -0.385, 0.032]}>
              <mesh position={[0, 0.01, 0]} castShadow>
                <boxGeometry args={[0.092, 0.07, 0.19]} />
                <meshStandardMaterial color="#61422c" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0.002, 0.085]} scale={[0.96, 0.72, 0.7]} castShadow>
                <sphereGeometry args={[0.048, 8, 8]} />
                <meshStandardMaterial color="#61422c" roughness={0.82} />
              </mesh>
              <mesh position={[0, -0.03, 0.008]} castShadow>
                <boxGeometry args={[0.098, 0.022, 0.215]} />
                <meshStandardMaterial color="#e5ded2" roughness={0.9} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Right Articulated Leg (Hip -> Thigh -> Knee -> Tapered Calf -> Sneaker) */}
        <group ref={rightHipRef} position={[0.085, 0.82, 0]}>
          <mesh position={[0, -0.195, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.054, 0.39, 12]} />
            <meshStandardMaterial color="#2e3a47" roughness={0.86} />
          </mesh>
          <group ref={rightKneeRef} position={[0, -0.39, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.054, 10, 10]} />
              <meshStandardMaterial color="#2e3a47" roughness={0.86} />
            </mesh>
            <mesh position={[0, -0.185, 0]} castShadow>
              <cylinderGeometry args={[0.052, 0.038, 0.37, 12]} />
              <meshStandardMaterial color="#293440" roughness={0.86} />
            </mesh>
            {/* Casual Sneaker with Cream Sole */}
            <group position={[0, -0.385, 0.032]}>
              <mesh position={[0, 0.01, 0]} castShadow>
                <boxGeometry args={[0.092, 0.07, 0.19]} />
                <meshStandardMaterial color="#61422c" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0.002, 0.085]} scale={[0.96, 0.72, 0.7]} castShadow>
                <sphereGeometry args={[0.048, 8, 8]} />
                <meshStandardMaterial color="#61422c" roughness={0.82} />
              </mesh>
              <mesh position={[0, -0.03, 0.008]} castShadow>
                <boxGeometry args={[0.098, 0.022, 0.215]} />
                <meshStandardMaterial color="#e5ded2" roughness={0.9} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
