import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, getTerrainNormal } from '../../utils/terrainMath';
import {
  createBambooLeafSprayTexture,
  createSoftGlowParticleTexture,
} from '../../utils/natureTextures';
import { useSanctuaryStore } from '../../store/sanctuaryStore';
import { RestingSpot } from '../../types';
import { REGION_CENTERS } from './regionRegistry';

const [BAMBOO_CX, BAMBOO_CZ] = REGION_CENTERS.bamboo;
const DECK_X = BAMBOO_CX + 5.5;
const DECK_Z = BAMBOO_CZ + 2.5;
// Local +Z faces directly toward the Natural Forest Spring Pond (-13.0, -6.0)
const DECK_ROT_Y = Math.atan2(-13.0, -6.0);
const DECK_GROUND_Y = getTerrainHeight(DECK_X, DECK_Z);

const SPRING_X = BAMBOO_CX - 7.5;
const SPRING_Z = BAMBOO_CZ - 3.5;
const SPRING_GROUND_Y = getTerrainHeight(SPRING_X, SPRING_Z);

// Bench sits slightly back on the cedar engawa veranda, looking WNW across the rock-lined spring & bamboo grove
const BENCH_WORLD_X = DECK_X + Math.sin(DECK_ROT_Y) * -0.65;
const BENCH_WORLD_Z = DECK_Z + Math.cos(DECK_ROT_Y) * -0.65;

export const BAMBOO_HOLLOW_SPOT: RestingSpot = {
  id: 'bamboo_moon_deck',
  name: 'Bamboo Hollow Moon Deck',
  position: [BENCH_WORLD_X, DECK_GROUND_Y + 1.52, BENCH_WORLD_Z],
  lookAt: [SPRING_X - 0.8, SPRING_GROUND_Y + 0.15, SPRING_Z - 0.3],
  description:
    'A serene cedar and bamboo engawa veranda beside a boulder-lined forest spring, framed by dense emerald bamboo and fireflies.',
};

/**
 * Region 5 Expansion: South-East Moonlit Firefly & Bamboo Hollow (`center: [122, 102]`)
 * - 440 clustered emerald bamboo culms with 3-tier swaying feathered leaf-spray canopies
 * - Natural boulder-lined forest spring pond with lily pads, lotus blooms & bamboo water spout
 * - Clusters of arching forest ferns & weathered river stones nestled in lush emerald turf
 * - Open-slatted cedar engawa veranda with bamboo pergola rafters, lattice andon & oval chochin lanterns
 * - 260 drifting golden-green fireflies & 9 carved granite toro stone lanterns
 */
