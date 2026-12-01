import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight } from '../../utils/terrainMath';
import { createSakuraSprayTexture, createSoftGlowParticleTexture } from '../../utils/natureTextures';
import { useSanctuaryStore } from '../../store/sanctuaryStore';
import { RestingSpot } from '../../types';

export const SAKURA_HILL_SPOT: RestingSpot = {
  id: 'sakura_arbor',
  name: 'Sakura Blossom Hill Arbor',
  position: [-123.4, 6.55, 38],
  lookAt: [-92, 5.6, 36],
  description: 'A quiet blossom-draped cedar arbor crowning the western hillside, looking east across drifting petals and the valley.',
};

/**
 * Region 2 Expansion: West / South-West Sakura Blossom Hill (`center: [-125, 38]`)
 * - 26 branching sakura orchard trees built with alpha-tested painted petal-spray cards (no opaque pink spheres!)
 * - Winding garden stepping-stone trail extending west from Panorama Knoll (-18, 28) up to the Arbor (-126, 38)
 * - Cedar blossom-draped pergola arbor & couple's bench with warm glowing paper lanterns
 * - Slow-drifting sakura petals localized cleanly to Sakura Blossom Hill
 */
export const SakuraHillRegion: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  const trunksRef = useRef<THREE.InstancedMesh>(null);
  const spraysRef = useRef<THREE.InstancedMesh>(null);
  const petalsRef = useRef<THREE.Points>(null);

  const sakuraSprayTex = useMemo(() => createSakuraSprayTexture(), []);
  const glowTex = useMemo(() => createSoftGlowParticleTexture(), []);

  // 1. Branching Cherry Trunk & Angled Airy Blossom Spray Card Cluster Geometries
  const { trunkGeo, sprayClusterGeo, treeMatrices } = useMemo(() => {
    // Trunk + 3 spreading angled boughs merged into a clean BufferGeometry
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

    // Sculpted trunk + 4 graceful outward cherry limbs
    appendCylinder(0, 0, 0, 0.12, 2.45, -0.08, 0.28, 0.17, 7);
    appendCylinder(0.10, 2.25, -0.06, -1.35, 3.85, 0.72, 0.12, 0.045, 6);
    appendCylinder(0.10, 2.30, -0.06, 1.40, 3.95, -0.62, 0.12, 0.045, 6);
    appendCylinder(0.08, 2.35, -0.04, 0.35, 4.10, 1.32, 0.11, 0.04, 6);
    appendCylinder(0.08, 2.20, -0.05, -0.45, 3.75, -1.25, 0.11, 0.04, 6);

    const trunk = new THREE.BufferGeometry();
    trunk.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
    trunk.setAttribute('normal', new THREE.Float32BufferAttribute(tNorm, 3));
    trunk.setIndex(tIndices);

    // Airy crown of 34 tilted alpha-tested blossom spray cards with outward spherical normals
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
      [0, 4.4, 0, 1.45],
      [-1.35, 3.95, 0.7, 1.25],
      [1.4, 4.0, -0.6, 1.28],
      [0.35, 4.15, 1.3, 1.2],
      [-0.45, 3.85, -1.25, 1.22],
    ];

    let cardOffset = 0;
    crownCenters.forEach(([cx, cy, cz, cRad]) => {
      const cardsPerBough = 7;
      for (let c = 0; c < cardsPerBough; c++) {
        const theta = (c / cardsPerBough) * Math.PI * 2 + rnd() * 0.6;
        const phi = 0.25 + rnd() * 0.95;
        const r = cRad * (0.35 + rnd() * 0.65);

        const px = cx + Math.sin(phi) * Math.cos(theta) * r;
        const py = cy + Math.cos(phi) * r * 0.65;
        const pz = cz + Math.sin(phi) * Math.sin(theta) * r;

        const cardSize = 1.45 + rnd() * 0.55;
        const euler = new THREE.Euler(
          (rnd() - 0.5) * 1.1,
          theta + rnd() * 0.8,
          (rnd() - 0.5) * 0.85
        );
        const q = new THREE.Quaternion().setFromEuler(euler);

        // Outward spherical canopy normal for natural volumetric sunlit shading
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

    // Scatter 26 curated Sakura Orchard Trees cleanly across Sakura Blossom Hill (-174..-76, z: 2..78)
    const dummy = new THREE.Object3D();
    const mats: THREE.Matrix4[] = [];
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2 + rnd() * 0.3;
      const dist = 10.5 + (i % 5) * 9.0 + rnd() * 5.0;
      const x = -125 + Math.cos(angle) * dist;
      const z = 38 + Math.sin(angle) * dist * 0.85;

      // Keep clear of the central arbor clearing and stepping stone path
      if (Math.hypot(x + 126, z - 38) < 8.5) continue;
      const pathT = Math.max(0, Math.min(1, (x - (-18)) / (-126 - (-18))));
      const pathZ = 28 + 10 * pathT + Math.sin(pathT * Math.PI) * 5.0;
      if (Math.abs(z - pathZ) < 4.8) continue;

      const y = getTerrainHeight(x, z);
      dummy.position.set(x, y - 0.1, z);
      dummy.rotation.y = rnd() * Math.PI * 2;
      const sc = 0.88 + rnd() * 0.42;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }

    return { trunkGeo: trunk, sprayClusterGeo: spray, treeMatrices: mats };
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
  }, [treeMatrices]);

  // 2. Winding Stepping Stone Garden Path from Panorama Knoll (-18, 28) to Sakura Arbor (-126, 38)
  const gardenStones = useMemo(() => {
    const list: { pos: [number, number, number]; rot: number; scale: [number, number, number] }[] = [];
    const steps = 42;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = -18 + (-126 - (-18)) * t + Math.sin(i * 1.9) * 0.35;
      const z = 28 + (38 - 28) * t + Math.sin(t * Math.PI) * 5.0 + Math.cos(i * 2.1) * 0.35;
      const y = getTerrainHeight(x, z);
      list.push({
        pos: [x, y + 0.04, z],
        rot: i * 0.75,
        scale: [0.68 + (i % 3) * 0.14, 0.11, 0.56 + ((i + 1) % 3) * 0.12],
      });
    }
    return list;
  }, []);

  // 3. Drifting Sakura Petals localized strictly over Sakura Blossom Hill
  const petalCount = 260;
  const { petalPositions, petalSpeeds } = useMemo(() => {
    const pos = new Float32Array(petalCount * 3);
    const spd = new Float32Array(petalCount * 3);
    for (let i = 0; i < petalCount; i++) {
      const x = -125 + (Math.random() - 0.5) * 95;
      const z = 38 + (Math.random() - 0.5) * 80;
      const baseY = getTerrainHeight(x, z);
      pos[i * 3] = x;
      pos[i * 3 + 1] = baseY + 0.4 + Math.random() * 8.5;
      pos[i * 3 + 2] = z;

      spd[i * 3] = 0.012 + Math.random() * 0.014;
      spd[i * 3 + 1] = -(0.008 + Math.random() * 0.01);
      spd[i * 3 + 2] = (Math.random() - 0.5) * 0.012;
    }
    return { petalPositions: pos, petalSpeeds: spd };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (petalsRef.current) {
      const pos = petalsRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < petalCount; i++) {
        const idx = i * 3;
        pos[idx] += petalSpeeds[idx] + Math.sin(t * 0.85 + i) * 0.007;
        pos[idx + 1] += petalSpeeds[idx + 1];
        pos[idx + 2] += petalSpeeds[idx + 2] + Math.cos(t * 0.75 + i) * 0.006;

        const floorY = getTerrainHeight(pos[idx], pos[idx + 2]);
        if (pos[idx + 1] < floorY + 0.15) {
          const rx = -125 + (Math.random() - 0.5) * 95;
          const rz = 38 + (Math.random() - 0.5) * 80;
          pos[idx] = rx;
          pos[idx + 1] = getTerrainHeight(rx, rz) + 6.5 + Math.random() * 4.0;
          pos[idx + 2] = rz;
        }
      }
      petalsRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  const arborGroundY = useMemo(() => getTerrainHeight(-126, 38), []);

  return (
    <group>
      {/* 1. ORCHARD CHERRY BLOSSOM TREES (Branching Trunks + Alpha-Tested Petal Sprays) */}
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
              alphaTest={0.35}
              roughness={0.68}
              metalness={0.02}
              emissive="#f4acc5"
              emissiveIntensity={timeOfDay === 'night' ? 0.06 : 0.12}
              side={THREE.DoubleSide}
            />
          </instancedMesh>
        </>
      )}

      {/* 2. WINDING STONE GARDEN TRAIL TO SAKURA HILL */}
      {gardenStones.map((st, idx) => (
        <mesh
          key={idx}
          position={st.pos}
          rotation={[0, st.rot, 0]}
          scale={st.scale}
          receiveShadow
        >
          <cylinderGeometry args={[0.5, 0.55, 0.14, 6]} />
          <meshStandardMaterial color="#706b63" roughness={0.94} />
        </mesh>
      ))}

      {/* 3. SAKURA BLOSSOM ARBOR & OVERLOOK BENCH (-126, 38) */}
      {/* Rotated +Math.PI/2 so seated bench (+Z local) faces East (+X) down the hillside across the valley */}
      <group
        position={[-126, arborGroundY, 38]}
        rotation={[0, Math.PI / 2, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(SAKURA_HILL_SPOT);
        }}
      >
        {/* Stone flagstone patio floor under the arbor */}
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <cylinderGeometry args={[2.5, 2.65, 0.08, 12]} />
          <meshStandardMaterial color="#6e6a62" roughness={0.92} />
        </mesh>

        {/* Cedar Pergola Arbor Four Corner Posts */}
        {[
          [-1.5, 1.35, -0.95],
          [1.5, 1.35, -0.95],
          [-1.5, 1.35, 0.95],
          [1.5, 1.35, 0.95],
        ].map(([px, py, pz], idx) => (
          <mesh key={idx} position={[px, py, pz]} castShadow receiveShadow>
            <boxGeometry args={[0.14, 2.7, 0.14]} />
            <meshStandardMaterial color="#4e3628" roughness={0.88} />
          </mesh>
        ))}

        {/* Overhead Pergola Crossbeams & Trellis Rafters */}
        {[-0.95, 0.95].map((zBeam, idx) => (
          <mesh key={idx} position={[0, 2.65, zBeam]} castShadow>
            <boxGeometry args={[3.5, 0.14, 0.16]} />
            <meshStandardMaterial color="#4e3628" roughness={0.88} />
          </mesh>
        ))}
        {[-1.3, -0.65, 0, 0.65, 1.3].map((xRafter, idx) => (
          <mesh key={idx} position={[xRafter, 2.78, 0]} castShadow>
            <boxGeometry args={[0.10, 0.10, 2.3]} />
            <meshStandardMaterial color="#5c402f" roughness={0.88} />
          </mesh>
        ))}

        {/* Sakura Blossom Sprays draped naturally across the Arbor roof */}
        {[-1.1, 0, 1.1].map((xLeaf, idx) => (
          <mesh
            key={idx}
            position={[xLeaf, 2.95, 0]}
            rotation={[0.35 + idx * 0.2, idx * 1.1, 0]}
            scale={[1.45, 1.45, 1.45]}
          >
            <planeGeometry args={[1.6, 1.6]} />
            <meshStandardMaterial
              map={sakuraSprayTex}
              alphaTest={0.35}
              side={THREE.DoubleSide}
              emissive="#f4acc5"
              emissiveIntensity={0.14}
            />
          </mesh>
        ))}

        {/* Two Hanging Paper Lanterns beneath front arbor eaves */}
        {[-1.25, 1.25].map((xLantern, idx) => (
          <group key={idx} position={[xLantern, 2.22, 0.95]}>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.4, 4]} />
              <meshStandardMaterial color="#2b1e16" />
            </mesh>
            <mesh position={[0, 0, 0]}>
              <cylinderGeometry args={[0.14, 0.12, 0.28, 8]} />
              <meshStandardMaterial color="#ffe4b5" emissive="#ffa844" emissiveIntensity={1.45} roughness={0.5} />
            </mesh>
          </group>
        ))}
        <pointLight position={[0, 2.1, 0.8]} color="#ffbd73" intensity={1.1} distance={10} decay={2} />

        {/* Cozy Cedar Couple's Bench inside the Arbor */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.95, 0.08, 0.55]} />
          <meshStandardMaterial color="#624330" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.85, -0.24]} rotation={[0.14, 0, 0]} castShadow>
          <boxGeometry args={[1.95, 0.45, 0.06]} />
          <meshStandardMaterial color="#624330" roughness={0.85} />
        </mesh>
        {[-0.82, 0.82].map((xLeg, idx) => (
          <group key={idx}>
            <mesh position={[xLeg, 0.22, 0.2]} castShadow>
              <boxGeometry args={[0.08, 0.44, 0.08]} />
              <meshStandardMaterial color="#3e2b20" roughness={0.92} />
            </mesh>
            <mesh position={[xLeg, 0.42, -0.2]} castShadow>
              <boxGeometry args={[0.08, 0.84, 0.08]} />
              <meshStandardMaterial color="#3e2b20" roughness={0.92} />
            </mesh>
          </group>
        ))}
      </group>

      {/* 4. GENTLY DRIFTING SAKURA PETALS */}
      <points ref={petalsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[petalPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.22}
          map={glowTex}
          color="#ffd4e2"
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
