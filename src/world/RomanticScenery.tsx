import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';
import { createSoftGlowParticleTexture } from '../utils/natureTextures';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/**
 * Romantic Natural Scenery Layer:
 * - Sculpted branching Cherry Blossom (Sakura) trees framing the lake, dock, bridge & knolls
 * - Floating green lily pads & blooming pink/cream lotus flowers on the calm lake
 * - Soft drifting cherry blossom petals riding the valley breeze
 * - Warm glowing paper sky lanterns floating gently over the distant lake at dusk & night
 */
export const RomanticScenery: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const petalsRef = useRef<THREE.Points>(null);
  const liliesGroupRef = useRef<THREE.Group>(null);
  const lanternsGroupRef = useRef<THREE.Group>(null);

  const glowTex = useMemo(() => createSoftGlowParticleTexture(), []);

  // 1. Curated Sakura (Cherry Blossom) Tree Locations around Romantic Spots & Riverbanks
  const sakuraTrees = useMemo(() => {
    const spots: [number, number, number][] = [
      // Flanking the Lakeside Stargazing Dock
      [11.5, -39.5, 1.05],
      [25.5, -39.0, 1.15],
      [29.5, -28.0, 0.95],
      [6.5, -28.5, 1.0],
      // Framing the Riverside Campfire & Meadow
      [4.8, -46.5, 1.1],
      [15.8, -46.0, 0.9],
      // Near the Lavender Waterfall Overlook (framed cleanly to the sides)
      [-28.5, -47.5, 1.0],
      [-14.5, -54.0, 0.92],
      // Flanking the Rustic Timber Footbridge
      [12.5, 33.5, 1.12],
      [30.5, 30.8, 1.05],
      // Crowning the Panorama Knoll & Obelisk Hill
      [-23.5, 30.5, 1.1],
      [-11.0, 33.2, 0.95],
      // Opposite lake shore for distant pink reflection & beauty
      [42.0, -14.0, 1.2],
      [38.0, 4.0, 1.08],
      [-4.0, -8.0, 1.05],
    ];

    return spots.map(([x, z, s], idx) => ({
      pos: [x, getTerrainHeight(x, z) - 0.08, z] as [number, number, number],
      scale: s,
      rotY: idx * 1.37,
      seed: idx,
    }));
  }, []);

  // Shared sculpted branching trunk + sakura blossom puff geometries
  const { sakuraTrunkGeo, sakuraCanopyGeo, blossomPalette } = useMemo(() => {
    const trunk = new THREE.CylinderGeometry(0.16, 0.34, 3.6, 8);
    trunk.translate(0, 1.8, 0);

    // Indexed smooth organic multi-cluster blossom cloud geometry
    const canopy = new THREE.SphereGeometry(1.0, 22, 16);
    const pos = canopy.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const puff = 0.86 + Math.sin(vx * 4.5 + vz * 3.8) * 0.12 + Math.cos(vy * 5.2) * 0.08;
      pos.setXYZ(i, vx * puff * 1.45, vy * puff * 0.82, vz * puff * 1.45);
    }
    canopy.computeVertexNormals();

    return {
      sakuraTrunkGeo: trunk,
      sakuraCanopyGeo: canopy,
      blossomPalette: ['#f7bfd0', '#f4a9c0', '#fce0e8', '#e88fad'],
    };
  }, []);

  // 2. Floating Water Lilies & Blooming Lotus Flowers on the Calm Lake (centered near 18, -18)
  const waterLilies = useMemo(() => {
    const list: {
      x: number;
      z: number;
      padRadius: number;
      rotY: number;
      hasLotus: boolean;
      lotusColor: string;
      phase: number;
    }[] = [];

    let seed = 918;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    for (let i = 0; i < 42; i++) {
      // Cluster near the stargazing dock & quiet coves of the lake
      const nearDock = i < 16;
      const cx = nearDock ? 18 + (rnd() - 0.5) * 14 : 16 + (rnd() - 0.5) * 34;
      const cz = nearDock ? -26 + (rnd() - 0.5) * 14 : -18 + (rnd() - 0.5) * 28;
      // Keep clear of the wooden dock deck itself (x: 16..20, z: -40..-27)
      if (Math.abs(cx - 18) < 2.3 && cz > -40 && cz < -26.5) continue;

      const bedY = getTerrainHeight(cx, cz);
      if (bedY < WATER_LEVEL - 0.25) {
        list.push({
          x: cx,
          z: cz,
          padRadius: 0.28 + rnd() * 0.24,
          rotY: rnd() * Math.PI * 2,
          hasLotus: rnd() > 0.38,
          lotusColor: rnd() > 0.45 ? '#fbd2df' : '#fff5f0',
          phase: rnd() * Math.PI * 2,
        });
      }
    }
    return list;
  }, []);

  // 3. Gently Drifting Sakura Petals across the Valley
  const petalCount = 240;
  const { petalPositions, petalSpeeds } = useMemo(() => {
    const pos = new Float32Array(petalCount * 3);
    const spd = new Float32Array(petalCount * 3);
    for (let i = 0; i < petalCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 120;
      pos[i * 3 + 1] = WATER_LEVEL + 0.5 + Math.random() * 14.0;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 120 - 10;

      spd[i * 3] = 0.012 + Math.random() * 0.016;
      spd[i * 3 + 1] = -(0.008 + Math.random() * 0.012);
      spd[i * 3 + 2] = (Math.random() - 0.5) * 0.014;
    }
    return { petalPositions: pos, petalSpeeds: spd };
  }, []);

  // 4. Warm Paper Sky Lanterns ascending over the Distant Lake Horizon
  const skyLanterns = useMemo(() => {
    const items: { baseX: number; baseY: number; baseZ: number; speed: number; phase: number }[] = [];
    for (let i = 0; i < 18; i++) {
      items.push({
        baseX: 2 + (i - 9) * 7.5 + Math.sin(i * 2.1) * 5.0,
        baseY: 5 + (i % 5) * 6.5,
        baseZ: -72 - (i % 4) * 24,
        speed: 0.35 + (i % 3) * 0.12,
        phase: i * 1.4,
      });
    }
    return items;
  }, []);

  const showLanterns =
    timeOfDay === 'golden_hour' || timeOfDay === 'sunset' || timeOfDay === 'night' || timeOfDay === 'dawn';

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();

    // Gentle lake wave bobbing on lily pads & lotus blooms
    if (liliesGroupRef.current) {
      liliesGroupRef.current.children.forEach((child, idx) => {
        const lily = waterLilies[idx];
        if (lily) {
          child.position.y = WATER_LEVEL + 0.02 + Math.sin(t * 1.3 + lily.phase) * 0.025;
          child.rotation.x = Math.sin(t * 0.9 + lily.phase) * 0.04;
          child.rotation.z = Math.cos(t * 1.1 + lily.phase) * 0.04;
        }
      });
    }

    // Drifting sakura petals
    if (petalsRef.current) {
      const pos = petalsRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < petalCount; i++) {
        const idx = i * 3;
        pos[idx] += petalSpeeds[idx] + Math.sin(t * 0.8 + i) * 0.008;
        pos[idx + 1] += petalSpeeds[idx + 1];
        pos[idx + 2] += petalSpeeds[idx + 2] + Math.cos(t * 0.7 + i) * 0.006;

        if (pos[idx + 1] < WATER_LEVEL + 0.15) {
          pos[idx + 1] = 10.0 + Math.random() * 7.0;
          pos[idx] = (Math.random() - 0.5) * 110;
          pos[idx + 2] = (Math.random() - 0.5) * 110 - 10;
        }
      }
      petalsRef.current.geometry.attributes.position.needsUpdate = true;
    }

    // Slowly ascending warm sky lanterns
    if (lanternsGroupRef.current && showLanterns) {
      lanternsGroupRef.current.children.forEach((child, idx) => {
        const l = skyLanterns[idx];
        if (!l) return;
        const cycle = (t * l.speed + l.phase) % 42;
        child.position.x = l.baseX + Math.sin(t * 0.35 + l.phase) * 2.2;
        child.position.y = l.baseY + cycle;
        child.position.z = l.baseZ + Math.cos(t * 0.28 + l.phase) * 1.8;
        child.rotation.y += delta * 0.18;
      });
    }
  });

  return (
    <group>
      {/* 1. BLOOMING SAKURA (CHERRY BLOSSOM) TREES */}
      {sakuraTrees.map((tree, idx) => (
        <group key={idx} position={tree.pos} rotation={[0, tree.rotY, 0]} scale={tree.scale}>
          {/* Sculpted main trunk */}
          <mesh geometry={sakuraTrunkGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#42302b" roughness={0.9} />
          </mesh>
          {/* Spreading upper branches */}
          {[
            [0.45, 3.3, 0.25, -0.5, 0.3],
            [-0.45, 3.1, -0.25, 0.45, -0.35],
            [0.1, 3.4, -0.45, 0.42, 0.25],
          ].map(([bx, by, bz, rz, rx], bIdx) => (
            <mesh key={bIdx} position={[bx, by, bz]} rotation={[rx, 0, rz]} castShadow>
              <cylinderGeometry args={[0.07, 0.13, 1.9, 6]} />
              <meshStandardMaterial color="#4a3630" roughness={0.9} />
            </mesh>
          ))}
          {/* Layered soft-pink blossom canopy clusters */}
          {[
            [0, 4.7, 0, 1.65],
            [-1.15, 4.2, 0.55, 1.25],
            [1.15, 4.3, -0.45, 1.3],
            [0.3, 4.1, 1.1, 1.15],
            [-0.35, 4.4, -1.05, 1.2],
          ].map(([cx, cy, cz, sc], cIdx) => (
            <mesh
              key={cIdx}
              geometry={sakuraCanopyGeo}
              position={[cx, cy, cz]}
              scale={[sc, sc * 0.9, sc]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                color={blossomPalette[(idx + cIdx) % blossomPalette.length]}
                emissive={blossomPalette[(idx + cIdx) % blossomPalette.length]}
                emissiveIntensity={timeOfDay === 'night' ? 0.08 : 0.18}
                roughness={0.78}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* 2. FLOATING WATER LILIES & LOTUS BLOOMS */}
      <group ref={liliesGroupRef}>
        {waterLilies.map((lily, idx) => (
          <group key={idx} position={[lily.x, WATER_LEVEL + 0.02, lily.z]} rotation={[0, lily.rotY, 0]}>
            {/* Notched circular lily pad */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[lily.padRadius, 14, 0, Math.PI * 1.86]} />
              <meshStandardMaterial color="#3c6e37" roughness={0.62} side={THREE.DoubleSide} />
            </mesh>
            {/* Delicate multi-layer lotus flower */}
            {lily.hasLotus && (
              <group position={[0, 0.03, 0]}>
                <mesh position={[0, 0.03, 0]} castShadow>
                  <coneGeometry args={[lily.padRadius * 0.34, 0.14, 7]} />
                  <meshStandardMaterial
                    color={lily.lotusColor}
                    emissive={lily.lotusColor}
                    emissiveIntensity={0.14}
                    roughness={0.55}
                  />
                </mesh>
                <mesh position={[0, 0.05, 0]} rotation={[Math.PI, 0.4, 0]}>
                  <coneGeometry args={[lily.padRadius * 0.22, 0.11, 6]} />
                  <meshStandardMaterial color="#fff3c4" emissive="#ffd875" emissiveIntensity={0.22} />
                </mesh>
              </group>
            )}
          </group>
        ))}
      </group>

      {/* 3. DRIFTING CHERRY BLOSSOM PETALS */}
      <points ref={petalsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[petalPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.22}
          map={glowTex}
          color="#ffd1e0"
          transparent
          opacity={0.78}
          depthWrite={false}
          blending={THREE.NormalBlending}
        />
      </points>

      {/* 4. DISTANT WARM SKY LANTERNS (Dusk, Golden Hour, Night, Dawn) */}
      {showLanterns && (
        <group ref={lanternsGroupRef}>
          {skyLanterns.map((l, idx) => (
            <group key={idx} position={[l.baseX, l.baseY, l.baseZ]}>
              <mesh>
                <cylinderGeometry args={[0.32, 0.22, 0.56, 8]} />
                <meshStandardMaterial
                  color="#ffcb77"
                  emissive="#ff9234"
                  emissiveIntensity={timeOfDay === 'night' ? 2.4 : 1.35}
                  roughness={0.6}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
};
