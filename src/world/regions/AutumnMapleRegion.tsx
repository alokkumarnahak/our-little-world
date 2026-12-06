import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, getTerrainNormal } from '../../utils/terrainMath';
import {
  getRiverCenterX,
  getRiverHalfWidth,
  getRiverSurfaceY,
} from '../../utils/riverMath';
import {
  createMapleLeafSprayTexture,
  createSoftGlowParticleTexture,
} from '../../utils/natureTextures';
import { useSanctuaryStore } from '../../store/sanctuaryStore';
import { RestingSpot } from '../../types';
import { REGION_CENTERS } from './regionRegistry';

const [, MAPLE_CZ] = REGION_CENTERS.maple;
const GAZEBO_X = getRiverCenterX(MAPLE_CZ) + 9.0;
const GAZEBO_Z = MAPLE_CZ;
const GAZEBO_GROUND_Y = getTerrainHeight(GAZEBO_X, GAZEBO_Z);

export const AUTUMN_CREEK_SPOT: RestingSpot = {
  id: 'autumn_tea_gazebo',
  name: 'Autumn Maple Waterside Gazebo',
  position: [GAZEBO_X + 0.45, GAZEBO_GROUND_Y + 0.82, GAZEBO_Z + 0.1],
  lookAt: [GAZEBO_X - 20.0, GAZEBO_GROUND_Y - 0.3, GAZEBO_Z - 5.5],
  description: 'A quiet lantern-lit cedar tea gazebo beside the amber-reflecting maple creek and mossy stepping stones.',
};

/**
 * Region 4 Expansion: South Autumn Maple & Lantern Creek (`center: [22, 134]`)
 * - 46 branching crimson, scarlet, and amber Japanese Maple trees flanking both creek banks
 * - Lantern-lit creekside stone trail extending south from the Timber Footbridge (z=34..148)
 * - Downstream mossy stepping-stone crossing at z=138 & drifting autumn maple leaves
 * - Waterside Cedar Tea Gazebo overlooking the meandering stream
 */
