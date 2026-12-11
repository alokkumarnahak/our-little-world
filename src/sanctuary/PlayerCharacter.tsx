import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore, livePlayerState } from '../store/sanctuaryStore';

function createPlaidTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ece9e2';
  ctx.fillRect(0, 0, 512, 512);

  const cell = 128;
  for (let y = 0; y < 512; y += cell) {
    ctx.fillStyle = 'rgba(34, 34, 38, 0.78)';
    ctx.fillRect(0, y + 18, 512, 42);
    ctx.fillStyle = 'rgba(95, 96, 102, 0.45)';
    ctx.fillRect(0, y + 72, 512, 22);
    ctx.fillStyle = 'rgba(28, 28, 32, 0.85)';
    ctx.fillRect(0, y + 106, 512, 8);
  }

  for (let x = 0; x < 512; x += cell) {
    ctx.fillStyle = 'rgba(34, 34, 38, 0.72)';
    ctx.fillRect(x + 18, 0, 42, 512);
    ctx.fillStyle = 'rgba(95, 96, 102, 0.42)';
    ctx.fillRect(x + 72, 0, 22, 512);
    ctx.fillStyle = 'rgba(28, 28, 32, 0.82)';
    ctx.fillRect(x + 106, 0, 8, 512);
  }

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

interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  zOff?: number;
}

/**
 * Builds a continuous smooth lofted BufferGeometry from anatomical cross-section rings
 * (eliminates blocky cylinder/sphere joints).
 */
