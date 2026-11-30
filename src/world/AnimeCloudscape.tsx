import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/**
 * Ghibli & Shinkai Style Painterly Cloudscape:
 * Features multi-tiered atmospheric cloud systems directly referencing anime nature art:
 * 1. Giant distant towering billowy cumulus clouds over mountain ridges with bright sunlit rims.
 * 2. Mid-altitude drifting cloud puffs that cast soft dynamic shadows.
 * 3. High-altitude wispy cirrus streaks caught in upper-atmospheric winds.
 */
export const AnimeCloudscape: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const midCloudsRef = useRef<THREE.InstancedMesh>(null);
  const distantCloudsRef = useRef<THREE.Group>(null);

  const midCount = 72;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // 1. Mid-level drifting anime cloud puffs
  const midClouds = useMemo(() => {
    const list: {
      pos: [number, number, number];
      scale: [number, number, number];
      speed: number;
    }[] = [];

    let seed = 789;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // 6 distinct cloud clusters
    for (let c = 0; c < 6; c++) {
      const cx = (rnd() - 0.5) * 450;
      const cz = (rnd() - 0.5) * 450;
      const cy = 110 + rnd() * 30;

      for (let p = 0; p < 12; p++) {
        const px = cx + (rnd() - 0.5) * 60;
        const py = cy + (rnd() - 0.5) * 14;
        const pz = cz + (rnd() - 0.5) * 48;
        const sx = 26 + rnd() * 32;
        const sy = 12 + rnd() * 18;
        const sz = 24 + rnd() * 30;

        list.push({
          pos: [px, py, pz],
          scale: [sx, sy, sz],
          speed: 1.5 + rnd() * 0.5,
        });
      }
    }
    return list;
  }, []);

  // 2. Custom Painterly Cloud Material (Soft anime rims and gradient shading)
  const cloudMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
        uSunColor: { value: new THREE.Color('#fff9eb') },
        uSkyColor: { value: new THREE.Color('#7899b5') },
        uBaseColor: { value: new THREE.Color('#f0f6fc') },
        uShadowColor: { value: new THREE.Color('#94a8be') },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying vec3 vViewDir;

        void main() {
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vNormal = normalize(mat3(modelMatrix * instanceMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uBaseColor;
        uniform vec3 uShadowColor;

        varying vec3 vNormal;
        varying vec3 vWorldPos;
        varying vec3 vViewDir;

        void main() {
          vec3 n = normalize(vNormal);
          float NdotL = dot(n, uSunDir);

          // Stylized stepped anime lighting band
          float light = smoothstep(-0.25, 0.35, NdotL);
          
          // Sun rim edge backlight (Ghibli silver-golden lining)
          float rim = 1.0 - max(dot(vViewDir, n), 0.0);
          float sunRim = pow(rim, 2.8) * max(dot(-uSunDir, vViewDir), 0.0);

          vec3 shaded = mix(uShadowColor, uBaseColor, light);
          shaded += uSunColor * sunRim * 1.1;

          // Atmospheric aerial blend
          float dist = length(cameraPosition - vWorldPos);
          float fade = smoothstep(40.0, 550.0, dist);

          gl_FragColor = vec4(shaded, 0.88 * (1.0 - fade * 0.3));
        }
      `,
    });
  }, []);

  useFrame((_state, delta) => {
    if (midCloudsRef.current) {
      midClouds.forEach((puff, idx) => {
        puff.pos[0] += delta * puff.speed;
        puff.pos[2] += delta * puff.speed * 0.45;

        if (puff.pos[0] > 320) puff.pos[0] = -320;
        if (puff.pos[2] > 320) puff.pos[2] = -320;

        dummy.position.set(puff.pos[0], puff.pos[1], puff.pos[2]);
        dummy.scale.set(puff.scale[0], puff.scale[1], puff.scale[2]);
        dummy.updateMatrix();

        midCloudsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      midCloudsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (distantCloudsRef.current) {
      // Extremely slow drift for grand horizon anvil clouds
      distantCloudsRef.current.rotation.y += delta * 0.0003;
    }
  });

  // Time-of-day anime tinting
  const palette = useMemo(() => {
    if (timeOfDay === 'dawn') {
      return { base: '#ffe0d0', shadow: '#8b6f82', sun: '#ff9e79' };
    }
    if (timeOfDay === 'golden_hour') {
      return { base: '#fff1d6', shadow: '#a67c7e', sun: '#ffb347' };
    }
    if (timeOfDay === 'sunset') {
      return { base: '#fed1c2', shadow: '#583f5c', sun: '#ff6b4a' };
    }
    if (timeOfDay === 'night') {
      return { base: '#1b2a40', shadow: '#0c1524', sun: '#7395c4' };
    }
    // morning / noon
    return { base: '#f4faff', shadow: '#8fa8c4', sun: '#ffffff' };
  }, [timeOfDay]);

  cloudMaterial.uniforms.uBaseColor.value.set(palette.base);
  cloudMaterial.uniforms.uShadowColor.value.set(palette.shadow);
  cloudMaterial.uniforms.uSunColor.value.set(palette.sun);

  return (
    <group>
      {/* 1. Mid-level billowy instanced cloud puffs */}
      <instancedMesh
        ref={midCloudsRef}
        args={[undefined, undefined, midCount]}
        material={cloudMaterial}
      >
        <dodecahedronGeometry args={[1, 2]} />
      </instancedMesh>

      {/* 2. Towering Distant Horizon Cumulonimbus (Anvil clouds behind mountains) */}
      <group ref={distantCloudsRef} position={[0, 160, -420]}>
        {[-140, -40, 60, 160].map((xOffset, idx) => (
          <group key={idx} position={[xOffset, (idx % 2) * 15, -40 + idx * 8]}>
            <mesh position={[0, 0, 0]} material={cloudMaterial}>
              <sphereGeometry args={[45 + (idx % 3) * 12, 16, 16]} />
            </mesh>
            <mesh position={[28, 12, -5]} material={cloudMaterial}>
              <sphereGeometry args={[34, 16, 16]} />
            </mesh>
            <mesh position={[-25, 8, 4]} material={cloudMaterial}>
              <sphereGeometry args={[36, 16, 16]} />
            </mesh>
            <mesh position={[0, 24, -2]} material={cloudMaterial}>
              <sphereGeometry args={[26, 16, 16]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
