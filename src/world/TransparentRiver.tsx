import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WATER_LEVEL } from '../utils/terrainMath';
import { WaterShader } from '../shaders/waterShader';
import { useSanctuaryStore } from '../store/sanctuaryStore';

export const TransparentRiver: React.FC = () => {
  const meshRef = useRef<THREE.Mesh>(null);
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);

  const waterGeo = useMemo(() => {
    // 380m x 380m plane with 128x128 subdivisions for fluid Gerstner displacement
    const geo = new THREE.PlaneGeometry(380, 380, 128, 128);
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, []);

  const uniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#fff2df') },
      uShallowColor: { value: new THREE.Color('#3da89c') }, // Luminous glacial turquoise
      uDeepColor: { value: new THREE.Color('#0d332d') },    // Deep mountain emerald
      uSkyColor: { value: new THREE.Color('#7899b5') },
      uRiverPebbleColor: { value: new THREE.Color('#6b6354') },
      uRiverSiltColor: { value: new THREE.Color('#3b3327') },
      uFoamColor: { value: new THREE.Color('#f0f7f9') },
      uWaveScale: { value: 0.18 },
      uWaveSpeed: { value: 0.8 },
      uWaveHeight: { value: 0.06 },
    };
  }, []);

  useFrame((_state, delta) => {
    if (!meshRef.current) return;
    const mat = meshRef.current.material as THREE.ShaderMaterial;
    if (!mat || !mat.uniforms) return;

    mat.uniforms.uTime.value += delta * 0.75;

    if (timeOfDay === 'dawn') {
      mat.uniforms.uSunDirection.value.set(0.8, 0.25, -0.6).normalize();
      mat.uniforms.uSunColor.value.set('#ff9d76');
      mat.uniforms.uSkyColor.value.set('#5f7596');
      mat.uniforms.uShallowColor.value.set('#328c82');
      mat.uniforms.uDeepColor.value.set('#0a2420');
    } else if (timeOfDay === 'golden_hour') {
      mat.uniforms.uSunDirection.value.set(-0.75, 0.35, -0.45).normalize();
      mat.uniforms.uSunColor.value.set('#ffa640');
      mat.uniforms.uSkyColor.value.set('#b37a85');
      mat.uniforms.uShallowColor.value.set('#459e8b');
      mat.uniforms.uDeepColor.value.set('#0e352b');
    } else if (timeOfDay === 'sunset') {
      mat.uniforms.uSunDirection.value.set(-0.85, 0.15, -0.3).normalize();
      mat.uniforms.uSunColor.value.set('#ff5733');
      mat.uniforms.uSkyColor.value.set('#6f4e66');
      mat.uniforms.uShallowColor.value.set('#2b6b66');
      mat.uniforms.uDeepColor.value.set('#0b1e1b');
    } else if (timeOfDay === 'night') {
      mat.uniforms.uSunDirection.value.set(0.4, 0.8, 0.5).normalize();
      mat.uniforms.uSunColor.value.set('#7d9bc9');
      mat.uniforms.uSkyColor.value.set('#101828');
      mat.uniforms.uShallowColor.value.set('#123537');
      mat.uniforms.uDeepColor.value.set('#041012');
    } else {
      // morning / noon
      mat.uniforms.uSunDirection.value.set(0.45, 0.82, 0.35).normalize();
      mat.uniforms.uSunColor.value.set('#fff2de');
      mat.uniforms.uSkyColor.value.set('#7899b5');
      mat.uniforms.uShallowColor.value.set('#3da89c');
      mat.uniforms.uDeepColor.value.set('#0d332d');
    }
  });

  return (
    <mesh
      ref={meshRef}
      geometry={waterGeo}
      position={[0, WATER_LEVEL, 0]}
    >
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
