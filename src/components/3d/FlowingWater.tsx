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
      uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#fff2df') },
      uShallowColor: { value: new THREE.Color('#2d6a64') },
      uDeepColor: { value: new THREE.Color('#0c252d') },
      uSkyColor: { value: new THREE.Color('#7899b5') },
      uWaveScale: { value: 0.16 },
      uWaveSpeed: { value: 0.75 },
      uWaveHeight: { value: 0.08 },
    };
  }, []);

  useFrame((_state, delta) => {
    if (!meshRef.current) return;
    const mat = meshRef.current.material as THREE.ShaderMaterial;
    if (!mat || !mat.uniforms) return;

    mat.uniforms.uTime.value += delta;

    if (timeOfDay === 'dawn') {
      mat.uniforms.uSunColor.value.set('#ff9d76');
      mat.uniforms.uSkyColor.value.set('#5f7596');
      mat.uniforms.uShallowColor.value.set('#275550');
      mat.uniforms.uDeepColor.value.set('#0a1b22');
    } else if (timeOfDay === 'golden_hour') {
      mat.uniforms.uSunColor.value.set('#ffa640');
      mat.uniforms.uSkyColor.value.set('#b37a85');
      mat.uniforms.uShallowColor.value.set('#3a5e55');
      mat.uniforms.uDeepColor.value.set('#0d2328');
    } else if (timeOfDay === 'sunset') {
      mat.uniforms.uSunColor.value.set('#ff5733');
      mat.uniforms.uSkyColor.value.set('#6f4e66');
      mat.uniforms.uShallowColor.value.set('#2d403e');
      mat.uniforms.uDeepColor.value.set('#091418');
    } else if (timeOfDay === 'night') {
      mat.uniforms.uSunColor.value.set('#7d9bc9');
      mat.uniforms.uSkyColor.value.set('#101828');
      mat.uniforms.uShallowColor.value.set('#0e1f24');
      mat.uniforms.uDeepColor.value.set('#050b0e');
    } else {
      mat.uniforms.uSunColor.value.set('#fff2de');
      mat.uniforms.uSkyColor.value.set('#7899b5');
      mat.uniforms.uShallowColor.value.set('#2d6a64');
      mat.uniforms.uDeepColor.value.set('#0c252d');
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={[0, WATER_LEVEL, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      receiveShadow
    >
      <planeGeometry args={[320, 320, 110, 110]} />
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
