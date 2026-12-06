import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';
import { getRiverCenterX, getRiverHalfWidth } from '../utils/riverMath';
import { isInSanctuaryClearing } from './regions/regionRegistry';

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Phase 3 — Valley Micro-Topography & Meadow Copses:
 * - 10 scenic meadow copses (silver birches, alpine pines, granite outcrops & ferns)
 *   bridging the open transitions between the 6 sanctuary regions
 * - 180 instanced wildflower clusters dotted across dry emerald meadows
 */
export const ValleyCopsesAndOutcrops: React.FC = () => {
  const flowersRef = useRef<THREE.InstancedMesh>(null);

  const copses = useMemo(() => {
    const centers: Array<[number, number, 'birch' | 'pine']> = [
      [-58, -18, 'birch'],
      [-72, 68, 'pine'],
      [-82, 92, 'birch'],
      [76, 26, 'birch'],
      [82, 68, 'pine'],
      [64, 88, 'birch'],
      [-36, 98, 'pine'],
      [-56, 128, 'pine'],
      [72, -48, 'birch'],
      [98, 42, 'birch'],
    ];

    return centers
      .map(([cx, cz, kind], idx) => {
        const cy = getTerrainHeight(cx, cz);
        // Ensure copse sits cleanly on dry meadow above shoreline silt band
        if (cy < WATER_LEVEL + 1.35 || isInSanctuaryClearing(cx, cz)) return null;

        const trees = Array.from({ length: 3 }, (_, tIdx) => {
          const ang = (tIdx / 3) * Math.PI * 2 + seeded(idx * 7 + tIdx) * 0.8;
          const dist = 1.6 + seeded(idx * 13 + tIdx) * 2.2;
          const tx = cx + Math.cos(ang) * dist;
          const tz = cz + Math.sin(ang) * dist;
          return {
            x: tx,
            y: getTerrainHeight(tx, tz),
            z: tz,
            h: 4.2 + seeded(idx * 19 + tIdx) * 2.4,
            rotY: seeded(idx * 23 + tIdx) * Math.PI * 2,
          };
        });

        const rocks = Array.from({ length: 3 }, (_, rIdx) => {
          const ang = (rIdx / 3) * Math.PI * 2 + 0.6;
          const dist = 0.8 + seeded(idx * 29 + rIdx) * 2.6;
          const rx = cx + Math.cos(ang) * dist;
          const rz = cz + Math.sin(ang) * dist;
          return {
            x: rx,
            y: getTerrainHeight(rx, rz),
            z: rz,
            s: 0.55 + seeded(idx * 31 + rIdx) * 0.55,
            rotY: seeded(idx * 37 + rIdx) * Math.PI * 2,
          };
        });

        const ferns = Array.from({ length: 4 }, (_, fIdx) => {
          const ang = (fIdx / 4) * Math.PI * 2 + 0.35;
          const dist = 1.2 + seeded(idx * 41 + fIdx) * 2.5;
          const fx = cx + Math.cos(ang) * dist;
          const fz = cz + Math.sin(ang) * dist;
          return {
            x: fx,
            y: getTerrainHeight(fx, fz),
            z: fz,
            s: 0.75 + seeded(idx * 43 + fIdx) * 0.45,
          };
        });

        return { cx, cz, kind, trees, rocks, ferns };
      })
      .filter((c): c is NonNullable<typeof c> => c !== null);
  }, []);

  // 180 Scattered Meadow Wildflower Clusters on dry green valley turf
  const { flowerMatrices, flowerColors } = useMemo(() => {
    const mats: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const dummy = new THREE.Object3D();
    const palette = [
      new THREE.Color('#f4d35e'), // Golden buttercup
      new THREE.Color('#8ecae6'), // Sky forget-me-not
      new THREE.Color('#f8f4e3'), // Meadow daisy
      new THREE.Color('#c7a4e8'), // Wild violet
    ];

    let attempt = 0;
    while (mats.length < 180 && attempt < 1500) {
      attempt++;
      const ang = seeded(attempt * 3.1) * Math.PI * 2;
      const rad = 42 + seeded(attempt * 5.7) * 96;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;

      if (isInSanctuaryClearing(x, z)) continue;
      if (Math.hypot(x - 18, z + 18) < 46) continue; // Heart Lake
      if (Math.hypot(x + 122, z - 152) < 44) continue; // Coastal Cove Bay
      if (z > -67 && Math.abs(x - getRiverCenterX(z)) < getRiverHalfWidth(z) + 2.5) continue;

      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 1.45 || y > 12.0) continue;

      const sc = 0.75 + seeded(attempt * 7.3) * 0.65;
      dummy.position.set(x, y + 0.14 * sc, z);
      dummy.rotation.set(0, seeded(attempt * 11.1) * Math.PI * 2, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
      cols.push(palette[mats.length % palette.length]);
    }

    return { flowerMatrices: mats, flowerColors: cols };
  }, []);

  useEffect(() => {
    if (flowersRef.current) {
      flowerMatrices.forEach((m, i) => {
        flowersRef.current!.setMatrixAt(i, m);
        flowersRef.current!.setColorAt(i, flowerColors[i]);
      });
      flowersRef.current.instanceMatrix.needsUpdate = true;
      if (flowersRef.current.instanceColor) flowersRef.current.instanceColor.needsUpdate = true;
    }
  }, [flowerMatrices, flowerColors]);

  return (
    <group name="valley-copses-and-outcrops">
      {copses.map((c, idx) => (
        <group key={`copse-${idx}`}>
          {/* Trees */}
          {c.trees.map((t, tIdx) =>
            c.kind === 'birch' ? (
              <group key={`ct-${tIdx}`} position={[t.x, t.y, t.z]} rotation={[0, t.rotY, 0]}>
                <mesh position={[0, t.h * 0.45, 0]} castShadow>
                  <cylinderGeometry args={[0.08, 0.14, t.h * 0.9, 7]} />
                  <meshStandardMaterial color="#dfd8cc" roughness={0.85} />
                </mesh>
                <mesh position={[0, t.h * 0.85, 0]} scale={[1.2, 0.9, 1.2]} castShadow>
                  <dodecahedronGeometry args={[1.25, 1]} />
                  <meshStandardMaterial color="#5c8a44" roughness={0.85} />
                </mesh>
                <mesh position={[0.5, t.h * 0.68, 0.35]} scale={[0.95, 0.8, 0.95]} castShadow>
                  <dodecahedronGeometry args={[0.95, 1]} />
                  <meshStandardMaterial color="#6e9c52" roughness={0.85} />
                </mesh>
              </group>
            ) : (
              <group key={`ct-${tIdx}`} position={[t.x, t.y, t.z]} rotation={[0, t.rotY, 0]}>
                <mesh position={[0, t.h * 0.4, 0]} castShadow>
                  <cylinderGeometry args={[0.09, 0.17, t.h * 0.8, 7]} />
                  <meshStandardMaterial color="#4a3728" roughness={0.92} />
                </mesh>
                <mesh position={[0, t.h * 0.65, 0]} castShadow>
                  <coneGeometry args={[1.35, 2.2, 7]} />
                  <meshStandardMaterial color="#2c5434" roughness={0.88} />
                </mesh>
                <mesh position={[0, t.h * 0.92, 0]} castShadow>
                  <coneGeometry args={[0.98, 1.85, 7]} />
                  <meshStandardMaterial color="#35633d" roughness={0.88} />
                </mesh>
              </group>
            )
          )}

          {/* Mossy Granite Outcrop Boulders */}
          {c.rocks.map((r, rIdx) => (
            <group
              key={`cr-${rIdx}`}
              position={[r.x, r.y + 0.12, r.z]}
              rotation={[0, r.rotY, 0]}
              scale={r.s}
            >
              <mesh scale={[1.25, 0.72, 1.0]} castShadow receiveShadow>
                <dodecahedronGeometry args={[0.85, 0]} />
                <meshStandardMaterial color="#5d635b" roughness={0.94} flatShading />
              </mesh>
              <mesh position={[0, 0.46, 0]} scale={[0.85, 0.28, 0.75]} receiveShadow>
                <dodecahedronGeometry args={[0.72, 0]} />
                <meshStandardMaterial color="#426e37" roughness={0.94} />
              </mesh>
            </group>
          ))}

          {/* Copse Base Ferns */}
          {c.ferns.map((f, fIdx) => (
            <group key={`cf-${fIdx}`} position={[f.x, f.y, f.z]} scale={f.s}>
              {[0, 1, 2, 3, 4].map((fr) => {
                const ang = (fr / 5) * Math.PI * 2;
                return (
                  <mesh
                    key={`fr-${fr}`}
                    position={[Math.cos(ang) * 0.26, 0.12, Math.sin(ang) * 0.26]}
                    rotation={[-1.08, -ang + Math.PI / 2, 0]}
                  >
                    <planeGeometry args={[0.2, 0.64]} />
                    <meshStandardMaterial
                      color="#3f7334"
                      roughness={0.86}
                      side={THREE.DoubleSide}
                    />
                  </mesh>
                );
              })}
            </group>
          ))}
        </group>
      ))}

      {/* Instanced Meadow Wildflower Heads */}
      {flowerMatrices.length > 0 && (
        <instancedMesh ref={flowersRef} args={[undefined, undefined, flowerMatrices.length]}>
          <dodecahedronGeometry args={[0.14, 0]} />
          <meshStandardMaterial roughness={0.65} />
        </instancedMesh>
      )}
    </group>
  );
};
