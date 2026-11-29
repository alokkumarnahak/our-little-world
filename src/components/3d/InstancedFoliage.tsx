import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../../utils/terrainMath';
import { FoliageShader } from '../../shaders/foliageShader';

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

  // 1. Volumetric Multi-Blade Grass Tuft Geometry
  const grassGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    // 3 intersecting curved blades forming a natural organic tuft
    const bladeAngles = [0, Math.PI / 3, (Math.PI * 2) / 3];
    let vertOffset = 0;

    bladeAngles.forEach((angle) => {
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const width = 0.22;
      const height = 0.9;
      const segments = 3;

      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const curW = width * (1.0 - t * 0.75);
        const curve = Math.pow(t, 2.0) * 0.16;

        positions.push(-curW * cosA + curve * sinA, t * height, -curW * sinA + curve * cosA);
        uvs.push(0, t);

        positions.push(curW * cosA + curve * sinA, t * height, curW * sinA + curve * cosA);
        uvs.push(1, t);
      }

      for (let s = 0; s < segments; s++) {
        const i0 = vertOffset + s * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        indices.push(i0, i1, i2);
        indices.push(i1, i3, i2);
      }
      vertOffset += (segments + 1) * 2;
    });

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }, []);

  const grassUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uWindStrength: { value: 0.28 },
      uWindSpeed: { value: 1.2 },
      uBaseGrassColor: { value: new THREE.Color('#223019') }, // Rich forest moss root
      uTipGrassColor: { value: new THREE.Color('#4e6833') },  // Natural alpine blade tip
      uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#fff2df') },
    };
  }, []);

  // 2. Botanical Tree Models:
  // Model A: Alpine Spruce (Layered drooping evergreen)
  const { spruceFoliageGeo, spruceTrunkGeo } = useMemo(() => {
    const fGeo = new THREE.ConeGeometry(2.4, 6.5, 8, 4);
    const pos = fGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      if (y < 2.0) pos.setY(i, y - Math.hypot(x, z) * 0.18);
    }
    fGeo.computeVertexNormals();
    fGeo.translate(0, 4.0, 0);

    const tGeo = new THREE.CylinderGeometry(0.2, 0.38, 2.8, 6);
    tGeo.translate(0, 1.4, 0);
    return { spruceFoliageGeo: fGeo, spruceTrunkGeo: tGeo };
  }, []);

  // Model B: Mountain Birch / Aspen (Broadleaf deciduous tree with light canopy)
  const { birchFoliageGeo, birchTrunkGeo } = useMemo(() => {
    // Irregular rounded canopy letting sunlight filter through
    const fGeo = new THREE.DodecahedronGeometry(2.2, 1);
    fGeo.translate(0, 4.2, 0);

    const tGeo = new THREE.CylinderGeometry(0.14, 0.24, 3.8, 6);
    tGeo.translate(0, 1.9, 0);
    return { birchFoliageGeo: fGeo, birchTrunkGeo: tGeo };
  }, []);

  // Model C: Forest Fern Clumps
  const fernGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];
    // 5 radiating curved fronds
    for (let f = 0; f < 5; f++) {
      const angle = (f / 5) * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const offset = f * 4;

      positions.push(0, 0, 0);
      positions.push(cosA * 0.45, 0.22, sinA * 0.45);
      positions.push(cosA * 0.85, 0.12, sinA * 0.85);
      positions.push(cosA * 0.35, 0.25, sinA * 0.35);

      indices.push(offset, offset + 1, offset + 2);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Model D: Fallen Weathered Mossy Logs
  const logGeo = useMemo(() => {
    const geo = new THREE.CylinderGeometry(0.25, 0.32, 3.2, 7);
    geo.rotateZ(Math.PI / 2);
    return geo;
  }, []);

  // 3. Ecological Scatter Distribution
  const grassCount = 15000;
  const spruceCount = 380;
  const birchCount = 180;
  const fernCount = 280;
  const logCount = 45;
  const rockCount = 320;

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

    // Natural alpine wildflower palette
    const flowerPalette = [
      new THREE.Color('#e07a5f'), // Alpine poppy
      new THREE.Color('#8d99ae'), // Mountain lupine / bellflower
      new THREE.Color('#edd382'), // Meadow buttercup
      new THREE.Color('#f4f1de'), // Edelweiss white
    ];

    let seed = 123;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // 1. Grass Tufts & Wildflowers
    for (let i = 0; i < grassCount; i++) {
      const radius = 6 + rnd() * 135;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL + 0.3 && y < 28) {
        dummy.position.set(x, y - 0.04, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const scale = 0.75 + rnd() * 0.65;
        dummy.scale.set(scale, scale * (0.8 + rnd() * 0.45), scale);
        dummy.updateMatrix();
        gList.push(dummy.matrix.clone());

        // Wildflower
        if (rnd() < 0.07) {
          dummy.position.set(x + (rnd() - 0.5) * 0.35, y + 0.28, z + (rnd() - 0.5) * 0.35);
          dummy.scale.set(0.12, 0.12, 0.12);
          dummy.updateMatrix();
          fData.push({
            matrix: dummy.matrix.clone(),
            color: flowerPalette[Math.floor(rnd() * flowerPalette.length)],
          });
        }
      }
    }

    // 2. Evergreen Alpine Spruce Forests (clustered along mountain slopes & protected hollows)
    for (let i = 0; i < spruceCount; i++) {
      const clusterAngle = (i % 16) * (Math.PI / 8) + (rnd() - 0.5) * 0.5;
      const clusterDist = 24 + Math.floor(i / 16) * 9.5 + (rnd() - 0.5) * 14;
      const x = Math.cos(clusterAngle) * clusterDist;
      const z = Math.sin(clusterAngle) * clusterDist;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL + 0.8 && y < 38) {
        dummy.position.set(x, y - 0.25, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        dummy.rotation.x = (rnd() - 0.5) * 0.08;
        dummy.rotation.z = (rnd() - 0.5) * 0.08;
        const s = 0.95 + rnd() * 0.85;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        sList.push(dummy.matrix.clone());
      }
    }

    // 3. Mountain Birch Groves (sprawling near water and meadows)
    for (let i = 0; i < birchCount; i++) {
      const radius = 18 + rnd() * 95;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL + 0.7 && y < 22) {
        dummy.position.set(x, y - 0.15, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        dummy.rotation.z = (rnd() - 0.5) * 0.1;
        const s = 0.85 + rnd() * 0.75;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        bList.push(dummy.matrix.clone());
      }
    }

    // 4. Woodland Ferns (scattered on forest floors under trees)
    for (let i = 0; i < fernCount; i++) {
      const radius = 16 + rnd() * 110;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL + 0.6 && y < 26) {
        dummy.position.set(x, y, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const s = 0.7 + rnd() * 0.8;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        frnList.push(dummy.matrix.clone());
      }
    }

    // 5. Fallen Weathered Logs
    for (let i = 0; i < logCount; i++) {
      const radius = 14 + rnd() * 105;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL + 0.5 && y < 28) {
        dummy.position.set(x, y + 0.12, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        dummy.rotation.x = (rnd() - 0.5) * 0.15;
        const s = 0.8 + rnd() * 0.6;
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        lList.push(dummy.matrix.clone());
      }
    }

    // 6. Riverbank Boulders & Field Stones
    for (let i = 0; i < rockCount; i++) {
      const radius = 5 + rnd() * 125;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL - 0.4 && y < 32) {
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

  useFrame((_state, delta) => {
    if (grassRef.current) {
      const mat = grassRef.current.material as THREE.ShaderMaterial;
      if (mat && mat.uniforms) mat.uniforms.uTime.value += delta;
    }
  });

  return (
    <group>
      {/* 1. Volumetric Swaying Grass Tufts */}
      <instancedMesh
        ref={grassRef}
        args={[grassGeo, undefined, grassMats.length]}
        receiveShadow
      >
        <shaderMaterial
          vertexShader={FoliageShader.vertexShader}
          fragmentShader={FoliageShader.fragmentShader}
          uniforms={grassUniforms}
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

      {/* 3. Alpine Spruce Forests — Drooping Canopies */}
      {spruceMats.length > 0 && (
        <instancedMesh
          ref={spruceFoliageRef}
          args={[spruceFoliageGeo, undefined, spruceMats.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#223522" // Calibrated dark spruce needle green
            roughness={0.9}
            metalness={0.03}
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
            color="#2b231c" // Weathered dark pine bark
            roughness={0.94}
            metalness={0.02}
          />
        </instancedMesh>
      )}

      {/* 5. Mountain Birch / Aspen Groves — Canopies */}
      {birchMats.length > 0 && (
        <instancedMesh
          ref={birchFoliageRef}
          args={[birchFoliageGeo, undefined, birchMats.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#475f32" // Muted deciduous leaf green with sunlight translucency
            roughness={0.75}
            metalness={0.05}
          />
        </instancedMesh>
      )}
      {/* 6. Mountain Birch / Aspen Groves — Pale Trunks */}
      {birchMats.length > 0 && (
        <instancedMesh
          ref={birchTrunkRef}
          args={[birchTrunkGeo, undefined, birchMats.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#8c8a82" // Pale silver-grey birch bark
            roughness={0.88}
            metalness={0.02}
          />
        </instancedMesh>
      )}

      {/* 7. Forest Floor Woodland Ferns */}
      {fernMats.length > 0 && (
        <instancedMesh
          ref={fernsRef}
          args={[fernGeo, undefined, fernMats.length]}
          receiveShadow
        >
          <meshStandardMaterial
            color="#324925"
            roughness={0.7}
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
            color="#3e3328"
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
            color="#4b4d49"
            roughness={0.86}
            metalness={0.06}
          />
        </instancedMesh>
      )}
    </group>
  );
};
