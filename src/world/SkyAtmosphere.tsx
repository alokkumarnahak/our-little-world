import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useSanctuaryStore } from '../store/sanctuaryStore';
import { TimeOfDay } from '../types';

interface SkyPreset {
  sunPosition: [number, number, number];
  zenithColor: string;
  midColor: string;
  horizonColor: string;
  sunColor: string;
  mieColor: string;
  mieStrength: number;
  discIntensity: number;
  isNight: number;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  starIntensity: number;
}

const SKY_PRESETS: Record<TimeOfDay, SkyPreset> = {
  dawn: {
    sunPosition: [140, 26, -95],
    zenithColor: '#3a588a',
    midColor: '#988db3',
    horizonColor: '#f2b89f',
    sunColor: '#ffe6c7',
    mieColor: '#ff9b70',
    mieStrength: 0.62,
    discIntensity: 1.5,
    isNight: 0.0,
    fogColor: '#deaea0',
    fogNear: 70,
    fogFar: 620,
    starIntensity: 0.25,
  },
  morning: {
    sunPosition: [85, 115, -75],
    zenithColor: '#2569bf',
    midColor: '#66a7e3',
    horizonColor: '#cbe6fa',
    sunColor: '#fffbe8',
    mieColor: '#ffeed1',
    mieStrength: 0.35,
    discIntensity: 1.6,
    isNight: 0.0,
    fogColor: '#c3dff4',
    fogNear: 95,
    fogFar: 820,
    starIntensity: 0.0,
  },
  noon: {
    sunPosition: [20, 195, 25],
    zenithColor: '#1d5eb8',
    midColor: '#589ee0',
    horizonColor: '#cde7fa',
    sunColor: '#ffffff',
    mieColor: '#eef8ff',
    mieStrength: 0.24,
    discIntensity: 1.65,
    isNight: 0.0,
    fogColor: '#c8e3f8',
    fogNear: 110,
    fogFar: 880,
    starIntensity: 0.0,
  },
  golden_hour: {
    sunPosition: [-105, 82, -55],
    zenithColor: '#3f629c',
    midColor: '#b894a1',
    horizonColor: '#efc09b',
    sunColor: '#fff5d6',
    mieColor: '#ffb56b',
    mieStrength: 0.72,
    discIntensity: 1.85,
    isNight: 0.0,
    fogColor: '#cf9e95',
    fogNear: 95,
    fogFar: 820,
    starIntensity: 0.0,
  },
  sunset: {
    sunPosition: [-130, 56, -45],
    zenithColor: '#253263',
    midColor: '#8c5a78',
    horizonColor: '#e88b70',
    sunColor: '#ffd9ab',
    mieColor: '#ff734f',
    mieStrength: 0.85,
    discIntensity: 1.75,
    isNight: 0.0,
    fogColor: '#9c6276',
    fogNear: 90,
    fogFar: 780,
    starIntensity: 0.45,
  },
  night: {
    sunPosition: [-75, 76, -120],
    zenithColor: '#040a1a',
    midColor: '#0c1933',
    horizonColor: '#1a2d4f',
    sunColor: '#f2f7ff',
    mieColor: '#6f95d4',
    mieStrength: 0.45,
    discIntensity: 1.75,
    isNight: 1.0,
    fogColor: '#091224',
    fogNear: 95,
    fogFar: 860,
    starIntensity: 1.0,
  },
};

