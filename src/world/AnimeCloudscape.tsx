import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/**
 * Ghibli & Shinkai Style Painterly Cloudscape:
 * 1. Towering Distant Horizon Cumulonimbus (Anvil clouds framing the mountains).
 * 2. Mid-altitude drifting billowy cumulus clouds floating across the sky.
 * 3. High-altitude wispy cirrus streaks.
 * 
 * NOTE: clouds use `fog: false` so that scene distance fog does not wash them out into the background!
 */
export const AnimeCloudscape: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const midCloudsRef = useRef<THREE.InstancedMesh>(null);
  const distantCloudsRef = useRef<THREE.Group>(null);

  const midCount = 80;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // 1. Mid-level drifting anime cloud puffs (spread overhead between y=65 and y=120)
  const midClouds = useMemo(() => {
    const list: {
      pos: [number, number, number];
      scale: [number, number, number];
      speed: number;
    }[] = [];

    let seed = 3456;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // 8 distinct cloud formations overhead
    for (let c = 0; c < 8; c++) {
      const cx = (rnd() - 0.5) * 360;
      const cz = (rnd() - 0.5) * 360;
      const cy = 60 + rnd() * 45;

      for (let p = 0; p < 10; p++) {
        const px = cx + (rnd() - 0.5) * 45;
        const py = cy + (rnd() - 0.5) * 12;
        const pz = cz + (rnd() - 0.5) * 40;
        const sx = 20 + rnd() * 26;
        const sy = 10 + rnd() * 16;
        const sz = 18 + rnd() * 24;

        list.push({
          pos: [px, py, pz],
          scale: [sx, sy, sz],
          speed: 1.2 + rnd() * 0.4,
        });
      }
    }
    return list;
  }, []);

  // 2. Custom Shader Material for INSTANCED mid-level clouds
  const instancedCloudMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
        uSunColor: { value: new THREE.Color('#fff9eb') },
        uBaseColor: { value: new THREE.Color('#ffffff') },
        uShadowColor: { value: new THREE.Color('#9bb0c6') },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;

        void main() {
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vNormal = normalize(mat3(modelMatrix * instanceMatrix) * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uBaseColor;
        uniform vec3 uShadowColor;

        varying vec3 vNormal;
        varying vec3 vViewDir;

        void main() {
          vec3 n = normalize(vNormal);
          float NdotL = dot(n, uSunDir);

          // Stylized stepped anime lighting band (Ghibli cloud shading)
          float light = smoothstep(-0.2, 0.3, NdotL);

          // Rim lighting around cloud contours
          float rim = 1.0 - max(dot(vViewDir, n), 0.0);
          float sunRim = pow(rim, 2.5) * max(dot(-uSunDir, vViewDir), 0.0);

          vec3 shaded = mix(uShadowColor, uBaseColor, light);
          shaded += uSunColor * sunRim * 0.75;

          gl_FragColor = vec4(shaded, 0.94);
        }
      `,
    });
  }, []);

  // 3. Custom Shader Material for REGULAR MESH horizon clouds
  const horizonCloudMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
        uSunColor: { value: new THREE.Color('#fff9eb') },
        uBaseColor: { value: new THREE.Color('#ffffff') },
        uShadowColor: { value: new THREE.Color('#9bb0c6') },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;

        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uBaseColor;
        uniform vec3 uShadowColor;

        varying vec3 vNormal;
        varying vec3 vViewDir;

        void main() {
          vec3 n = normalize(vNormal);
          float NdotL = dot(n, uSunDir);

          float light = smoothstep(-0.2, 0.3, NdotL);
          float rim = 1.0 - max(dot(vViewDir, n), 0.0);
          float sunRim = pow(rim, 2.5) * max(dot(-uSunDir, vViewDir), 0.0);

          vec3 shaded = mix(uShadowColor, uBaseColor, light);
          shaded += uSunColor * sunRim * 0.75;

          gl_FragColor = vec4(shaded, 0.96);
        }
      `,
    });
  }, []);

  useFrame((_state, delta) => {
    if (midCloudsRef.current) {
      midClouds.forEach((puff, idx) => {
        puff.pos[0] += delta * puff.speed;
        puff.pos[2] += delta * puff.speed * 0.4;

        if (puff.pos[0] > 260) puff.pos[0] = -260;
        if (puff.pos[2] > 260) puff.pos[2] = -260;

        dummy.position.set(puff.pos[0], puff.pos[1], puff.pos[2]);
        dummy.scale.set(puff.scale[0], puff.scale[1], puff.scale[2]);
        dummy.updateMatrix();

        midCloudsRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      midCloudsRef.current.instanceMatrix.needsUpdate = true;
    }

    if (distantCloudsRef.current) {
      distantCloudsRef.current.rotation.y += delta * 0.0002;
    }
  });

  // Time-of-day dynamic palette update
  const palette = useMemo(() => {
    if (timeOfDay === 'dawn') {
      return { base: '#ffe2d4', shadow: '#96748c', sun: '#ff9873' };
    }
    if (timeOfDay === 'golden_hour') {
      return { base: '#fff2db', shadow: '#a68285', sun: '#ffa73b' };
    }
    if (timeOfDay === 'sunset') {
      return { base: '#fed5c7', shadow: '#6a4770', sun: '#ff5c3b' };
    }
    if (timeOfDay === 'night') {
      return { base: '#1b2a40', shadow: '#0b1422', sun: '#7395c4' };
    }
    // morning / noon
    return { base: '#ffffff', shadow: '#9bb0c6', sun: '#fff5e0' };
  }, [timeOfDay]);

  instancedCloudMaterial.uniforms.uBaseColor.value.set(palette.base);
  instancedCloudMaterial.uniforms.uShadowColor.value.set(palette.shadow);
  instancedCloudMaterial.uniforms.uSunColor.value.set(palette.sun);

  horizonCloudMaterial.uniforms.uBaseColor.value.set(palette.base);
  horizonCloudMaterial.uniforms.uShadowColor.value.set(palette.shadow);
  horizonCloudMaterial.uniforms.uSunColor.value.set(palette.sun);

  return (
    <group>
      {/* 1. Mid-level billowy instanced cloud puffs floating directly overhead */}
      <instancedMesh
        ref={midCloudsRef}
        args={[undefined, undefined, midCount]}
        material={instancedCloudMaterial}
      >
        <dodecahedronGeometry args={[1, 2]} />
      </instancedMesh>

      {/* 2. Towering Distant Horizon Cumulonimbus (Anvil clouds behind the northern mountains) */}
      <group ref={distantCloudsRef} position={[20, 110, -320]}>
        {[-160, -80, 0, 90, 180].map((xOffset, idx) => (
          <group key={idx} position={[xOffset, (idx % 2) * 18, -30 + (idx % 3) * 12]}>
            <mesh position={[0, 0, 0]} material={horizonCloudMaterial}>
              <sphereGeometry args={[46 + (idx % 3) * 14, 16, 16]} />
            </mesh>
            <mesh position={[28, 12, -4]} material={horizonCloudMaterial}>
              <sphereGeometry args={[36, 16, 16]} />
            </mesh>
            <mesh position={[-25, 8, 4]} material={horizonCloudMaterial}>
              <sphereGeometry args={[38, 16, 16]} />
            </mesh>
            <mesh position={[0, 26, -2]} material={horizonCloudMaterial}>
              <sphereGeometry args={[28, 16, 16]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
