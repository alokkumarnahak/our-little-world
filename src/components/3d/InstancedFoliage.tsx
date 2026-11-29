import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../../utils/terrainMath';
import { FoliageShader } from '../../shaders/foliageShader';

export const InstancedFoliage: React.FC = () => {
  const grassMeshRef = useRef<THREE.InstancedMesh>(null);
  const flowersMeshRef = useRef<THREE.InstancedMesh>(null);
  const treeCanopyRef = useRef<THREE.InstancedMesh>(null);
  const treeTrunkRef = useRef<THREE.InstancedMesh>(null);
  const rocksMeshRef = useRef<THREE.InstancedMesh>(null);

  // 1. Realistic Multi-Blade Grass Tuft Geometry
  // A star cluster of 3 intersecting curved blades for volumetric density
  const grassGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    // Create 3 crossing blades rotated by 60 degrees
    const bladeAngles = [0, Math.PI / 3, (Math.PI * 2) / 3];
    let vertOffset = 0;

    bladeAngles.forEach((angle) => {
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const width = 0.22;
      const height = 0.85;

      // 4 height segments per blade with natural curvature curve
      const segments = 3;
      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const curW = width * (1.0 - t * 0.7); // Tapers toward tip
        const curve = Math.pow(t, 2.0) * 0.15; // Natural lean

        // Left vertex
        positions.push(
          -curW * cosA + curve * sinA,
          t * height,
          -curW * sinA + curve * cosA
        );
        uvs.push(0, t);

        // Right vertex
        positions.push(
          curW * cosA + curve * sinA,
          t * height,
          curW * sinA + curve * cosA
        );
        uvs.push(1, t);
      }

      // Generate quad triangles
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
      uBaseGrassColor: { value: new THREE.Color('#24331d') }, // Deep earthy moss root
      uTipGrassColor: { value: new THREE.Color('#58733a') },  // Muted natural alpine grass tip
      uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#fff2df') },
    };
  }, []);

  // 2. Realistic Organic Alpine Pine Geometries
  // Detailed tiered foliage with natural drooping branch layers
  const { canopyGeo, trunkGeo } = useMemo(() => {
    // Multi-tiered foliage
    const canopy = new THREE.ConeGeometry(2.3, 6.2, 8, 4);
    // Subtle drooping deformation
    const pos = canopy.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      // Droop lower branches slightly
      if (y < 2.0) {
        pos.setY(i, y - Math.hypot(x, z) * 0.18);
      }
    }
    canopy.computeVertexNormals();
    canopy.translate(0, 3.8, 0);

    const trunk = new THREE.CylinderGeometry(0.22, 0.38, 2.8, 6);
    trunk.translate(0, 1.4, 0);

    return { canopyGeo: canopy, trunkGeo: trunk };
  }, []);

  // 3. Scatter placements with natural ecological clustering
  const grassCount = 14000;
  const treeCount = 420;

  const { grassMatrices, flowerData, treeMatrices, rockData } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const gMats: THREE.Matrix4[] = [];
    const fData: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
    const tMats: THREE.Matrix4[] = [];
    const rData: THREE.Matrix4[] = [];

    // Natural wildflower palette: delicate mountain flora
    const flowerPalette = [
      new THREE.Color('#e88a64'), // Alpine poppy
      new THREE.Color('#9b8ec4'), // Mountain bellflower / lupine
      new THREE.Color('#ebd985'), // Buttercup yellow
      new THREE.Color('#f0ece1'), // Edelweiss white
    ];

    let seed = 77;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // Scatter Grass Tufts
    for (let i = 0; i < grassCount; i++) {
      const radius = 8 + rnd() * 125;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      // Above water level, up to mid mountain foothills
      if (y > WATER_LEVEL + 0.35 && y < 26) {
        dummy.position.set(x, y - 0.05, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const scale = 0.8 + rnd() * 0.6;
        dummy.scale.set(scale, scale * (0.85 + rnd() * 0.4), scale);
        dummy.updateMatrix();
        gMats.push(dummy.matrix.clone());

        // Delicate wildflower cluster
        if (rnd() < 0.06) {
          dummy.position.set(x + (rnd() - 0.5) * 0.4, y + 0.3, z + (rnd() - 0.5) * 0.4);
          dummy.scale.set(0.12, 0.12, 0.12);
          dummy.updateMatrix();
          fData.push({
            matrix: dummy.matrix.clone(),
            color: flowerPalette[Math.floor(rnd() * flowerPalette.length)],
          });
        }
      }
    }

    // Scatter Pine Trees in organic forest groves
    for (let i = 0; i < treeCount; i++) {
      // Ecological clustering: tree groves form along slopes and valleys
      const clusterAngle = (i % 14) * (Math.PI / 7) + (rnd() - 0.5) * 0.6;
      const clusterDist = 20 + Math.floor(i / 14) * 8.5 + (rnd() - 0.5) * 12;
      const x = Math.cos(clusterAngle) * clusterDist;
      const z = Math.sin(clusterAngle) * clusterDist;
      const y = getTerrainHeight(x, z);

      // Trees avoid water and rocky high mountain peaks
      if (y > WATER_LEVEL + 0.8 && y < 36) {
        dummy.position.set(x, y - 0.25, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        dummy.rotation.x = (rnd() - 0.5) * 0.07;
        dummy.rotation.z = (rnd() - 0.5) * 0.07;
        const treeScale = 0.95 + rnd() * 0.9;
        dummy.scale.set(treeScale, treeScale, treeScale);
        dummy.updateMatrix();
        tMats.push(dummy.matrix.clone());
      }
    }

    // Scatter River stones and mossy boulders
    for (let i = 0; i < 280; i++) {
      const radius = 6 + rnd() * 115;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL - 0.3 && y < 24) {
        dummy.position.set(x, y + 0.08, z);
        dummy.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
        const rScale = 0.35 + rnd() * 1.1;
        dummy.scale.set(rScale * (0.8 + rnd() * 0.4), rScale * 0.6, rScale * (0.8 + rnd() * 0.4));
        dummy.updateMatrix();
        rData.push(dummy.matrix.clone());
      }
    }

    return { grassMatrices: gMats, flowerData: fData, treeMatrices: tMats, rockData: rData };
  }, [grassCount, treeCount]);

  React.useEffect(() => {
    if (grassMeshRef.current) {
      grassMatrices.forEach((mat, idx) => {
        if (idx < grassMeshRef.current!.count) {
          grassMeshRef.current!.setMatrixAt(idx, mat);
        }
      });
      grassMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (flowersMeshRef.current) {
      flowerData.forEach((f, idx) => {
        if (idx < flowersMeshRef.current!.count) {
          flowersMeshRef.current!.setMatrixAt(idx, f.matrix);
          flowersMeshRef.current!.setColorAt(idx, f.color);
        }
      });
      flowersMeshRef.current.instanceMatrix.needsUpdate = true;
      if (flowersMeshRef.current.instanceColor) {
        flowersMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (treeCanopyRef.current && treeTrunkRef.current) {
      treeMatrices.forEach((mat, idx) => {
        if (idx < treeCanopyRef.current!.count) {
          treeCanopyRef.current!.setMatrixAt(idx, mat);
          treeTrunkRef.current!.setMatrixAt(idx, mat);
        }
      });
      treeCanopyRef.current.instanceMatrix.needsUpdate = true;
      treeTrunkRef.current.instanceMatrix.needsUpdate = true;
    }

    if (rocksMeshRef.current) {
      rockData.forEach((mat, idx) => {
        if (idx < rocksMeshRef.current!.count) {
          rocksMeshRef.current!.setMatrixAt(idx, mat);
        }
      });
      rocksMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [grassMatrices, flowerData, treeMatrices, rockData]);

  // Wind animation
  useFrame((_state, delta) => {
    if (grassMeshRef.current) {
      const mat = grassMeshRef.current.material as THREE.ShaderMaterial;
      if (mat && mat.uniforms) {
        mat.uniforms.uTime.value += delta;
      }
    }
  });

  return (
    <group>
      {/* 1. Swaying Multi-Blade Grass Tufts */}
      <instancedMesh
        ref={grassMeshRef}
        args={[grassGeo, undefined, grassMatrices.length]}
        receiveShadow
      >
        <shaderMaterial
          vertexShader={FoliageShader.vertexShader}
          fragmentShader={FoliageShader.fragmentShader}
          uniforms={grassUniforms}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 2. Delicate Alpine Wildflowers */}
      {flowerData.length > 0 && (
        <instancedMesh
          ref={flowersMeshRef}
          args={[undefined, undefined, flowerData.length]}
        >
          <sphereGeometry args={[0.09, 5, 5]} />
          <meshStandardMaterial roughness={0.7} />
        </instancedMesh>
      )}

      {/* 3. Alpine Pine Trees — Canopy */}
      {treeMatrices.length > 0 && (
        <instancedMesh
          ref={treeCanopyRef}
          args={[canopyGeo, undefined, treeMatrices.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#223321" // Natural dark pine needle green
            roughness={0.88}
            metalness={0.05}
          />
        </instancedMesh>
      )}

      {/* 4. Alpine Pine Trees — Trunks */}
      {treeMatrices.length > 0 && (
        <instancedMesh
          ref={treeTrunkRef}
          args={[trunkGeo, undefined, treeMatrices.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#2a221a" // Natural weathered pine bark
            roughness={0.92}
            metalness={0.02}
          />
        </instancedMesh>
      )}

      {/* 5. Natural Weathered River Stones */}
      {rockData.length > 0 && (
        <instancedMesh
          ref={rocksMeshRef}
          args={[undefined, undefined, rockData.length]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[0.7, 1]} />
          <meshStandardMaterial
            color="#484a47"
            roughness={0.85}
            metalness={0.08}
          />
        </instancedMesh>
      )}
    </group>
  );
};
