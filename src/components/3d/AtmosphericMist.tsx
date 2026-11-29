import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export const AtmosphericMist: React.FC = () => {
  const mistRef = useRef<THREE.InstancedMesh>(null);

  // Soft drifting mountain mist puffs nestled along the valley tree lines and river
  const mistCount = 35;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const mistData = useMemo(() => {
    const list: { pos: [number, number, number]; scale: number; speed: number; phase: number }[] = [];
    let seed = 99;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    for (let i = 0; i < mistCount; i++) {
      const radius = 25 + rnd() * 140;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = 3.5 + rnd() * 8.0; // Low-hanging valley mist
      const scale = 14 + rnd() * 22;

      list.push({
        pos: [x, y, z],
        scale,
        speed: 0.15 + rnd() * 0.2,
        phase: rnd() * Math.PI * 2,
      });
    }
    return list;
  }, []);

  useFrame((_state, delta) => {
    if (!mistRef.current) return;

    mistData.forEach((m, idx) => {
      m.phase += delta * m.speed * 0.1;
      const driftX = m.pos[0] + Math.sin(m.phase) * 6.0;
      const driftZ = m.pos[2] + Math.cos(m.phase * 0.8) * 6.0;

      dummy.position.set(driftX, m.pos[1], driftZ);
      dummy.scale.set(m.scale, m.scale * 0.35, m.scale);
      dummy.rotation.y = m.phase * 0.5;
      dummy.updateMatrix();

      mistRef.current!.setMatrixAt(idx, dummy.matrix);
    });

    mistRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mistRef}
      args={[undefined, undefined, mistCount]}
    >
      <sphereGeometry args={[1, 7, 7]} />
      <meshBasicMaterial
        color="#d8e8f5"
        transparent
        opacity={0.07}
        depthWrite={false}
      />
    </instancedMesh>
  );
};
