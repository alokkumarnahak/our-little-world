import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore, livePlayerState } from '../store/sanctuaryStore';
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';
import { createDenimTexture, createHumanAnatomyGeometries } from './humanAnatomy';

/**
 * Sculpted 3D Human Companion ("Other Character") that appears when invited:
 * - Walks naturally alongside the user (matching terrain elevation & stride)
 * - Sits side-by-side next to the user on any Rest Spot bench, deck, or campfire log
 * - Features slim sculpted anatomy, flowing dark wavy hair, warm rose-terracotta sweater, denim & white sneakers
 */
export const SharedPresence: React.FC = () => {
  const isInvitedGuestConnected = useSanctuaryStore((state) => state.isInvitedGuestConnected);
  const guest = useSanctuaryStore((state) => state.guest);

  if (!isInvitedGuestConnected || !guest) {
    return null;
  }

  return <CompanionAvatar guestId={guest.id} />;
};

const CompanionAvatar: React.FC<{ guestId: string }> = ({ guestId }) => {
  const activeRestingSpot = useSanctuaryStore((state) => state.activeRestingSpot);

  const denimTex = useMemo(() => createDenimTexture('#212c3d'), []);
  const anatomy = useMemo(() => createHumanAnatomyGeometries(true), []);
  const { torsoGeo, pelvisGeo, headGeo, upperArmGeo, forearmGeo, thighGeo, calfGeo, shoeGeo } = anatomy;

  useEffect(() => {
    return () => {
      denimTex.dispose();
      Object.values(anatomy).forEach((g) => g.dispose());
    };
  }, [denimTex, anatomy]);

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

  const guestPos = useRef(new THREE.Vector3(1.6, 2.5, 18.8));
  const guestYaw = useRef(livePlayerState.yaw);
  const stridePhase = useRef(1.2);
  const currentSpeed = useRef(0);

  // Snap near player immediately when invited
  useEffect(() => {
    const gx = livePlayerState.x + 1.55;
    const gz = livePlayerState.z + 0.65;
    const gy = Math.max(getTerrainHeight(gx, gz), WATER_LEVEL - 0.15);
    guestPos.current.set(gx, gy, gz);
    guestYaw.current = livePlayerState.yaw;
  }, [guestId]);

  useFrame(({ clock }, delta) => {
    if (!rootRef.current) return;

    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();

    // Natural eye blink every ~3.8s
    const blinkCycle = (t + 1.4) % 3.8;
    const blinkScaleY =
      blinkCycle > 3.64 ? Math.max(0.12, Math.abs(Math.cos((blinkCycle - 3.64) * 20))) : 1;
    if (leftEyeRef.current && rightEyeRef.current) {
      leftEyeRef.current.scale.y = blinkScaleY;
      rightEyeRef.current.scale.y = blinkScaleY;
    }

    if (activeRestingSpot) {
      // Sit side-by-side 0.88m to the right of the player on the bench/deck
      const spotPos = new THREE.Vector3(...activeRestingSpot.position);
      const lookAtPos = new THREE.Vector3(...activeRestingSpot.lookAt);
      const fwd = new THREE.Vector3().subVectors(lookAtPos, spotPos);
      fwd.y = 0;
      if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1);
      fwd.normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();

      const seatPos = spotPos.clone().addScaledVector(right, 0.88);
      const footY = seatPos.y - 1.15;
      guestPos.current.lerp(new THREE.Vector3(seatPos.x, footY, seatPos.z), Math.min(1, dt * 6));
      rootRef.current.position.copy(guestPos.current);

      const restYaw = Math.atan2(fwd.x, fwd.z);
      let diff = restYaw - guestYaw.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      guestYaw.current += diff * Math.min(1, dt * 8);
      rootRef.current.rotation.y = guestYaw.current;

      if (bodyRef.current) {
        bodyRef.current.position.y = -0.3 + Math.sin(t * 1.3 + 0.8) * 0.006;
        bodyRef.current.rotation.z = 0;
      }
      if (torsoRef.current) {
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, 0.04, dt * 8);
        torsoRef.current.rotation.y = THREE.MathUtils.lerp(torsoRef.current.rotation.y, -0.06, dt * 8);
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
        headRef.current.rotation.y = Math.sin(t * 0.5 + 1.0) * 0.1;
      }
      return;
    }

    // Free-roam companion following alongside the player
    const pFwdX = Math.sin(livePlayerState.yaw);
    const pFwdZ = Math.cos(livePlayerState.yaw);
    const pRightX = pFwdZ;
    const pRightZ = -pFwdX;

    const targetX = livePlayerState.x + pRightX * 1.45 - pFwdX * 0.65;
    const targetZ = livePlayerState.z + pRightZ * 1.45 - pFwdZ * 0.65;

    const dx = targetX - guestPos.current.x;
    const dz = targetZ - guestPos.current.z;
    const dist = Math.hypot(dx, dz);

    // If player teleported far away via Map, snap companion beside them
    if (dist > 18) {
      const snapY = Math.max(getTerrainHeight(targetX, targetZ), WATER_LEVEL - 0.15);
      guestPos.current.set(targetX, snapY, targetZ);
      guestYaw.current = livePlayerState.yaw;
      currentSpeed.current = 0;
    } else if (dist > 0.28) {
      const followSpeed = Math.min(11.5, Math.max(1.8, dist * 3.2));
      currentSpeed.current = THREE.MathUtils.lerp(currentSpeed.current, followSpeed, dt * 6);
      guestPos.current.x += (dx / dist) * currentSpeed.current * dt;
      guestPos.current.z += (dz / dist) * currentSpeed.current * dt;

      const moveYaw = Math.atan2(dx, dz);
      let diff = moveYaw - guestYaw.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      guestYaw.current += diff * Math.min(1, dt * 8);
    } else {
      currentSpeed.current = THREE.MathUtils.lerp(currentSpeed.current, 0, dt * 8);
      // Match player's facing direction when standing idle beside them
      let diff = livePlayerState.yaw - guestYaw.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      guestYaw.current += diff * Math.min(1, dt * 4);
    }

    const groundY = Math.max(getTerrainHeight(guestPos.current.x, guestPos.current.z), WATER_LEVEL - 0.15);
    guestPos.current.y = THREE.MathUtils.lerp(guestPos.current.y, groundY, Math.min(1, dt * 10));

    rootRef.current.position.copy(guestPos.current);
    rootRef.current.rotation.y = guestYaw.current;

    // Walking / Idle animation
    const moveBlend = Math.min(1, currentSpeed.current / 4.2);
    const isRunning = currentSpeed.current > 7.2;
    const freq = isRunning ? 10.6 : 7.0;
    stridePhase.current += dt * freq * (0.18 + moveBlend * 0.92);

    const s = Math.sin(stridePhase.current);
    const c = Math.cos(stridePhase.current);
    const swing = s * (isRunning ? 0.68 : 0.5) * moveBlend;
    const bob =
      Math.abs(c) * (isRunning ? 0.055 : 0.032) * moveBlend +
      Math.sin(t * 2.0 + 0.7) * 0.006 * (1 - moveBlend);

    if (bodyRef.current) {
      bodyRef.current.position.y = bob;
      bodyRef.current.rotation.z = Math.sin(t * 0.85 + 1.0) * 0.012 * (1 - moveBlend);
    }
    if (torsoRef.current) {
      torsoRef.current.rotation.x = moveBlend * (isRunning ? 0.12 : 0.04);
      torsoRef.current.rotation.y = -s * 0.06 * moveBlend;
    }
    if (leftHipRef.current && rightHipRef.current) {
      leftHipRef.current.rotation.x = THREE.MathUtils.lerp(leftHipRef.current.rotation.x, swing, dt * 14);
      rightHipRef.current.rotation.x = THREE.MathUtils.lerp(rightHipRef.current.rotation.x, -swing, dt * 14);
    }
    if (leftKneeRef.current && rightKneeRef.current) {
      const lKnee = Math.max(0.04, (isRunning ? 0.8 : 0.45) * Math.max(0, -s + 0.35) * moveBlend);
      const rKnee = Math.max(0.04, (isRunning ? 0.8 : 0.45) * Math.max(0, s + 0.35) * moveBlend);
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
      const elbowRest = -0.18 - moveBlend * (isRunning ? 0.65 : 0.24);
      leftElbowRef.current.rotation.x = THREE.MathUtils.lerp(leftElbowRef.current.rotation.x, elbowRest, dt * 12);
      rightElbowRef.current.rotation.x = THREE.MathUtils.lerp(rightElbowRef.current.rotation.x, elbowRest, dt * 12);
    }
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.65 + 1.2) * 0.06 * (1 - moveBlend);
    }
  });

  return (
    <group ref={rootRef} name="invited-companion-character" scale={[0.92, 0.92, 0.92]}>
      <group ref={bodyRef}>
        {/* Dark Denim Pelvis */}
        <mesh position={[0, 0.84, 0]} geometry={pelvisGeo} castShadow receiveShadow>
          <meshStandardMaterial map={denimTex} roughness={0.88} />
        </mesh>

        {/* Sculpted Upper Torso (Warm Rose-Terracotta Knit Sweater) */}
        <group ref={torsoRef} position={[0, 0.9, 0]}>
          <mesh geometry={torsoGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#c97b6d" roughness={0.86} />
          </mesh>

          {/* Soft Cream Collar Trim */}
          <mesh position={[0, 0.455, 0.005]} rotation={[0.12, 0, 0]} castShadow>
            <torusGeometry args={[0.072, 0.022, 8, 16]} />
            <meshStandardMaterial color="#f2ebe0" roughness={0.88} />
          </mesh>

          {/* Neck */}
          <mesh position={[0, 0.505, 0.004]} castShadow>
            <cylinderGeometry args={[0.039, 0.048, 0.115, 14]} />
            <meshStandardMaterial color="#d4a380" roughness={0.72} />
          </mesh>

          {/* Sculpted Head (+Z forward) */}
          <group ref={headRef} position={[0, 0.635, 0.012]}>
            <mesh geometry={headGeo} castShadow receiveShadow>
              <meshStandardMaterial color="#d6a582" roughness={0.68} />
            </mesh>
            {/* Subtle Smile */}
            <mesh position={[0, -0.05, 0.092]}>
              <boxGeometry args={[0.028, 0.006, 0.008]} />
              <meshStandardMaterial color="#a86258" roughness={0.74} />
            </mesh>
            {/* Nose */}
            <mesh position={[0, -0.01, 0.099]} rotation={[0.2, 0, 0]} castShadow>
              <boxGeometry args={[0.015, 0.032, 0.02]} />
              <meshStandardMaterial color="#c99572" roughness={0.72} />
            </mesh>
            {/* Ears */}
            <mesh position={[-0.088, -0.005, -0.005]} scale={[0.4, 0.82, 0.62]} castShadow>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshStandardMaterial color="#c99572" roughness={0.74} />
            </mesh>
            <mesh position={[0.088, -0.005, -0.005]} scale={[0.4, 0.82, 0.62]} castShadow>
              <sphereGeometry args={[0.022, 8, 8]} />
              <meshStandardMaterial color="#c99572" roughness={0.74} />
            </mesh>

            {/* Blinking Eyes & Brows */}
            {[-0.032, 0.032].map((ex, ei) => (
              <group key={`ceye-${ei}`} position={[ex, 0.012, 0.09]}>
                <group ref={ei === 0 ? leftEyeRef : rightEyeRef}>
                  <mesh scale={[1.15, 0.78, 0.5]}>
                    <sphereGeometry args={[0.013, 8, 8]} />
                    <meshStandardMaterial color="#f5f4f0" roughness={0.3} />
                  </mesh>
                  <mesh position={[0, 0, 0.005]}>
                    <sphereGeometry args={[0.008, 8, 8]} />
                    <meshStandardMaterial color="#241a16" roughness={0.25} />
                  </mesh>
                </group>
                <mesh position={[0, 0.02, 0.003]} rotation={[0, 0, ei === 0 ? 0.07 : -0.07]}>
                  <boxGeometry args={[0.025, 0.0055, 0.007]} />
                  <meshStandardMaterial color="#2b1e1a" roughness={0.88} />
                </mesh>
              </group>
            ))}

            {/* Flowing Dark Wavy Shoulder-Length Hair */}
            <mesh position={[0, 0.03, -0.01]} scale={[0.92, 1.0, 0.98]} castShadow>
              <sphereGeometry args={[0.112, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
              <meshStandardMaterial color="#2b1e1a" roughness={0.88} />
            </mesh>
            {/* Long Back Hair Drape */}
            <mesh position={[0, -0.075, -0.078]} scale={[0.92, 1.45, 0.48]} castShadow>
              <sphereGeometry args={[0.105, 14, 12]} />
              <meshStandardMaterial color="#261b17" roughness={0.88} />
            </mesh>
            {/* Side Hair Framing Locks */}
            {[-0.082, 0.082].map((hx, hi) => (
              <mesh key={`hlock-${hi}`} position={[hx, -0.045, 0.015]} scale={[0.42, 1.25, 0.55]} castShadow>
                <sphereGeometry args={[0.068, 10, 10]} />
                <meshStandardMaterial color="#2b1e1a" roughness={0.88} />
              </mesh>
            ))}
          </group>

          {/* Left Arm */}
          <group ref={leftShoulderRef} position={[-0.17, 0.382, 0]}>
            <mesh geometry={upperArmGeo} castShadow>
              <meshStandardMaterial color="#c97b6d" roughness={0.86} />
            </mesh>
            <group ref={leftElbowRef} position={[0, -0.25, 0]}>
              <mesh geometry={forearmGeo} castShadow>
                <meshStandardMaterial color="#c27466" roughness={0.86} />
              </mesh>
              <group position={[0, -0.24, 0.005]}>
                <mesh scale={[0.7, 1.3, 0.46]} castShadow>
                  <sphereGeometry args={[0.028, 10, 10]} />
                  <meshStandardMaterial color="#d4a380" roughness={0.72} />
                </mesh>
              </group>
            </group>
          </group>

          {/* Right Arm */}
          <group ref={rightShoulderRef} position={[0.17, 0.382, 0]}>
            <mesh geometry={upperArmGeo} castShadow>
              <meshStandardMaterial color="#c97b6d" roughness={0.86} />
            </mesh>
            <group ref={rightElbowRef} position={[0, -0.25, 0]}>
              <mesh geometry={forearmGeo} castShadow>
                <meshStandardMaterial color="#c27466" roughness={0.86} />
              </mesh>
              <group position={[0, -0.24, 0.005]}>
                <mesh scale={[0.7, 1.3, 0.46]} castShadow>
                  <sphereGeometry args={[0.028, 10, 10]} />
                  <meshStandardMaterial color="#d4a380" roughness={0.72} />
                </mesh>
              </group>
            </group>
          </group>
        </group>

        {/* Left Leg & White Sneaker */}
        <group ref={leftHipRef} position={[-0.082, 0.81, 0]}>
          <mesh geometry={thighGeo} castShadow receiveShadow>
            <meshStandardMaterial map={denimTex} roughness={0.88} />
          </mesh>
          <group ref={leftKneeRef} position={[0, -0.39, 0]}>
            <mesh geometry={calfGeo} castShadow receiveShadow>
              <meshStandardMaterial map={denimTex} roughness={0.88} />
            </mesh>
            <group position={[0, -0.382, 0.022]}>
              <mesh geometry={shoeGeo} castShadow>
                <meshStandardMaterial color="#f5f2ec" roughness={0.78} />
              </mesh>
            </group>
          </group>
        </group>

        {/* Right Leg & White Sneaker */}
        <group ref={rightHipRef} position={[0.082, 0.81, 0]}>
          <mesh geometry={thighGeo} castShadow receiveShadow>
            <meshStandardMaterial map={denimTex} roughness={0.88} />
          </mesh>
          <group ref={rightKneeRef} position={[0, -0.39, 0]}>
            <mesh geometry={calfGeo} castShadow receiveShadow>
              <meshStandardMaterial map={denimTex} roughness={0.88} />
            </mesh>
            <group position={[0, -0.382, 0.022]}>
              <mesh geometry={shoeGeo} castShadow>
                <meshStandardMaterial color="#f5f2ec" roughness={0.78} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
