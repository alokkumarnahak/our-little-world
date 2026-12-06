import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, getTerrainNormal } from '../../utils/terrainMath';
import {
  createSakuraSprayTexture,
  createSakuraPetalTexture,
} from '../../utils/natureTextures';
import { useSanctuaryStore } from '../../store/sanctuaryStore';
import { RestingSpot } from '../../types';
import { REGION_CENTERS } from './regionRegistry';

const [SAKURA_CX, SAKURA_CZ] = REGION_CENTERS.sakura;
const ARBOR_GROUND_Y = getTerrainHeight(SAKURA_CX, SAKURA_CZ);

export const SAKURA_HILL_SPOT: RestingSpot = {
  id: 'sakura_arbor',
  name: 'Sakura Blossom Hill Arbor',
  position: [SAKURA_CX - 0.47, ARBOR_GROUND_Y + 0.85, SAKURA_CZ + 0.17],
  lookAt: [SAKURA_CX + 58.0, ARBOR_GROUND_Y - 1.6, SAKURA_CZ - 20.5],
  description: 'A blossom-draped cedar pergola crowning the western hillside, framing hanging paper lanterns, cherry orchards, and drifting petals.',
};

/**
 * Region 2 Expansion: West / South-West Sakura Blossom Hill (`center: [-125, 38]`)
 * - 50 lush branching sakura orchard trees + twin hero arbor trees framing a petal-strewn orchard avenue
 * - Raised stone-and-cedar Sakura Pavilion facing ENE down the orchard slope toward Heart Lake
 * - Hanging warm paper chochin lanterns, granite Toro terrace lanterns, and sakura tea bench
 * - Abundant notched falling cherry petals fluttering through the foreground & grove
 */