export const BambooHollowRegion: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  const culmsRef = useRef<THREE.InstancedMesh>(null);
  const spraysRef = useRef<THREE.InstancedMesh>(null);
  const firefliesRef = useRef<THREE.Points>(null);
  const waterMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const bambooSprayTex = useMemo(() => createBambooLeafSprayTexture(), []);
  const glowTex = useMemo(() => createSoftGlowParticleTexture(), []);

  // 1. Segmented Bamboo Culm Geometry + Canopy Spray Cluster Geometry + 440 Clustered Culms
  const { culmGeo, sprayClusterGeo, culmMatrices, culmColors, sprayMatrices, sprayColors } =
    useMemo(() => {
      const cPos: number[] = [];
      const cNorm: number[] = [];
      const cIdx: number[] = [];

      const appendCylinder = (
        y0: number,
        y1: number,
        rBot: number,
        rTop: number,
        segs: number
      ) => {
        const startIdx = cPos.length / 3;
        const len = y1 - y0;
        const geo = new THREE.CylinderGeometry(rTop, rBot, len, segs);
        geo.translate(0, y0 + len * 0.5, 0);
        const p = geo.attributes.position;
        const n = geo.attributes.normal;
        for (let i = 0; i < p.count; i++) {
          cPos.push(p.getX(i), p.getY(i), p.getZ(i));
          cNorm.push(n.getX(i), n.getY(i), n.getZ(i));
        }
        if (geo.index) {
          for (let i = 0; i < geo.index.count; i++) {
            cIdx.push(startIdx + geo.index.getX(i));
          }
        }
        geo.dispose();
      };

      const segments = 6;
      for (let s = 0; s < segments; s++) {
        const y0 = s / segments;
        const y1 = (s + 1) / segments;
        const t0 = 1.0 - s * 0.08;
        const t1 = 1.0 - (s + 1) * 0.08;
        appendCylinder(y0, y1, 0.085 * t0, 0.082 * t1, 7);
        if (s > 0) {
          appendCylinder(y0 - 0.008, y0 + 0.008, 0.095 * t0, 0.095 * t0, 7);
        }
      }

      const builtCulmGeo = new THREE.BufferGeometry();
      builtCulmGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
      builtCulmGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cNorm, 3));
      builtCulmGeo.setIndex(cIdx);

      const sPos: number[] = [];
      const sNorm: number[] = [];
      const sUv: number[] = [];
      const sIdx: number[] = [];
      const cards = [
        { rx: 0.18, ry: 0.0, rz: 0.0 },
        { rx: -0.16, ry: Math.PI * 0.5, rz: 0.0 },
        { rx: 0.28, ry: Math.PI * 0.25, rz: 0.12 },
      ];
      cards.forEach((c) => {
        const startIdx = sPos.length / 3;
        const pGeo = new THREE.PlaneGeometry(3.2, 2.6);
        pGeo.rotateX(c.rx);
        pGeo.rotateY(c.ry);
        pGeo.rotateZ(c.rz);
        const p = pGeo.attributes.position;
        const n = pGeo.attributes.normal;
        const u = pGeo.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          sPos.push(p.getX(i), p.getY(i), p.getZ(i));
          sNorm.push(n.getX(i), n.getY(i), n.getZ(i));
          sUv.push(u.getX(i), u.getY(i));
        }
        if (pGeo.index) {
          for (let i = 0; i < pGeo.index.count; i++) {
            sIdx.push(startIdx + pGeo.index.getX(i));
          }
        }
        pGeo.dispose();
      });

      const builtSprayGeo = new THREE.BufferGeometry();
      builtSprayGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
      builtSprayGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sNorm, 3));
      builtSprayGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
      builtSprayGeo.setIndex(sIdx);

      let seed = 88421;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      const trailStartX = BAMBOO_CX - 60;
      const trailStartZ = BAMBOO_CZ + 20;
      const isBlockedByTrail = (px: number, pz: number) => {
        const bx = BAMBOO_CX - trailStartX;
        const bz = BAMBOO_CZ - trailStartZ;
        const lenSq = bx * bx + bz * bz;
        const proj = Math.max(0, Math.min(1, ((px - trailStartX) * bx + (pz - trailStartZ) * bz) / lenSq));
        const cx = trailStartX + proj * bx;
        const cz = trailStartZ + proj * bz + Math.sin(proj * Math.PI) * 3.5;
        return Math.hypot(px - cx, pz - cz) < 2.6;
      };

      const isInSightCorridor = (px: number, pz: number) => {
        const vx = SPRING_X - DECK_X;
        const vz = SPRING_Z - DECK_Z;
        const vLen = Math.hypot(vx, vz);
        const ux = vx / vLen;
        const uz = vz / vLen;
        const dx = px - DECK_X;
        const dz = pz - DECK_Z;
        const along = dx * ux + dz * uz;
        if (along < 0 || along > 42) return false;
        const perp = Math.abs(dx * -uz + dz * ux);
        return perp < 4.2 + along * 0.08;
      };

      const culmMats: THREE.Matrix4[] = [];
      const culmCols: THREE.Color[] = [];
      const sprayMats: THREE.Matrix4[] = [];
      const sprayCols: THREE.Color[] = [];

      const culmPalette = [
        new THREE.Color('#4a7a38'),
        new THREE.Color('#5a8c44'),
        new THREE.Color('#3f6b30'),
        new THREE.Color('#689a4d'),
        new THREE.Color('#37602a'),
      ];
      const leafPalette = [
        new THREE.Color('#8ec876'),
        new THREE.Color('#74b55c'),
        new THREE.Color('#a4d888'),
        new THREE.Color('#5fa34b'),
      ];

      const dummy = new THREE.Object3D();
      let clumpAttempts = 0;

      while (culmMats.length < 620 && clumpAttempts < 1400) {
        clumpAttempts++;
        const angle = rnd() * Math.PI * 2;
        const radius = 9.0 + Math.pow(rnd(), 0.72) * 65.0;
        const cx = BAMBOO_CX + Math.cos(angle) * radius;
        const cz = BAMBOO_CZ + Math.sin(angle) * radius;

        if (Math.hypot(cx - SPRING_X, cz - SPRING_Z) < 6.4) continue;
        if (Math.hypot(cx - DECK_X, cz - DECK_Z) < 5.4) continue;
        if (isBlockedByTrail(cx, cz)) continue;
        if (isInSightCorridor(cx, cz)) continue;

        const stalksInClump = 3 + Math.floor(rnd() * 3);
        for (let k = 0; k < stalksInClump && culmMats.length < 620; k++) {
          const x = cx + (rnd() - 0.5) * 1.45;
          const z = cz + (rnd() - 0.5) * 1.45;
          if (Math.hypot(x - SPRING_X, z - SPRING_Z) < 6.0) continue;
          if (Math.hypot(x - DECK_X, z - DECK_Z) < 5.0) continue;
          if (isBlockedByTrail(x, z)) continue;

          const y = getTerrainHeight(x, z);
          const height = 9.5 + rnd() * 8.2;
          const thickness = 0.78 + rnd() * 0.48;
          const leanX = (rnd() - 0.5) * 0.095;
          const leanZ = (rnd() - 0.5) * 0.095;
          const yaw = rnd() * Math.PI * 2;

          dummy.position.set(x, y - 0.14, z);
          dummy.rotation.set(leanX, yaw, leanZ);
          dummy.scale.set(thickness, height, thickness);
          dummy.updateMatrix();
          culmMats.push(dummy.matrix.clone());
          culmCols.push(culmPalette[Math.floor(rnd() * culmPalette.length)]);

          const sprayFracs = [0.56, 0.76, 0.93];
          for (let s = 0; s < sprayFracs.length; s++) {
            const frac = sprayFracs[s] + (rnd() - 0.5) * 0.06;
            const sy = y + height * frac;
            const sx = x + Math.sin(leanZ) * height * frac * 0.5;
            const sz = z + Math.sin(leanX) * height * frac * 0.5;
            const sc = (0.78 + rnd() * 0.52) * (s === 0 ? 0.85 : 1.05);

            dummy.position.set(sx, sy, sz);
            dummy.rotation.set((rnd() - 0.5) * 0.28, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.28);
            dummy.scale.set(sc, sc, sc);
            dummy.updateMatrix();
            sprayMats.push(dummy.matrix.clone());
            sprayCols.push(leafPalette[Math.floor(rnd() * leafPalette.length)]);
          }
        }
      }

      return {
        culmGeo: builtCulmGeo,
        sprayClusterGeo: builtSprayGeo,
        culmMatrices: culmMats,
        culmColors: culmCols,
        sprayMatrices: sprayMats,
        sprayColors: sprayCols,
      };
    }, []);

  useEffect(() => {
    if (culmsRef.current) {
      culmMatrices.forEach((mat, i) => {
        culmsRef.current!.setMatrixAt(i, mat);
        culmsRef.current!.setColorAt(i, culmColors[i]);
      });
      culmsRef.current.instanceMatrix.needsUpdate = true;
      if (culmsRef.current.instanceColor) culmsRef.current.instanceColor.needsUpdate = true;
    }
    if (spraysRef.current) {
      sprayMatrices.forEach((mat, i) => {
        spraysRef.current!.setMatrixAt(i, mat);
        spraysRef.current!.setColorAt(i, sprayColors[i]);
      });
      spraysRef.current.instanceMatrix.needsUpdate = true;
      if (spraysRef.current.instanceColor) spraysRef.current.instanceColor.needsUpdate = true;
    }
  }, [culmMatrices, culmColors, sprayMatrices, sprayColors]);

  // 2. Mossy Flagstone Path from Autumn Maple Creek (62, 122) to Hollow Center (122, 102)
  const flagstones = useMemo(() => {
    const stones: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      rx: number;
      rz: number;
      sx: number;
      sz: number;
    }> = [];
    const count = 34;
    const tStartX = BAMBOO_CX - 60;
    const tStartZ = BAMBOO_CZ + 20;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = tStartX + (BAMBOO_CX - tStartX) * t;
      const z = tStartZ + (BAMBOO_CZ - tStartZ) * t + Math.sin(t * Math.PI) * 3.5 + (i % 2 === 0 ? 0.22 : -0.22);
      if (Math.hypot(x - SPRING_X, z - SPRING_Z) < 5.0) continue;
      if (Math.hypot(x - DECK_X, z - DECK_Z) < 3.4) continue;
      const y = getTerrainHeight(x, z);
      const [nx, , nz] = getTerrainNormal(x, z, 0.5);
      stones.push({
        x,
        y: y + 0.04,
        z,
        rotY: (i * 1.13) % (Math.PI * 2),
        rx: nz * 0.25,
        rz: -nx * 0.25,
        sx: 0.72 + (i % 3) * 0.14,
        sz: 0.56 + ((i + 1) % 3) * 0.12,
      });
    }
    return stones;
  }, []);

  // 3. Nine Carved Granite Toro Stone Lanterns (relative to BAMBOO_CX, BAMBOO_CZ)
  const stoneLanterns = useMemo(() => {
    const offsets: Array<[number, number, boolean]> = [
      [-52, 18.5, false],
      [-38, 14.8, true],
      [-24, 10.2, false],
      [-12, 5.0, true],
      [-11.8, 0.2, false],
      [-2.5, -6.8, true],
      [1.5, 5.8, false],
      [8.5, -3.0, false],
      [-6.5, -10.5, false],
    ];
    return offsets.map(([dx, dz, hasLight]) => {
      const x = BAMBOO_CX + dx;
      const z = BAMBOO_CZ + dz;
      return {
        x,
        y: getTerrainHeight(x, z),
        z,
        hasLight,
      };
    });
  }, []);

  // 4. Natural Boulder-Lined Forest Spring Ring & Arching Forest Ferns (no plastic spheres or concrete tubs)
  const { springRimRocks, forestFerns } = useMemo(() => {
    const rocks: Array<{
      x: number;
      y: number;
      z: number;
      sx: number;
      sy: number;
      sz: number;
      rotY: number;
      color: string;
      hasMoss: boolean;
    }> = [];
    const ferns: Array<{ x: number; y: number; z: number; scale: number; rotY: number }> = [];

    let seed = 91823;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const rockColors = ['#585e56', '#656c63', '#4b5149', '#6e746b'];

    // 26 irregular overlapping boulders forming the natural spring shore
    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2 + (rnd() - 0.5) * 0.14;
      const rad = 4.15 + (rnd() - 0.5) * 0.55;
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      rocks.push({
        x,
        y: 0.14 + rnd() * 0.12,
        z,
        sx: 0.62 + rnd() * 0.55,
        sy: 0.34 + rnd() * 0.28,
        sz: 0.58 + rnd() * 0.48,
        rotY: rnd() * Math.PI * 2,
        color: rockColors[i % rockColors.length],
        hasMoss: rnd() > 0.38,
      });
    }

    // 28 natural forest fern clumps nestled around the spring boulders & deck perimeter
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2 + rnd() * 0.22;
      const rad = 5.1 + rnd() * 6.5;
      const x = SPRING_X + Math.cos(ang) * rad;
      const z = SPRING_Z + Math.sin(ang) * rad;
      if (Math.hypot(x - DECK_X, z - DECK_Z) < 3.8) continue;
      ferns.push({
        x,
        y: getTerrainHeight(x, z),
        z,
        scale: 0.72 + rnd() * 0.55,
        rotY: rnd() * Math.PI * 2,
      });
    }

    return { springRimRocks: rocks, forestFerns: ferns };
  }, []);

  // 5. 260 Drifting Golden-Green Fireflies
  const fireflyData = useMemo(() => {
    const count = 260;
    const basePositions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    let seed = 42197;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = 2.0 + Math.pow(rnd(), 0.75) * 62.0;
      const x = BAMBOO_CX + Math.cos(ang) * rad;
      const z = BAMBOO_CZ + Math.sin(ang) * rad;
      const groundY = getTerrainHeight(x, z);
      basePositions[i * 3] = x;
      basePositions[i * 3 + 1] = groundY + 0.75 + rnd() * 4.2;
      basePositions[i * 3 + 2] = z;
      phases[i] = rnd() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(basePositions.slice(), 3));
    return { geo, basePositions, phases, count };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (spraysRef.current) {
      spraysRef.current.rotation.z = Math.sin(t * 0.65) * 0.012;
    }

    if (waterMatRef.current) {
      waterMatRef.current.roughness = 0.07 + Math.sin(t * 1.4) * 0.02;
    }

    if (firefliesRef.current) {
      const posAttr = firefliesRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < fireflyData.count; i++) {
        const ph = fireflyData.phases[i];
        const bx = fireflyData.basePositions[i * 3];
        const by = fireflyData.basePositions[i * 3 + 1];
        const bz = fireflyData.basePositions[i * 3 + 2];
        arr[i * 3] = bx + Math.sin(t * 0.55 + ph) * 0.85;
        arr[i * 3 + 1] = by + Math.sin(t * 0.9 + ph * 1.3) * 0.42;
        arr[i * 3 + 2] = bz + Math.cos(t * 0.48 + ph * 0.8) * 0.85;
      }
      posAttr.needsUpdate = true;
    }
  });

  const isLanternLit =
    timeOfDay === 'golden_hour' ||
    timeOfDay === 'sunset' ||
    timeOfDay === 'night' ||
    timeOfDay === 'dawn';
  const lanternGlow =
    timeOfDay === 'night'
      ? 2.8
      : timeOfDay === 'sunset'
        ? 2.2
        : timeOfDay === 'golden_hour'
          ? 1.5
          : 0.35;
  const fireflyOpacity =
    timeOfDay === 'night'
      ? 0.92
      : timeOfDay === 'sunset'
        ? 0.78
        : timeOfDay === 'golden_hour'
          ? 0.62
          : 0.25;

  return (
    <group name="bamboo-hollow-region">
      {/* Towering Emerald Bamboo Culms */}
      <instancedMesh
        ref={culmsRef}
        args={[culmGeo, undefined, culmMatrices.length]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial roughness={0.58} metalness={0.04} />
      </instancedMesh>

      {/* Swaying Feathered Bamboo Canopy Sprays */}
      <instancedMesh
        ref={spraysRef}
        args={[sprayClusterGeo, undefined, sprayMatrices.length]}
        castShadow
      >
        <meshStandardMaterial
          map={bambooSprayTex}
          alphaTest={0.28}
          side={THREE.DoubleSide}
          roughness={0.78}
        />
      </instancedMesh>

      {/* Mossy Flagstone Path */}
      {flagstones.map((st, idx) => (
        <mesh
          key={`bamboo-stone-${idx}`}
          position={[st.x, st.y, st.z]}
          rotation={[st.rx, st.rotY, st.rz]}
          scale={[st.sx, 1, st.sz]}
          receiveShadow
          castShadow
        >
          <cylinderGeometry args={[0.45, 0.5, 0.1, 7]} />
          <meshStandardMaterial color={idx % 2 === 0 ? '#5b6659' : '#4e594d'} roughness={0.92} />
        </mesh>
      ))}

      {/* Carved Granite Toro Stone Lanterns */}
      {stoneLanterns.map((l, idx) => (
        <group key={`toro-${idx}`} position={[l.x, l.y, l.z]}>
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.24, 0.32, 0.32, 6]} />
            <meshStandardMaterial color="#686d66" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.58, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.14, 0.56, 6]} />
            <meshStandardMaterial color="#70756e" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.18, 0.1, 6]} />
            <meshStandardMaterial color="#656a63" roughness={0.9} />
          </mesh>
          <mesh position={[0, 1.07, 0]}>
            <boxGeometry args={[0.24, 0.24, 0.24]} />
            <meshStandardMaterial
              color="#fff4d6"
              emissive="#ffae42"
              emissiveIntensity={lanternGlow}
              roughness={0.4}
            />
          </mesh>
          <mesh position={[0, 1.28, 0]} castShadow>
            <coneGeometry args={[0.36, 0.22, 6]} />
            <meshStandardMaterial color="#585e56" roughness={0.9} />
          </mesh>
          {l.hasLight && isLanternLit && (
            <pointLight
              position={[0, 1.1, 0]}
              color="#ffbe6b"
              intensity={timeOfDay === 'night' ? 3.2 : 1.8}
              distance={14}
              decay={1.8}
            />
          )}
        </group>
      ))}

      {/* Arching Emerald Forest Ferns */}
      {forestFerns.map((f, idx) => (
        <group
          key={`forest-fern-${idx}`}
          position={[f.x, f.y, f.z]}
          rotation={[0, f.rotY, 0]}
          scale={f.scale}
        >
          {[0, 1, 2, 3, 4, 5].map((frond) => {
            const ang = (frond / 6) * Math.PI * 2;
            return (
              <mesh
                key={`frond-${frond}`}
                position={[Math.cos(ang) * 0.28, 0.14, Math.sin(ang) * 0.28]}
                rotation={[-1.08, -ang + Math.PI / 2, 0]}
                castShadow
              >
                <planeGeometry args={[0.22, 0.72]} />
                <meshStandardMaterial
                  color={frond % 2 === 0 ? '#3d7033' : '#4d853f'}
                  roughness={0.86}
                  side={THREE.DoubleSide}
                />
              </mesh>
            );
          })}
        </group>
      ))}

      {/* Natural Boulder-Lined Forest Spring Pond & Bamboo Water Spout */}
      <group position={[SPRING_X, SPRING_GROUND_Y, SPRING_Z]}>
        {/* Dark Pebble Pond Bed */}
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[4.45, 28]} />
          <meshStandardMaterial color="#212d26" roughness={0.96} />
        </mesh>
        {/* Calm Reflective Forest Spring Water */}
        <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[4.38, 32]} />
          <meshStandardMaterial
            ref={waterMatRef}
            color="#1b4642"
            roughness={0.07}
            metalness={0.38}
            transparent
            opacity={0.9}
          />
        </mesh>

        {/* 26 Irregular Overlapping Granite & Mossy Rim Boulders */}
        {springRimRocks.map((r, idx) => (
          <group
            key={`spring-rock-${idx}`}
            position={[r.x, r.y, r.z]}
            rotation={[0, r.rotY, 0]}
          >
            <mesh scale={[r.sx, r.sy, r.sz]} castShadow receiveShadow>
              <dodecahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color={r.color} roughness={0.94} flatShading />
            </mesh>
            {r.hasMoss && (
              <mesh
                position={[0, r.sy * 0.62, 0]}
                scale={[r.sx * 0.72, r.sy * 0.35, r.sz * 0.72]}
                receiveShadow
              >
                <dodecahedronGeometry args={[0.92, 0]} />
                <meshStandardMaterial color="#3b6b32" roughness={0.95} />
              </mesh>
            )}
          </group>
        ))}

        {/* Decorative Water Lily Pads & Delicate Lotus Blooms */}
        {[
          [-1.35, -0.85, 0.38, true],
          [1.55, 1.05, 0.32, false],
          [-0.55, 1.75, 0.35, true],
          [0.85, -1.65, 0.28, false],
        ].map(([lx, lz, lr, hasBloom], i) => (
          <group key={`spring-lily-${i}`} position={[lx as number, 0.215, lz as number]}>
            <mesh rotation={[-Math.PI / 2, 0, i * 1.4]}>
              <circleGeometry args={[lr as number, 14]} />
              <meshStandardMaterial color="#3c7341" roughness={0.7} />
            </mesh>
            {hasBloom && (
              <mesh position={[0, 0.05, 0]}>
                <dodecahedronGeometry args={[0.1, 0]} />
                <meshStandardMaterial color="#f9e6ea" roughness={0.5} />
              </mesh>
            )}
          </group>
        ))}

        {/* Bamboo Water Spout (Kakei) tucked on NW Boulders */}
        <group position={[-3.75, 0.42, -1.75]} rotation={[0, 0.45, 0]}>
          <mesh position={[0, 0.15, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.07, 0.85, 8]} />
            <meshStandardMaterial color="#568240" roughness={0.6} />
          </mesh>
          <mesh position={[0.32, 0.45, 0]} rotation={[0, 0, -1.35]} castShadow>
            <cylinderGeometry args={[0.045, 0.05, 0.9, 8]} />
            <meshStandardMaterial color="#67964d" roughness={0.55} />
          </mesh>
        </group>
      </group>

      {/* Open-Slatted Cedar & Bamboo Engawa Tea Veranda (Resting Spot) */}
      <group
        position={[DECK_X, DECK_GROUND_Y, DECK_Z]}
        rotation={[0, DECK_ROT_Y, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(BAMBOO_HOLLOW_SPOT);
        }}
      >
        {/* Natural Fieldstone Corner Pier Footings */}
        {[
          [-2.3, -1.6],
          [2.3, -1.6],
          [-2.3, 1.6],
          [2.3, 1.6],
          [0, -1.6],
          [0, 1.6],
        ].map(([fx, fz], i) => (
          <mesh key={`deck-footing-${i}`} position={[fx, 0.08, fz]} castShadow receiveShadow>
            <cylinderGeometry args={[0.22, 0.28, 0.48, 7]} />
            <meshStandardMaterial color="#5c6259" roughness={0.94} />
          </mesh>
        ))}

        {/* Cedar Sub-Frame Beams */}
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.95, 0.1, 3.5]} />
          <meshStandardMaterial color="#422d20" roughness={0.88} />
        </mesh>

        {/* 12 Individual Weathered Cedar Deck Planks */}
        {Array.from({ length: 12 }, (_, i) => {
          const pz = -1.65 + i * 0.3;
          const shade = i % 3 === 0 ? '#6e4c35' : i % 3 === 1 ? '#63432e' : '#77533b';
          return (
            <mesh key={`deck-plank-${i}`} position={[0, 0.36, pz]} castShadow receiveShadow>
              <boxGeometry args={[5.05, 0.06, 0.27]} />
              <meshStandardMaterial color={shade} roughness={0.82} />
            </mesh>
          );
        })}

        {/* Natural Stepping Stone Entry on Rear/Side */}
        <mesh position={[-2.9, 0.14, 0.2]} scale={[1.1, 0.35, 0.85]} receiveShadow castShadow>
          <dodecahedronGeometry args={[0.52, 0]} />
          <meshStandardMaterial color="#61675e" roughness={0.93} flatShading />
        </mesh>

        {/* 4 Round Cedar Pergola Posts */}
        {[
          [-2.3, -1.6],
          [2.3, -1.6],
          [-2.3, 1.6],
          [2.3, 1.6],
        ].map(([px, pz], i) => (
          <mesh key={`pavilion-post-${i}`} position={[px, 1.66, pz]} castShadow>
            <cylinderGeometry args={[0.07, 0.082, 2.7, 9]} />
            <meshStandardMaterial color="#4f3626" roughness={0.84} />
          </mesh>
        ))}

        {/* Open Cedar & Bamboo Pergola Eaves (filters dappled sunlight & moonlight) */}
        {[-1.6, 1.6].map((bz, i) => (
          <mesh key={`eave-beam-${i}`} position={[0, 2.95, bz]} castShadow>
            <boxGeometry args={[5.2, 0.11, 0.14]} />
            <meshStandardMaterial color="#4a3223" roughness={0.85} />
          </mesh>
        ))}
        {Array.from({ length: 9 }, (_, i) => {
          const rx = -2.2 + i * 0.55;
          return (
            <mesh
              key={`bamboo-rafter-${i}`}
              position={[rx, 3.04, 0]}
              rotation={[Math.PI / 2, 0, 0]}
              castShadow
            >
              <cylinderGeometry args={[0.038, 0.042, 3.85, 7]} />
              <meshStandardMaterial color="#648f48" roughness={0.62} />
            </mesh>
          );
        })}

        {/* Ribbed Oval Chochin Paper Lantern under Front-Right Eave */}
        <group position={[1.85, 2.65, 1.55]}>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.35, 6]} />
            <meshStandardMaterial color="#2a1d15" />
          </mesh>
          <mesh scale={[1, 1.38, 1]}>
            <sphereGeometry args={[0.15, 14, 12]} />
            <meshStandardMaterial
              color="#fff4d6"
              emissive="#ffae42"
              emissiveIntensity={lanternGlow}
              roughness={0.45}
            />
          </mesh>
          <mesh position={[0, 0.19, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.035, 10]} />
            <meshStandardMaterial color="#2e2017" />
          </mesh>
          <mesh position={[0, -0.19, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.035, 10]} />
            <meshStandardMaterial color="#2e2017" />
          </mesh>
        </group>

        {/* Low Cedar Tea Bench */}
        <group position={[0, 0.39, -0.65]}>
          <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.35, 0.08, 0.72]} />
            <meshStandardMaterial color="#5c3f2d" roughness={0.8} />
          </mesh>
          {[-0.95, 0.95].map((lx, i) => (
            <mesh key={`bench-leg-${i}`} position={[lx, 0.17, 0]} castShadow>
              <boxGeometry args={[0.13, 0.34, 0.58]} />
              <meshStandardMaterial color="#452f21" roughness={0.86} />
            </mesh>
          ))}
          <mesh position={[-0.52, 0.42, 0]} castShadow>
            <boxGeometry args={[0.88, 0.08, 0.62]} />
            <meshStandardMaterial color="#5b7a53" roughness={0.92} />
          </mesh>
          <mesh position={[0.52, 0.42, 0]} castShadow>
            <boxGeometry args={[0.88, 0.08, 0.62]} />
            <meshStandardMaterial color="#67875e" roughness={0.92} />
          </mesh>
          <mesh position={[0.68, 0.47, 0.06]} rotation={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.56, 0.045, 0.44]} />
            <meshStandardMaterial color="#e8decb" roughness={0.95} />
          </mesh>
        </group>

        {/* Low Matcha Tea Table & Ceramic Teapot */}
        <group position={[1.48, 0.39, 0.35]}>
          <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.78, 0.06, 0.58]} />
            <meshStandardMaterial color="#543929" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.12, 0]} castShadow>
            <boxGeometry args={[0.6, 0.24, 0.42]} />
            <meshStandardMaterial color="#3d291e" roughness={0.86} />
          </mesh>
          <mesh position={[-0.12, 0.34, -0.04]} castShadow>
            <sphereGeometry args={[0.1, 14, 12]} />
            <meshStandardMaterial color="#2c3531" roughness={0.38} />
          </mesh>
          {[-0.08, 0.16].map((cx, i) => (
            <mesh key={`cup-${i}`} position={[cx, 0.31, 0.14]} castShadow>
              <cylinderGeometry args={[0.045, 0.038, 0.08, 12]} />
              <meshStandardMaterial color="#dfe6d5" roughness={0.45} />
            </mesh>
          ))}
        </group>

        {/* Wood-Lattice Framed Andon Floor Lantern on Deck Corner */}
        <group position={[-1.95, 0.39, 1.1]}>
          <mesh position={[0, 0.04, 0]} castShadow>
            <boxGeometry args={[0.32, 0.07, 0.32]} />
            <meshStandardMaterial color="#3a271d" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.54, 0]} castShadow>
            <boxGeometry args={[0.3, 0.04, 0.3]} />
            <meshStandardMaterial color="#3a271d" roughness={0.85} />
          </mesh>
          {[
            [-0.12, -0.12],
            [0.12, -0.12],
            [-0.12, 0.12],
            [0.12, 0.12],
          ].map(([rx, rz], i) => (
            <mesh key={`andon-rib-${i}`} position={[rx, 0.29, rz]}>
              <boxGeometry args={[0.025, 0.48, 0.025]} />
              <meshStandardMaterial color="#3a271d" roughness={0.85} />
            </mesh>
          ))}
          <mesh position={[0, 0.29, 0]}>
            <boxGeometry args={[0.21, 0.44, 0.21]} />
            <meshStandardMaterial
              color="#fff3d1"
              emissive="#ffae42"
              emissiveIntensity={lanternGlow}
              roughness={0.45}
            />
          </mesh>
          {isLanternLit && (
            <pointLight
              position={[0, 0.36, 0]}
              color="#ffc575"
              intensity={timeOfDay === 'night' ? 2.6 : 1.5}
              distance={10}
              decay={1.8}
            />
          )}
        </group>
      </group>

      {/* 260 Drifting Golden-Green Fireflies */}
      <points ref={firefliesRef} geometry={fireflyData.geo}>
        <pointsMaterial
          map={glowTex}
          color="#d8ff7a"
          size={0.42}
          transparent
          opacity={fireflyOpacity}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          sizeAttenuation
        />
      </points>
    </group>
  );
};
