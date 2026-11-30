import React from 'react';
import { useSanctuaryStore } from '../store/sanctuaryStore';

export const SharedPresence: React.FC = () => {
  const isInvitedGuestConnected = useSanctuaryStore((state) => state.isInvitedGuestConnected);
  const guest = useSanctuaryStore((state) => state.guest);

  if (!isInvitedGuestConnected || !guest) {
    return null;
  }

  return (
    <group position={guest.position} rotation={[0, guest.rotationY, 0]}>
      {/* Human Silhouette Avatar for the Invited Guest */}
      <mesh position={[0, 0.9, 0]} castShadow>
        <capsuleGeometry args={[0.3, 1.2, 4, 8]} />
        <meshStandardMaterial color="#4a5568" roughness={0.7} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.65, 0]} castShadow>
        <sphereGeometry args={[0.2, 8, 8]} />
        <meshStandardMaterial color="#d4b895" roughness={0.6} />
      </mesh>
    </group>
  );
};
