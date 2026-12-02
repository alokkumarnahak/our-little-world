import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore } from '../store/sanctuaryStore';
import { TimeOfDay } from '../types';

interface MistConfig {
  mistColor: string;
  mistOpacity: number;
}

const MIST_PRESETS: Record<TimeOfDay, MistConfig> = {
  dawn: { mistColor: '#c9c2cf', mistOpacity: 0.22 },
  morning: { mistColor: '#d9eaf5', mistOpacity: 0.14 },
  noon: { mistColor: '#e4f0fa', mistOpacity: 0.08 },
  golden_hour: { mistColor: '#edd0b6', mistOpacity: 0.2 },
  sunset: { mistColor: '#b38192', mistOpacity: 0.2 },
  night: { mistColor: '#1a2b4a', mistOpacity: 0.16 },
};

/**
 * Low-Lying River Valley Atmospheric Mist:
 * Soft drifting vapor blanket hovering gently over the river channels and meadow hollows.
 * (Solar & lunar illumination halos are rendered directly in SkyAtmosphere without mid-sky cone meshes.)
 */
export const VolumetricGodRays: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const mistMeshRef = useRef<THREE.Mesh>(null);

  const config = useMemo(() => MIST_PRESETS[timeOfDay] || MIST_PRESETS.golden_hour, [timeOfDay]);

  const mistMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(config.mistColor) },
        uOpacity: { value: config.mistOpacity },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }

        void main() {
          vec2 mistCoord = vWorldPos.xz * 0.015 + vec2(uTime * 0.018, uTime * 0.012);
          float m1 = noise(mistCoord);
          float m2 = noise(mistCoord * 2.4 - vec2(uTime * 0.015)) * 0.5;
          float density = smoothstep(0.28, 0.85, m1 + m2);

          float dist = length(vWorldPos.xz);
          float radialFade = smoothstep(180.0, 42.0, dist);

          float alpha = density * radialFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }, []);

  mistMaterial.uniforms.uColor.value.set(config.mistColor);
  mistMaterial.uniforms.uOpacity.value = config.mistOpacity;

  useFrame((_state, delta) => {
    mistMaterial.uniforms.uTime.value += delta;
  });

  return (
    <mesh
      ref={mistMeshRef}
      position={[0, 2.2, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
      material={mistMaterial}
    >
      <planeGeometry args={[360, 360, 1, 1]} />
    </mesh>
  );
};
