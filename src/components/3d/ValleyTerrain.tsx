import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL, VALLEY_SIZE } from '../../utils/terrainMath';
import { TerrainShader } from '../../shaders/terrainShader';
import { useWorldStore } from '../../store/worldStore';

export const ValleyTerrain: React.FC = () => {
  const meshRef = useRef<THREE.Mesh>(null);
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);

  // Generate ultra-high resolution valley & mountain terrain geometry
  const geometry = useMemo(() => {
    const size = VALLEY_SIZE;
    const segments = 360; // 360x360 = 129,600 vertices for ultra-fine micro geometric contours
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);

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

  const uniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#fff0d6') },
      uAmbientColor: { value: new THREE.Color('#333d36') },
      uSkyColor: { value: new THREE.Color('#7899b5') },
      uWaterLevel: { value: WATER_LEVEL },
      uFogNear: { value: 65.0 },
      uFogFar: { value: 460.0 },
      uFogColor: { value: new THREE.Color('#cce2f0') },
      uCloudOffset: { value: new THREE.Vector2(0, 0) },

      uRiverPebbleColor: { value: new THREE.Color('#6b6354') },
      uRiverSiltColor: { value: new THREE.Color('#423a2e') },
      uForestHumusColor: { value: new THREE.Color('#33281d') },
      uGrassMeadowColor: { value: new THREE.Color('#3b4f2c') },
      uGrassDryColor: { value: new THREE.Color('#636544') },
      uGrassMossColor: { value: new THREE.Color('#2b3d22') },
      uRockGraniteColor: { value: new THREE.Color('#464845') },
      uRockDarkColor: { value: new THREE.Color('#292b28') },
      uSnowColor: { value: new THREE.Color('#dbe7f0') },
    };
  }, []);

  useFrame((_state, delta) => {
    if (!meshRef.current) return;
    const mat = meshRef.current.material as THREE.ShaderMaterial;
    if (!mat || !mat.uniforms) return;

    mat.uniforms.uTime.value += delta;
    // Drifting cloud shadow coordinates
    mat.uniforms.uCloudOffset.value.x += delta * 0.008;
    mat.uniforms.uCloudOffset.value.y += delta * 0.005;

    if (timeOfDay === 'dawn') {
      mat.uniforms.uSunColor.value.set('#ff9d76');
      mat.uniforms.uAmbientColor.value.set('#273138');
      mat.uniforms.uSkyColor.value.set('#5f7596');
      mat.uniforms.uFogColor.value.set('#7a8594');
      mat.uniforms.uSunDirection.value.set(0.8, 0.25, -0.6).normalize();
    } else if (timeOfDay === 'golden_hour') {
      mat.uniforms.uSunColor.value.set('#ffa640');
      mat.uniforms.uAmbientColor.value.set('#3a2c26');
      mat.uniforms.uSkyColor.value.set('#b37a85');
      mat.uniforms.uFogColor.value.set('#dfa68e');
      mat.uniforms.uSunDirection.value.set(-0.75, 0.35, -0.45).normalize();
    } else if (timeOfDay === 'sunset') {
      mat.uniforms.uSunColor.value.set('#ff5733');
      mat.uniforms.uAmbientColor.value.set('#261f2c');
      mat.uniforms.uSkyColor.value.set('#6f4e66');
      mat.uniforms.uFogColor.value.set('#8a596c');
      mat.uniforms.uSunDirection.value.set(-0.85, 0.15, -0.3).normalize();
    } else if (timeOfDay === 'night') {
      mat.uniforms.uSunColor.value.set('#7d9bc9');
      mat.uniforms.uAmbientColor.value.set('#0b101b');
      mat.uniforms.uSkyColor.value.set('#101828');
      mat.uniforms.uFogColor.value.set('#0a111e');
      mat.uniforms.uSunDirection.value.set(0.4, 0.8, 0.5).normalize();
    } else {
      // morning / noon
      mat.uniforms.uSunColor.value.set('#fff2de');
      mat.uniforms.uAmbientColor.value.set('#323d35');
      mat.uniforms.uSkyColor.value.set('#7899b5');
      mat.uniforms.uFogColor.value.set('#cde4f4');
      mat.uniforms.uSunDirection.value.set(0.45, 0.82, 0.35).normalize();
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
