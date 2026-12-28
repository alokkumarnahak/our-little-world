import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, getTerrainNormal, WATER_LEVEL } from '../utils/terrainMath';
import { getOccupiedTerrainChunks } from './regions/regionRegistry';
import { useSanctuaryStore } from '../store/sanctuaryStore';

const CHUNK_SIZE = 160;
const CHUNK_SEGMENTS = 80; // 2.0m per vertex, smooth hills with ~55% fewer triangles

/**
 * Modular Chunked PBR Alpine Landscape:
 * Dynamically generates 160m×160m high-resolution terrain tiles for every occupied
 * WorldRegion chunk using analytical normals (zero seams between chunks) and
 * MeshStandardMaterial.onBeforeCompile for shadows, triplanar granite cliffs, wet banks & caustics.
 */
export const EarthLandscape: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);

  const chunkGeometries = useMemo(() => {
    const chunks = getOccupiedTerrainChunks(CHUNK_SIZE);

    return chunks.map(({ cx, cz }) => {
      const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, CHUNK_SEGMENTS, CHUNK_SEGMENTS);
      geo.rotateX(-Math.PI / 2);

      const posAttr = geo.attributes.position;
      const normAttr = geo.attributes.normal;

      for (let i = 0; i < posAttr.count; i++) {
        const worldX = posAttr.getX(i) + cx;
        const worldZ = posAttr.getZ(i) + cz;
        const worldY = getTerrainHeight(worldX, worldZ);
        const [nx, ny, nz] = getTerrainNormal(worldX, worldZ, 0.45);

        posAttr.setY(i, worldY);
        normAttr.setXYZ(i, nx, ny, nz);
      }

      posAttr.needsUpdate = true;
      normAttr.needsUpdate = true;
      geo.computeBoundingSphere();

      return { cx, cz, geo };
    });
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
      side: THREE.FrontSide,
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
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            v += a * tNoise(p);
            p = rot * p * 2.07;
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

          // Multi-scale domain-rotated organic ground texture (zero square grid artifacts)
          mat2 r1 = mat2(0.80, 0.60, -0.60, 0.80);
          mat2 r2 = mat2(0.48, -0.88, 0.88, 0.48);
          float macro = tFbm(wp.xz * 0.048);
          float mid   = tFbm((r1 * wp.xz) * 0.42);
          float turf  = tFbm((r2 * wp.xz) * 2.6);
          float fine  = tNoise((r1 * wp.xz) * 16.0) * 0.55 + tNoise((r2 * wp.xz) * 38.0) * 0.45;
          float grain = tNoise((r2 * wp.xz) * 58.0) * 0.50 + tNoise((r1 * wp.xz) * 124.0) * 0.50;

          // 1. Velvety Alpine Meadow Turf Palette
          vec3 meadow = mix(uGrassMeadow, uGrassSunlit, smoothstep(0.30, 0.78, macro * 0.68 + mid * 0.32));
          meadow = mix(meadow, uGrassMoss, smoothstep(0.55, 0.86, 1.0 - macro) * 0.50);
          meadow *= (0.86 + 0.14 * turf + 0.10 * fine + 0.06 * grain);

          // 2. Riverbed Pebbles, Warm Sand & Underwater Caustics
          float waterDist = h - uWaterLevel;
          float shoreBlend = smoothstep(1.35, -0.45, waterDist);
          vec3 pebbleBed = mix(uPebbleColor, uSiltColor, mid * 0.65 + turf * 0.35);
          pebbleBed *= (0.84 + 0.18 * fine + 0.12 * grain);

          if (waterDist < 0.05) {
            float c1 = 1.0 - abs(2.0 * tNoise(wp.xz * 0.65 + vec2(uTime * 0.14, uTime * 0.09)) - 1.0);
            float c2 = 1.0 - abs(2.0 * tNoise(wp.xz * 0.92 - vec2(uTime * 0.11, uTime * 0.16) + 5.0) - 1.0);
            float caustic = pow(max(0.0001, min(c1, c2)), 4.0) * smoothstep(0.05, -0.5, waterDist);
            pebbleBed *= (1.0 + caustic * 0.95);
          }

          vec3 groundCol = mix(meadow, pebbleBed, shoreBlend);

          // 2b. SW Sea Beach Golden Sand, Wind Ripples & Wet Tide Line
          float seaCoord = (wp.x + 365.0) * -0.72 + (wp.z - 325.0) * 0.69;
          float sandEdgeWobble = (macro - 0.5) * 18.0 + (mid - 0.5) * 6.0;
          float coastalSandMask = smoothstep(-60.0, -34.0, seaCoord + sandEdgeWobble);
          if (coastalSandMask > 0.001) {
            float sandRipple = sin((wp.x * 0.72 - wp.z * 0.69) * 3.8 + turf * 4.5 + mid * 2.5) * 0.5 + 0.5;
            vec3 drySandLight = vec3(0.86, 0.72, 0.45);
            vec3 drySandWarm  = vec3(0.73, 0.57, 0.34);
            vec3 wetSand      = vec3(0.45, 0.35, 0.21);

            vec3 beachSand = mix(drySandWarm, drySandLight, smoothstep(0.22, 0.80, macro * 0.58 + mid * 0.28 + sandRipple * 0.14));
            float sparkle = smoothstep(0.93, 0.995, grain) * 0.12;
            beachSand *= (0.91 + 0.045 * sandRipple + 0.09 * grain + 0.05 * fine + sparkle);

            // Damp swash transition & darkened wet foreshore near tide line
            float dampMask = smoothstep(0.72, 0.18, waterDist) * 0.45;
            float wetMask = smoothstep(0.35, -0.14, waterDist);
            beachSand = mix(beachSand, wetSand * (0.94 + 0.14 * grain), clamp(dampMask + wetMask, 0.0, 1.0));

            // Subtle underwater sand caustics in shallow surf (only submerged sand)
            if (waterDist < -0.05) {
              float sc1 = 1.0 - abs(2.0 * tNoise(wp.xz * 0.65 + vec2(uTime * 0.14, uTime * 0.09)) - 1.0);
              float sc2 = 1.0 - abs(2.0 * tNoise(wp.xz * 0.92 - vec2(uTime * 0.11, uTime * 0.16) + 5.0) - 1.0);
              float sCaustic = pow(max(0.0001, min(sc1, sc2)), 4.0) * smoothstep(-0.05, -0.55, waterDist);
              beachSand *= (1.0 + sCaustic * 0.35);
            }

            groundCol = mix(groundCol, beachSand, coastalSandMask);
          }

          // 3. Triplanar Alpine Granite Cliffs & Sedimentary Strata
          vec3 triBlend = pow(abs(wn), vec3(4.0));
          triBlend /= max(0.0001, triBlend.x + triBlend.y + triBlend.z);
          float triStrata = tNoise(wp.zy * vec2(0.18, 0.65)) * triBlend.x
                          + tNoise(wp.xz * vec2(0.35, 0.35)) * triBlend.y
                          + tNoise(wp.xy * vec2(0.18, 0.65)) * triBlend.z;
          float bandStrength = smoothstep(0.28, 0.55, slope) * 0.14;
          float bandWave = 1.0 + bandStrength * sin(h * 1.35 + macro * 4.5);
          vec3 granite = mix(uRockDark, uRockLight, triStrata * 0.72 + fine * 0.28) * bandWave;
          float coastalCliffWarmth = smoothstep(-95.0, -20.0, seaCoord) * (1.0 - smoothstep(10.0, 24.0, h));
          granite = mix(granite, vec3(0.58, 0.50, 0.39) * (0.88 + 0.22 * triStrata), coastalCliffWarmth * 0.65);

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

          // Drifting cloud shadow modulation
          float cloudVal = tFbm(wp.xz * 0.007 + uCloudOffset);
          float cloudShade = 1.0 - smoothstep(0.50, 0.80, cloudVal) * 0.24;
          diffuseColor.rgb = groundCol * cloudShade;
          `
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
          #include <roughnessmap_fragment>
          float wetBand = (1.0 - smoothstep(0.0, 1.15, vTerrainWorldPos.y - uWaterLevel))
                        * step(-0.5, vTerrainWorldPos.y - uWaterLevel);
          roughnessFactor = mix(roughnessFactor, 0.26, wetBand * 0.88);
          `
        );
    };

    mat.customProgramCacheKey = () => 'earth-pbr-chunk-v1';
    return mat;
  }, [uniforms]);

  useEffect(() => {
    return () => {
      chunkGeometries.forEach(({ geo }) => geo.dispose());
      terrainMaterial.dispose();
    };
  }, [chunkGeometries, terrainMaterial]);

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
    <group ref={groupRef}>
      {chunkGeometries.map(({ cx, cz, geo }, idx) => (
        <mesh
          key={idx}
          position={[cx, 0, cz]}
          geometry={geo}
          material={terrainMaterial}
          receiveShadow
          castShadow
        />
      ))}
    </group>
  );
};
