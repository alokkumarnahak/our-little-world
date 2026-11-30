import React, { useMemo } from 'react';
import * as THREE from 'three';
import { getTerrainHeight } from '../utils/terrainMath';

/**
 * Hillside Trail & Anime Stone Waymarker:
 * Directly inspired by the reference video "the beauty of anime nature":
 * Features an organic winding dirt trail lined with wildflower tufts and natural stone pavers,
 * climbing up the green meadow hill to the panoramic overlook bench,
 * alongside an ancient standing stone waymarker (the iconic anime nature obelisk seen on the left slope of the thumbnail).
 */
export const HillsideTrailAndMonolith: React.FC = () => {
  // 1. Winding Trail Pavers / Stepping Stones leading to the Panorama Knoll
  // Trail nodes from riverbank (x: 4, z: 12) up the hillside to (x: -18, z: 28)
  const { trailStones } = useMemo(() => {
    // Generate organic ribbon for the dirt path
    const points: [number, number][] = [
      [4, 12],
      [1, 14],
      [-2, 16],
      [-5, 18],
      [-8, 20],
      [-11, 22],
      [-14, 25],
      [-17, 27],
      [-18, 28],
    ];

    // Stepping stones placed along the route
    const stones: { pos: [number, number, number]; rot: number; scale: [number, number, number] }[] = [];

    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];

      // 4 stones per segment with natural jitter
      for (let s = 0; s < 4; s++) {
        const t = s / 4.0;
        const x = x1 + (x2 - x1) * t + (Math.sin(i * 3 + s) * 0.35);
        const z = z1 + (z2 - z1) * t + (Math.cos(i * 2 + s) * 0.35);
        const y = getTerrainHeight(x, z);

        stones.push({
          pos: [x, y + 0.04, z],
          rot: Math.random() * Math.PI,
          scale: [0.75 + Math.random() * 0.45, 0.12, 0.65 + Math.random() * 0.35],
        });
      }
    }

    return { pathGeo: null, trailStones: stones };
  }, []);

  // 2. Iconic Ancient Stone Waymarker Obelisk (from thumbnail at hillside verge)
  // Located at (x: -14, z: 21) overlooking the valley trail
  const monolithPos: [number, number, number] = useMemo(() => {
    const x = -14.2;
    const z = 20.8;
    const y = getTerrainHeight(x, z);
    return [x, y, z];
  }, []);

  // Monolith geometry: tapered four-sided stone pillar with bevelled pyramidal top
  const monolithGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.38, 0.72, 4.2, 4);
    geo.rotateY(Math.PI / 4);
    return geo;
  }, []);

  return (
    <group>
      {/* Ancient Standing Stone Waymarker Obelisk */}
      <group position={monolithPos}>
        {/* Base stone foundation ring */}
        <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.1, 1.35, 0.3, 7]} />
          <meshStandardMaterial color="#4d534b" roughness={0.92} />
        </mesh>

        {/* Tapered Monolith Pillar */}
        <mesh position={[0, 2.1, 0]} geometry={monolithGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#6a7268" roughness={0.88} />
        </mesh>

        {/* Ancient lichen / moss patch at base */}
        <mesh position={[0.15, 0.6, 0.2]} rotation={[0, 0.4, 0]}>
          <boxGeometry args={[0.55, 0.8, 0.55]} />
          <meshStandardMaterial color="#3a4832" roughness={0.95} />
        </mesh>

        {/* Wildflower clusters around the obelisk base */}
        {[-0.8, 0.8, -0.6, 0.7].map((offset, idx) => (
          <mesh key={idx} position={[offset, 0.15, (idx % 2 === 0 ? 0.7 : -0.7)]}>
            <sphereGeometry args={[0.22, 6, 6]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#63c5da' : '#ffe17d'} roughness={0.9} />
          </mesh>
        ))}
      </group>

      {/* Natural stone pavers embedded along the hillside trail */}
      {trailStones.map((st, idx) => (
        <mesh
          key={idx}
          position={st.pos}
          rotation={[0, st.rot, 0]}
          scale={st.scale}
          receiveShadow
        >
          <cylinderGeometry args={[0.5, 0.55, 0.15, 6]} />
          <meshStandardMaterial color="#69655e" roughness={0.94} />
        </mesh>
      ))}
    </group>
  );
};