function createLoftedGeometry(rings: LoftRing[], radialSegs = 18, capEnds = true): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const minY = rings[0].y;
  const maxY = rings[rings.length - 1].y;
  const spanY = Math.max(0.001, maxY - minY);

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = (ring.y - minY) / spanY;
    const zOff = ring.zOff ?? 0;

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      const x = Math.sin(theta) * ring.rx;
      const z = Math.cos(theta) * ring.rz + zOff;
      positions.push(x, ring.y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  if (capEnds) {
    // Bottom cap
    const botCenterIdx = positions.length / 3;
    positions.push(0, rings[0].y, rings[0].zOff ?? 0);
    uvs.push(0.5, 0);
    for (let s = 0; s < radialSegs; s++) {
      indices.push(botCenterIdx, s + 1, s);
    }
    // Top cap
    const topRingStart = (rings.length - 1) * stride;
    const topCenterIdx = positions.length / 3;
    positions.push(0, rings[rings.length - 1].y, rings[rings.length - 1].zOff ?? 0);
    uvs.push(0.5, 1);
    for (let s = 0; s < radialSegs; s++) {
      indices.push(topCenterIdx, topRingStart + s, topRingStart + s + 1);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Single continuous sculpted human head (cranium, temples, cheekbones, tapered jawline & chin).
 */
function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.105, 28, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Slightly elongated vertical skull
    y *= 1.13;
    // Narrower temples & head width
    x *= 0.86;
    // Taper lower half into natural human jawline & chin
    if (y < -0.015) {
      const jawT = Math.min(1, (-y - 0.015) / 0.1);
      x *= 1.0 - jawT * 0.38;
      if (z > 0) {
        z *= 1.0 - jawT * 0.14;
      } else {
        z *= 1.0 - jawT * 0.32;
      }
      // Slight chin prominence
      if (z > 0.04 && y < -0.05) {
        z += 0.008 * jawT;
      }
    }
    // Subtle cheekbone width
    if (y > -0.025 && y < 0.025 && z > 0.03) {
      x *= 1.05;
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Precomputed curly hair cluster offsets for voluminous dark curly top
const CURL_PUFFS: Array<[number, number, number, number]> = [
  [0, 0.092, 0.008, 0.05],
  [-0.04, 0.086, 0.032, 0.043],
  [0.04, 0.086, 0.032, 0.043],
  [-0.06, 0.066, 0.004, 0.04],
  [0.06, 0.066, 0.004, 0.04],
  [-0.03, 0.08, 0.062, 0.038],
  [0.03, 0.08, 0.062, 0.038],
  [0, 0.086, 0.065, 0.04],
  [-0.042, 0.075, -0.04, 0.042],
  [0.042, 0.075, -0.04, 0.042],
  [0, 0.08, -0.048, 0.044],
  [-0.064, 0.044, -0.034, 0.036],
  [0.064, 0.044, -0.034, 0.036],
];

/**
 * Anatomically Sculpted 5'3" (1.60m) 3D Human Character:
 * - Continuous lofted torso (hips -> tapered waist -> ribcage -> chest -> shoulders -> trapezius)
 * - Sculpted single-mesh human head with cheekbones, jawline, chin, glasses, mustache & beard
 * - Lofted muscular arms (deltoid -> bicep -> elbow -> forearm -> wrist + sculpted hand with thumb)
 * - Lofted legs (thigh -> knee -> contoured calf -> ankle + sculpted low-top sneaker)
 */
export const PlayerCharacter: React.FC = () => {
  const cameraMode = useSanctuaryStore((s) => s.cameraMode);

  const plaidTex = useMemo(() => createPlaidTexture(), []);
  const denimTex = useMemo(() => createDenimTexture(), []);

  const { torsoGeo, pelvisGeo, headGeo, upperArmGeo, forearmGeo, thighGeo, calfGeo, shoeGeo } = useMemo(() => {
    // Sculpted torso from below-waist hem (0.0) up to neck base (0.49)
    const torso = createLoftedGeometry([
      { y: -0.02, rx: 0.145, rz: 0.102, zOff: -0.004 }, // shirt hem
      { y: 0.05, rx: 0.132, rz: 0.094, zOff: 0.0 },     // waist taper
      { y: 0.16, rx: 0.144, rz: 0.104, zOff: 0.006 },   // lower ribcage
      { y: 0.28, rx: 0.166, rz: 0.114, zOff: 0.01 },    // chest / pecs
      { y: 0.37, rx: 0.184, rz: 0.108, zOff: 0.004 },   // broad shoulders
      { y: 0.43, rx: 0.125, rz: 0.088, zOff: -0.002 },  // trapezius slope
      { y: 0.47, rx: 0.062, rz: 0.06, zOff: 0.0 },      // collar / neck base
    ], 22);

    const pelvis = createLoftedGeometry([
      { y: -0.08, rx: 0.142, rz: 0.105, zOff: -0.004 },
      { y: 0.0, rx: 0.148, rz: 0.108, zOff: -0.002 },
      { y: 0.07, rx: 0.138, rz: 0.098, zOff: 0.0 },
    ], 20);

    const upperArm = createLoftedGeometry([
      { y: -0.25, rx: 0.038, rz: 0.036 }, // elbow
      { y: -0.18, rx: 0.044, rz: 0.042 }, // lower bicep
      { y: -0.08, rx: 0.049, rz: 0.048 }, // mid bicep
      { y: 0.0, rx: 0.054, rz: 0.052 },   // deltoid cap
    ], 14);

    const forearm = createLoftedGeometry([
      { y: -0.22, rx: 0.025, rz: 0.021 }, // slim wrist
      { y: -0.14, rx: 0.031, rz: 0.028 }, // mid forearm
      { y: -0.05, rx: 0.038, rz: 0.036 }, // upper forearm
      { y: 0.0, rx: 0.037, rz: 0.035 },   // elbow joint
    ], 14);

    const thigh = createLoftedGeometry([
      { y: -0.39, rx: 0.052, rz: 0.052 }, // knee
      { y: -0.25, rx: 0.064, rz: 0.066, zOff: 0.004 }, // lower quad
      { y: -0.1, rx: 0.074, rz: 0.076, zOff: 0.002 },  // upper thigh
      { y: 0.0, rx: 0.076, rz: 0.074 },   // hip socket
    ], 16);

    const calf = createLoftedGeometry([
      { y: -0.37, rx: 0.036, rz: 0.038 }, // slim ankle
      { y: -0.26, rx: 0.043, rz: 0.047, zOff: -0.004 }, // lower calf
      { y: -0.13, rx: 0.054, rz: 0.06, zOff: -0.008 },  // gastrocnemius curve
      { y: 0.0, rx: 0.051, rz: 0.052 },   // knee
    ], 16);

    // Sculpted sneaker upper (heel -> arch -> toe box)
    const shoe = createLoftedGeometry([
      { y: -0.02, rx: 0.047, rz: 0.102, zOff: 0.008 },
      { y: 0.018, rx: 0.046, rz: 0.098, zOff: 0.006 },
      { y: 0.048, rx: 0.04, rz: 0.076, zOff: -0.01 },
    ], 16);

    return {
      torsoGeo: torso,
      pelvisGeo: pelvis,
      headGeo: createSculptedHeadGeometry(),
      upperArmGeo: upperArm,
      forearmGeo: forearm,
      thighGeo: thigh,
      calfGeo: calf,
      shoeGeo: shoe,
    };
  }, []);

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

    // Walking / Running / Idle human gait
    const moveBlend = Math.min(1, speed / 4.5);
    const isRunning = speed > 7.5;
    const freq = isRunning ? 10.8 : 7.2;
    stridePhase.current += dt * freq * (0.18 + moveBlend * 0.92);

    const s = Math.sin(stridePhase.current);
    const c = Math.cos(stridePhase.current);
    const swing = s * (isRunning ? 0.72 : 0.52) * moveBlend;
    const bob =
      Math.abs(c) * (isRunning ? 0.058 : 0.034) * moveBlend +
      Math.sin(t * 1.9) * 0.006 * (1 - moveBlend);

    if (bodyRef.current) {
      bodyRef.current.position.y = bob;
      bodyRef.current.rotation.z = Math.sin(t * 0.9) * 0.012 * (1 - moveBlend);
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.x = moveBlend * (isRunning ? 0.14 : 0.05) + Math.sin(t * 1.9) * 0.01 * (1 - moveBlend);
      torsoRef.current.rotation.y = -s * 0.065 * moveBlend;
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
      leftShoulderRef.current.rotation.x = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.x, -swing * 0.72, dt * 14);
      rightShoulderRef.current.rotation.x = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.x, swing * 0.72, dt * 14);
      leftShoulderRef.current.rotation.z = THREE.MathUtils.lerp(leftShoulderRef.current.rotation.z, -0.085, dt * 10);
      rightShoulderRef.current.rotation.z = THREE.MathUtils.lerp(rightShoulderRef.current.rotation.z, 0.085, dt * 10);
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
    // Scaled to 0.94 (~1.60m / 5'3" realistic adult proportions)
    <group ref={rootRef} name="player-character" scale={[0.94, 0.94, 0.94]}>
      <group ref={bodyRef}>
        {/* Sculpted Dark Denim Pelvis */}
        <mesh position={[0, 0.84, 0]} geometry={pelvisGeo} castShadow receiveShadow>
          <meshStandardMaterial map={denimTex} roughness={0.88} />
        </mesh>

        {/* Sculpted Upper Torso (Plaid Shirt), Neck, Head & Arms */}
        <group ref={torsoRef} position={[0, 0.9, 0]}>
          {/* Continuous Lofted Plaid Torso */}
          <mesh geometry={torsoGeo} castShadow receiveShadow>
            <meshStandardMaterial map={plaidTex} roughness={0.86} />
          </mesh>

          {/* Front Button Placket */}
          <mesh position={[0, 0.21, 0.112]} castShadow>
            <boxGeometry args={[0.022, 0.39, 0.01]} />
            <meshStandardMaterial map={plaidTex} roughness={0.86} />
          </mesh>
          {[0.06, 0.15, 0.24, 0.33].map((by, bi) => (
            <mesh key={`btn-${bi}`} position={[0, by, 0.118]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.0055, 0.0055, 0.004, 8]} />
              <meshStandardMaterial color="#232327" roughness={0.5} />
            </mesh>
          ))}

          {/* Shirt Folded Collar */}
          <mesh position={[-0.042, 0.448, 0.048]} rotation={[0.35, -0.35, -0.25]} castShadow>
            <boxGeometry args={[0.05, 0.032, 0.06]} />
            <meshStandardMaterial map={plaidTex} roughness={0.86} />
          </mesh>
          <mesh position={[0.042, 0.448, 0.048]} rotation={[0.35, 0.35, 0.25]} castShadow>
            <boxGeometry args={[0.05, 0.032, 0.06]} />
            <meshStandardMaterial map={plaidTex} roughness={0.86} />
          </mesh>

          {/* Warm Tan Human Neck */}
          <mesh position={[0, 0.505, 0.004]} castShadow>
            <cylinderGeometry args={[0.042, 0.052, 0.115, 14]} />
            <meshStandardMaterial color="#c8926d" roughness={0.72} />
          </mesh>

          {/* Single-Mesh Sculpted Human Head (+Z forward) */}
          <group ref={headRef} position={[0, 0.635, 0.012]}>
            <mesh geometry={headGeo} castShadow receiveShadow>
              <meshStandardMaterial color="#c9936e" roughness={0.68} />
            </mesh>

            {/* Trim Jawline Beard / Stubble */}
            <mesh position={[0, -0.052, 0.016]} scale={[0.74, 0.66, 0.84]}>
              <sphereGeometry args={[0.09, 16, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52]} />
              <meshStandardMaterial color="#261f1b" roughness={0.92} />
            </mesh>
            {/* Mustache */}
            <mesh position={[0, -0.038, 0.095]} rotation={[0.1, 0, 0]}>
              <boxGeometry args={[0.042, 0.01, 0.012]} />
              <meshStandardMaterial color="#1f1916" roughness={0.9} />
            </mesh>
            {/* Lips */}
            <mesh position={[0, -0.052, 0.092]}>
              <boxGeometry args={[0.028, 0.006, 0.009]} />
              <meshStandardMaterial color="#9c6152" roughness={0.75} />
            </mesh>

            {/* Nose Bridge */}
            <mesh position={[0, -0.01, 0.101]} rotation={[0.2, 0, 0]} castShadow>
              <boxGeometry args={[0.017, 0.034, 0.022]} />
              <meshStandardMaterial color="#be8660" roughness={0.72} />
            </mesh>

            {/* Ears */}
            <mesh position={[-0.092, -0.005, -0.005]} scale={[0.42, 0.85, 0.65]} castShadow>
              <sphereGeometry args={[0.024, 8, 8]} />
              <meshStandardMaterial color="#be8660" roughness={0.74} />
            </mesh>
            <mesh position={[0.092, -0.005, -0.005]} scale={[0.42, 0.85, 0.65]} castShadow>
              <sphereGeometry args={[0.024, 8, 8]} />
              <meshStandardMaterial color="#be8660" roughness={0.74} />
            </mesh>

            {/* Blinking Eyes & Dark Brows */}
            {[-0.033, 0.033].map((ex, ei) => (
              <group key={`eye-${ei}`} position={[ex, 0.012, 0.091]}>
                <group ref={ei === 0 ? leftEyeRef : rightEyeRef}>
                  <mesh scale={[1.15, 0.75, 0.5]}>
                    <sphereGeometry args={[0.013, 8, 8]} />
                    <meshStandardMaterial color="#f5f4f0" roughness={0.3} />
                  </mesh>
                  <mesh position={[0, 0, 0.005]}>
                    <sphereGeometry args={[0.008, 8, 8]} />
                    <meshStandardMaterial color="#1f1814" roughness={0.25} />
                  </mesh>
                </group>
                <mesh position={[0, 0.02, 0.003]} rotation={[0, 0, ei === 0 ? 0.06 : -0.06]}>
                  <boxGeometry args={[0.026, 0.0065, 0.008]} />
                  <meshStandardMaterial color="#1c1715" roughness={0.88} />
                </mesh>
              </group>
            ))}

            {/* Thin Rectangular Glasses */}
            <group position={[0, 0.012, 0.107]}>
              {[-0.033, 0.033].map((gx, gi) => (
                <group key={`glass-${gi}`} position={[gx, 0, 0]}>
                  <mesh>
                    <boxGeometry args={[0.048, 0.032, 0.004]} />
                    <meshStandardMaterial color="#2a2420" roughness={0.35} metalness={0.55} wireframe />
                  </mesh>
                  <mesh>
                    <boxGeometry args={[0.044, 0.028, 0.002]} />
                    <meshStandardMaterial color="#dff0ff" transparent opacity={0.18} roughness={0.1} />
                  </mesh>
                </group>
              ))}
              <mesh position={[0, 0.004, 0]}>
                <boxGeometry args={[0.018, 0.004, 0.004]} />
                <meshStandardMaterial color="#2a2420" roughness={0.35} metalness={0.55} />
              </mesh>
              {[-0.057, 0.057].map((tx, ti) => (
                <mesh key={`temple-${ti}`} position={[tx, 0.002, -0.052]}>
                  <boxGeometry args={[0.004, 0.004, 0.104]} />
                  <meshStandardMaterial color="#2a2420" roughness={0.35} metalness={0.55} />
                </mesh>
              ))}
            </group>

            {/* Tapered Sides/Back Hair Base + Voluminous Curly Top */}
            <mesh position={[0, 0.028, -0.01]} scale={[0.88, 0.98, 0.96]} castShadow>
              <sphereGeometry args={[0.108, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
              <meshStandardMaterial color="#25201e" roughness={0.92} />
            </mesh>
            <mesh position={[0, -0.01, -0.07]} scale={[0.84, 0.88, 0.5]} castShadow>
              <sphereGeometry args={[0.094, 12, 10]} />
              <meshStandardMaterial color="#25201e" roughness={0.92} />
            </mesh>
            {CURL_PUFFS.map(([cx, cy, cz, cr], ci) => (
              <mesh key={`curl-${ci}`} position={[cx, cy, cz]} scale={[1.08, 0.85, 1.05]} castShadow>
                <dodecahedronGeometry args={[cr, 1]} />
                <meshStandardMaterial color={ci % 2 === 0 ? '#1b1716' : '#241f1d'} roughness={0.92} />
              </mesh>
            ))}
          </group>

          {/* Left Sculpted Arm (Deltoid/Bicep Plaid Sleeve -> Rolled Cuff -> Forearm -> Wristwatch -> Sculpted Hand) */}
          <group ref={leftShoulderRef} position={[-0.195, 0.385, 0]}>
            <mesh geometry={upperArmGeo} castShadow>
              <meshStandardMaterial map={plaidTex} roughness={0.86} />
            </mesh>
            <group ref={leftElbowRef} position={[0, -0.25, 0]}>
              <mesh position={[0, -0.024, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.038, 0.052, 12]} />
                <meshStandardMaterial map={plaidTex} roughness={0.86} />
              </mesh>
              <mesh geometry={forearmGeo} castShadow>
                <meshStandardMaterial color="#c8926d" roughness={0.72} />
              </mesh>
              {/* Black Wristwatch */}
              <mesh position={[0, -0.195, 0]} castShadow>
                <cylinderGeometry args={[0.027, 0.027, 0.02, 12]} />
                <meshStandardMaterial color="#18191c" roughness={0.45} />
              </mesh>
              {/* Sculpted Palm + Thumb */}
              <group position={[0, -0.242, 0.005]}>
                <mesh scale={[0.72, 1.35, 0.48]} castShadow>
                  <sphereGeometry args={[0.03, 10, 10]} />
                  <meshStandardMaterial color="#c8926d" roughness={0.72} />
                </mesh>
                <mesh position={[0.018, 0.005, 0.015]} rotation={[0.3, 0, -0.4]} castShadow>
                  <capsuleGeometry args={[0.008, 0.022, 4, 6]} />
                  <meshStandardMaterial color="#c8926d" roughness={0.72} />
                </mesh>
              </group>
            </group>
          </group>

          {/* Right Sculpted Arm */}
          <group ref={rightShoulderRef} position={[0.195, 0.385, 0]}>
            <mesh geometry={upperArmGeo} castShadow>
              <meshStandardMaterial map={plaidTex} roughness={0.86} />
            </mesh>
            <group ref={rightElbowRef} position={[0, -0.25, 0]}>
              <mesh position={[0, -0.024, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.038, 0.052, 12]} />
                <meshStandardMaterial map={plaidTex} roughness={0.86} />
              </mesh>
              <mesh geometry={forearmGeo} castShadow>
                <meshStandardMaterial color="#c8926d" roughness={0.72} />
              </mesh>
              {/* Sculpted Palm + Thumb */}
              <group position={[0, -0.242, 0.005]}>
                <mesh scale={[0.72, 1.35, 0.48]} castShadow>
                  <sphereGeometry args={[0.03, 10, 10]} />
                  <meshStandardMaterial color="#c8926d" roughness={0.72} />
                </mesh>
                <mesh position={[-0.018, 0.005, 0.015]} rotation={[0.3, 0, 0.4]} castShadow>
                  <capsuleGeometry args={[0.008, 0.022, 4, 6]} />
                  <meshStandardMaterial color="#c8926d" roughness={0.72} />
                </mesh>
              </group>
            </group>
          </group>
        </group>

        {/* Left Sculpted Leg (Thigh -> Knee -> Contoured Calf -> Sculpted Sneaker) */}
        <group ref={leftHipRef} position={[-0.088, 0.81, 0]}>
          <mesh geometry={thighGeo} castShadow receiveShadow>
            <meshStandardMaterial map={denimTex} roughness={0.88} />
          </mesh>
          <group ref={leftKneeRef} position={[0, -0.39, 0]}>
            <mesh geometry={calfGeo} castShadow receiveShadow>
              <meshStandardMaterial map={denimTex} roughness={0.88} />
            </mesh>
            {/* Sculpted White & Light-Grey Low-Top Sneaker */}
            <group position={[0, -0.382, 0.022]}>
              <mesh geometry={shoeGeo} castShadow>
                <meshStandardMaterial color="#f2f0ec" roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.012, -0.045]} scale={[1.03, 0.9, 0.45]} castShadow>
                <sphereGeometry args={[0.048, 12, 10]} />
                <meshStandardMaterial color="#a6a8ad" roughness={0.82} />
              </mesh>
              <mesh position={[0, -0.022, 0.008]} scale={[1.04, 0.25, 1.06]} castShadow>
                <cylinderGeometry args={[0.048, 0.05, 0.1, 14]} />
                <meshStandardMaterial color="#faf8f3" roughness={0.88} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Right Sculpted Leg (Thigh -> Knee -> Contoured Calf -> Sculpted Sneaker) */}
        <group ref={rightHipRef} position={[0.088, 0.81, 0]}>
          <mesh geometry={thighGeo} castShadow receiveShadow>
            <meshStandardMaterial map={denimTex} roughness={0.88} />
          </mesh>
          <group ref={rightKneeRef} position={[0, -0.39, 0]}>
            <mesh geometry={calfGeo} castShadow receiveShadow>
              <meshStandardMaterial map={denimTex} roughness={0.88} />
            </mesh>
            {/* Sculpted White & Light-Grey Low-Top Sneaker */}
            <group position={[0, -0.382, 0.022]}>
              <mesh geometry={shoeGeo} castShadow>
                <meshStandardMaterial color="#f2f0ec" roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.012, -0.045]} scale={[1.03, 0.9, 0.45]} castShadow>
                <sphereGeometry args={[0.048, 12, 10]} />
                <meshStandardMaterial color="#a6a8ad" roughness={0.82} />
              </mesh>
              <mesh position={[0, -0.022, 0.008]} scale={[1.04, 0.25, 1.06]} castShadow>
                <cylinderGeometry args={[0.048, 0.05, 0.1, 14]} />
                <meshStandardMaterial color="#faf8f3" roughness={0.88} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
