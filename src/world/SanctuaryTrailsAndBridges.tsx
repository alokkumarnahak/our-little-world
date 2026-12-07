import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { getTerrainHeight, getTerrainNormal } from '../utils/terrainMath';
import { getRiverCenterX, getRiverSurfaceY, getRiverTangent } from '../utils/riverMath';
import { useSanctuaryStore } from '../store/sanctuaryStore';
import { REGION_CENTERS } from './regions/regionRegistry';

/**
 * Phase 2 — Unified Trail & Bridge Network:
 * - Southern Maple Creek Footbridge (z = 108) linking Autumn Maple Creek to Bamboo Hollow
 * - 3 connecting stone-paved trails completing the 6-region Sanctuary Trail Loop:
 *   1. Maple Bridge East -> Bamboo Hollow flagstone path
 *   2. Sakura Blossom Hill -> Turquoise Coastal Cove bluff path
 *   3. Lavender & Sunset Terraces -> Bamboo Hollow eastern ridge path
 * - Rustic cedar trail signposts & stone waymarkers with warm dusk lanterns
 */
export const SanctuaryTrailsAndBridges: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const stonesRef = useRef<THREE.InstancedMesh>(null);

  // 1. Southern Maple Creek Footbridge geometry & transform (z = 165)
  const bridge = useMemo(() => {
    const z = 165;
    const x = getRiverCenterX(z);
    const [tx, tz] = getRiverTangent(z);
    const rotY = Math.atan2(tx, tz);
    const leftBankY = getTerrainHeight(x - 6.8, z);
    const rightBankY = getTerrainHeight(x + 6.8, z);
    const surfaceY = getRiverSurfaceY(z);
    const deckY = Math.max(leftBankY, rightBankY, surfaceY + 0.55) + 0.12;
    return { x, y: deckY, z, rotY };
  }, []);

  // 2. Instanced Flagstones for Connecting Trails between separated regions
  const { stoneMatrices, stoneColors } = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const dummy = new THREE.Object3D();
    const shades = [
      new THREE.Color('#656960'),
      new THREE.Color('#5a5e55'),
      new THREE.Color('#706b60'),
      new THREE.Color('#52574e'),
    ];

    const addStone = (x: number, z: number, idx: number) => {
      const y = getTerrainHeight(x, z);
      const [nx, , nz] = getTerrainNormal(x, z, 0.5);
      dummy.position.set(x, y + 0.04, z);
      dummy.rotation.set(nz * 0.25, (idx * 1.17) % (Math.PI * 2), -nx * 0.25);
      dummy.scale.set(0.75 + (idx % 3) * 0.14, 1.0, 0.58 + ((idx + 1) % 3) * 0.12);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
      cols.push(shades[idx % shades.length]);
    };

    const [bxCenter, bzCenter] = REGION_CENTERS.bamboo;
    const [lxCenter, lzCenter] = REGION_CENTERS.lavender;

    // Trail A: Maple Bridge East -> Bamboo Trail Start (bxCenter - 60, bzCenter + 20)
    const mbStartX = bridge.x + 6.5;
    const mbEndX = bxCenter - 60;
    const mbEndZ = bzCenter + 20;
    for (let i = 0; i < 42; i++) {
      const t = i / 41;
      const x = mbStartX + (mbEndX - mbStartX) * t;
      const z = 165 + (mbEndZ - 165) * t + (i % 2 === 0 ? 0.2 : -0.2);
      addStone(x, z, i);
    }

    // Trail B: Lavender Terrace (lxCenter, lzCenter + 14) -> Bamboo Hollow (bxCenter, bzCenter - 18)
    for (let i = 0; i < 72; i++) {
      const t = i / 71;
      const x = lxCenter + (bxCenter - lxCenter) * t + Math.sin(t * Math.PI) * 8.0 + (i % 2 === 0 ? 0.22 : -0.22);
      const z = lzCenter + 14 + (bzCenter - 18 - (lzCenter + 14)) * t;
      addStone(x, z, i + 200);
    }

    // Trail C: Sakura Blossom Hill (sx, sz + 10) -> Sea Beach (beachX + 22, beachZ - 38)
    const [sxCenter, szCenter] = REGION_CENTERS.sakura;
    const [beachX, beachZ] = REGION_CENTERS.beach;
    for (let i = 0; i < 115; i++) {
      const t = i / 114;
      const x = sxCenter + (beachX + 22 - sxCenter) * t - Math.sin(t * Math.PI) * 9.0 + (i % 2 === 0 ? 0.22 : -0.22);
      const z = szCenter + 10 + (beachZ - 38 - (szCenter + 10)) * t;
      addStone(x, z, i + 400);
    }

    return { stoneMatrices: mats, stoneColors: cols };
  }, [bridge.x]);

  useEffect(() => {
    if (stonesRef.current) {
      stoneMatrices.forEach((m, i) => {
        stonesRef.current!.setMatrixAt(i, m);
        stonesRef.current!.setColorAt(i, stoneColors[i]);
      });
      stonesRef.current.instanceMatrix.needsUpdate = true;
      if (stonesRef.current.instanceColor) stonesRef.current.instanceColor.needsUpdate = true;
    }
  }, [stoneMatrices, stoneColors]);

  // 3. Rustic Cedar Trail Signposts & Waymarkers at Key Junctions
  const signposts = useMemo(() => {
    const [bxCenter, bzCenter] = REGION_CENTERS.bamboo;
    const [lxCenter, lzCenter] = REGION_CENTERS.lavender;
    const coords: Array<[number, number, number]> = [
      [bridge.x - 7.8, 163.2, 0.3],
      [bridge.x + 7.8, 166.8, -2.5],
      [lxCenter + 1.0, lzCenter + 18.0, 0.1],
      [bxCenter + 0.5, bzCenter - 22.0, 3.0],
    ];
    return coords.map(([x, z, rotY]) => ({
      x,
      y: getTerrainHeight(x, z),
      z,
      rotY,
    }));
  }, [bridge.x]);

  const isLit = timeOfDay !== 'noon';
  const glowIntensity =
    timeOfDay === 'night'
      ? 2.5
      : timeOfDay === 'sunset'
        ? 2.0
        : timeOfDay === 'golden_hour'
          ? 1.4
          : 0.4;

  return (
    <group name="sanctuary-trails-and-bridges">
      {/* Southern Maple Creek Footbridge (z = 108) */}
      <group position={[bridge.x, bridge.y, bridge.z]} rotation={[0, bridge.rotY, 0]}>
        {/* Cedar Bridge Deck */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[13.6, 0.2, 2.6]} />
          <meshStandardMaterial color="#593e2b" roughness={0.88} />
        </mesh>

        {/* Bridge Pilings */}
        {[-4.2, 0, 4.2].map((px, i) => (
          <group key={`sbridge-pile-${i}`}>
            {[-1.05, 1.05].map((pz, j) => (
              <mesh key={`p-${j}`} position={[px, -0.95, pz]} castShadow receiveShadow>
                <cylinderGeometry args={[0.16, 0.2, 2.0, 7]} />
                <meshStandardMaterial color="#3b291c" roughness={0.94} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Handrails, Posts & Warm End Lanterns */}
        {[-1.18, 1.18].map((rz, side) => (
          <group key={`sbridge-rail-${side}`}>
            <mesh position={[0, 0.92, rz]} castShadow>
              <boxGeometry args={[13.6, 0.1, 0.12]} />
              <meshStandardMaterial color="#614531" roughness={0.88} />
            </mesh>
            <mesh position={[0, 0.46, rz]} castShadow>
              <boxGeometry args={[13.6, 0.07, 0.07]} />
              <meshStandardMaterial color="#4a3424" roughness={0.9} />
            </mesh>
            {[-5.8, -2.9, 0, 2.9, 5.8].map((px, pIdx) => (
              <group key={`spost-${pIdx}`} position={[px, 0.48, rz]}>
                <mesh castShadow>
                  <boxGeometry args={[0.14, 1.0, 0.14]} />
                  <meshStandardMaterial color="#443021" roughness={0.92} />
                </mesh>
                {(pIdx === 0 || pIdx === 4) && (
                  <group position={[0, 0.62, 0]}>
                    <mesh>
                      <cylinderGeometry args={[0.09, 0.08, 0.2, 6]} />
                      <meshStandardMaterial
                        color="#fff2cf"
                        emissive="#ffaf42"
                        emissiveIntensity={glowIntensity}
                      />
                    </mesh>
                    <mesh position={[0, 0.13, 0]}>
                      <coneGeometry args={[0.13, 0.08, 4]} />
                      <meshStandardMaterial color="#3b2b1e" roughness={0.85} />
                    </mesh>
                    {side === 1 && isLit && (
                      <pointLight
                        position={[0, 0.02, 0]}
                        color="#ffb85c"
                        intensity={1.5}
                        distance={10}
                        decay={1.8}
                      />
                    )}
                  </group>
                )}
              </group>
            ))}
          </group>
        ))}
      </group>

      {/* Instanced Trail Flagstones */}
      <instancedMesh
        ref={stonesRef}
        args={[undefined, undefined, stoneMatrices.length]}
        receiveShadow
        castShadow
      >
        <cylinderGeometry args={[0.45, 0.5, 0.09, 7]} />
        <meshStandardMaterial roughness={0.92} />
      </instancedMesh>

      {/* Rustic Cedar Trail Signposts & Waymarker Lanterns */}
      {signposts.map((s, idx) => (
        <group key={`signpost-${idx}`} position={[s.x, s.y, s.z]} rotation={[0, s.rotY, 0]}>
          {/* Stone Base */}
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.32, 0]} />
            <meshStandardMaterial color="#5d6259" roughness={0.94} flatShading />
          </mesh>
          {/* Cedar Post */}
          <mesh position={[0, 0.88, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.075, 1.55, 7]} />
            <meshStandardMaterial color="#4f3727" roughness={0.88} />
          </mesh>
          {/* Angled Trail Marker Arm */}
          <mesh position={[0.24, 1.32, 0]} rotation={[0, 0, -0.04]} castShadow>
            <boxGeometry args={[0.62, 0.14, 0.05]} />
            <meshStandardMaterial color="#694b35" roughness={0.86} />
          </mesh>
          {/* Small Waymarker Lantern */}
          <mesh position={[0, 1.72, 0]}>
            <cylinderGeometry args={[0.08, 0.07, 0.16, 6]} />
            <meshStandardMaterial
              color="#fff2cf"
              emissive="#ffae42"
              emissiveIntensity={glowIntensity}
            />
          </mesh>
          <mesh position={[0, 1.84, 0]}>
            <coneGeometry args={[0.12, 0.08, 4]} />
            <meshStandardMaterial color="#3a291d" roughness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
