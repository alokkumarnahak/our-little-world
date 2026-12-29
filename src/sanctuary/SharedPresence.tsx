import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore, livePlayerState } from '../store/sanctuaryStore';
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';
import { CharacterAnimState, GlbCharacter } from './GlbCharacter';

/**
 * Rigged `.glb` Companion Character (`public/models/companion.glb`) that appears when invited:
 * - Lazy-loads only when `isInvitedGuestConnected && guest` is active
 * - Walks alongside the player across terrain & sits side-by-side at Rest Spots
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
  const [animState, setAnimState] = useState<CharacterAnimState>('Idle');

  const rootRef = useRef<THREE.Group>(null);
  const guestPos = useRef(new THREE.Vector3(1.6, 2.5, 18.8));
  const guestYaw = useRef(livePlayerState.yaw);
  const currentSpeed = useRef(0);
  const lastAnimRef = useRef<CharacterAnimState>('Idle');

  useEffect(() => {
    const gx = livePlayerState.x + 1.55;
    const gz = livePlayerState.z + 0.65;
    const gy = Math.max(getTerrainHeight(gx, gz), WATER_LEVEL - 0.15);
    guestPos.current.set(gx, gy, gz);
    guestYaw.current = livePlayerState.yaw;
  }, [guestId]);

  useFrame((_state, delta) => {
    if (!rootRef.current) return;
    const dt = Math.min(delta, 0.1);

    let nextAnim: CharacterAnimState = 'Idle';

    if (activeRestingSpot) {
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
      nextAnim = 'Sit';
    } else {
      const pFwdX = Math.sin(livePlayerState.yaw);
      const pFwdZ = Math.cos(livePlayerState.yaw);
      const pRightX = pFwdZ;
      const pRightZ = -pFwdX;

      const targetX = livePlayerState.x + pRightX * 1.45 - pFwdX * 0.65;
      const targetZ = livePlayerState.z + pRightZ * 1.45 - pFwdZ * 0.65;

      const dx = targetX - guestPos.current.x;
      const dz = targetZ - guestPos.current.z;
      const dist = Math.hypot(dx, dz);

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
        let diff = livePlayerState.yaw - guestYaw.current;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        guestYaw.current += diff * Math.min(1, dt * 4);
      }

      const groundY = Math.max(getTerrainHeight(guestPos.current.x, guestPos.current.z), WATER_LEVEL - 0.15);
      guestPos.current.y = THREE.MathUtils.lerp(guestPos.current.y, groundY, Math.min(1, dt * 10));

      rootRef.current.position.copy(guestPos.current);
      rootRef.current.rotation.y = guestYaw.current;

      nextAnim =
        currentSpeed.current > 7.2 ? 'Run' : currentSpeed.current > 0.35 ? 'Walk' : 'Idle';
    }

    if (lastAnimRef.current !== nextAnim) {
      lastAnimRef.current = nextAnim;
      setAnimState(nextAnim);
    }
  });

  return (
    <group ref={rootRef} name="invited-companion-character" scale={[0.92, 0.92, 0.92]}>
      <GlbCharacter url="./models/companion.glb" animState={animState} />
    </group>
  );
};
