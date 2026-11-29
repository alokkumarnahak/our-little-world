import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../../utils/terrainMath';
import { FoliageShader } from '../../shaders/foliageShader';

export const InstancedFoliage: React.FC = () => {
  const grassMeshRef = useRef<THREE.InstancedMesh>(null);
  const flowersMeshRef = useRef<THREE.InstancedMesh>(null);
  const pineMeshRef = useRef<THREE.InstancedMesh>(null);
  const rocksMeshRef = useRef<THREE.InstancedMesh>(null);

  // 1. Instanced Grass Setup
  const grassCount = 12000;
  const grassGeo = useMemo(() => {
    // Elegant tapered blade of grass
    const geo = new THREE.PlaneGeometry(0.18, 0.95, 1, 4);
    geo.translate(0, 0.475, 0); // Origin at bottom of blade
    return geo;
  }, []);

  const grassUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uWindStrength: { value: 0.38 },
      uWindSpeed: { value: 1.4 },
      uBaseGrassColor: { value: new THREE.Color('#285925') },
      uTipGrassColor: { value: new THREE.Color('#7ebd44') },
      uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#fff0d4') },
    };
  }, []);

  const pineCount = 380;

  // 2. Scatter placements for grass, flowers, trees, and rocks
  const { grassMatrices, flowerData, pineData, rockData } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const gMats: THREE.Matrix4[] = [];
    const fData: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
    const pData: THREE.Matrix4[] = [];
    const rData: THREE.Matrix4[] = [];

    // Flower colors: mountain poppy orange, alpine violet, buttercup yellow, edelweiss white
    const flowerPalette = [
      new THREE.Color('#ff7675'),
      new THREE.Color('#a29bfe'),
      new THREE.Color('#ffeaa7'),
      new THREE.Color('#ffffff'),
    ];

    // Seeded random pseudo generator
    let seed = 42;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // Scatter Grass
    for (let i = 0; i < grassCount; i++) {
      const radius = 10 + rnd() * 110;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      // Only place above water level and on gentle slopes
      if (y > WATER_LEVEL + 0.3 && y < 22) {
        dummy.position.set(x, y - 0.05, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const scale = 0.7 + rnd() * 0.7;
        dummy.scale.set(scale, scale * (0.8 + rnd() * 0.5), scale);
        dummy.updateMatrix();
        gMats.push(dummy.matrix.clone());

        // Occasional wildflower in grass cluster
        if (rnd() < 0.08) {
          fData.push({
            matrix: dummy.matrix.clone(),
            color: flowerPalette[Math.floor(rnd() * flowerPalette.length)],
          });
        }
      }
    }

    // Scatter Pine Trees on valley slopes
    for (let i = 0; i < pineCount; i++) {
      const radius = 18 + rnd() * 135;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      // Trees avoid water and extreme high peaks
      if (y > WATER_LEVEL + 0.8 && y < 34) {
        dummy.position.set(x, y - 0.2, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        dummy.rotation.x = (rnd() - 0.5) * 0.08;
        dummy.rotation.z = (rnd() - 0.5) * 0.08;
        const treeScale = 0.9 + rnd() * 0.85;
        dummy.scale.set(treeScale, treeScale, treeScale);
        dummy.updateMatrix();
        pData.push(dummy.matrix.clone());
      }
    }

    // Scatter River stones & rocks
    for (let i = 0; i < 220; i++) {
      const radius = 8 + rnd() * 120;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      if (y > WATER_LEVEL - 0.4 && y < 28) {
        dummy.position.set(x, y + 0.1, z);
        dummy.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
        const rockScale = 0.4 + rnd() * 1.3;
        dummy.scale.set(rockScale * (0.8 + rnd() * 0.4), rockScale * 0.7, rockScale * (0.8 + rnd() * 0.4));
        dummy.updateMatrix();
        rData.push(dummy.matrix.clone());
      }
    }

    return { grassMatrices: gMats, flowerData: fData, pineData: pData, rockData: rData };
  }, [grassCount, pineCount]);

  // Apply matrices to instanced meshes once initialized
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

    if (pineMeshRef.current) {
      pineData.forEach((mat, idx) => {
        if (idx < pineMeshRef.current!.count) {
          pineMeshRef.current!.setMatrixAt(idx, mat);
        }
      });
      pineMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (rocksMeshRef.current) {
      rockData.forEach((mat, idx) => {
        if (idx < rocksMeshRef.current!.count) {
          rocksMeshRef.current!.setMatrixAt(idx, mat);
        }
      });
      rocksMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [grassMatrices, flowerData, pineData, rockData]);

  // Animate wind through grass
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
      {/* 1. Swaying Grass Instanced Mesh */}
      <instancedMesh
        ref={grassMeshRef}
        args={[grassGeo, undefined, grassMatrices.length]}
        castShadow={false}
        receiveShadow
      >
        <shaderMaterial
          vertexShader={FoliageShader.vertexShader}
          fragmentShader={FoliageShader.fragmentShader}
          uniforms={grassUniforms}
          side={THREE.DoubleSide}
        />
      </instancedMesh>

      {/* 2. Wildflowers Instanced Mesh */}
      {flowerData.length > 0 && (
        <instancedMesh
          ref={flowersMeshRef}
          args={[undefined, undefined, flowerData.length]}
        >
          <sphereGeometry args={[0.08, 5, 5]} />
          <meshStandardMaterial roughness={0.6} />
        </instancedMesh>
      )}

      {/* 3. Pine Trees Instanced Mesh */}
      {pineData.length > 0 && (
        <instancedMesh
          ref={pineMeshRef}
          args={[undefined, undefined, pineData.length]}
          castShadow
          receiveShadow
        >
          <coneGeometry args={[2.0, 5.5, 7]} />
          <meshStandardMaterial
            color="#1b3d22"
            roughness={0.8}
            metalness={0.1}
            flatShading
          />
        </instancedMesh>
      )}

      {/* 4. Natural Rocks & Riverbed Boulders */}
      {rockData.length > 0 && (
        <instancedMesh
          ref={rocksMeshRef}
          args={[undefined, undefined, rockData.length]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[0.8, 1]} />
          <meshStandardMaterial
            color="#5a5e5b"
            roughness={0.9}
            metalness={0.05}
            flatShading
          />
        </instancedMesh>
      )}
    </group>
  );
};
