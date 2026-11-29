import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WATER_LEVEL } from '../../utils/terrainMath';
import { WaterShader } from '../../shaders/waterShader';
import { useWorldStore } from '../../store/worldStore';

export const FlowingWater: React.FC = () => {
  const meshRef = useRef<THREE.Mesh>(null);
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);

  const uniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(0.5, 0.6, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#ffe8c2') },
      uShallowColor: { value: new THREE.Color('#2fa89b') },
      uDeepColor: { value: new THREE.Color('#0d3b45') },
      uSkyColor: { value: new THREE.Color('#78b0d4') },
      uWaveScale: { value: 0.14 },
      uWaveSpeed: { value: 0.7 },
      uWaveHeight: { value: 0.12 },
      uOpacity: { value: 0.88 },
    };
  }, []);

  useFrame((_state, delta) => {
    if (!meshRef.current) return;
    const mat = meshRef.current.material as THREE.ShaderMaterial;
    if (!mat || !mat.uniforms) return;

    mat.uniforms.uTime.value += delta;

    if (timeOfDay === 'sunset' || timeOfDay === 'golden_hour') {
      mat.uniforms.uSunColor.value.set('#ff9f43');
      mat.uniforms.uSkyColor.value.set('#f3a683');
    } else if (timeOfDay === 'night') {
      mat.uniforms.uSunColor.value.set('#a4b0be');
      mat.uniforms.uSkyColor.value.set('#1e272e');
      mat.uniforms.uShallowColor.value.set('#103b42');
      mat.uniforms.uDeepColor.value.set('#06141a');
    } else {
      mat.uniforms.uSunColor.value.set('#ffe8c2');
      mat.uniforms.uSkyColor.value.set('#78b0d4');
      mat.uniforms.uShallowColor.value.set('#2fa89b');
      mat.uniforms.uDeepColor.value.set('#0d3b45');
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={[0, WATER_LEVEL, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow
    >
      {/* 240 x 240 meter river & lake plane */}
      <planeGeometry args={[260, 260, 96, 96]} />
      <shaderMaterial
        vertexShader={WaterShader.vertexShader}
        fragmentShader={WaterShader.fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
};
