import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';
import { getRegionAt, isInSanctuaryClearing } from './regions/regionRegistry';
import {
  createBirchLeavesTexture,
  createPineNeedlesTexture,
} from '../utils/natureTextures';

export const ForestGroves: React.FC = () => {
  const flowersRef = useRef<THREE.InstancedMesh>(null);
  const spruceFoliageRef = useRef<THREE.InstancedMesh>(null);
  const spruceTrunkRef = useRef<THREE.InstancedMesh>(null);
  const birchFoliageRef = useRef<THREE.InstancedMesh>(null);
  const birchTrunkRef = useRef<THREE.InstancedMesh>(null);
  const fernsRef = useRef<THREE.InstancedMesh>(null);
  const fallenLogsRef = useRef<THREE.InstancedMesh>(null);
  const rocksRef = useRef<THREE.InstancedMesh>(null);

  const birchTexture = useMemo(() => createBirchLeavesTexture(), []);
  const pineTexture = useMemo(() => createPineNeedlesTexture(), []);

  // 1. Alpine Spruce Conifer Trees
  const { spruceFoliageGeo, spruceTrunkGeo } = useMemo(() => {
    const group = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let vOffset = 0;

    const tiers = 5;
    for (let t = 0; t < tiers; t++) {
      const y = 1.6 + t * 1.0;
      const radius = 2.4 * (1.0 - t * 0.16);

      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI + (t * 0.35);
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const droop = 0.25;

        pos.push(-radius * cosA, y - droop, -radius * sinA);
        uvs.push(0, 0);
        pos.push(radius * cosA, y - droop, radius * sinA);
        uvs.push(1, 0);
        pos.push(radius * cosA * 0.8, y + 0.5, radius * sinA * 0.8);
        uvs.push(1, 1);
        pos.push(-radius * cosA * 0.8, y + 0.5, -radius * sinA * 0.8);
        uvs.push(0, 1);

        indices.push(vOffset, vOffset + 1, vOffset + 2);
        indices.push(vOffset, vOffset + 2, vOffset + 3);
        vOffset += 4;
      }
    }

    group.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    group.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    group.setIndex(indices);
    group.computeVertexNormals();

    const trunk = new THREE.CylinderGeometry(0.18, 0.38, 5.8, 7);
    trunk.translate(0, 2.9, 0);

    return { spruceFoliageGeo: group, spruceTrunkGeo: trunk };
  }, []);

  // 3. Mountain Birch / Aspen Groves
  const { birchFoliageGeo, birchTrunkGeo } = useMemo(() => {
    const fGeo = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let vOff = 0;

    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const elevation = (i % 3) * 0.9 + 3.4;
      const dist = 0.9 + ((i % 2) * 0.7);

      const cX = Math.cos(angle) * dist;
      const cZ = Math.sin(angle) * dist;
      const cY = elevation;
      const cardSize = 1.3;

      const pitch = (i * 0.5);
      const rotY = angle + Math.PI / 4;

      const rightX = Math.cos(rotY) * cardSize;
      const rightZ = Math.sin(rotY) * cardSize;
      const upY = Math.cos(pitch) * cardSize;

      pos.push(cX - rightX, cY - upY, cZ - rightZ);
      uvs.push(0, 0);
      pos.push(cX + rightX, cY - upY, cZ + rightZ);
      uvs.push(1, 0);
      pos.push(cX + rightX, cY + upY, cZ + rightZ);
      uvs.push(1, 1);
      pos.push(cX - rightX, cY + upY, cZ - rightZ);
      uvs.push(0, 1);

      indices.push(vOff, vOff + 1, vOff + 2);
      indices.push(vOff, vOff + 2, vOff + 3);
      vOff += 4;
    }

    fGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    fGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    fGeo.setIndex(indices);
    fGeo.computeVertexNormals();

    const trunk = new THREE.CylinderGeometry(0.12, 0.22, 4.4, 6);
    trunk.translate(0, 2.2, 0);

    return { birchFoliageGeo: fGeo, birchTrunkGeo: trunk };
  }, []);

  // 4. Woodland Ferns (gracefully arched multi-segment fronds instead of stiff triangles)
  const fernGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];
    const fronds = 9;

    for (let f = 0; f < fronds; f++) {
      const angle = (f / fronds) * Math.PI * 2 + (f % 2) * 0.18;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const perpX = -sinA;
      const perpZ = cosA;
      const reach = 0.62 + (f % 3) * 0.12;
      const archH = 0.26 + (f % 2) * 0.08;

      const pts: [number, number, number][] = [
        [0, 0.02, 0, 0.04],
        [cosA * reach * 0.35, archH * 0.85, sinA * reach * 0.35, 0.085],
        [cosA * reach * 0.72, archH * 0.95, sinA * reach * 0.72, 0.06],
        [cosA * reach, 0.06, sinA * reach, 0.008],
      ].map(([x, y, z]) => [x, y, z] as [number, number, number]);

      const widths = [0.035, 0.085, 0.065, 0.006];
      const base = positions.length / 3;

      for (let s = 0; s < pts.length; s++) {
        const [px, py, pz] = pts[s];
        const w = widths[s];
        positions.push(px - perpX * w, py, pz - perpZ * w);
        positions.push(px + perpX * w, py, pz + perpZ * w);
      }

      for (let s = 0; s < pts.length - 1; s++) {
        const a = base + s * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        // Wind CCW from above so vertex normals face skyward (+Y)
        indices.push(a, b, c, b, d, c);
      }
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 5. Fallen Weathered Logs
  const logGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.24, 0.32, 3.4, 7);
    geo.rotateZ(Math.PI / 2);
    return geo;
  }, []);

  // 5. Ecological Distribution
  const flowerCount = 1800;
  const spruceCount = 420;
  const birchCount = 220;
  const fernCount = 380;
  const logCount = 55;
  const rockCount = 400;

  const {
    flowerData,
    spruceMats,
    birchMats,
    fernMats,
    logMats,
    rockMats,
  } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const fData: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
    const sList: THREE.Matrix4[] = [];
    const bList: THREE.Matrix4[] = [];
    const frnList: THREE.Matrix4[] = [];
    const lList: THREE.Matrix4[] = [];
    const rList: THREE.Matrix4[] = [];

    const flowerPalette = [
      new THREE.Color('#8f73c7'), // Mountain lavender
      new THREE.Color('#6f92cc'), // Alpine bluebell
      new THREE.Color('#f0cc60'), // Meadow buttercup gold
      new THREE.Color('#f8f4ea'), // Edelweiss white
    ];

    let seed = 246;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // Sightline exclusion helper around benches, dock, campfire & waterfall viewing corridor
    const isNearSpotOrCorridor = (x: number, z: number) => {
      if (Math.hypot(x - 10, z + 42) < 7.5) return true; // Campfire & camera clearing
      if (Math.hypot(x - 18, z + 33.5) < 5.5) return true; // Dock
      if (Math.hypot(x + 22, z + 50) < 6.8) return true; // Lavender Nook bench & camera clearing
      if (Math.hypot(x + 18, z - 28) < 9.5) return true; // Panorama Knoll overlook & camera clearing
      // Open panoramic meadow sightline from Panorama Knoll (-18, 28) east-northeast toward river/lake (18, 12)
      const vx = 36;
      const vz = -16;
      const tProj = Math.max(0, Math.min(1, ((x + 18) * vx + (z - 28) * vz) / (vx * vx + vz * vz)));
      const perpDist = Math.hypot(x - (-18 + tProj * vx), z - (28 + tProj * vz));
      if (perpDist < 8.5) return true;
      if (x > -34 && x < -17 && z > -68 && z < -46) return true; // Waterfall sightline
      return false;
    };

    // Alpine Wildflowers
    for (let i = 0; i < flowerCount; i++) {
      const radius = 6 + rnd() * 135;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL + 0.35 && y < 24 && !isInSanctuaryClearing(x, z)) {
        dummy.position.set(x, y + 0.14, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const scale = 0.45 + rnd() * 0.35;
        dummy.scale.set(scale, scale * 0.58, scale);
        dummy.updateMatrix();
        fData.push({
          matrix: dummy.matrix.clone(),
          color: flowerPalette[Math.floor(rnd() * flowerPalette.length)],
        });
      }
    }

    // Alpine Spruce Forests
    for (let i = 0; i < spruceCount; i++) {
      const clusterAngle = (i % 16) * (Math.PI / 8) + (rnd() - 0.5) * 0.5;
      const clusterDist = 24 + Math.floor(i / 16) * 9.5 + (rnd() - 0.5) * 14;
      const x = Math.cos(clusterAngle) * clusterDist;
      const z = Math.sin(clusterAngle) * clusterDist;
      const y = getTerrainHeight(x, z);

      const activeRegion = getRegionAt(x, z);
      if (
        y > WATER_LEVEL + 0.8 &&
        y < 40 &&
        activeRegion.floraTheme === 'alpine_lakeside' &&
        !isNearSpotOrCorridor(x, z)
      ) {
        dummy.position.set(x, y - 0.2, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        dummy.rotation.x = (rnd() - 0.5) * 0.08;
        dummy.rotation.z = (rnd() - 0.5) * 0.08;
        const s = 0.95 + rnd() * 0.85;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        sList.push(dummy.matrix.clone());
      }
    }

    // Mountain Birch Groves
    for (let i = 0; i < birchCount; i++) {
      const radius = 18 + rnd() * 105;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (
        y > WATER_LEVEL + 0.7 &&
        y < 24 &&
        getRegionAt(x, z).floraTheme === 'alpine_lakeside' &&
        !isNearSpotOrCorridor(x, z)
      ) {
        dummy.position.set(x, y - 0.12, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const s = 0.85 + rnd() * 0.75;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        bList.push(dummy.matrix.clone());
      }
    }

    // Woodland Ferns
    for (let i = 0; i < fernCount; i++) {
      const radius = 16 + rnd() * 115;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL + 0.55 && y < 28 && !isInSanctuaryClearing(x, z)) {
        dummy.position.set(x, y, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const s = 0.7 + rnd() * 0.8;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        frnList.push(dummy.matrix.clone());
      }
    }

    // Fallen Weathered Logs
    for (let i = 0; i < logCount; i++) {
      const radius = 12 + rnd() * 110;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL + 0.45 && y < 28) {
        dummy.position.set(x, y + 0.12, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const s = 0.8 + rnd() * 0.6;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        lList.push(dummy.matrix.clone());
      }
    }

    // Field Stones & River Boulders (skip steep cliff walls so stones never hover)
    for (let i = 0; i < rockCount; i++) {
      const radius = 5 + rnd() * 130;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);
      const slope = Math.hypot(
        getTerrainHeight(x + 1.5, z) - y,
        getTerrainHeight(x, z + 1.5) - y
      );
      const inWaterfallWall = x > -39 && x < -17 && z > -80 && z < -62;

      if (
        y > WATER_LEVEL - 0.4 &&
        y < 24 &&
        slope < 0.72 &&
        !inWaterfallWall &&
        !isInSanctuaryClearing(x, z)
      ) {
        dummy.position.set(x, y - 0.05, z);
        dummy.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
        const rScale = 0.35 + rnd() * 1.15;
        dummy.scale.set(rScale * (0.8 + rnd() * 0.4), rScale * 0.62, rScale * (0.8 + rnd() * 0.4));
        dummy.updateMatrix();
        rList.push(dummy.matrix.clone());
      }
    }

    return {
      flowerData: fData,
      spruceMats: sList,
      birchMats: bList,
      fernMats: frnList,
      logMats: lList,
      rockMats: rList,
    };
  }, [flowerCount, spruceCount, birchCount, fernCount, logCount, rockCount]);

  React.useEffect(() => {
    if (flowersRef.current) {
      flowerData.forEach((f, idx) => {
        flowersRef.current!.setMatrixAt(idx, f.matrix);
        flowersRef.current!.setColorAt(idx, f.color);
      });
      flowersRef.current.instanceMatrix.needsUpdate = true;
      if (flowersRef.current.instanceColor) flowersRef.current.instanceColor.needsUpdate = true;
    }
    if (spruceFoliageRef.current && spruceTrunkRef.current) {
      spruceMats.forEach((m, idx) => {
        spruceFoliageRef.current!.setMatrixAt(idx, m);
        spruceTrunkRef.current!.setMatrixAt(idx, m);
      });
      spruceFoliageRef.current.instanceMatrix.needsUpdate = true;
      spruceTrunkRef.current.instanceMatrix.needsUpdate = true;
    }
    if (birchFoliageRef.current && birchTrunkRef.current) {
      birchMats.forEach((m, idx) => {
        birchFoliageRef.current!.setMatrixAt(idx, m);
        birchTrunkRef.current!.setMatrixAt(idx, m);
      });
      birchFoliageRef.current.instanceMatrix.needsUpdate = true;
      birchTrunkRef.current.instanceMatrix.needsUpdate = true;
    }
    if (fernsRef.current) {
      fernMats.forEach((m, idx) => fernsRef.current!.setMatrixAt(idx, m));
      fernsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (fallenLogsRef.current) {
      logMats.forEach((m, idx) => fallenLogsRef.current!.setMatrixAt(idx, m));
      fallenLogsRef.current.instanceMatrix.needsUpdate = true;
    }
    if (rocksRef.current) {
      rockMats.forEach((m, idx) => rocksRef.current!.setMatrixAt(idx, m));
      rocksRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [flowerData, spruceMats, birchMats, fernMats, logMats, rockMats]);

  return (
    <group>
      {/* Alpine Wildflowers */}
      {flowerData.length > 0 && (
        <instancedMesh
          ref={flowersRef}
          args={[undefined, undefined, flowerData.length]}
        >
          <dodecahedronGeometry args={[0.14, 0]} />
          <meshStandardMaterial roughness={0.62} />
        </instancedMesh>
      )}

      {/* 3. Alpine Spruce Forests — Layered Branch Whorls with Pine Needle Cutout */}
      {spruceMats.length > 0 && (
        <instancedMesh
          ref={spruceFoliageRef}
          args={[spruceFoliageGeo, undefined, spruceMats.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={pineTexture}
            alphaTest={0.22}
            roughness={0.85}
            metalness={0.02}
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}
      {/* 4. Alpine Spruce Forests — Bark Trunks */}
      {spruceMats.length > 0 && (
        <instancedMesh
          ref={spruceTrunkRef}
          args={[spruceTrunkGeo, undefined, spruceMats.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#28201a"
            roughness={0.94}
            metalness={0.02}
          />
        </instancedMesh>
      )}

      {/* 5. Mountain Birch Groves — Textured Leaf Canopies with Sun Translucency */}
      {birchMats.length > 0 && (
        <instancedMesh
          ref={birchFoliageRef}
          args={[birchFoliageGeo, undefined, birchMats.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            map={birchTexture}
            alphaTest={0.35}
            roughness={0.7}
            metalness={0.04}
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}
      {/* 6. Mountain Birch Groves — Silver Bark Trunks */}
      {birchMats.length > 0 && (
        <instancedMesh
          ref={birchTrunkRef}
          args={[birchTrunkGeo, undefined, birchMats.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#8c8980"
            roughness={0.88}
            metalness={0.02}
          />
        </instancedMesh>
      )}

      {/* 7. Woodland Ferns */}
      {fernMats.length > 0 && (
        <instancedMesh
          ref={fernsRef}
          args={[fernGeo, undefined, fernMats.length]}
          receiveShadow
        >
          <meshStandardMaterial
            color="#4d7a39"
            roughness={0.78}
            side={THREE.DoubleSide}
          />
        </instancedMesh>
      )}

      {/* 8. Weathered Fallen Logs */}
      {logMats.length > 0 && (
        <instancedMesh
          ref={fallenLogsRef}
          args={[logGeo, undefined, logMats.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#3d3227"
            roughness={0.92}
          />
        </instancedMesh>
      )}

      {/* 9. Field Boulders & Riverbank Stones */}
      {rockMats.length > 0 && (
        <instancedMesh
          ref={rocksRef}
          args={[undefined, undefined, rockMats.length]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[0.7, 1]} />
          <meshStandardMaterial
            color="#494b47"
            roughness={0.86}
            metalness={0.06}
          />
        </instancedMesh>
      )}
    </group>
  );
};
