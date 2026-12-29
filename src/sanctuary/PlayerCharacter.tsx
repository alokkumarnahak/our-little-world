import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore, livePlayerState } from '../store/sanctuaryStore';
import { CharacterAnimState, GlbCharacter } from './GlbCharacter';

/**
 * User's 5'3" (1.60m) Rigged `.glb` Game Character (`public/models/player.glb`).
 * - Driven at 60fps via `livePlayerState` for smooth world position and yaw
 * - Cross-fades skeletal `Idle`, `Walk`, `Run`, and `Sit` animations
 * - Automatically hides in first-person camera mode
 */
export const PlayerCharacter: React.FC = () => {
  const cameraMode = useSanctuaryStore((s) => s.cameraMode);
  const [animState, setAnimState] = useState<CharacterAnimState>('Idle');

  const rootRef = useRef<THREE.Group>(null);
  const currentYaw = useRef(livePlayerState.yaw);
  const lastAnimRef = useRef<CharacterAnimState>('Idle');

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.1);
    if (!rootRef.current) return;

    const { x, y, z, yaw, speed, isResting } = livePlayerState;

    const footY = isResting ? y - 1.15 : y - 1.7;
    rootRef.current.position.set(x, footY, z);

    let diff = yaw - currentYaw.current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    currentYaw.current += diff * Math.min(1, dt * 10);
    rootRef.current.rotation.y = currentYaw.current;

    const nextAnim: CharacterAnimState = isResting
      ? 'Sit'
      : speed > 7.5
      ? 'Run'
      : speed > 0.35
      ? 'Walk'
      : 'Idle';

    if (lastAnimRef.current !== nextAnim) {
      lastAnimRef.current = nextAnim;
      setAnimState(nextAnim);
    }
  });

  if (cameraMode === 'first_person') {
    return null;
  }

  return (
    <group ref={rootRef} name="player-character" scale={[0.94, 0.94, 0.94]}>
      <GlbCharacter url="./models/player.glb" animState={animState} />
    </group>
  );
};
