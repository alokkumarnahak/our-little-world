import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore, livePlayerState } from '../store/sanctuaryStore';

function createPlaidTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Off-white woven cotton base
  ctx.fillStyle = '#ece9e2';
  ctx.fillRect(0, 0, 512, 512);

  const cell = 128;
  for (let y = 0; y < 512; y += cell) {
    // Horizontal charcoal & black bands
    ctx.fillStyle = 'rgba(34, 34, 38, 0.78)';
    ctx.fillRect(0, y + 18, 512, 42);
    ctx.fillStyle = 'rgba(95, 96, 102, 0.45)';
    ctx.fillRect(0, y + 72, 512, 22);
    ctx.fillStyle = 'rgba(28, 28, 32, 0.85)';
    ctx.fillRect(0, y + 106, 512, 8);
  }

  for (let x = 0; x < 512; x += cell) {
    // Vertical intersecting charcoal & black bands
    ctx.fillStyle = 'rgba(34, 34, 38, 0.72)';
    ctx.fillRect(x + 18, 0, 42, 512);
    ctx.fillStyle = 'rgba(95, 96, 102, 0.42)';
    ctx.fillRect(x + 72, 0, 22, 512);
    ctx.fillStyle = 'rgba(28, 28, 32, 0.82)';
    ctx.fillRect(x + 106, 0, 8, 512);
  }

  // Subtle woven twill grain
  ctx.fillStyle = 'rgba(0,0,0,0.03)';
  for (let i = 0; i < 512; i += 4) {
    ctx.fillRect(0, i, 512, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 2.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDenimTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e2736';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 256; i += 2) {
    ctx.fillStyle = i % 4 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(10,14,22,0.06)';
    ctx.fillRect(0, i, 256, 1);
    ctx.fillRect(i, 0, 1, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Precomputed curly hair cluster offsets for voluminous dark curly top
const CURL_PUFFS: Array<[number, number, number, number]> = [
  [0, 0.095, 0.01, 0.056],
  [-0.045, 0.088, 0.035, 0.048],
  [0.045, 0.088, 0.035, 0.048],
  [-0.068, 0.068, 0.005, 0.045],
  [0.068, 0.068, 0.005, 0.045],
  [-0.035, 0.082, 0.068, 0.044],
  [0.035, 0.082, 0.068, 0.044],
  [0, 0.088, 0.072, 0.046],
  [-0.048, 0.078, -0.045, 0.048],
  [0.048, 0.078, -0.045, 0.048],
  [0, 0.082, -0.055, 0.05],
  [-0.072, 0.045, -0.04, 0.04],
  [0.072, 0.045, -0.04, 0.04],
];

/**
 * Custom 5'3" (1.60m) Human Traveler Character matching user's turnaround reference:
 * - Curly dark top hair with tapered sides & back
 * - Thin dark/gold-rimmed rectangular glasses, mustache & trim jawline beard
 * - Black/charcoal/white plaid button-up shirt with collar, rolled-up sleeves & wristwatch
 * - Dark indigo denim jeans & white/light-grey low-top sneakers
 */
export const PlayerCharacter: React.FC = () => {
  const cameraMode = useSanctuaryStore((s) => s.cameraMode);

  const plaidTex = useMemo(() => createPlaidTexture(), []);
  const denimTex = useMemo(() => createDenimTexture(), []);

  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Group>(null);
  const rightEyeRef = useRef<THREE.Group>(null);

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

    // Grounded feet (standing eye ref in NatureControls is +1.7m, seated is +1.15m)
    const footY = isResting ? y - 1.15 : y - 1.7;
    rootRef.current.position.set(x, footY, z);

    // Shortest-arc smooth yaw rotation
    let diff = yaw - currentYaw.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    currentYaw.current += diff * Math.min(1, dt * 10);
    rootRef.current.rotation.y = currentYaw.current;

    // Natural eye blink every ~4.2s
    const blinkCycle = t % 4.2;
    const blinkScaleY =
      blinkCycle > 4.04 ? Math.max(0.12, Math.abs(Math.cos((blinkCycle - 4.04) * 20))) : 1;
    if (leftEyeRef.current && rightEyeRef.current) {
      leftEyeRef.current.scale.y = blinkScaleY;
      rightEyeRef.current.scale.y = blinkScaleY;
    }

    if (isResting) {
      if (bodyRef.current) {
        bodyRef.current.position.y = -0.3 + Math.sin(t * 1.4) * 0.006;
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
        leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.x, -0.25, dt * 8);
        rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.x, -0.25, dt * 8);
        leftShoulderRef.current.rotation.z = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.z, -0.07, dt * 8);
        rightShoulderRef.current.rotation.z = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.z, 0.07, dt * 8);
      }
      if (leftElbowRef.current && rightElbowRef.current) {
        leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, -0.45, dt * 8);
        rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, -0.45, dt * 8);
      }
      if (headRef.current) {
        headRef.current.rotation.y = Math.sin(t * 0.55) * 0.08;
        headRef.current.rotation.x = Math.sin(t * 0.4) * 0.025;
      }
      return;
    }

    // Walking / Running / Idle gait
    const moveBlend = Math.min(1, speed / 4.5);
    const isRunning = speed > 7.5;
    const freq = isRunning ? 10.8 : 7.2;
    stridePhase.current += dt * freq * (0.18 + moveBlend * 0.92);

    const s = Math.sin(stridePhase.current);
    const c = Math.cos(stridePhase.current);
    const swing = s * (isRunning ? 0.72 : 0.52) * moveBlend;
    const bob =
      Math.abs(c) * (isRunning ? 0.06 : 0.036) * moveBlend +
      Math.sin(t * 1.9) * 0.007 * (1 - moveBlend);

    if (bodyRef.current) {
      bodyRef.current.position.y = bob;
      bodyRef.current.rotation.z = Math.sin(t * 0.9) * 0.012 * (1 - moveBlend);
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.x = moveBlend * (isRunning ? 0.14 : 0.05) + Math.sin(t * 1.9) * 0.012 * (1 - moveBlend);
      torsoRef.current.rotation.y = -s * 0.06 * moveBlend;
    }

    if (leftHipRef.current && rightHipRef.current) {
      leftHipRef.current.rotation.x = THREE.MathUtils.lerp(leftHipRef.current.rotation.x, swing, dt * 14);
      rightHipRef.current.rotation.x = THREE.MathUtils.lerp(rightHipRef.current.rotation.x, -swing, dt * 14);
    }

    if (leftKneeRef.current && rightKneeRef.current) {
      const lKnee = Math.max(0.04, (isRunning ? 0.85 : 0.48) * Math.max(0, -s + 0.35) * moveBlend);
      const rKnee = Math.max(0.04, (isRunning ? 0.85 : 0.48) * Math.max(0, s + 0.35) * moveBlend);
      leftKneeRef.current.rotation.x = THREE.MathUtils.lerp(leftKneeRef.current.rotation.x, lKnee, dt * 14);
      rightKneeRef.current.rotation.x = THREE.MathUtils.lerp(rightKneeRef.current.rotation.x, rKnee, dt * 14);
    }

    if (leftShoulderRef.current && rightShoulderRef.current) {
      leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.x, -swing * 0.7, dt * 14);
      rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.x, swing * 0.7, dt * 14);
      leftShoulderRef.current.rotation.z = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.z, -0.08, dt * 10);
      rightShoulderRef.current.rotation.z = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.z, 0.08, dt * 10);
    }

    if (leftElbowRef.current && rightElbowRef.current) {
      const elbowRest = -0.18 - moveBlend * (isRunning ? 0.72 : 0.26);
      leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, elbowRest, dt * 12);
      rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, elbowRest, dt * 12);
    }

    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.7) * 0.05 * (1 - moveBlend);
      headRef.current.rotation.x = Math.sin(t * 0.5) * 0.02 * (1 - moveBlend);
    }
  });

  if (cameraMode === 'first_person') {
    return null;
  }

  return (
    // Scaled to 0.93 for exact 5'3" (1.60m) stature
    <group ref={rootRef} name="player-character" scale={[0.93, 0.93, 0.93]}>
      <group ref={bodyRef}>
        {/* Dark Denim Pelvis / Hips */}
        <mesh position={[0, 0.84, 0]} scale={[1.12, 0.78, 0.82]} castShadow receiveShadow>
          <sphereGeometry args={[0.132, 14, 12]} />
          <meshStandardMaterial map={denimTex} roughness={0.88} />
        </mesh>

        {/* Articulated Upper Torso (Plaid Button-Up Shirt), Neck, Head & Arms */}
        <group ref={torsoRef} position={[0, 0.91, 0]}>
          {/* Plaid Shirt Body (slightly untucked curved hem) */}
          <mesh position={[0, 0.2, 0]} scale={[1.2, 1, 0.8]} castShadow receiveShadow>
            <cylinderGeometry args={[0.146, 0.134, 0.44, 16]} />
            <meshStandardMaterial map={plaidTex} roughness={0.86} />
          </mesh>

          {/* Shirt Front Button Placket */}
          <mesh position={[0, 0.21, 0.114]} castShadow>
            <boxGeometry args={[0.024, 0.4, 0.012]} />
            <meshStandardMaterial map={plaidTex} roughness={0.86} />
          </mesh>
          {[0.08, 0.17, 0.26, 0.35].map((by, bi) => (
            <mesh key={`btn-${bi}`} position={[0, by, 0.121]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.005, 8]} />
              <meshStandardMaterial color="#232327" roughness={0.5} />
            </mesh>
          ))}

          {/* Shirt Folded Collar & Open V-Neck Skin */}
          <mesh position={[-0.044, 0.432, 0.055]} rotation={[0.35, -0.35, -0.25]} castShadow>
            <boxGeometry args={[0.052, 0.036, 0.065]} />
            <meshStandardMaterial map={plaidTex} roughness={0.86} />
          </mesh>
          <mesh position={[0.044, 0.432, 0.055]} rotation={[0.35, 0.35, 0.25]} castShadow>
            <boxGeometry args={[0.052, 0.036, 0.065]} />
            <meshStandardMaterial map={plaidTex} roughness={0.86} />
          </mesh>
          <mesh position={[0, 0.425, -0.025]} rotation={[-0.15, 0, 0]} castShadow>
            <cylinderGeometry args={[0.068, 0.075, 0.04, 12]} />
            <meshStandardMaterial map={plaidTex} roughness={0.86} />
          </mesh>

          {/* Natural Trapezius Shoulder Slope */}
          <mesh position={[0, 0.42, 0]} scale={[1.26, 0.52, 0.72]} castShadow>
            <cylinderGeometry args={[0.056, 0.146, 0.1, 14]} />
            <meshStandardMaterial map={plaidTex} roughness={0.86} />
          </mesh>

          {/* Warm Tan Human Neck */}
          <mesh position={[0, 0.495, 0.006]} castShadow>
            <cylinderGeometry args={[0.044, 0.054, 0.12, 12]} />
            <meshStandardMaterial color="#c8926d" roughness={0.72} />
          </mesh>

          {/* Human Head (+Z is forward face) */}
          <group ref={headRef} position={[0, 0.635, 0.012]}>
            {/* Cranium */}
            <mesh position={[0, 0.015, -0.004]} scale={[0.9, 1.0, 0.96]} castShadow receiveShadow>
              <sphereGeometry args={[0.112, 18, 16]} />
              <meshStandardMaterial color="#c9936e" roughness={0.68} />
            </mesh>
            {/* Tapered Jawline & Chin */}
            <mesh position={[0, -0.054, 0.016]} scale={[0.75, 0.72, 0.84]} castShadow>
              <sphereGeometry args={[0.092, 14, 12]} />
              <meshStandardMaterial color="#c48e69" roughness={0.7} />
            </mesh>
            {/* Trim Jawline Beard / Stubble */}
            <mesh position={[0, -0.06, 0.02]} scale={[0.77, 0.68, 0.86]}>
              <sphereGeometry args={[0.093, 14, 10, 0, Math.PI * 2, Math.PI * 0.46, Math.PI * 0.54]} />
              <meshStandardMaterial color="#261f1b" roughness={0.92} />
            </mesh>
            {/* Mustache */}
            <mesh position={[0, -0.036, 0.102]} rotation={[0.1, 0, 0]}>
              <boxGeometry args={[0.046, 0.011, 0.014]} />
              <meshStandardMaterial color="#1f1916" roughness={0.9} />
            </mesh>
            {/* Lips */}
            <mesh position={[0, -0.052, 0.098]}>
              <boxGeometry args={[0.032, 0.007, 0.01]} />
              <meshStandardMaterial color="#9c6152" roughness={0.75} />
            </mesh>

            {/* Nose Bridge */}
            <mesh position={[0, -0.008, 0.108]} rotation={[0.2, 0, 0]} castShadow>
              <boxGeometry args={[0.019, 0.036, 0.024]} />
              <meshStandardMaterial color="#be8660" roughness={0.72} />
            </mesh>

            {/* Ears */}
            <mesh position={[-0.099, -0.005, -0.005]} scale={[0.42, 0.85, 0.65]} castShadow>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshStandardMaterial color="#be8660" roughness={0.74} />
            </mesh>
            <mesh position={[0.099, -0.005, -0.005]} scale={[0.42, 0.85, 0.65]} castShadow>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshStandardMaterial color="#be8660" roughness={0.74} />
            </mesh>

            {/* Blinking Eyes & Dark Brows */}
            {[-0.036, 0.036].map((ex, ei) => (
              <group key={`eye-${ei}`} position={[ex, 0.015, 0.096]}>
                <group ref={ei === 0 ? leftEyeRef : rightEyeRef}>
                  <mesh scale={[1.15, 0.75, 0.5]}>
                    <sphereGeometry args={[0.014, 8, 8]} />
                    <meshStandardMaterial color="#f5f4f0" roughness={0.3} />
                  </mesh>
                  <mesh position={[0, 0, 0.005]}>
                    <sphereGeometry args={[0.0085, 8, 8]} />
                    <meshStandardMaterial color="#1f1814" roughness={0.25} />
                  </mesh>
                </group>
                <mesh position={[0, 0.022, 0.003]} rotation={[0, 0, ei === 0 ? 0.06 : -0.06]}>
                  <boxGeometry args={[0.028, 0.0075, 0.009]} />
                  <meshStandardMaterial color="#1c1715" roughness={0.88} />
                </mesh>
              </group>
            ))}

            {/* Thin Rectangular Glasses (Rims, Bridge & Temples) */}
            <group position={[0, 0.015, 0.114]}>
              {[-0.036, 0.036].map((gx, gi) => (
                <group key={`glass-${gi}`} position={[gx, 0, 0]}>
                  {/* Frame Rim */}
                  <mesh>
                    <boxGeometry args={[0.052, 0.034, 0.005]} />
                    <meshStandardMaterial color="#2a2420" roughness={0.35} metalness={0.55} wireframe />
                  </mesh>
                  {/* Subtle Clear Lens */}
                  <mesh>
                    <boxGeometry args={[0.048, 0.03, 0.002]} />
                    <meshStandardMaterial color="#dff0ff" transparent opacity={0.18} roughness={0.1} />
                  </mesh>
                </group>
              ))}
              {/* Nose Bridge */}
              <mesh position={[0, 0.004, 0]}>
                <boxGeometry args={[0.02, 0.004, 0.004]} />
                <meshStandardMaterial color="#2a2420" roughness={0.35} metalness={0.55} />
              </mesh>
              {/* Side Temples */}
              {[-0.062, 0.062].map((tx, ti) => (
                <mesh key={`temple-${ti}`} position={[tx, 0.002, -0.055]}>
                  <boxGeometry args={[0.004, 0.004, 0.11]} />
                  <meshStandardMaterial color="#2a2420" roughness={0.35} metalness={0.55} />
                </mesh>
              ))}
            </group>

            {/* Tapered Sides/Back Hair Base + Voluminous Curly Top */}
            <mesh position={[0, 0.03, -0.012]} scale={[0.94, 0.96, 0.98]} castShadow>
              <sphereGeometry args={[0.115, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.56]} />
              <meshStandardMaterial color="#25201e" roughness={0.92} />
            </mesh>
            <mesh position={[0, -0.012, -0.075]} scale={[0.9, 0.88, 0.52]} castShadow>
              <sphereGeometry args={[0.1, 12, 10]} />
              <meshStandardMaterial color="#25201e" roughness={0.92} />
            </mesh>
            {CURL_PUFFS.map(([cx, cy, cz, cr], ci) => (
              <mesh key={`curl-${ci}`} position={[cx, cy, cz]} scale={[1.08, 0.85, 1.05]} castShadow>
                <dodecahedronGeometry args={[cr, 1]} />
                <meshStandardMaterial color={ci % 2 === 0 ? '#1b1716' : '#241f1d'} roughness={0.92} />
              </mesh>
            ))}
          </group>

          {/* Left Articulated Arm (Rolled Plaid Sleeve + Bare Forearm + Black Wristwatch + Hand) */}
          <group ref={leftShoulderRef} position={[-0.184, 0.402, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.046, 10, 10]} />
              <meshStandardMaterial map={plaidTex} roughness={0.86} />
            </mesh>
            {/* Upper Plaid Sleeve */}
            <mesh position={[0, -0.13, 0]} castShadow>
              <cylinderGeometry args={[0.043, 0.038, 0.25, 10]} />
              <meshStandardMaterial map={plaidTex} roughness={0.86} />
            </mesh>
            {/* Rolled Cuff just below elbow */}
            <group ref={leftElbowRef} position={[0, -0.255, 0]}>
              <mesh position={[0, -0.025, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.038, 0.055, 10]} />
                <meshStandardMaterial map={plaidTex} roughness={0.86} />
              </mesh>
              {/* Bare Forearm */}
              <mesh position={[0, -0.135, 0]} castShadow>
                <cylinderGeometry args={[0.033, 0.026, 0.175, 10]} />
                <meshStandardMaterial color="#c8926d" roughness={0.72} />
              </mesh>
              {/* Black Wristwatch on Left Wrist */}
              <mesh position={[0, -0.205, 0]} castShadow>
                <cylinderGeometry args={[0.029, 0.029, 0.022, 10]} />
                <meshStandardMaterial color="#18191c" roughness={0.45} />
              </mesh>
              {/* Hand */}
              <mesh position={[0, -0.242, 0.008]} scale={[0.78, 1.25, 0.58]} castShadow>
                <sphereGeometry args={[0.032, 10, 8]} />
                <meshStandardMaterial color="#c8926d" roughness={0.72} />
              </mesh>
            </group>
          </group>

          {/* Right Articulated Arm (Rolled Plaid Sleeve + Bare Forearm + Hand) */}
          <group ref={rightShoulderRef} position={[0.184, 0.402, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.046, 10, 10]} />
              <meshStandardMaterial map={plaidTex} roughness={0.86} />
            </mesh>
            <mesh position={[0, -0.13, 0]} castShadow>
              <cylinderGeometry args={[0.043, 0.038, 0.25, 10]} />
              <meshStandardMaterial map={plaidTex} roughness={0.86} />
            </mesh>
            <group ref={rightElbowRef} position={[0, -0.255, 0]}>
              <mesh position={[0, -0.025, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.038, 0.055, 10]} />
                <meshStandardMaterial map={plaidTex} roughness={0.86} />
              </mesh>
              <mesh position={[0, -0.135, 0]} castShadow>
                <cylinderGeometry args={[0.033, 0.026, 0.175, 10]} />
                <meshStandardMaterial color="#c8926d" roughness={0.72} />
              </mesh>
              <mesh position={[0, -0.242, 0.008]} scale={[0.78, 1.25, 0.58]} castShadow>
                <sphereGeometry args={[0.032, 10, 8]} />
                <meshStandardMaterial color="#c8926d" roughness={0.72} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Left Articulated Leg (Dark Denim Jeans -> White & Light-Grey Low-Top Sneaker) */}
        <group ref={leftHipRef} position={[-0.086, 0.82, 0]}>
          <mesh position={[0, -0.195, 0]} castShadow>
            <cylinderGeometry args={[0.072, 0.058, 0.39, 12]} />
            <meshStandardMaterial map={denimTex} roughness={0.88} />
          </mesh>
          <group ref={leftKneeRef} position={[0, -0.39, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.058, 10, 10]} />
              <meshStandardMaterial map={denimTex} roughness={0.88} />
            </mesh>
            <mesh position={[0, -0.185, 0]} castShadow>
              <cylinderGeometry args={[0.056, 0.046, 0.37, 12]} />
              <meshStandardMaterial map={denimTex} roughness={0.88} />
            </mesh>
            {/* White & Light-Grey Low-Top Sneaker */}
            <group position={[0, -0.382, 0.032]}>
              <mesh position={[0, 0.012, 0]} castShadow>
                <boxGeometry args={[0.094, 0.068, 0.185]} />
                <meshStandardMaterial color="#f2f0ec" roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.012, -0.055]} castShadow>
                <boxGeometry args={[0.096, 0.066, 0.065]} />
                <meshStandardMaterial color="#a6a8ad" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0.003, 0.082]} scale={[0.96, 0.7, 0.7]} castShadow>
                <sphereGeometry args={[0.048, 8, 8]} />
                <meshStandardMaterial color="#b4b6ba" roughness={0.8} />
              </mesh>
              <mesh position={[0, -0.03, 0.006]} castShadow>
                <boxGeometry args={[0.1, 0.024, 0.215]} />
                <meshStandardMaterial color="#faf8f3" roughness={0.88} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Right Articulated Leg (Dark Denim Jeans -> White & Light-Grey Low-Top Sneaker) */}
        <group ref={rightHipRef} position={[0.086, 0.82, 0]}>
          <mesh position={[0, -0.195, 0]} castShadow>
            <cylinderGeometry args={[0.072, 0.058, 0.39, 12]} />
            <meshStandardMaterial map={denimTex} roughness={0.88} />
          </mesh>
          <group ref={rightKneeRef} position={[0, -0.39, 0]}>
            <mesh castShadow>
              <sphereGeometry args={[0.058, 10, 10]} />
              <meshStandardMaterial map={denimTex} roughness={0.88} />
            </mesh>
            <mesh position={[0, -0.185, 0]} castShadow>
              <cylinderGeometry args={[0.056, 0.046, 0.37, 12]} />
              <meshStandardMaterial map={denimTex} roughness={0.88} />
            </mesh>
            {/* White & Light-Grey Low-Top Sneaker */}
            <group position={[0, -0.382, 0.032]}>
              <mesh position={[0, 0.012, 0]} castShadow>
                <boxGeometry args={[0.094, 0.068, 0.185]} />
                <meshStandardMaterial color="#f2f0ec" roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.012, -0.055]} castShadow>
                <boxGeometry args={[0.096, 0.066, 0.065]} />
                <meshStandardMaterial color="#a6a8ad" roughness={0.82} />
              </mesh>
              <mesh position={[0, 0.003, 0.082]} scale={[0.96, 0.7, 0.7]} castShadow>
                <sphereGeometry args={[0.048, 8, 8]} />
                <meshStandardMaterial color="#b4b6ba" roughness={0.8} />
              </mesh>
              <mesh position={[0, -0.03, 0.006]} castShadow>
                <boxGeometry args={[0.1, 0.024, 0.215]} />
                <meshStandardMaterial color="#faf8f3" roughness={0.88} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
