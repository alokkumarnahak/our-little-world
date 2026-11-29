import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../../utils/terrainMath';
import { TerrainShader } from '../../shaders/terrainShader';
import { useWorldStore } from '../../store/worldStore';

export const ValleyTerrain: React.FC = () => {
  const meshRef = useRef<THREE.Mesh>(null);
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);

  // Generate terrain geometry with height displacement and normals
  const geometry = useMemo(() => {
    // 360 x 360 meter valley terrain with 180x180 resolution grid
    const size = 360;
    const segments = 180;
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2); // Lay flat on XZ plane

    const posAttr = geo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      const y = getTerrainHeight(x, z);
      posAttr.setY(i, y);
    }

    geo.computeVertexNormals();
    return geo;
  }, []);

  // Material uniforms initialized from TerrainShader
  const uniforms = useMemo(() => {
    return {
      uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#fff2db') },
      uAmbientColor: { value: new THREE.Color('#384c3e') },
      uWaterLevel: { value: WATER_LEVEL },
      uSandColor: { value: new THREE.Color('#c6b58f') },
      uGrassLushColor: { value: new THREE.Color('#3d733b') },
      uGrassDryColor: { value: new THREE.Color('#558444') },
      uRockColor: { value: new THREE.Color('#494c48') },
      uRockDarkColor: { value: new THREE.Color('#2e302d') },
      uSnowColor: { value: new THREE.Color('#edf4f8') },
    };
  }, []);

  // Update sun direction and ambient based on time of day
  useFrame(() => {
    if (!meshRef.current) return;
    const mat = meshRef.current.material as THREE.ShaderMaterial;
    if (!mat || !mat.uniforms) return;

    if (timeOfDay === 'dawn') {
      mat.uniforms.uSunColor.value.set('#ff9d76');
      mat.uniforms.uAmbientColor.value.set('#2d363d');
      mat.uniforms.uSunDirection.value.set(0.8, 0.3, -0.6).normalize();
    } else if (timeOfDay === 'golden_hour') {
      mat.uniforms.uSunColor.value.set('#ffad42');
      mat.uniforms.uAmbientColor.value.set('#3a2f2a');
      mat.uniforms.uSunDirection.value.set(-0.7, 0.4, -0.4).normalize();
    } else if (timeOfDay === 'sunset') {
      mat.uniforms.uSunColor.value.set('#ff5e3a');
      mat.uniforms.uAmbientColor.value.set('#24202d');
      mat.uniforms.uSunDirection.value.set(-0.85, 0.15, -0.3).normalize();
    } else if (timeOfDay === 'night') {
      mat.uniforms.uSunColor.value.set('#9ec4f7');
      mat.uniforms.uAmbientColor.value.set('#0b1322');
      mat.uniforms.uSunDirection.value.set(0.4, 0.8, 0.5).normalize();
    } else {
      // morning / noon
      mat.uniforms.uSunColor.value.set('#fff5df');
      mat.uniforms.uAmbientColor.value.set('#384c3e');
      mat.uniforms.uSunDirection.value.set(0.4, 0.8, 0.3).normalize();
    }
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      receiveShadow
      castShadow
    >
      <shaderMaterial
        vertexShader={TerrainShader.vertexShader}
        fragmentShader={TerrainShader.fragmentShader}
        uniforms={uniforms}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};
