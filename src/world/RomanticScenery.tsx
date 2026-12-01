import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/**
 * Heart Sanctuary Waterfront Scenery:
 * - Serene Weeping Willows curving softly along the calm eastern lake coves (pure green, natural lakeside)
 * - Floating green water lily pads & cream/ivory lotus blooms across the lake
 * - Warm paper sky lanterns ascending over the distant lake horizon at dusk & night
 *
 * (Cherry blossoms live separately in their own dedicated South-West Sakura Hill expansion
 * rather than crowding the alpine river & waterfall gorge.)
 */
export const RomanticScenery: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const liliesGroupRef = useRef<THREE.Group>(null);
  const lanternsGroupRef = useRef<THREE.Group>(null);

  // 1. Calm Lakeside Weeping Willows (strictly along the eastern lake cove shores, never near alpine waterfall)
  const willowTrees = useMemo(() => {
    const spots: [number, number, number][] = [
      [33.0, -34.0, 1.05],
      [41.5, -22.0, 1.15],
      [43.0, -7.5, 1.0],
      [35.5, 6.5, 1.08],
      [4.5, -34.5, 0.95],
    ];

    return spots.map(([x, z, s], idx) => ({
      pos: [x, getTerrainHeight(x, z) - 0.1, z] as [number, number, number],
      scale: s,
      rotY: idx * 1.45,
    }));
  }, []);

  // Drooping willow canopy strand geometry (natural layered leaf drapes)
  const { willowTrunkGeo, willowCanopyGeo } = useMemo(() => {
    const trunk = new THREE.CylinderGeometry(0.18, 0.38, 3.8, 8);
    trunk.translate(0, 1.9, 0);

    const drape = new THREE.ConeGeometry(1.45, 2.9, 10, 4, true);
    const pos = drape.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const sway = Math.sin(x * 3.1 + z * 2.7) * 0.14;
      pos.setXYZ(i, x * (1.0 + sway), y, z * (1.0 + sway));
    }
    drape.computeVertexNormals();

    return { willowTrunkGeo: trunk, willowCanopyGeo: drape };
  }, []);

  // 2. Floating Water Lilies & Ivory/Cream Lotus Blooms on the Calm Lake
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
      const nearDock = i < 16;
      const cx = nearDock ? 18 + (rnd() - 0.5) * 14 : 16 + (rnd() - 0.5) * 34;
      const cz = nearDock ? -26 + (rnd() - 0.5) * 14 : -18 + (rnd() - 0.5) * 28;
      if (Math.abs(cx - 18) < 2.4 && cz > -40.5 && cz < -26.5) continue;

      const bedY = getTerrainHeight(cx, cz);
      if (bedY < WATER_LEVEL - 0.25) {
        list.push({
          x: cx,
          z: cz,
          padRadius: 0.28 + rnd() * 0.22,
          rotY: rnd() * Math.PI * 2,
          hasLotus: rnd() > 0.45,
          lotusColor: rnd() > 0.5 ? '#faf6ef' : '#f7e6df',
          phase: rnd() * Math.PI * 2,
        });
      }
    }
    return list;
  }, []);

  // 3. Distant Warm Paper Sky Lanterns over Lake Horizon
  const skyLanterns = useMemo(() => {
    const items: { baseX: number; baseY: number; baseZ: number; speed: number; phase: number }[] = [];
    for (let i = 0; i < 16; i++) {
      items.push({
        baseX: 2 + (i - 8) * 7.5 + Math.sin(i * 2.1) * 5.0,
        baseY: 6 + (i % 5) * 6.0,
        baseZ: -74 - (i % 4) * 22,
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
      {/* 1. LAKESIDE WEEPING WILLOWS (Graceful green foliage along eastern coves) */}
      {willowTrees.map((tree, idx) => (
        <group key={idx} position={tree.pos} rotation={[0, tree.rotY, 0]} scale={tree.scale}>
          <mesh geometry={willowTrunkGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#46382b" roughness={0.92} />
          </mesh>
          {[
            [0, 3.8, 0, 1.35],
            [-1.1, 3.3, 0.6, 1.05],
            [1.1, 3.4, -0.5, 1.1],
            [0.2, 3.2, 1.05, 0.98],
          ].map(([cx, cy, cz, sc], cIdx) => (
            <mesh
              key={cIdx}
              geometry={willowCanopyGeo}
              position={[cx, cy, cz]}
              scale={[sc, sc, sc]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial
                color={cIdx % 2 === 0 ? '#4e7334' : '#5e8540'}
                roughness={0.82}
                side={THREE.DoubleSide}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* 2. FLOATING WATER LILIES & LOTUS BLOOMS */}
      <group ref={liliesGroupRef}>
        {waterLilies.map((lily, idx) => (
          <group key={idx} position={[lily.x, WATER_LEVEL + 0.02, lily.z]} rotation={[0, lily.rotY, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[lily.padRadius, 14, 0, Math.PI * 1.86]} />
              <meshStandardMaterial color="#3c6e37" roughness={0.62} side={THREE.DoubleSide} />
            </mesh>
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

      {/* 3. DISTANT WARM SKY LANTERNS */}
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
