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

const DECK_X = 127.5;
const DECK_Z = 104.5;
const DECK_ROT_Y = -0.35;
const DECK_GROUND_Y = getTerrainHeight(DECK_X, DECK_Z);

const SPRING_X = 114.5;
const SPRING_Z = 98.5;
const SPRING_GROUND_Y = getTerrainHeight(SPRING_X, SPRING_Z);

// Bench sits slightly back on the moon deck, facing WNW toward the stone spring & bamboo grove
const BENCH_WORLD_X = DECK_X + Math.sin(DECK_ROT_Y) * -0.45;
const BENCH_WORLD_Z = DECK_Z + Math.cos(DECK_ROT_Y) * -0.45;

export const BAMBOO_HOLLOW_SPOT: RestingSpot = {
  id: 'bamboo_moon_deck',
  name: 'Bamboo Hollow Moon Deck',
  position: [BENCH_WORLD_X, DECK_GROUND_Y + 1.08, BENCH_WORLD_Z],
  lookAt: [SPRING_X - 1.5, SPRING_GROUND_Y + 0.65, SPRING_Z - 0.5],
  description:
    'A secluded cedar and bamboo veranda beside a stone spring basin, surrounded by towering emerald bamboo and drifting fireflies.',
};

/**
 * Region 5 Expansion: South-East Moonlit Firefly & Bamboo Hollow (`center: [122, 102]`)
 * - 168 segmented emerald bamboo culms with swaying feathered leaf-spray canopies
 * - Mossy flagstone trail connecting from Autumn Maple Creek (62, 122) into the hollow
 * - 9 carved granite toro stone lanterns with warm amber paper-screen glow
 * - Raised stone spring basin with bamboo water spout & reflective water surface
 * - Cedar & bamboo moon-viewing deck with tea tray and 200 drifting fireflies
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

  // 1. Segmented Bamboo Culm Geometry + Canopy Spray Cluster Geometry + 168 Culm Transforms
  const { culmGeo, sprayClusterGeo, culmMatrices, culmColors, sprayMatrices, sprayColors } =
    useMemo(() => {
      // Build a 1m unit-height segmented bamboo culm with 6 subtle internode rings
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
          // Subtle raised bamboo node ring
          appendCylinder(y0 - 0.008, y0 + 0.008, 0.095 * t0, 0.095 * t0, 7);
        }
      }

      const builtCulmGeo = new THREE.BufferGeometry();
      builtCulmGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
      builtCulmGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cNorm, 3));
      builtCulmGeo.setIndex(cIdx);

      // Crossed double-card bamboo leaf spray cluster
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

      // Deterministic PRNG for 168 bamboo culms in natural clumps around the hollow
      let seed = 88421;
      const rnd = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      const isBlockedByTrail = (px: number, pz: number) => {
        const bx = 122 - 62;
        const bz = 102 - 122;
        const lenSq = bx * bx + bz * bz;
        const proj = Math.max(0, Math.min(1, ((px - 62) * bx + (pz - 122) * bz) / lenSq));
        const cx = 62 + proj * bx;
        const cz = 122 + proj * bz + Math.sin(proj * Math.PI) * 3.5;
        return Math.hypot(px - cx, pz - cz) < 2.6;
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
      ];
      const leafPalette = [
        new THREE.Color('#8ec876'),
        new THREE.Color('#74b55c'),
        new THREE.Color('#a4d888'),
        new THREE.Color('#5fa34b'),
      ];

      const dummy = new THREE.Object3D();
      let attempts = 0;

      while (culmMats.length < 168 && attempts < 1400) {
        attempts++;
        const angle = rnd() * Math.PI * 2;
        const radius = 10.5 + Math.pow(rnd(), 0.72) * 37.0;
        const x = 122 + Math.cos(angle) * radius;
        const z = 102 + Math.sin(angle) * radius;

        // Keep spring basin, moon deck, and mossy trail clear
        if (Math.hypot(x - SPRING_X, z - SPRING_Z) < 6.8) continue;
        if (Math.hypot(x - DECK_X, z - DECK_Z) < 5.6) continue;
        if (isBlockedByTrail(x, z)) continue;

        const y = getTerrainHeight(x, z);
        const height = 8.5 + rnd() * 7.2;
        const thickness = 0.85 + rnd() * 0.45;
        const leanX = (rnd() - 0.5) * 0.09;
        const leanZ = (rnd() - 0.5) * 0.09;
        const yaw = rnd() * Math.PI * 2;

        dummy.position.set(x, y - 0.12, z);
        dummy.rotation.set(leanX, yaw, leanZ);
        dummy.scale.set(thickness, height, thickness);
        dummy.updateMatrix();
        culmMats.push(dummy.matrix.clone());
        culmCols.push(culmPalette[Math.floor(rnd() * culmPalette.length)]);

        // 2 canopy leaf sprays in the upper third of each culm
        const sprayCount = 2;
        for (let s = 0; s < sprayCount; s++) {
          const frac = 0.72 + s * 0.22 + (rnd() - 0.5) * 0.08;
          const sy = y + height * frac;
          const sx = x + Math.sin(leanZ) * height * frac * 0.5;
          const sz = z + Math.sin(leanX) * height * frac * 0.5;
          const sc = 0.82 + rnd() * 0.48;

          dummy.position.set(sx, sy, sz);
          dummy.rotation.set((rnd() - 0.5) * 0.25, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.25);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          sprayMats.push(dummy.matrix.clone());
          sprayCols.push(leafPalette[Math.floor(rnd() * leafPalette.length)]);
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
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = 62 + (122 - 62) * t;
      const z = 122 + (102 - 122) * t + Math.sin(t * Math.PI) * 3.5 + (i % 2 === 0 ? 0.22 : -0.22);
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

  // 3. Nine Carved Granite Toro Stone Lanterns
  const stoneLanterns = useMemo(() => {
    const coords: Array<[number, number, boolean]> = [
      [70, 120.5, false],
      [84, 116.8, true],
      [98, 112.2, false],
      [110, 107.0, true],
      [111.0, 102.5, false],
      [119.5, 95.5, true],
      [123.5, 107.8, false],
      [130.5, 99.0, false],
      [115.5, 91.8, false],
    ];
    return coords.map(([x, z, hasLight]) => ({
      x,
      y: getTerrainHeight(x, z),
      z,
      hasLight,
    }));
  }, []);

  // 4. 200 Drifting Golden-Green Fireflies
  const fireflyData = useMemo(() => {
    const count = 200;
    const basePositions = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    let seed = 42197;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = 2.0 + Math.pow(rnd(), 0.75) * 38.0;
      const x = 122 + Math.cos(ang) * rad;
      const z = 102 + Math.sin(ang) * rad;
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

  // Subtle sway & firefly drift
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (spraysRef.current) {
      spraysRef.current.rotation.z = Math.sin(t * 0.65) * 0.012;
    }

    if (waterMatRef.current) {
      waterMatRef.current.roughness = 0.08 + Math.sin(t * 1.4) * 0.02;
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
          {/* Base Pedestal */}
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.24, 0.32, 0.32, 6]} />
            <meshStandardMaterial color="#686d66" roughness={0.9} />
          </mesh>
          {/* Pillar */}
          <mesh position={[0, 0.58, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.14, 0.56, 6]} />
            <meshStandardMaterial color="#70756e" roughness={0.88} />
          </mesh>
          {/* Firebox Platform */}
          <mesh position={[0, 0.9, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.18, 0.1, 6]} />
            <meshStandardMaterial color="#656a63" roughness={0.9} />
          </mesh>
          {/* Glowing Shoji Firebox */}
          <mesh position={[0, 1.07, 0]}>
            <boxGeometry args={[0.24, 0.24, 0.24]} />
            <meshStandardMaterial
              color="#fff4d6"
              emissive="#ffae42"
              emissiveIntensity={lanternGlow}
              roughness={0.4}
            />
          </mesh>
          {/* Pagoda Roof */}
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

      {/* Raised Stone Spring Basin & Bamboo Water Spout (Shishi-odoshi) */}
      <group position={[SPRING_X, SPRING_GROUND_Y + 0.18, SPRING_Z]}>
        {/* Grounded Open-Top Granite Basin Wall (sunk into slope) */}
        <mesh position={[0, -0.02, 0]} receiveShadow castShadow>
          <cylinderGeometry args={[4.68, 4.92, 0.72, 24, 1, true]} />
          <meshStandardMaterial color="#585f57" roughness={0.94} side={THREE.DoubleSide} />
        </mesh>
        {/* Flat Carved Granite Coping Lip */}
        <mesh position={[0, 0.34, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow castShadow>
          <ringGeometry args={[4.15, 4.72, 24]} />
          <meshStandardMaterial color="#687066" roughness={0.9} />
        </mesh>
        {/* Dark Pebble Basin Floor */}
        <mesh position={[0, 0.24, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[4.2, 28]} />
          <meshStandardMaterial color="#233029" roughness={0.95} />
        </mesh>
        {/* Calm Reflective Spring Water */}
        <mesh position={[0, 0.29, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[4.18, 32]} />
          <meshStandardMaterial
            ref={waterMatRef}
            color="#1e4d4a"
            roughness={0.08}
            metalness={0.35}
            transparent
            opacity={0.88}
          />
        </mesh>
        {/* Decorative Water Lily Pads */}
        {[
          [-1.3, -0.9, 0.36],
          [1.5, 1.1, 0.3],
          [-0.6, 1.8, 0.33],
        ].map(([lx, lz, lr], i) => (
          <mesh
            key={`spring-lily-${i}`}
            position={[lx, 0.305, lz]}
            rotation={[-Math.PI / 2, 0, i * 1.4]}
          >
            <circleGeometry args={[lr, 14]} />
            <meshStandardMaterial color="#3c7341" roughness={0.7} />
          </mesh>
        ))}
        {/* Bamboo Water Spout (Kakei) on NW Rim */}
        <group position={[-3.9, 0.52, -1.8]} rotation={[0, 0.45, 0]}>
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

      {/* Secluded Cedar & Bamboo Moon-Viewing Deck (Resting Spot) */}
      <group
        position={[DECK_X, DECK_GROUND_Y, DECK_Z]}
        rotation={[0, DECK_ROT_Y, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(BAMBOO_HOLLOW_SPOT);
        }}
      >
        {/* Granite Plinth Foundation */}
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.4, 0.42, 4.0]} />
          <meshStandardMaterial color="#555b53" roughness={0.94} />
        </mesh>
        {/* Charred Cedar (Yakisugi) Timber Deck */}
        <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[5.1, 0.14, 3.7]} />
          <meshStandardMaterial color="#3d2c22" roughness={0.84} />
        </mesh>

        {/* Low Bamboo Corner Posts & Back Rail */}
        {[-2.35, 2.35].map((px, i) => (
          <mesh key={`deck-post-${i}`} position={[px, 0.88, -1.65]} castShadow>
            <cylinderGeometry args={[0.06, 0.065, 0.95, 8]} />
            <meshStandardMaterial color="#527d3c" roughness={0.62} />
          </mesh>
        ))}
        <mesh position={[0, 1.18, -1.65]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 4.85, 8]} />
          <meshStandardMaterial color="#628f48" roughness={0.58} />
        </mesh>

        {/* Low Cedar Tea Bench */}
        <group position={[0, 0.47, -0.45]}>
          <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.35, 0.09, 0.72]} />
            <meshStandardMaterial color="#4e3629" roughness={0.8} />
          </mesh>
          {[-0.95, 0.95].map((lx, i) => (
            <mesh key={`bench-leg-${i}`} position={[lx, 0.17, 0]} castShadow>
              <boxGeometry args={[0.14, 0.34, 0.6]} />
              <meshStandardMaterial color="#3b281d" roughness={0.85} />
            </mesh>
          ))}
          {/* Woven Moss-Green Cushions */}
          <mesh position={[-0.52, 0.43, 0]} castShadow>
            <boxGeometry args={[0.88, 0.09, 0.62]} />
            <meshStandardMaterial color="#5b7a53" roughness={0.92} />
          </mesh>
          <mesh position={[0.52, 0.43, 0]} castShadow>
            <boxGeometry args={[0.88, 0.09, 0.62]} />
            <meshStandardMaterial color="#67875e" roughness={0.92} />
          </mesh>
          {/* Folded Cream Throw */}
          <mesh position={[0.68, 0.49, 0.06]} rotation={[0, 0.18, 0]} castShadow>
            <boxGeometry args={[0.56, 0.05, 0.44]} />
            <meshStandardMaterial color="#e8decb" roughness={0.95} />
          </mesh>
        </group>

        {/* Low Matcha Tea Table & Ceramic Teapot */}
        <group position={[1.48, 0.47, 0.45]}>
          <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.78, 0.07, 0.58]} />
            <meshStandardMaterial color="#4a3327" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.12, 0]} castShadow>
            <boxGeometry args={[0.62, 0.24, 0.44]} />
            <meshStandardMaterial color="#38261c" roughness={0.86} />
          </mesh>
          {/* Teapot */}
          <mesh position={[-0.12, 0.35, -0.04]} castShadow>
            <sphereGeometry args={[0.1, 14, 12]} />
            <meshStandardMaterial color="#2c3531" roughness={0.38} />
          </mesh>
          {/* Two Ceramic Cups */}
          {[-0.08, 0.16].map((cx, i) => (
            <mesh key={`cup-${i}`} position={[cx, 0.32, 0.14]} castShadow>
              <cylinderGeometry args={[0.045, 0.038, 0.08, 12]} />
              <meshStandardMaterial color="#dfe6d5" roughness={0.45} />
            </mesh>
          ))}
        </group>

        {/* Warm Paper Floor Andon Lantern on Deck */}
        <group position={[-1.95, 0.47, 0.95]}>
          <mesh position={[0, 0.05, 0]} castShadow>
            <boxGeometry args={[0.32, 0.08, 0.32]} />
            <meshStandardMaterial color="#3a271d" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.34, 0]}>
            <boxGeometry args={[0.24, 0.5, 0.24]} />
            <meshStandardMaterial
              color="#fff3d1"
              emissive="#ffae42"
              emissiveIntensity={lanternGlow}
              roughness={0.45}
            />
          </mesh>
          {isLanternLit && (
            <pointLight
              position={[0, 0.4, 0]}
              color="#ffc575"
              intensity={timeOfDay === 'night' ? 2.6 : 1.5}
              distance={10}
              decay={1.8}
            />
          )}
        </group>
      </group>

      {/* 200 Drifting Golden-Green Fireflies */}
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
