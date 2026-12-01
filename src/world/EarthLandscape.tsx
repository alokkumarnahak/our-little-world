import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL, VALLEY_SIZE } from '../utils/terrainMath';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/**
 * Photorealistic PBR Alpine Landscape:
 * Uses MeshStandardMaterial.onBeforeCompile (inspired by Biome Triad's terrainMaterial)
 * so terrain receives real directional shadows, hemisphere sky IBL, wet glossy shorelines,
 * triplanar granite cliff strata (zero UV stretching), underwater caustics, and native ACES + sRGB output.
 */
export const EarthLandscape: React.FC = () => {
  const meshRef = useRef<THREE.Mesh>(null);
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);

  const geometry = useMemo(() => {
    const size = VALLEY_SIZE;
    const segments = 360;
    const geo = new THREE.PlaneGeometry(size, size, segments, segments);
    geo.rotateX(-Math.PI / 2);

    const posAttr = geo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      posAttr.setY(i, getTerrainHeight(x, z));
    }

    geo.computeVertexNormals();
    return geo;
  }, []);

  const uniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uWaterLevel: { value: WATER_LEVEL },
      uCloudOffset: { value: new THREE.Vector2(0, 0) },
      uSunDirection: { value: new THREE.Vector3(-0.7, 0.42, 0.35).normalize() },
      uSunColor: { value: new THREE.Color('#ffbe6b') },
      uGrassMeadow: { value: new THREE.Color('#4f7c31') },
      uGrassSunlit: { value: new THREE.Color('#7da344') },
      uGrassMoss: { value: new THREE.Color('#385c27') },
      uPebbleColor: { value: new THREE.Color('#8c7a62') },
      uSiltColor: { value: new THREE.Color('#4f4435') },
      uRockLight: { value: new THREE.Color('#6f746d') },
      uRockDark: { value: new THREE.Color('#40443f') },
      uSnowColor: { value: new THREE.Color('#f2f7fc') },
    };
  }, []);

  const terrainMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.9,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);

      shader.vertexShader = `
        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;
        ${shader.vertexShader}
      `.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

      shader.fragmentShader = `
        uniform float uTime;
        uniform float uWaterLevel;
        uniform vec2 uCloudOffset;
        uniform vec3 uSunDirection;
        uniform vec3 uSunColor;
        uniform vec3 uGrassMeadow;
        uniform vec3 uGrassSunlit;
        uniform vec3 uGrassMoss;
        uniform vec3 uPebbleColor;
        uniform vec3 uSiltColor;
        uniform vec3 uRockLight;
        uniform vec3 uRockDark;
        uniform vec3 uSnowColor;

        varying vec3 vTerrainWorldPos;
        varying vec3 vTerrainWorldNormal;

        float tHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float tNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x),
            mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        float tFbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * tNoise(p);
            p *= 2.12;
            a *= 0.48;
          }
          return v;
        }

        ${shader.fragmentShader}
      `
        .replace(
          '#include <color_fragment>',
          `
          #include <color_fragment>

          vec3 wp = vTerrainWorldPos;
          vec3 wn = normalize(vTerrainWorldNormal);
          float slope = 1.0 - clamp(wn.y, 0.0, 1.0);
          float h = wp.y;

          // Multi-scale organic detail
          float macro = tFbm(wp.xz * 0.055);
          float mid   = tNoise(wp.xz * 1.4);
          float fine  = tNoise(wp.xz * 11.0);
          float grain = tNoise(wp.xz * 32.0);

          // 1. Lush Alpine Meadow Palette
          vec3 meadow = mix(uGrassMeadow, uGrassSunlit, smoothstep(0.32, 0.78, macro * 0.75 + mid * 0.35));
          meadow = mix(meadow, uGrassMoss, smoothstep(0.55, 0.85, 1.0 - macro) * 0.55);
          meadow *= (0.86 + 0.24 * fine + 0.08 * grain);

          // 2. Riverbed Pebbles, Warm Sand & Underwater Caustics
          float waterDist = h - uWaterLevel;
          float shoreBlend = smoothstep(1.35, -0.45, waterDist);
          vec3 pebbleBed = mix(uPebbleColor, uSiltColor, mid * 0.65 + fine * 0.35);
          pebbleBed *= (0.84 + 0.26 * grain);

          // Animated sunlit caustics shimmering on shallow submerged stones
          if (waterDist < 0.05) {
            float c1 = 1.0 - abs(2.0 * tNoise(wp.xz * 0.65 + vec2(uTime * 0.14, uTime * 0.09)) - 1.0);
            float c2 = 1.0 - abs(2.0 * tNoise(wp.xz * 0.92 - vec2(uTime * 0.11, uTime * 0.16) + 5.0) - 1.0);
            float caustic = pow(min(c1, c2), 4.0) * smoothstep(0.05, -0.5, waterDist);
            pebbleBed *= (1.0 + caustic * 0.95);
          }

          vec3 groundCol = mix(meadow, pebbleBed, shoreBlend);

          // 3. Triplanar Alpine Granite Cliffs & Sedimentary Strata
          vec3 triBlend = pow(abs(wn), vec3(4.0));
          triBlend /= max(0.0001, triBlend.x + triBlend.y + triBlend.z);
          float triStrata = tNoise(wp.zy * vec2(0.18, 0.65)) * triBlend.x
                          + tNoise(wp.xz * vec2(0.35, 0.35)) * triBlend.y
                          + tNoise(wp.xy * vec2(0.18, 0.65)) * triBlend.z;
          float bandStrength = smoothstep(0.28, 0.55, slope) * 0.14;
          float bandWave = 1.0 + bandStrength * sin(h * 1.35 + macro * 4.5);
          vec3 granite = mix(uRockDark, uRockLight, triStrata * 0.72 + fine * 0.28) * bandWave;

          float cliffThresh = 0.19 + mid * 0.08;
          float rockMask = clamp(
            smoothstep(cliffThresh, cliffThresh + 0.22, slope) + smoothstep(26.0, 58.0, h) * 0.72,
            0.0,
            1.0
          );
          groundCol = mix(groundCol, granite, rockMask);

          // 4. High Alpine Snow Caps
          float snowLine = 42.0 + macro * 8.0;
          float snowMask = smoothstep(snowLine, snowLine + 12.0, h) * (1.0 - smoothstep(0.36, 0.68, slope));
          groundCol = mix(groundCol, uSnowColor * (0.94 + 0.08 * grain), snowMask);

          // Gentle drifting cloud shadow modulation across the valley
          float cloudVal = tFbm(wp.xz * 0.007 + uCloudOffset);
          float cloudShade = 1.0 - smoothstep(0.50, 0.80, cloudVal) * 0.26;
          diffuseColor.rgb = groundCol * cloudShade;
          `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          // Wet glossy riverbanks & stone ledges near water level
          float wetBand = (1.0 - smoothstep(0.0, 1.15, vTerrainWorldPos.y - uWaterLevel))
                        * step(-0.5, vTerrainWorldPos.y - uWaterLevel);
          roughnessFactor = mix(roughnessFactor, 0.26, wetBand * 0.88);
          `
        );
    };

    mat.customProgramCacheKey = () => 'earth-pbr-v1';
    return mat;
  }, [uniforms]);

  useFrame((_state, delta) => {
    uniforms.uTime.value += delta;
    uniforms.uCloudOffset.value.x += delta * 0.008;
    uniforms.uCloudOffset.value.y += delta * 0.005;

    if (timeOfDay === 'dawn') {
      uniforms.uSunColor.value.set('#ffb08a');
      uniforms.uSunDirection.value.set(0.75, 0.30, 0.42).normalize();
    } else if (timeOfDay === 'golden_hour') {
      uniforms.uSunColor.value.set('#ffbe6b');
      uniforms.uSunDirection.value.set(-0.72, 0.38, 0.45).normalize();
    } else if (timeOfDay === 'sunset') {
      uniforms.uSunColor.value.set('#ff7b5c');
      uniforms.uSunDirection.value.set(-0.82, 0.22, 0.36).normalize();
    } else if (timeOfDay === 'night') {
      uniforms.uSunColor.value.set('#8aaae0');
      uniforms.uSunDirection.value.set(0.4, 0.8, 0.5).normalize();
    } else {
      uniforms.uSunColor.value.set('#fff5df');
      uniforms.uSunDirection.value.set(0.45, 0.82, 0.45).normalize();
    }
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      material={terrainMaterial}
      receiveShadow
      castShadow
    />
  );
};