export const SkyAtmosphere: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const weather = useSanctuaryStore((state) => state.weather);

  const config = useMemo(() => {
    const base = SKY_PRESETS[timeOfDay] || SKY_PRESETS.golden_hour;
    if (weather === 'misty') {
      return {
        ...base,
        fogNear: 28,
        fogFar: 240,
        fogColor: timeOfDay === 'night' ? '#192842' : '#aab8c2',
        horizonColor: timeOfDay === 'night' ? '#1f304d' : '#b7c4cc',
        mieStrength: base.mieStrength * 0.55,
      };
    }
    return base;
  }, [timeOfDay, weather]);

  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(...config.sunPosition).normalize() },
        uZenithColor: { value: new THREE.Color(config.zenithColor) },
        uMidColor: { value: new THREE.Color(config.midColor) },
        uHorizonColor: { value: new THREE.Color(config.horizonColor) },
        uSunColor: { value: new THREE.Color(config.sunColor) },
        uMieColor: { value: new THREE.Color(config.mieColor) },
        uMieStrength: { value: config.mieStrength },
        uDiscIntensity: { value: config.discIntensity },
        uIsNight: { value: config.isNight },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
          gl_Position.z = gl_Position.w * 0.99999;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uMieColor;
        uniform float uMieStrength;
        uniform float uDiscIntensity;
        uniform float uIsNight;

        varying vec3 vWorldDir;

        float starHash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        void main() {
          vec3 rd = normalize(vWorldDir);
          float y = clamp(rd.y, 0.0, 1.0);

          // Smooth vertical Rayleigh atmospheric dome gradient reaching softly past mountain ridges
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.02, 0.48, pow(y, 0.78)));
          col = mix(col, uZenithColor, smoothstep(0.28, 0.92, y));

          // Solar or Lunar directional Mie forward scatter (warm horizon bloom)
          vec3 sunDir = normalize(uSunDir);
          float cosTheta = max(0.0, dot(rd, sunDir));

          float wideGlow = pow(cosTheta, 4.5) * uMieStrength * smoothstep(0.75, -0.05, rd.y);
          float tightAureole = pow(cosTheta, 28.0) * (0.38 + uMieStrength * 0.45);
          col += uMieColor * (wideGlow * 0.55 + tightAureole);

          // Crisp luminous Sun or textured Full Moon disc
          float discRadius = mix(0.99925, 0.9985, uIsNight);
          float disc = smoothstep(discRadius, discRadius + 0.00045, cosTheta);
          if (uIsNight > 0.5) {
            // Subtle lunar maria mottling across moon face
            float maria = starHash(floor(rd * 160.0)) * 0.14;
            col += uSunColor * disc * (1.25 - maria) * uDiscIntensity;

            // Crisp multi-scale twinkling starfield inside sky dome so clouds occlude stars naturally
            for (int layer = 0; layer < 2; layer++) {
              float grid = layer == 0 ? 210.0 : 340.0;
              vec3 cell = floor(rd * grid);
              float h = starHash(cell + float(layer) * 19.3);
              float thresh = layer == 0 ? 0.991 : 0.9935;
              if (h > thresh && rd.y > 0.03) {
                vec3 centerDir = normalize(cell + 0.5);
                float dStar = length(rd - centerDir) * grid;
                float radius = layer == 0 ? 0.42 : 0.34;
                float twinkle = smoothstep(radius, 0.04, dStar) * smoothstep(0.03, 0.22, rd.y);
                float brightness = (0.75 + (h - thresh) * 90.0) * (layer == 0 ? 1.1 : 0.8);
                vec3 starTint = fract(h * 73.1) > 0.72 ? vec3(1.0, 0.92, 0.78) : vec3(0.84, 0.92, 1.0);
                col += starTint * twinkle * brightness;
              }
            }
          } else {
            col += uSunColor * disc * uDiscIntensity;
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }, []);

  // Synchronize shader uniforms seamlessly whenever preset changes
  skyMaterial.uniforms.uSunDir.value.set(...config.sunPosition).normalize();
  skyMaterial.uniforms.uZenithColor.value.set(config.zenithColor);
  skyMaterial.uniforms.uMidColor.value.set(config.midColor);
  skyMaterial.uniforms.uHorizonColor.value.set(config.horizonColor);
  skyMaterial.uniforms.uSunColor.value.set(config.sunColor);
  skyMaterial.uniforms.uMieColor.value.set(config.mieColor);
  skyMaterial.uniforms.uMieStrength.value = config.mieStrength;
  skyMaterial.uniforms.uDiscIntensity.value = config.discIntensity;
  skyMaterial.uniforms.uIsNight.value = config.isNight;

  return (
    <>
      <fog attach="fog" args={[config.fogColor, config.fogNear, config.fogFar]} />

      <mesh material={skyMaterial} frustumCulled={false} renderOrder={-2}>
        <sphereGeometry args={[1220, 48, 32]} />
      </mesh>
    </>
  );
};
