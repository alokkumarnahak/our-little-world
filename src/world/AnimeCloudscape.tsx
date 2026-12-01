import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/**
 * Volumetric Raymarched Cumulus & Cirrus Sky Dome:
 * Inspired by Biome Triad's volumetric cloud shader — raymarches 3D multi-octave
 * cumulus clouds with sun-marched self-shadowing, Henyey-Greenstein silver linings,
 * warm powder scattering, and high wispy cirrus streaks across the sky.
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
        uSunColor: { value: new THREE.Color('#ffbd6b') },
        uAmbTop: { value: new THREE.Color('#e8c3c8') },
        uAmbBot: { value: new THREE.Color('#9a7788') },
        uCover: { value: 0.52 },
        uBase: { value: 180.0 },
        uTop: { value: 420.0 },
        uCirrus: { value: 0.38 },
      },
      vertexShader: `
        varying vec3 vRayDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vRayDir = wp.xyz - cameraPosition;
          gl_Position = projectionMatrix * viewMatrix * wp;
          gl_Position.z = gl_Position.w * 0.9999;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uAmbTop;
        uniform vec3 uAmbBot;
        uniform float uCover;
        uniform float uBase;
        uniform float uTop;
        uniform float uCirrus;

        varying vec3 vRayDir;

        float h31(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float vn(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x),
                mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x),
                mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y),
            f.z
          );
        }

        float fbm3(vec3 p) {
          float s = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            s += a * vn(p);
            p = p * 2.03 + vec3(1.7, 9.2, 3.1);
            a *= 0.5;
          }
          return s;
        }

        float hg(float c, float g) {
          float g2 = g * g;
          return (1.0 - g2) / pow(max(0.05, 1.0 + g2 - 2.0 * g * c), 1.5);
        }

        float sampleDensity(vec3 p, bool detailed) {
          float hn = clamp((p.y - uBase) / (uTop - uBase), 0.0, 1.0);
          float profile = smoothstep(0.0, 0.12, hn) * (1.0 - smoothstep(0.45, 1.0, hn));
          vec3 q = vec3(p.x + uTime * 6.5, p.y * 1.45, p.z + uTime * 2.8);
          float d = fbm3(q * 0.0022) * 0.72 + fbm3(q * 0.0075 + 11.0) * 0.28
                  - mix(0.86, 0.56, uCover) + (profile - 0.35) * 0.5;
          if (d <= 0.0) return 0.0;
          if (detailed) {
            d -= (1.0 - fbm3(q * 0.022 + 3.7)) * 0.36 * (1.0 - profile * 0.4);
          }
          return smoothstep(0.0, 0.20, d) * 2.8;
        }

        void main() {
          vec3 rd = normalize(vRayDir);
          if (rd.y < 0.015) discard;

          vec3 ro = cameraPosition;
          float tb = (uBase - ro.y) / rd.y;
          float tt = (uTop - ro.y) / rd.y;
          float t0 = max(0.0, min(tb, tt));
          float t1 = min(max(tb, tt), t0 + 1800.0);

          const int STEPS = 20;
          float dt = max(t1 - t0, 1.0) / float(STEPS);
          float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float t = t0 + dt * jitter;

          float T = 1.0;
          vec3 col = vec3(0.0);
          float cosTheta = dot(rd, uSunDir);
          float phase = 0.5 * (hg(cosTheta, -0.15) + hg(cosTheta, 0.52));

          for (int i = 0; i < STEPS; i++) {
            if (T < 0.04) break;
            vec3 p = ro + rd * t;
            float d = sampleDensity(p, i < 14);
            if (d > 0.003) {
              float sigma = d * 0.014;
              float od = sampleDensity(p + uSunDir * 28.0, false) * 28.0
                       + sampleDensity(p + uSunDir * 85.0, false) * 57.0;
              od *= 0.0065;

              float hn = clamp((p.y - uBase) / (uTop - uBase), 0.0, 1.0);
              float sunEnergy = exp(-od * 1.45) + 0.38 * exp(-od * 0.32);
              float powder = mix(1.0, 1.0 - exp(-d * 6.5), 0.65);
              vec3 amb = mix(uAmbBot, uAmbTop, hn) * (0.72 + 0.28 * exp(-od * 0.3));
              vec3 scatter = uSunColor * (sunEnergy * powder * phase * 1.45) + amb * 1.15;

              float ex = exp(-sigma * dt);
              col += T * scatter * (1.0 - ex);
              T *= ex;
            }
            t += dt;
          }

          // High streaky cirrus cloud veil above cumulus
          float tc = (850.0 - ro.y) / rd.y;
          vec3 pc = ro + rd * tc;
          float cirrusNoise = fbm3(vec3((pc.xz + vec2(uTime * 11.0, uTime * 4.5)) * vec2(0.0012, 0.0042), uTime * 0.01));
          float cirrusAlpha = smoothstep(0.48, 0.82, cirrusNoise) * uCirrus * smoothstep(0.02, 0.20, rd.y);
          col += T * (uSunColor * (0.26 + phase * 0.08) + uAmbTop * 0.78) * cirrusAlpha;
          T *= 1.0 - cirrusAlpha;

          float alpha = (1.0 - T) * smoothstep(0.015, 0.14, rd.y);
          vec3 finalRgb = col / max(1.0 - T, 1e-3);

          gl_FragColor = vec4(finalRgb, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
  }, []);

  useFrame((_state, delta) => {
    cloudMaterial.uniforms.uTime.value += delta;

    if (timeOfDay === 'dawn') {
      cloudMaterial.uniforms.uSunDir.value.set(0.8, 0.25, -0.55).normalize();
      cloudMaterial.uniforms.uSunColor.value.set('#ff9d76');
      cloudMaterial.uniforms.uAmbTop.value.set('#f5d5cf');
      cloudMaterial.uniforms.uAmbBot.value.set('#7f8da6');
      cloudMaterial.uniforms.uCover.value = 0.48;
      cloudMaterial.uniforms.uCirrus.value = 0.42;
    } else if (timeOfDay === 'golden_hour') {
      cloudMaterial.uniforms.uSunDir.value.set(-0.75, 0.32, -0.45).normalize();
      cloudMaterial.uniforms.uSunColor.value.set('#ffbe66');
      cloudMaterial.uniforms.uAmbTop.value.set('#ffe4d4');
      cloudMaterial.uniforms.uAmbBot.value.set('#9e7482');
      cloudMaterial.uniforms.uCover.value = 0.50;
      cloudMaterial.uniforms.uCirrus.value = 0.44;
    } else if (timeOfDay === 'sunset') {
      cloudMaterial.uniforms.uSunDir.value.set(-0.85, 0.16, -0.35).normalize();
      cloudMaterial.uniforms.uSunColor.value.set('#ff6a4a');
      cloudMaterial.uniforms.uAmbTop.value.set('#e8a3a8');
      cloudMaterial.uniforms.uAmbBot.value.set('#584066');
      cloudMaterial.uniforms.uCover.value = 0.52;
      cloudMaterial.uniforms.uCirrus.value = 0.48;
    } else if (timeOfDay === 'night') {
      cloudMaterial.uniforms.uSunDir.value.set(0.4, 0.8, 0.5).normalize();
      cloudMaterial.uniforms.uSunColor.value.set('#8db2e6');
      cloudMaterial.uniforms.uAmbTop.value.set('#1e2d4a');
      cloudMaterial.uniforms.uAmbBot.value.set('#0c1526');
      cloudMaterial.uniforms.uCover.value = 0.34;
      cloudMaterial.uniforms.uCirrus.value = 0.22;
    } else {
      // morning / noon
      cloudMaterial.uniforms.uSunDir.value.set(0.45, 0.80, -0.35).normalize();
      cloudMaterial.uniforms.uSunColor.value.set('#fff9ec');
      cloudMaterial.uniforms.uAmbTop.value.set('#ffffff');
      cloudMaterial.uniforms.uAmbBot.value.set('#93b4d4');
      cloudMaterial.uniforms.uCover.value = 0.46;
      cloudMaterial.uniforms.uCirrus.value = 0.32;
    }
  });

  return (
    <mesh
      ref={meshRef}
      material={cloudMaterial}
      frustumCulled={false}
      renderOrder={-1}
    >
      <sphereGeometry args={[1050, 40, 20]} />
    </mesh>
  );
};
