import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getTerrainHeight, WATER_LEVEL } from '../../utils/terrainMath';
import {
  createGrassTuftTexture,
  createBirchLeavesTexture,
  createPineNeedlesTexture,
} from '../../utils/natureTextures';

export const InstancedFoliage: React.FC = () => {
  const grassRef = useRef<THREE.InstancedMesh>(null);
  const flowersRef = useRef<THREE.InstancedMesh>(null);
  const spruceFoliageRef = useRef<THREE.InstancedMesh>(null);
  const spruceTrunkRef = useRef<THREE.InstancedMesh>(null);
  const birchFoliageRef = useRef<THREE.InstancedMesh>(null);
  const birchTrunkRef = useRef<THREE.InstancedMesh>(null);
  const fernsRef = useRef<THREE.InstancedMesh>(null);
  const fallenLogsRef = useRef<THREE.InstancedMesh>(null);
  const rocksRef = useRef<THREE.InstancedMesh>(null);

  // Generate high-resolution natural textures once
  const grassTexture = useMemo(() => createGrassTuftTexture(), []);
  const birchTexture = useMemo(() => createBirchLeavesTexture(), []);
  const pineTexture = useMemo(() => createPineNeedlesTexture(), []);

  // 1. Photorealistic Volumetric Grass Geometry (Cross-quad tuft with alpha test)
  const grassGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    // 3 intersecting textured quads (60 deg rotation)
    const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];
    let offset = 0;

    angles.forEach((ang) => {
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const w = 0.45;
      const h = 0.95;

      // 4 corners of blade plane
      positions.push(-w * cosA, 0, -w * sinA);
      uvs.push(0, 0);

      positions.push(w * cosA, 0, w * sinA);
      uvs.push(1, 0);

      positions.push(w * cosA, h, w * sinA);
      uvs.push(1, 1);

      positions.push(-w * cosA, h, -w * sinA);
      uvs.push(0, 1);

      indices.push(offset, offset + 1, offset + 2);
      indices.push(offset, offset + 2, offset + 3);
      offset += 4;
    });

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 2. Realistic Alpine Spruce Geometry (Multi-Tiered Branch Whorls with Pine Needle Texture)
  const { spruceFoliageGeo, spruceTrunkGeo } = useMemo(() => {
    // 5 tiers of crossing horizontal branch planes
    const group = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let vOffset = 0;

    const tiers = 5;
    for (let t = 0; t < tiers; t++) {
      const y = 1.6 + t * 1.0;
      const radius = 2.4 * (1.0 - t * 0.16); // Tapers upwards

      // 4 crossing branch planes per tier
      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI + (t * 0.35); // Staggered angles
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);

        // Branch plane droops downwards at tips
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

  // 3. Mountain Birch / Aspen Geometry (Organic Multi-Card Leaf Clusters)
  const { birchFoliageGeo, birchTrunkGeo } = useMemo(() => {
    const fGeo = new THREE.BufferGeometry();
    const pos: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let vOff = 0;

    // 12 volumetric leaf cards clustered in the canopy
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

  // 4. Woodland Fern Geometry
  const fernGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];
    for (let f = 0; f < 6; f++) {
      const angle = (f / 6) * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const offset = f * 4;

      positions.push(0, 0, 0);
      positions.push(cosA * 0.45, 0.24, sinA * 0.45);
      positions.push(cosA * 0.95, 0.14, sinA * 0.95);
      positions.push(cosA * 0.35, 0.26, sinA * 0.35);

      indices.push(offset, offset + 1, offset + 2);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 5. Fallen Weathered Logs
  const logGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.24, 0.32, 3.4, 7);
    geo.rotateZ(Math.PI / 2);
    return geo;
  }, []);

  // 6. Ecological Scatter Distribution
  const grassCount = 28000;
  const spruceCount = 420;
  const birchCount = 220;
  const fernCount = 380;
  const logCount = 55;
  const rockCount = 400;

  const {
    grassMats,
    flowerData,
    spruceMats,
    birchMats,
    fernMats,
    logMats,
    rockMats,
  } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const gList: THREE.Matrix4[] = [];
    const fData: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
    const sList: THREE.Matrix4[] = [];
    const bList: THREE.Matrix4[] = [];
    const frnList: THREE.Matrix4[] = [];
    const lList: THREE.Matrix4[] = [];
    const rList: THREE.Matrix4[] = [];

    const flowerPalette = [
      new THREE.Color('#d97757'), // Mountain poppy
      new THREE.Color('#7e8ca3'), // Alpine bluebell
      new THREE.Color('#e6cc7a'), // Meadow buttercup
      new THREE.Color('#f0ece1'), // Edelweiss white
    ];

    let seed = 246;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // Grass & Wildflowers
    for (let i = 0; i < grassCount; i++) {
      const radius = 5 + rnd() * 140;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL + 0.28 && y < 30) {
        dummy.position.set(x, y - 0.02, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const s = 0.8 + rnd() * 0.7;
        dummy.scale.set(s, s * (0.85 + rnd() * 0.4), s);
        dummy.updateMatrix();
        gList.push(dummy.matrix.clone());

        if (rnd() < 0.065) {
          dummy.position.set(x + (rnd() - 0.5) * 0.3, y + 0.32, z + (rnd() - 0.5) * 0.3);
          dummy.scale.set(0.12, 0.12, 0.12);
          dummy.updateMatrix();
          fData.push({
            matrix: dummy.matrix.clone(),
            color: flowerPalette[Math.floor(rnd() * flowerPalette.length)],
          });
        }
      }
    }

    // Alpine Spruce Forests
    for (let i = 0; i < spruceCount; i++) {
      const clusterAngle = (i % 16) * (Math.PI / 8) + (rnd() - 0.5) * 0.5;
      const clusterDist = 24 + Math.floor(i / 16) * 9.5 + (rnd() - 0.5) * 14;
      const x = Math.cos(clusterAngle) * clusterDist;
      const z = Math.sin(clusterAngle) * clusterDist;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL + 0.8 && y < 40) {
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

      if (y > WATER_LEVEL + 0.7 && y < 24) {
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

      if (y > WATER_LEVEL + 0.55 && y < 28) {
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

    // Field Stones & River Boulders
    for (let i = 0; i < rockCount; i++) {
      const radius = 5 + rnd() * 130;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL - 0.45 && y < 34) {
        dummy.position.set(x, y + 0.08, z);
        dummy.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
        const rScale = 0.35 + rnd() * 1.25;
        dummy.scale.set(rScale * (0.8 + rnd() * 0.4), rScale * 0.65, rScale * (0.8 + rnd() * 0.4));
        dummy.updateMatrix();
        rList.push(dummy.matrix.clone());
      }
    }

    return {
      grassMats: gList,
      flowerData: fData,
      spruceMats: sList,
      birchMats: bList,
      fernMats: frnList,
      logMats: lList,
      rockMats: rList,
    };
  }, [grassCount, spruceCount, birchCount, fernCount, logCount, rockCount]);

  React.useEffect(() => {
    if (grassRef.current) {
      grassMats.forEach((m, idx) => grassRef.current!.setMatrixAt(idx, m));
      grassRef.current.instanceMatrix.needsUpdate = true;
    }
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
  }, [grassMats, flowerData, spruceMats, birchMats, fernMats, logMats, rockMats]);

  return (
    <group>
      {/* 1. Volumetric Textured Grass Carpet with Alpha Cutout */}
      <instancedMesh
        ref={grassRef}
        args={[grassGeo, undefined, grassMats.length]}
        receiveShadow
      >
        <meshStandardMaterial
          map={grassTexture}
          alphaTest={0.4}
          roughness={0.8}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 2. Alpine Wildflowers */}
      {flowerData.length > 0 && (
        <instancedMesh
          ref={flowersRef}
          args={[undefined, undefined, flowerData.length]}
        >
          <sphereGeometry args={[0.08, 5, 5]} />
          <meshStandardMaterial roughness={0.65} />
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
            alphaTest={0.4}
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
            color="#28201a" // Weathered dark pine bark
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
            color="#8c8980" // Silver-grey birch bark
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
            color="#324925"
            roughness={0.75}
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
