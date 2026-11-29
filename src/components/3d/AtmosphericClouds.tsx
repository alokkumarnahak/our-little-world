import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useWorldStore } from '../../store/worldStore';

export const AtmosphericClouds: React.FC = () => {
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);
  const cloudMeshRef = useRef<THREE.InstancedMesh>(null);

  // Cloud puff clusters drifting across the valley
  const puffCount = 80;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const cloudPuffs = useMemo(() => {
    const list: {
      pos: [number, number, number];
      scale: [number, number, number];
      driftSpeed: number;
    }[] = [];

    let seed = 456;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // 8 major cloud formations, each with ~10 intersecting puffs
    for (let c = 0; c < 8; c++) {
      const cloudCenterX = (rnd() - 0.5) * 350;
      const cloudCenterZ = (rnd() - 0.5) * 350;
      const cloudBaseY = 95 + rnd() * 25;

      for (let p = 0; p < 10; p++) {
        const pX = cloudCenterX + (rnd() - 0.5) * 45;
        const pY = cloudBaseY + (rnd() - 0.5) * 8;
        const pZ = cloudCenterZ + (rnd() - 0.5) * 35;
        const sX = 18 + rnd() * 24;
        const sY = 8 + rnd() * 12;
        const sZ = 16 + rnd() * 22;

        list.push({
          pos: [pX, pY, pZ],
          scale: [sX, sY, sZ],
          driftSpeed: 1.8 + rnd() * 0.4,
        });
      }
    }
    return list;
  }, []);

  useFrame((_state, delta) => {
    if (!cloudMeshRef.current) return;

    cloudPuffs.forEach((puff, idx) => {
      // Wind drifts clouds towards east (+X, +Z)
      puff.pos[0] += delta * puff.driftSpeed;
      puff.pos[2] += delta * puff.driftSpeed * 0.6;

      // Wrap around sky perimeter
      if (puff.pos[0] > 260) puff.pos[0] = -260;
      if (puff.pos[2] > 260) puff.pos[2] = -260;

      dummy.position.set(puff.pos[0], puff.pos[1], puff.pos[2]);
      dummy.scale.set(puff.scale[0], puff.scale[1], puff.scale[2]);
      dummy.updateMatrix();

      cloudMeshRef.current!.setMatrixAt(idx, dummy.matrix);
    });

    cloudMeshRef.current.instanceMatrix.needsUpdate = true;
  });

  // Cloud material color adapts to time of day
  const cloudColor = useMemo(() => {
    if (timeOfDay === 'dawn') return '#ffcaa6';
    if (timeOfDay === 'golden_hour') return '#ffe0b2';
    if (timeOfDay === 'sunset') return '#fca38d';
    if (timeOfDay === 'night') return '#162238';
    return '#f4faff';
  }, [timeOfDay]);

  return (
    <instancedMesh
      ref={cloudMeshRef}
      args={[undefined, undefined, puffCount]}
    >
      <dodecahedronGeometry args={[1, 1]} />
      <meshStandardMaterial
        color={cloudColor}
        roughness={0.95}
        metalness={0.0}
        transparent
        opacity={timeOfDay === 'night' ? 0.35 : 0.72}
        depthWrite={false}
      />
    </instancedMesh>
  );
};