export const SakuraHillRegion: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  const trunksRef = useRef<THREE.InstancedMesh>(null);
  const spraysRef = useRef<THREE.InstancedMesh>(null);
  const fallenPetalsRef = useRef<THREE.InstancedMesh>(null);
  const petalsRef = useRef<THREE.Points>(null);

  const sakuraSprayTex = useMemo(() => createSakuraSprayTexture(), []);
  const petalTex = useMemo(() => createSakuraPetalTexture(), []);

  const groundPetalGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(0.18, 0.18);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  // 1. Branching Cherry Trunk & Fuller Layered Blossom Spray Crown + 50-Tree Grove
  const { trunkGeo, sprayClusterGeo, treeMatrices, groundPetalMatrices } = useMemo(() => {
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

    // Sculpted trunk + 4 spreading graceful cherry limbs
    appendCylinder(0, 0, 0, 0.14, 2.45, -0.08, 0.3, 0.18, 7);
    appendCylinder(0.12, 2.25, -0.06, -1.45, 3.9, 0.78, 0.13, 0.048, 6);
    appendCylinder(0.12, 2.3, -0.06, 1.48, 4.0, -0.68, 0.13, 0.048, 6);
    appendCylinder(0.1, 2.35, -0.04, 0.38, 4.15, 1.38, 0.12, 0.042, 6);
    appendCylinder(0.1, 2.2, -0.05, -0.48, 3.8, -1.32, 0.12, 0.042, 6);

    const trunk = new THREE.BufferGeometry();
    trunk.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    trunk.setAttribute('normal', new THREE.Float32BufferAttribute(tNorm, 3));
    trunk.setIndex(tIndices);

    // Richer airy crown: 45 tilted alpha-tested blossom spray cards (9 per bough)
    const sPos: number[] = [];
    const sNorm: number[] = [];
    const sUv: number[] = [];
    const sIdx: number[] = [];

    let seed = 701;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    const crownCenters: [number, number, number, number][] = [
      [0, 4.5, 0, 1.6],
      [-1.4, 3.95, 0.75, 1.38],
      [1.45, 4.05, -0.65, 1.4],
      [0.35, 4.2, 1.35, 1.32],
      [-0.45, 3.85, -1.3, 1.34],
    ];

    let cardOffset = 0;
    crownCenters.forEach(([cx, cy, cz, cRad]) => {
      const cardsPerBough = 9;
      for (let c = 0; c < cardsPerBough; c++) {
        const theta = (c / cardsPerBough) * Math.PI * 2 + rnd() * 0.6;
        const phi = 0.22 + rnd() * 0.98;
        const r = cRad * (0.3 + rnd() * 0.7);

        const px = cx + Math.sin(phi) * Math.cos(theta) * r;
        const py = cy + Math.cos(phi) * r * 0.66;
        const pz = cz + Math.sin(phi) * Math.sin(theta) * r;

        const cardSize = 1.6 + rnd() * 0.6;
        const euler = new THREE.Euler(
          (rnd() - 0.5) * 1.1,
          theta + rnd() * 0.85,
          (rnd() - 0.5) * 0.85
        );
        const q = new THREE.Quaternion().setFromEuler(euler);
        const sphereNorm = new THREE.Vector3(px, (py - 3.9) * 1.3, pz).normalize();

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
    const groundPetals: THREE.Matrix4[] = [];
    const upVec = new THREE.Vector3(0, 1, 0);
    const normVec = new THREE.Vector3();
    const tiltQuat = new THREE.Quaternion();
    const spinQuat = new THREE.Quaternion();

    const addSakuraTree = (x: number, z: number, sc: number, rotY: number) => {
      const y = getTerrainHeight(x, z);
      dummy.position.set(x, y - 0.12, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());

      // Scatter 6 individual fallen petals aligned to local terrain slope beneath each canopy
      for (let p = 0; p < 6; p++) {
        const ang = (p / 6) * Math.PI * 2 + rotY + rnd() * 0.5;
        const rad = 0.5 + rnd() * 2.1 * sc;
        const px = x + Math.cos(ang) * rad;
        const pz = z + Math.sin(ang) * rad;
        const py = getTerrainHeight(px, pz);
        const [nx, ny, nz] = getTerrainNormal(px, pz);
        normVec.set(nx, ny, nz);
        tiltQuat.setFromUnitVectors(upVec, normVec);
        spinQuat.setFromAxisAngle(upVec, rnd() * Math.PI * 2);
        dummy.position.set(px, py + 0.025, pz);
        dummy.quaternion.copy(tiltQuat).multiply(spinQuat);
        const ps = 0.8 + rnd() * 0.65;
        dummy.scale.set(ps, ps, ps);
        dummy.updateMatrix();
        groundPetals.push(dummy.matrix.clone());
      }
    };

    // Curated ENE Orchard Avenue trees framing both left & right sides of the arbor view
    const avenueSpecs: [number, number, number][] = [
      // Hero framing trees arching right past the arbor terrace on left & right
      [SAKURA_CX + 6.5, SAKURA_CZ + 4.8, 1.24],
      [SAKURA_CX + 4.8, SAKURA_CZ - 7.2, 1.22],
      // Stepping down the ENE vista corridor on both banks
      [SAKURA_CX + 14.5, SAKURA_CZ + 3.2, 1.15],
      [SAKURA_CX + 12.2, SAKURA_CZ - 11.8, 1.18],
      [SAKURA_CX + 24.0, SAKURA_CZ + 0.6, 1.12],
      [SAKURA_CX + 20.5, SAKURA_CZ - 15.2, 1.14],
      [SAKURA_CX + 33.5, SAKURA_CZ - 3.6, 1.08],
      [SAKURA_CX + 29.8, SAKURA_CZ - 19.4, 1.12],
      [SAKURA_CX + 43.0, SAKURA_CZ - 8.2, 1.05],
      [SAKURA_CX + 38.8, SAKURA_CZ - 22.8, 1.06],
    ];
    avenueSpecs.forEach(([x, z, sc], i) => addSakuraTree(x, z, sc, i * 1.37));

    // Additional orchard grove trees filling left, right, and rear hillslopes across the expanded r=90m hill
    const vx = 58.0;
    const vz = -20.5;
    for (let i = 0; i < 68; i++) {
      const angle = (i / 68) * Math.PI * 2 + rnd() * 0.25;
      const dist = 11.5 + (i % 6) * 10.5 + rnd() * 5.0;
      const x = SAKURA_CX + Math.cos(angle) * dist;
      const z = SAKURA_CZ + Math.sin(angle) * dist * 0.88;

      // Keep Arbor clearing & camera zone open
      if (Math.hypot(x - SAKURA_CX, z - SAKURA_CZ) < 8.5) continue;

      // Narrow sightline strip straight ahead down the ENE orchard trail stays open
      const tProj = Math.max(0, Math.min(1, ((x - SAKURA_CX) * vx + (z - SAKURA_CZ) * vz) / (vx * vx + vz * vz)));
      const perpDist = Math.hypot(x - (SAKURA_CX + tProj * vx), z - (SAKURA_CZ + tProj * vz));
      if (perpDist < 4.2) continue;

      addSakuraTree(x, z, 0.9 + rnd() * 0.44, rnd() * Math.PI * 2);
    }

    return {
      trunkGeo: trunk,
      sprayClusterGeo: spray,
      treeMatrices: mats,
      groundPetalMatrices: groundPetals,
    };
  }, []);

  useEffect(() => {
    if (trunksRef.current && spraysRef.current) {
      treeMatrices.forEach((m, i) => {
        trunksRef.current!.setMatrixAt(i, m);
        spraysRef.current!.setMatrixAt(i, m);
      });
      trunksRef.current.instanceMatrix.needsUpdate = true;
      spraysRef.current.instanceMatrix.needsUpdate = true;
    }
    if (fallenPetalsRef.current) {
      groundPetalMatrices.forEach((m, i) => {
        fallenPetalsRef.current!.setMatrixAt(i, m);
      });
      fallenPetalsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [treeMatrices, groundPetalMatrices]);

  // 2. Winding Stone Garden Trail leading smoothly ENE from Arbor front steps toward the valley
  const gardenStones = useMemo(() => {
    const list: { pos: [number, number, number]; rot: number; scale: [number, number, number] }[] = [];
    const steps = 42;
    for (let i = 2; i < steps; i++) {
      const t = i / steps;
      const x = -122.4 + (-18 - (-122.4)) * t + Math.sin(i * 1.9) * 0.35;
      const z = 36.8 + (28 - 36.8) * t + Math.sin(t * Math.PI) * 3.5 + Math.cos(i * 2.1) * 0.35;
      const y = getTerrainHeight(x, z);
      list.push({
        pos: [x, y + 0.03, z],
        rot: i * 0.75,
        scale: [0.68 + (i % 3) * 0.14, 0.11, 0.56 + ((i + 1) % 3) * 0.12],
      });
    }
    return list;
  }, []);

  // 3. Abundant Drifting Notched Cherry Petals across Sakura Blossom Hill
  const petalCount = 520;
  const { petalPositions, petalSpeeds } = useMemo(() => {
    const pos = new Float32Array(petalCount * 3);
    const spd = new Float32Array(petalCount * 3);
    for (let i = 0; i < petalCount; i++) {
      // Cluster heavier near arbor & foreground orchard so petals read vividly in view
      const nearArbor = i < 200;
      const cx = nearArbor ? -116 : -122;
      const cz = nearArbor ? 34 : 36;
      const spanX = nearArbor ? 28 : 88;
      const spanZ = nearArbor ? 24 : 76;

      const x = cx + (Math.random() - 0.5) * spanX;
      const z = cz + (Math.random() - 0.5) * spanZ;
      const baseY = getTerrainHeight(x, z);
      pos[i * 3] = x;
      pos[i * 3 + 1] = baseY + 0.35 + Math.random() * 8.0;
      pos[i * 3 + 2] = z;

      spd[i * 3] = 0.014 + Math.random() * 0.016;
      spd[i * 3 + 1] = -(0.009 + Math.random() * 0.012);
      spd[i * 3 + 2] = (Math.random() - 0.5) * 0.014;
    }
    return { petalPositions: pos, petalSpeeds: spd };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (petalsRef.current) {
      const pos = petalsRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < petalCount; i++) {
        const idx = i * 3;
        pos[idx] += petalSpeeds[idx] + Math.sin(t * 0.95 + i) * 0.008;
        pos[idx + 1] += petalSpeeds[idx + 1];
        pos[idx + 2] += petalSpeeds[idx + 2] + Math.cos(t * 0.8 + i) * 0.007;

        const floorY = getTerrainHeight(pos[idx], pos[idx + 2]);
        if (pos[idx + 1] < floorY + 0.12) {
          const nearArbor = i < 200;
          const rx = (nearArbor ? -116 : -122) + (Math.random() - 0.5) * (nearArbor ? 28 : 88);
          const rz = (nearArbor ? 34 : 36) + (Math.random() - 0.5) * (nearArbor ? 24 : 76);
          pos[idx] = rx;
          pos[idx + 1] = getTerrainHeight(rx, rz) + 6.0 + Math.random() * 4.0;
          pos[idx + 2] = rz;
        }
      }
      petalsRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  const arborGroundY = ARBOR_GROUND_Y;

  return (
    <group>
      {/* 1. ORCHARD CHERRY BLOSSOM TREES */}
      {treeMatrices.length > 0 && (
        <>
          <instancedMesh
            ref={trunksRef}
            args={[trunkGeo, undefined, treeMatrices.length]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#3d2722" roughness={0.92} />
          </instancedMesh>
          <instancedMesh
            ref={spraysRef}
            args={[sprayClusterGeo, undefined, treeMatrices.length]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial
              map={sakuraSprayTex}
              alphaTest={0.32}
              roughness={0.65}
              metalness={0.02}
              emissive="#f6afc9"
              emissiveIntensity={timeOfDay === 'night' ? 0.07 : 0.16}
              side={THREE.DoubleSide}
            />
          </instancedMesh>
        </>
      )}

      {/* Scattered Individual Fallen Cherry Petals aligned cleanly to hillside slope */}
      {groundPetalMatrices.length > 0 && (
        <instancedMesh
          ref={fallenPetalsRef}
          args={[groundPetalGeo, undefined, groundPetalMatrices.length]}
        >
          <meshStandardMaterial
            map={petalTex}
            alphaTest={0.35}
            roughness={0.8}
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}

      {/* 2. WINDING STONE GARDEN TRAIL DOWN SAKURA HILL */}
      {gardenStones.map((st, idx) => (
        <mesh
          key={`path-${idx}`}
          position={st.pos}
          rotation={[0, st.rot, 0]}
          scale={st.scale}
          receiveShadow
        >
          <cylinderGeometry args={[0.5, 0.55, 0.12, 7]} />
          <meshStandardMaterial color="#706b63" roughness={0.94} />
        </mesh>
      ))}

      {/* 3. RAISED SAKURA BLOSSOM PAVILION ARBOR facing ENE toward Valley Lake */}
      <group
        position={[SAKURA_CX, arborGroundY, SAKURA_CZ]}
        rotation={[0, 1.911, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(SAKURA_HILL_SPOT);
        }}
      >
        {/* Dry-stone terrace skirt & cedar deck platform (+0.42m above hilltop crest) */}
        <mesh position={[0, 0.08, 0.15]} castShadow receiveShadow>
          <cylinderGeometry args={[2.75, 3.05, 0.68, 12]} />
          <meshStandardMaterial color="#585a53" roughness={0.94} />
        </mesh>
        <mesh position={[0, 0.43, 0.15]} castShadow receiveShadow>
          <cylinderGeometry args={[2.68, 2.72, 0.08, 12]} />
          <meshStandardMaterial color="#6b4b35" roughness={0.86} />
        </mesh>

        {/* Two Carved Granite Front Garden Steps leading down to orchard trail (+Z) */}
        <mesh position={[0, 0.28, 2.88]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.22, 0.58]} />
          <meshStandardMaterial color="#676861" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.11, 3.38]} castShadow receiveShadow>
          <boxGeometry args={[2.15, 0.2, 0.58]} />
          <meshStandardMaterial color="#5d5f58" roughness={0.93} />
        </mesh>

        {/* Cedar Pergola Four Corner Pillars framing the view forward */}
        {[
          [-1.78, 1.72, -1.15],
          [1.78, 1.72, -1.15],
          [-1.78, 1.72, 1.45],
          [1.78, 1.72, 1.45],
        ].map(([px, py, pz], idx) => (
          <mesh key={`pillar-${idx}`} position={[px, py, pz]} castShadow receiveShadow>
            <boxGeometry args={[0.15, 2.65, 0.15]} />
            <meshStandardMaterial color="#4e3526" roughness={0.88} />
          </mesh>
        ))}

        {/* Overhead Cedar Crossbeams & Trellis Rafters */}
        {[-1.15, 1.45].map((zBeam, idx) => (
          <mesh key={`beam-${idx}`} position={[0, 2.98, zBeam]} castShadow>
            <boxGeometry args={[4.1, 0.15, 0.16]} />
            <meshStandardMaterial color="#4e3526" roughness={0.88} />
          </mesh>
        ))}
        {[-1.5, -0.75, 0, 0.75, 1.5].map((xRafter, idx) => (
          <mesh key={`rafter-${idx}`} position={[xRafter, 3.12, 0.15]} castShadow>
            <boxGeometry args={[0.1, 0.1, 3.15]} />
            <meshStandardMaterial color="#5c402f" roughness={0.88} />
          </mesh>
        ))}

        {/* Lush Cascading Sakura Blossom Garland Sprays Draped Over Front & Roof Eaves */}
        {[
          { pos: [-1.45, 3.22, 1.15], rot: [0.35, 0.4, 0.1], s: 1.55 },
          { pos: [0.0, 3.26, 1.25], rot: [0.42, 1.2, -0.05], s: 1.45 },
          { pos: [1.45, 3.22, 1.15], rot: [0.32, 2.3, -0.1], s: 1.55 },
          { pos: [-0.95, 3.24, -0.15], rot: [0.25, 0.8, 0], s: 1.45 },
          { pos: [0.95, 3.24, -0.15], rot: [0.25, 1.9, 0], s: 1.45 },
        ].map((spr, idx) => (
          <mesh
            key={`arbor-spray-${idx}`}
            position={spr.pos as [number, number, number]}
            rotation={spr.rot as [number, number, number]}
            scale={[spr.s, spr.s, spr.s]}
          >
            <planeGeometry args={[1.65, 1.65]} />
            <meshStandardMaterial
              map={sakuraSprayTex}
              alphaTest={0.32}
              side={THREE.DoubleSide}
              emissive="#f6afc9"
              emissiveIntensity={0.18}
            />
          </mesh>
        ))}

        {/* Two Hanging Warm Japanese Paper Lanterns (Chochin) under Front Arbor Eaves */}
        {[-1.42, 1.42].map((xLantern, idx) => (
          <group key={`chochin-${idx}`} position={[xLantern, 2.48, 1.42]}>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.5, 4]} />
              <meshStandardMaterial color="#2b1e16" />
            </mesh>
            <mesh position={[0, 0, 0]}>
              <cylinderGeometry args={[0.16, 0.14, 0.34, 10]} />
              <meshStandardMaterial
                color="#ffecd1"
                emissive="#ffa844"
                emissiveIntensity={1.65}
                roughness={0.45}
              />
            </mesh>
            <mesh position={[0, 0.18, 0]}>
              <cylinderGeometry args={[0.12, 0.15, 0.04, 10]} />
              <meshStandardMaterial color="#3a271c" />
            </mesh>
            <mesh position={[0, -0.18, 0]}>
              <cylinderGeometry args={[0.13, 0.1, 0.04, 10]} />
              <meshStandardMaterial color="#3a271c" />
            </mesh>
          </group>
        ))}
        <pointLight position={[0, 2.45, 1.2]} color="#ffbf75" intensity={1.35} distance={12} decay={1.8} />

        {/* Twin Carved Granite Toro Garden Lanterns Flanking Front Terrace Corners */}
        {[-2.18, 2.18].map((xToro, idx) => (
          <group key={`toro-${idx}`} position={[xToro, 0.45, 2.15]}>
            <mesh position={[0, 0.14, 0]} castShadow>
              <boxGeometry args={[0.3, 0.28, 0.3]} />
              <meshStandardMaterial color="#676a63" roughness={0.92} />
            </mesh>
            <mesh position={[0, 0.4, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.12, 0.28, 6]} />
              <meshStandardMaterial color="#71746d" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.62, 0]}>
              <boxGeometry args={[0.18, 0.18, 0.18]} />
              <meshStandardMaterial
                color="#fff0cc"
                emissive="#ffae42"
                emissiveIntensity={1.85}
                roughness={0.35}
              />
            </mesh>
            <mesh position={[0, 0.77, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[0.24, 0.14, 4]} />
              <meshStandardMaterial color="#585b54" roughness={0.92} />
            </mesh>
          </group>
        ))}

        {/* Open-Slat Cedar Love-Bench with Rose Cushions, Wool Blanket & Ceramic Tea Set */}
        <group position={[0, 0.47, -0.5]}>
          {[-0.86, 0.86].map((xLeg, idx) => (
            <group key={`sbench-leg-${idx}`}>
              <mesh position={[xLeg, 0.2, 0.2]} castShadow>
                <boxGeometry args={[0.075, 0.4, 0.075]} />
                <meshStandardMaterial color="#3e2b20" roughness={0.92} />
              </mesh>
              <mesh position={[xLeg, 0.38, -0.22]} castShadow>
                <boxGeometry args={[0.075, 0.76, 0.075]} />
                <meshStandardMaterial color="#3e2b20" roughness={0.92} />
              </mesh>
              <mesh position={[xLeg, 0.56, 0.01]} castShadow>
                <boxGeometry args={[0.095, 0.05, 0.55]} />
                <meshStandardMaterial color="#6a4834" roughness={0.83} />
              </mesh>
            </group>
          ))}

          {/* Cedar Seat Planks */}
          {[-0.14, 0.0, 0.14].map((zPlank, idx) => (
            <mesh key={`splank-${idx}`} position={[0, 0.4, zPlank]} castShadow receiveShadow>
              <boxGeometry args={[1.86, 0.045, 0.12]} />
              <meshStandardMaterial color="#6a4834" roughness={0.84} />
            </mesh>
          ))}

          {/* Low Two-Rail Slatted Backrest */}
          {[0.58, 0.7].map((yRail, idx) => (
            <mesh
              key={`srail-${idx}`}
              position={[0, yRail, -0.23 - idx * 0.015]}
              rotation={[0.14, 0, 0]}
              castShadow
            >
              <boxGeometry args={[1.86, 0.055, 0.04]} />
              <meshStandardMaterial color="#62422f" roughness={0.85} />
            </mesh>
          ))}

          {/* Cream Linen Seat Cushions */}
          {[-0.43, 0.43].map((xCush, idx) => (
            <mesh key={`scush-${idx}`} position={[xCush, 0.445, 0.01]} castShadow receiveShadow>
              <boxGeometry args={[0.74, 0.058, 0.42]} />
              <meshStandardMaterial color="#ebe2d5" roughness={0.93} />
            </mesh>
          ))}

          {/* Sakura Rose Draped Throw Blanket */}
          <group position={[-0.46, 0.482, 0.02]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.58, 0.028, 0.45]} />
              <meshStandardMaterial color="#d47a96" roughness={0.92} />
            </mesh>
            <mesh position={[0, -0.085, 0.22]} rotation={[0.08, 0, 0]} castShadow>
              <boxGeometry args={[0.58, 0.18, 0.028]} />
              <meshStandardMaterial color="#d47a96" roughness={0.92} />
            </mesh>
            <mesh position={[0, -0.155, 0.226]} rotation={[0.08, 0, 0]}>
              <boxGeometry args={[0.582, 0.022, 0.03]} />
              <meshStandardMaterial color="#f5e9ee" roughness={0.9} />
            </mesh>
          </group>
        </group>

        {/* Small Oak Tea Stump Beside Bench with Cast Teapot & Two Tea Cups */}
        <group position={[1.28, 0.47, -0.25]}>
          <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.17, 0.19, 0.36, 10]} />
            <meshStandardMaterial color="#463223" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.362, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[0.165, 10]} />
            <meshStandardMaterial color="#a47f57" roughness={0.86} />
          </mesh>
          {/* Ceramic Teapot */}
          <mesh position={[-0.03, 0.415, -0.02]} castShadow>
            <sphereGeometry args={[0.055, 10, 8]} />
            <meshStandardMaterial color="#2f2926" roughness={0.45} />
          </mesh>
          {/* Twin Sakura Tea Cups */}
          <mesh position={[0.06, 0.395, 0.04]} castShadow>
            <cylinderGeometry args={[0.026, 0.02, 0.052, 8]} />
            <meshStandardMaterial color="#f2dce4" roughness={0.42} />
          </mesh>
          <mesh position={[0.01, 0.395, 0.08]} castShadow>
            <cylinderGeometry args={[0.026, 0.02, 0.052, 8]} />
            <meshStandardMaterial color="#f2dce4" roughness={0.42} />
          </mesh>
        </group>
      </group>

      {/* 4. GENTLY DRIFTING NOTCHED SAKURA PETALS */}
      <points ref={petalsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[petalPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.34}
          map={petalTex}
          color="#ffdbe7"
          transparent
          opacity={0.9}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