export const AutumnMapleRegion: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  const trunksRef = useRef<THREE.InstancedMesh>(null);
  const spraysRef = useRef<THREE.InstancedMesh>(null);
  const fallenLeavesRef = useRef<THREE.InstancedMesh>(null);
  const driftingLeavesRef = useRef<THREE.Points>(null);

  const mapleSprayTex = useMemo(() => createMapleLeafSprayTexture(), []);
  const glowTex = useMemo(() => createSoftGlowParticleTexture(), []);

  const groundLeafGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.22, 0.22);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  // 1. Branching Japanese Maple Tree Geometry + 46 Multi-Hued Creekside Trees
  const { trunkGeo, sprayClusterGeo, treeMatrices, leafTintColors, groundLeafMatrices } =
    useMemo(() => {
      const tPos: number[] = [];
      const tNorm: number[] = [];
      const tIndices: number[] = [];

      const appendCylinder = (
        x0: number,
        y0: number,
        z0: number,
        x1: number,
        y1: number,
        z1: number,
        rBot: number,
        rTop: number,
        segs: number
      ) => {
        const startIdx = tPos.length / 3;
        const dir = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0);
        const len = dir.length();
        dir.normalize();
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

        const cGeo = new THREE.CylinderGeometry(rTop, rBot, len, segs);
        cGeo.translate(0, len / 2, 0);
        cGeo.applyQuaternion(quat);
        cGeo.translate(x0, y0, z0);

        const p = cGeo.attributes.position;
        const n = cGeo.attributes.normal;
        for (let i = 0; i < p.count; i++) {
          tPos.push(p.getX(i), p.getY(i), p.getZ(i));
          tNorm.push(n.getX(i), n.getY(i), n.getZ(i));
        }
        const idx = cGeo.index;
        if (idx) {
          for (let i = 0; i < idx.count; i++) {
            tIndices.push(startIdx + idx.getX(i));
          }
        }
      };

      // Graceful twisting maple trunk + 4 wide layered horizontal limbs
      appendCylinder(0, 0, 0, -0.15, 2.2, 0.1, 0.27, 0.16, 7);
      appendCylinder(-0.12, 2.05, 0.08, -1.6, 3.45, 0.85, 0.12, 0.04, 6);
      appendCylinder(-0.1, 2.15, 0.06, 1.45, 3.6, -0.75, 0.12, 0.04, 6);
      appendCylinder(-0.1, 2.1, 0.06, 0.45, 3.75, 1.4, 0.11, 0.038, 6);
      appendCylinder(-0.12, 1.95, 0.05, -0.6, 3.3, -1.35, 0.11, 0.038, 6);

      const trunk = new THREE.BufferGeometry();
      trunk.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
      trunk.setAttribute('normal', new THREE.Float32BufferAttribute(tNorm, 3));
      trunk.setIndex(tIndices);

      // Airy layered autumn maple crown (40 alpha-tested spray cards)
      const sPos: number[] = [];
      const sNorm: number[] = [];
      const sUv: number[] = [];
      const sIdx: number[] = [];

      let seed = 1043;
      const rnd = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };

      const crownCenters: [number, number, number, number][] = [
        [-0.1, 4.05, 0.0, 1.6],
        [-1.55, 3.55, 0.8, 1.4],
        [1.42, 3.65, -0.72, 1.38],
        [0.42, 3.8, 1.35, 1.32],
        [-0.58, 3.35, -1.3, 1.35],
      ];

      let cardOffset = 0;
      crownCenters.forEach(([cx, cy, cz, cRad]) => {
        const cardsPerBough = 8;
        for (let c = 0; c < cardsPerBough; c++) {
          const theta = (c / cardsPerBough) * Math.PI * 2 + rnd() * 0.6;
          const phi = 0.25 + rnd() * 0.95;
          const r = cRad * (0.3 + rnd() * 0.68);

          const px = cx + Math.sin(phi) * Math.cos(theta) * r;
          const py = cy + Math.cos(phi) * r * 0.6;
          const pz = cz + Math.sin(phi) * Math.sin(theta) * r;

          const cardSize = 1.65 + rnd() * 0.55;
          const euler = new THREE.Euler(
            (rnd() - 0.5) * 0.95,
            theta + rnd() * 0.8,
            (rnd() - 0.5) * 0.8
          );
          const q = new THREE.Quaternion().setFromEuler(euler);
          const sphereNorm = new THREE.Vector3(px, (py - 3.6) * 1.35, pz).normalize();

          const corners = [
            new THREE.Vector3(-cardSize * 0.5, -cardSize * 0.5, 0),
            new THREE.Vector3(cardSize * 0.5, -cardSize * 0.5, 0),
            new THREE.Vector3(cardSize * 0.5, cardSize * 0.5, 0),
            new THREE.Vector3(-cardSize * 0.5, cardSize * 0.5, 0),
          ];

          corners.forEach((v) => {
            v.applyQuaternion(q).add(new THREE.Vector3(px, py, pz));
            sPos.push(v.x, v.y, v.z);
            sNorm.push(sphereNorm.x, sphereNorm.y, sphereNorm.z);
          });

          sUv.push(0, 0, 1, 0, 1, 1, 0, 1);
          sIdx.push(
            cardOffset, cardOffset + 1, cardOffset + 2,
            cardOffset, cardOffset + 2, cardOffset + 3
          );
          cardOffset += 4;
        }
      });

      const spray = new THREE.BufferGeometry();
      spray.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
      spray.setAttribute('normal', new THREE.Float32BufferAttribute(sNorm, 3));
      spray.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
      spray.setIndex(sIdx);

      const dummy = new THREE.Object3D();
      const mats: THREE.Matrix4[] = [];
      const tints: THREE.Color[] = [];
      const fallenMats: THREE.Matrix4[] = [];
      const upVec = new THREE.Vector3(0, 1, 0);
      const normVec = new THREE.Vector3();
      const tiltQuat = new THREE.Quaternion();
      const spinQuat = new THREE.Quaternion();

      const palette = [
        new THREE.Color('#ffdfd4'), // Natural texture crimson-scarlet
        new THREE.Color('#ffd3bd'), // Warm vermilion-amber
        new THREE.Color('#ffe5ba'), // Golden honey maple
        new THREE.Color('#ffcabf'), // Deep crimson tint
      ];

      const addMapleTree = (x: number, z: number, sc: number, rotY: number, cIdx: number) => {
        const y = getTerrainHeight(x, z);
        const surfY = getRiverSurfaceY(z);
        if (y < surfY + 0.35) return;

        dummy.position.set(x, y - 0.1, z);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        mats.push(dummy.matrix.clone());
        tints.push(palette[cIdx % palette.length]);

        // Scatter 5 fallen crimson/gold maple leaves around tree roots
        for (let l = 0; l < 5; l++) {
          const ang = (l / 5) * Math.PI * 2 + rotY + rnd() * 0.5;
          const rad = 0.6 + rnd() * 2.2 * sc;
          const lx = x + Math.cos(ang) * rad;
          const lz = z + Math.sin(ang) * rad;
          const ly = getTerrainHeight(lx, lz);
          if (ly > getRiverSurfaceY(lz) + 0.1) {
            const [nx, ny, nz] = getTerrainNormal(lx, lz);
            normVec.set(nx, ny, nz);
            tiltQuat.setFromUnitVectors(upVec, normVec);
            spinQuat.setFromAxisAngle(upVec, rnd() * Math.PI * 2);
            dummy.position.set(lx, ly + 0.025, lz);
            dummy.quaternion.copy(tiltQuat).multiply(spinQuat);
            const ls = 0.8 + rnd() * 0.7;
            dummy.scale.set(ls, ls, ls);
            dummy.updateMatrix();
            fallenMats.push(dummy.matrix.clone());
          }
        }
      };

      // Curated maples lining both creek banks across the expanded southern valley
      for (let i = 0; i < 64; i++) {
        const z = MAPLE_CZ - 90 + (i / 64) * 165 + (rnd() - 0.5) * 4.5;
        const rx = getRiverCenterX(z);
        const hw = getRiverHalfWidth(z);
        const side = i % 2 === 0 ? -1 : 1;
        const distFromBank = 3.2 + (i % 5) * 6.5 + rnd() * 6.0;
        const x = rx + side * (hw + distFromBank);

        // Keep Tea Gazebo clearing and its WSW creek view corridor open
        if (Math.hypot(x - GAZEBO_X, z - GAZEBO_Z) < 8.5) continue;
        if (x > GAZEBO_X - 15 && x < GAZEBO_X + 2 && z > GAZEBO_Z - 9 && z < GAZEBO_Z + 7 && side > 0) continue;

        addMapleTree(x, z, 0.88 + rnd() * 0.44, rnd() * Math.PI * 2, i);
      }

      return {
        trunkGeo: trunk,
        sprayClusterGeo: spray,
        treeMatrices: mats,
        leafTintColors: tints,
        groundLeafMatrices: fallenMats,
      };
    }, []);

  useEffect(() => {
    if (trunksRef.current && spraysRef.current) {
      treeMatrices.forEach((m, i) => {
        trunksRef.current!.setMatrixAt(i, m);
        spraysRef.current!.setMatrixAt(i, m);
        spraysRef.current!.setColorAt(i, leafTintColors[i]);
      });
      trunksRef.current.instanceMatrix.needsUpdate = true;
      spraysRef.current.instanceMatrix.needsUpdate = true;
      if (spraysRef.current.instanceColor) spraysRef.current.instanceColor.needsUpdate = true;
    }
    if (fallenLeavesRef.current) {
      groundLeafMatrices.forEach((m, i) => fallenLeavesRef.current!.setMatrixAt(i, m));
      fallenLeavesRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [treeMatrices, leafTintColors, groundLeafMatrices]);

  // 2. Creekside Stepping-Stone Trail extending south from Timber Footbridge (z=36..148)
  const { creekTrailStones, trailLanterns } = useMemo(() => {
    const stones: { pos: [number, number, number]; rot: number; scale: [number, number, number] }[] = [];
    const lanterns: [number, number, number][] = [];

    for (let i = 0; i < 68; i++) {
      const t = i / 67;
      const z = 36 + t * (MAPLE_CZ - 36 + 18);
      const rx = getRiverCenterX(z);
      const hw = getRiverHalfWidth(z);
      const x = rx + hw + 2.8 + Math.sin(i * 1.4) * 0.4;
      if (Math.hypot(x - GAZEBO_X, z - GAZEBO_Z) < 3.4) continue;

      const y = getTerrainHeight(x, z);
      stones.push({
        pos: [x, y + 0.025, z],
        rot: i * 0.72,
        scale: [0.68 + (i % 3) * 0.14, 0.11, 0.56 + ((i + 1) % 3) * 0.12],
      });

      if (i % 8 === 2 && z < MAPLE_CZ + 10) {
        lanterns.push([x + 1.15, getTerrainHeight(x + 1.15, z), z]);
      }
    }

    return { creekTrailStones: stones, trailLanterns: lanterns };
  }, []);

  // 3. Downstream Mossy Stepping-Stone Crossing right beside Tea Gazebo
  const creekCrossingStones = useMemo(() => {
    const zBase = MAPLE_CZ + 4.0;
    const rx = getRiverCenterX(zBase);
    const hw = getRiverHalfWidth(zBase);
    const surfY = getRiverSurfaceY(zBase);
    const list: { pos: [number, number, number]; rotY: number; scale: [number, number, number] }[] = [];
    for (let i = 0; i < 6; i++) {
      const frac = i / 5 - 0.5;
      const sx = rx + frac * (hw * 1.65);
      const sz = zBase + Math.sin(frac * Math.PI) * 0.9;
      const topY = surfY + 0.12 + (i % 2) * 0.02;
      const bedY = getTerrainHeight(sx, sz);
      const h = Math.max(0.45, topY - bedY + 0.15);
      list.push({
        pos: [sx, topY - h * 0.5, sz],
        rotY: i * 0.95,
        scale: [0.58, h, 0.48],
      });
    }
    return list;
  }, []);

  // 4. Drifting Autumn Maple Leaves localized over Lantern Creek
  const leafCount = 340;
  const { leafPositions, leafSpeeds } = useMemo(() => {
    const pos = new Float32Array(leafCount * 3);
    const spd = new Float32Array(leafCount * 3);
    for (let i = 0; i < leafCount; i++) {
      const z = 75 + Math.random() * 105;
      const x = getRiverCenterX(z) + (Math.random() - 0.5) * 48;
      const baseY = getTerrainHeight(x, z);
      pos[i * 3] = x;
      pos[i * 3 + 1] = baseY + 0.4 + Math.random() * 7.5;
      pos[i * 3 + 2] = z;

      spd[i * 3] = (Math.random() - 0.5) * 0.015;
      spd[i * 3 + 1] = -(0.008 + Math.random() * 0.012);
      spd[i * 3 + 2] = 0.01 + Math.random() * 0.014;
    }
    return { leafPositions: pos, leafSpeeds: spd };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (driftingLeavesRef.current) {
      const pos = driftingLeavesRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < leafCount; i++) {
        const idx = i * 3;
        pos[idx] += leafSpeeds[idx] + Math.sin(t * 0.9 + i) * 0.009;
        pos[idx + 1] += leafSpeeds[idx + 1];
        pos[idx + 2] += leafSpeeds[idx + 2] + Math.cos(t * 0.75 + i) * 0.008;

        const floorY = getTerrainHeight(pos[idx], pos[idx + 2]);
        if (pos[idx + 1] < floorY + 0.12) {
          const rz = 75 + Math.random() * 105;
          const rx = getRiverCenterX(rz) + (Math.random() - 0.5) * 48;
          pos[idx] = rx;
          pos[idx + 1] = getTerrainHeight(rx, rz) + 5.5 + Math.random() * 3.5;
          pos[idx + 2] = rz;
        }
      }
      driftingLeavesRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  const gazeboGroundY = GAZEBO_GROUND_Y;

  return (
    <group>
      {/* 1. AUTUMN JAPANESE MAPLE GROVES */}
      {treeMatrices.length > 0 && (
        <>
          <instancedMesh
            ref={trunksRef}
            args={[trunkGeo, undefined, treeMatrices.length]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#382822" roughness={0.92} />
          </instancedMesh>
          <instancedMesh
            ref={spraysRef}
            args={[sprayClusterGeo, undefined, treeMatrices.length]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              map={mapleSprayTex}
              alphaTest={0.32}
              roughness={0.68}
              metalness={0.02}
              emissive="#d96236"
              emissiveIntensity={timeOfDay === 'night' ? 0.04 : 0.14}
              side={THREE.DoubleSide}
            />
          </instancedMesh>
        </>
      )}

      {/* Fallen Crimson & Gold Maple Leaves */}
      {groundLeafMatrices.length > 0 && (
        <instancedMesh
          ref={fallenLeavesRef}
          args={[groundLeafGeo, undefined, groundLeafMatrices.length]}
        >
          <meshStandardMaterial color="#cf4b2c" roughness={0.86} side={THREE.DoubleSide} />
        </instancedMesh>
      )}

      {/* 2. CREEKSIDE FOOTPATH & WARM CEDAR TRAIL LANTERNS */}
      {creekTrailStones.map((st, idx) => (
        <mesh
          key={`creek-path-${idx}`}
          position={st.pos}
          rotation={[0, st.rot, 0]}
          scale={st.scale}
          receiveShadow
        >
          <cylinderGeometry args={[0.48, 0.54, 0.12, 7]} />
          <meshStandardMaterial color="#67645c" roughness={0.94} />
        </mesh>
      ))}

      {trailLanterns.map(([lx, ly, lz], idx) => (
        <group key={`trail-lantern-${idx}`} position={[lx, ly, lz]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.08, 0.9, 6]} />
            <meshStandardMaterial color="#4a3324" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.98, 0]}>
            <cylinderGeometry args={[0.075, 0.075, 0.16, 8]} />
            <meshStandardMaterial
              color="#fff0cc"
              emissive="#ffaa3b"
              emissiveIntensity={1.85}
              roughness={0.35}
            />
          </mesh>
          <mesh position={[0, 1.1, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.14, 0.09, 4]} />
            <meshStandardMaterial color="#3b281c" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {/* Downstream Mossy Stepping-Stone Crossing (z = 138) */}
      {creekCrossingStones.map((st, idx) => (
        <mesh
          key={`maple-step-${idx}`}
          position={st.pos}
          rotation={[0, st.rotY, 0]}
          scale={st.scale}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.92, 1.02, 1, 8]} />
          <meshStandardMaterial color="#595e55" roughness={0.91} />
        </mesh>
      ))}

      {/* 3. WATERSIDE TEA GAZEBO OVERLOOKING AUTUMN CREEK */}
      <group
        position={[GAZEBO_X, gazeboGroundY, GAZEBO_Z]}
        rotation={[0, -1.78, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(AUTUMN_CREEK_SPOT);
        }}
      >
        {/* Stone plinth & warm cedar floor */}
        <mesh position={[0, 0.08, 0.1]} castShadow receiveShadow>
          <cylinderGeometry args={[2.55, 2.8, 0.56, 10]} />
          <meshStandardMaterial color="#575952" roughness={0.94} />
        </mesh>
        <mesh position={[0, 0.37, 0.1]} castShadow receiveShadow>
          <cylinderGeometry args={[2.48, 2.52, 0.08, 10]} />
          <meshStandardMaterial color="#61422e" roughness={0.86} />
        </mesh>

        {/* Four Cedar Gazebo Posts */}
        {[
          [-1.68, 1.66, -1.1],
          [1.68, 1.66, -1.1],
          [-1.68, 1.66, 1.38],
          [1.68, 1.66, 1.38],
        ].map(([px, py, pz], idx) => (
          <mesh key={`gpost-${idx}`} position={[px, py, pz]} castShadow receiveShadow>
            <boxGeometry args={[0.14, 2.6, 0.14]} />
            <meshStandardMaterial color="#4a3122" roughness={0.88} />
          </mesh>
        ))}

        {/* Gazebo Eaves & Pitched Timber Roof */}
        <mesh position={[0, 3.05, 0.14]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.95, 0.95, 4]} />
          <meshStandardMaterial color="#3c281c" roughness={0.9} />
        </mesh>
        {[-1.1, 1.38].map((zBeam, idx) => (
          <mesh key={`gbeam-${idx}`} position={[0, 2.86, zBeam]} castShadow>
            <boxGeometry args={[3.8, 0.14, 0.15]} />
            <meshStandardMaterial color="#4a3122" roughness={0.88} />
          </mesh>
        ))}

        {/* Twin Hanging Paper Andon Lanterns beneath front gazebo eaves */}
        {[-1.36, 1.36].map((xLantern, idx) => (
          <group key={`gandon-${idx}`} position={[xLantern, 2.38, 1.35]}>
            <mesh position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.48, 4]} />
              <meshStandardMaterial color="#2b1e16" />
            </mesh>
            <mesh>
              <cylinderGeometry args={[0.15, 0.13, 0.32, 8]} />
              <meshStandardMaterial
                color="#fff0d1"
                emissive="#ffa53d"
                emissiveIntensity={1.7}
                roughness={0.42}
              />
            </mesh>
          </group>
        ))}
        <pointLight position={[0, 2.35, 1.1]} color="#ffbb6e" intensity={1.4} distance={12} decay={1.8} />

        {/* Open-Slat Cedar Tea Bench with Cream Cushions & Burnt-Sienna Blanket */}
        <group position={[0, 0.41, -0.48]}>
          {[-0.84, 0.84].map((xLeg, idx) => (
            <group key={`gbench-leg-${idx}`}>
              <mesh position={[xLeg, 0.2, 0.2]} castShadow>
                <boxGeometry args={[0.075, 0.4, 0.075]} />
                <meshStandardMaterial color="#3c291e" roughness={0.92} />
              </mesh>
              <mesh position={[xLeg, 0.38, -0.22]} castShadow>
                <boxGeometry args={[0.075, 0.76, 0.075]} />
                <meshStandardMaterial color="#3c291e" roughness={0.92} />
              </mesh>
              <mesh position={[xLeg, 0.56, 0.01]} castShadow>
                <boxGeometry args={[0.095, 0.05, 0.55]} />
                <meshStandardMaterial color="#664531" roughness={0.83} />
              </mesh>
            </group>
          ))}
          {[-0.14, 0.0, 0.14].map((zPlank, idx) => (
            <mesh key={`gplank-${idx}`} position={[0, 0.4, zPlank]} castShadow receiveShadow>
              <boxGeometry args={[1.82, 0.045, 0.12]} />
              <meshStandardMaterial color="#664531" roughness={0.84} />
            </mesh>
          ))}
          {[0.58, 0.7].map((yRail, idx) => (
            <mesh
              key={`grail-${idx}`}
              position={[0, yRail, -0.23 - idx * 0.015]}
              rotation={[0.14, 0, 0]}
              castShadow
            >
              <boxGeometry args={[1.82, 0.055, 0.04]} />
              <meshStandardMaterial color="#5e3f2d" roughness={0.85} />
            </mesh>
          ))}
          {[-0.42, 0.42].map((xCush, idx) => (
            <mesh key={`gcush-${idx}`} position={[xCush, 0.445, 0.01]} castShadow receiveShadow>
              <boxGeometry args={[0.72, 0.058, 0.42]} />
              <meshStandardMaterial color="#ebe2d4" roughness={0.93} />
            </mesh>
          ))}
          {/* Burnt-Sienna Autumn Throw Blanket */}
          <group position={[0.45, 0.482, 0.02]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.58, 0.028, 0.45]} />
              <meshStandardMaterial color="#b84c32" roughness={0.92} />
            </mesh>
            <mesh position={[0, -0.085, 0.22]} rotation={[0.08, 0, 0]} castShadow>
              <boxGeometry args={[0.58, 0.18, 0.028]} />
              <meshStandardMaterial color="#b84c32" roughness={0.92} />
            </mesh>
            <mesh position={[0, -0.155, 0.226]} rotation={[0.08, 0, 0]}>
              <boxGeometry args={[0.582, 0.022, 0.03]} />
              <meshStandardMaterial color="#f2e4d5" roughness={0.9} />
            </mesh>
          </group>
        </group>

        {/* Low Cedar Tea Table with Cast-Iron Tetsubin Teapot & Two Cups */}
        <group position={[-1.24, 0.41, -0.18]}>
          <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.17, 0.19, 0.36, 10]} />
            <meshStandardMaterial color="#463223" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.362, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[0.165, 10]} />
            <meshStandardMaterial color="#9e7a52" roughness={0.86} />
          </mesh>
          <mesh position={[-0.02, 0.415, -0.02]} castShadow>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color="#2a2422" roughness={0.48} />
          </mesh>
          <mesh position={[0.06, 0.395, 0.04]} castShadow>
            <cylinderGeometry args={[0.026, 0.02, 0.052, 8]} />
            <meshStandardMaterial color="#e8d6c3" roughness={0.45} />
          </mesh>
          <mesh position={[0.01, 0.395, 0.08]} castShadow>
            <cylinderGeometry args={[0.026, 0.02, 0.052, 8]} />
            <meshStandardMaterial color="#e8d6c3" roughness={0.45} />
          </mesh>
        </group>
      </group>

      {/* 4. DRIFTING AUTUMN MAPLE LEAVES */}
      <points ref={driftingLeavesRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[leafPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.34}
          map={glowTex}
          color="#f2743a"
          transparent
          opacity={0.85}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
