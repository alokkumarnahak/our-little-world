import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/**
 * Smooth Painterly Anime Sky Cloudscape:
 * Uses domain-warped two-layer analytic cloud projection (billowy sunlit cumulus banks
 * + wispy high-altitude cirrus veils) with zero raymarch stepping artifacts or horizon teeth.
 */
export const AnimeCloudscape: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const meshRef = useRef<THREE.Mesh>(null);

  const cloudMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(-0.75, 0.35, -0.45).normalize() },
        uLitColor: { value: new THREE.Color('#fff1dc') },
        uShadeColor: { value: new THREE.Color('#c2a3b0') },
        uRimColor: { value: new THREE.Color('#ffbe6e') },
        uCoverage: { value: 0.52 },
        uOpacity: { value: 0.92 },
        uCirrusStrength: { value: 0.42 },
      },
      vertexShader: `
        varying vec3 vRayDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vRayDir = wp.xyz - cameraPosition;
          gl_Position = projectionMatrix * viewMatrix * wp;
          gl_Position.z = gl_Position.w * 0.99995;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uLitColor;
        uniform vec3 uShadeColor;
        uniform vec3 uRimColor;
        uniform float uCoverage;
        uniform float uOpacity;
        uniform float uCirrusStrength;

        varying vec3 vRayDir;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash2(i);
          float b = hash2(i + vec2(1.0, 0.0));
          float c = hash2(i + vec2(0.0, 1.0));
          float d = hash2(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm2(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
          for (int i = 0; i < 5; i++) {
            v += a * noise2(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            a *= 0.48;
          }
          return v;
        }

        float cumulusField(vec2 p, float coverage) {
          vec2 warp = vec2(
            fbm2(p * 0.48 + vec2(3.1, 1.7)),
            fbm2(p * 0.48 + vec2(7.4, 5.2))
          );
          float base = fbm2(p + warp * 0.72);
          float puffs = fbm2(p * 2.1 + warp * 0.35);
          float combined = base * 0.7 + puffs * 0.3;
          // Stretch compressed FBM range (~0.36..0.64) into full [0, 1] cloud dynamic range
          float normDensity = clamp((combined - 0.36) / 0.28, 0.0, 1.0);
          float threshold = mix(0.68, 0.26, coverage);
          return smoothstep(threshold, threshold + 0.34, normDensity);
        }

        void main() {
          vec3 rd = normalize(vRayDir);
          if (rd.y < 0.03) discard;

          float invY = 1.0 / max(rd.y, 0.085);
          vec2 cloudUv = rd.xz * invY * 0.65 + vec2(uTime * 0.0085, uTime * 0.0032);

          // Main cumulus cloud field + directional sunlit offset for soft puffy shading
          float density = cumulusField(cloudUv, uCoverage);
          vec2 sunStep = normalize(uSunDir.xz + vec2(0.0001)) * 0.065;
          float lightSample = cumulusField(cloudUv + sunStep, uCoverage);

          float thickness = smoothstep(0.0, 0.85, density);
          float selfLit = clamp(0.55 + (density - lightSample) * 1.55 + density * 0.25, 0.0, 1.0);

          // Sun silver-lining scatter around solar direction
          float cosTheta = max(0.0, dot(rd, normalize(uSunDir)));
          float silverRim = pow(cosTheta, 5.0) * (1.0 - thickness * 0.5) * 0.65;

          vec3 cumulusCol = mix(uShadeColor, uLitColor, selfLit);
          cumulusCol += uRimColor * silverRim;

          // High feathery cirrus cloud streaks floating cleanly above the cumulus deck
          vec2 cirrusUv = rd.xz * invY * vec2(0.45, 1.15) + vec2(uTime * 0.012, uTime * 0.002);
          float cWarp = fbm2(cirrusUv * 0.85);
          float cStreak = fbm2(cirrusUv * 2.0 + vec2(cWarp * 1.2, -cWarp * 0.5));
          float cNorm = clamp((cStreak - 0.38) / 0.26, 0.0, 1.0);
          float cirrusMask = smoothstep(0.46, 0.88, cNorm) * uCirrusStrength * smoothstep(0.08, 0.26, rd.y);
          vec3 cirrusCol = mix(uLitColor, uRimColor, pow(cosTheta, 3.0) * 0.35);

          // Smooth horizon mist fade so clouds float cleanly in upper sky above mountain ridges
          float horizonFade = smoothstep(0.04, 0.2, rd.y);
          float cumulusAlpha = density * horizonFade * uOpacity;
          float totalAlpha = clamp(cumulusAlpha + cirrusMask * (1.0 - cumulusAlpha) * horizonFade, 0.0, 0.96);

          if (totalAlpha < 0.01) discard;

          vec3 finalRgb = mix(cirrusCol, cumulusCol, clamp(cumulusAlpha / max(totalAlpha, 0.001), 0.0, 1.0));

          gl_FragColor = vec4(finalRgb, totalAlpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }, []);

  useFrame((_state, delta) => {
    cloudMaterial.uniforms.uTime.value += delta;

    if (timeOfDay === 'dawn') {
      cloudMaterial.uniforms.uSunDir.value.set(140, 26, -95).normalize();
      cloudMaterial.uniforms.uLitColor.value.set('#ffe0d2');
      cloudMaterial.uniforms.uShadeColor.value.set('#9693b8');
      cloudMaterial.uniforms.uRimColor.value.set('#ffa37a');
      cloudMaterial.uniforms.uCoverage.value = 0.48;
      cloudMaterial.uniforms.uOpacity.value = 0.88;
      cloudMaterial.uniforms.uCirrusStrength.value = 0.42;
    } else if (timeOfDay === 'golden_hour') {
      cloudMaterial.uniforms.uSunDir.value.set(-105, 82, -55).normalize();
      cloudMaterial.uniforms.uLitColor.value.set('#fff2dc');
      cloudMaterial.uniforms.uShadeColor.value.set('#b89cb0');
      cloudMaterial.uniforms.uRimColor.value.set('#ffbe6e');
      cloudMaterial.uniforms.uCoverage.value = 0.56;
      cloudMaterial.uniforms.uOpacity.value = 0.92;
      cloudMaterial.uniforms.uCirrusStrength.value = 0.36;
    } else if (timeOfDay === 'sunset') {
      cloudMaterial.uniforms.uSunDir.value.set(-130, 56, -45).normalize();
      cloudMaterial.uniforms.uLitColor.value.set('#ffc7a6');
      cloudMaterial.uniforms.uShadeColor.value.set('#735078');
      cloudMaterial.uniforms.uRimColor.value.set('#ff8259');
      cloudMaterial.uniforms.uCoverage.value = 0.56;
      cloudMaterial.uniforms.uOpacity.value = 0.92;
      cloudMaterial.uniforms.uCirrusStrength.value = 0.4;
    } else if (timeOfDay === 'night') {
      cloudMaterial.uniforms.uSunDir.value.set(-75, 76, -120).normalize();
      cloudMaterial.uniforms.uLitColor.value.set('#7c99c7');
      cloudMaterial.uniforms.uShadeColor.value.set('#1a2a47');
      cloudMaterial.uniforms.uRimColor.value.set('#bdd6ff');
      cloudMaterial.uniforms.uCoverage.value = 0.42;
      cloudMaterial.uniforms.uOpacity.value = 0.55;
      cloudMaterial.uniforms.uCirrusStrength.value = 0.24;
    } else {
      // morning / noon
      cloudMaterial.uniforms.uSunDir.value.set(85, 115, -75).normalize();
      cloudMaterial.uniforms.uLitColor.value.set('#ffffff');
      cloudMaterial.uniforms.uShadeColor.value.set('#b5cbe0');
      cloudMaterial.uniforms.uRimColor.value.set('#fff9eb');
      cloudMaterial.uniforms.uCoverage.value = 0.54;
      cloudMaterial.uniforms.uOpacity.value = 0.94;
      cloudMaterial.uniforms.uCirrusStrength.value = 0.32;
    }
  });

  return (
    <mesh
      ref={meshRef}
      material={cloudMaterial}
      frustumCulled={false}
      renderOrder={-1}
    >
      <sphereGeometry args={[1120, 48, 28]} />
    </mesh>
  );
};
