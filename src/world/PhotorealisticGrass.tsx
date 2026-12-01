import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';
import { useSanctuaryStore } from '../store/sanctuaryStore';

/**
 * Creates true 3D curved grass blade tufts with organic tapered widths,
 * natural gravitational curl, and outward normals for photorealistic lighting.
 */
function createCurvedGrassTuftGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const bladesCount = 5;
  const segments = 4;
  let vertexOffset = 0;

  for (let b = 0; b < bladesCount; b++) {
    // Distribute blades radially in an organic star-like clump
    const bladeAngle = (b / bladesCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    const cosA = Math.cos(bladeAngle);
    const sinA = Math.sin(bladeAngle);
    
    // Varying blade heights and gravitational tip curl
    const height = 0.55 + Math.random() * 0.45; // 0.55m to 1.0m
    const curl = 0.12 + Math.random() * 0.22;

    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      const y = t * height;
      // Quadratic curvature forward in the direction of the blade
      const forwardCurl = Math.pow(t, 1.8) * curl;
      // Taper width from root (3.5cm) down to sharp tip (2mm)
      const width = (1.0 - t * 0.88) * 0.038;

      const perpX = -sinA * width;
      const perpZ = cosA * width;

      const centerX = cosA * forwardCurl;
      const centerZ = sinA * forwardCurl;

      positions.push(centerX - perpX, y, centerZ - perpZ);
      positions.push(centerX + perpX, y, centerZ + perpZ);

      uvs.push(0, t);
      uvs.push(1, t);

      // Angled normals catching soft sky and sun reflections
      normals.push(-sinA * 0.85, 0.45, cosA * 0.85);
      normals.push(sinA * 0.85, 0.45, -cosA * 0.85);

      if (s < segments) {
        const v = vertexOffset + s * 2;
        indices.push(v, v + 1, v + 2);
        indices.push(v + 1, v + 3, v + 2);
      }
    }
    vertexOffset += (segments + 1) * 2;
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export const PhotorealisticGrass: React.FC = () => {
  const instancedMeshRef = useRef<THREE.InstancedMesh>(null);
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);

  const grassGeo = useMemo(() => createCurvedGrassTuftGeometry(), []);

  // Shared uniforms across shader passes
  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff2df') },
  }), []);

  // Physically-based material with custom vertex wind and subsurface scattering
  const grassMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.68,
      metalness: 0.03,
      side: THREE.DoubleSide,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uSunDirection = uniforms.uSunDirection;
      shader.uniforms.uSunColor = uniforms.uSunColor;

      // 1. Inject vertex wind shader
      shader.vertexShader = `
        uniform float uTime;
        varying vec3 vGrassWorldPos;
        varying vec2 vGrassUv;
        ${shader.vertexShader}
      `;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vGrassUv = uv;

        #ifdef USE_INSTANCING
          vec4 instPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vGrassWorldPos = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;

          // Natural layered wind waves
          float windTime = uTime * 1.5;
          float wave1 = sin(instPos.x * 0.14 + instPos.z * 0.09 + windTime);
          float wave2 = cos(instPos.x * 0.05 - instPos.z * 0.07 + windTime * 0.6) * 0.5;
          float gust = (wave1 + wave2) * 0.28;

          // Root is firmly anchored (uv.y == 0 -> 0 sway), tip sways gracefully
          float sway = pow(uv.y, 1.6) * gust;
          transformed.x += cos(0.78) * sway;
          transformed.z += sin(0.78) * sway;
        #else
          vGrassWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif
        `
      );

      // 2. Inject fragment subsurface scattering & organic root-to-tip coloring
      shader.fragmentShader = `
        varying vec3 vGrassWorldPos;
        varying vec2 vGrassUv;
        uniform vec3 uSunDirection;
        uniform vec3 uSunColor;
        ${shader.fragmentShader}
      `;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>

        // Calibrated Alpine Meadow Palette:
        // Deep moist humus olive root -> lush vegetative green -> warm sunlit blade tip
        vec3 rootColor = vec3(0.08, 0.14, 0.05);
        vec3 midColor = vec3(0.20, 0.33, 0.12);
        vec3 tipColor = vec3(0.38, 0.50, 0.18);

        // Organic micro-variation per tuft using world coordinates hash
        float tuftHash = fract(sin(dot(vGrassWorldPos.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 baseGrass = mix(rootColor, midColor, smoothstep(0.0, 0.42, vGrassUv.y));
        baseGrass = mix(baseGrass, tipColor, smoothstep(0.38, 1.0, vGrassUv.y));
        baseGrass += (tuftHash - 0.5) * vec3(0.035, 0.045, 0.015);

        // Ambient occlusion: base is shaded by surrounding soil and blade density
        float rootOcclusion = smoothstep(0.0, 0.35, vGrassUv.y) * 0.55 + 0.45;
        diffuseColor.rgb = baseGrass * rootOcclusion;

        // Subsurface Scattering (Backlight Transmission):
        // Sunlight entering thin chlorophyll cells and glowing warmly from within
        vec3 viewDirection = normalize(cameraPosition - vGrassWorldPos);
        float backlight = max(0.0, dot(-viewDirection, uSunDirection));
        float transmission = pow(backlight, 3.2) * pow(vGrassUv.y, 1.2) * 0.42;
        diffuseColor.rgb += uSunColor * transmission * vec3(0.55, 0.72, 0.22);
        `
      );
    };

    return mat;
  }, [uniforms]);

  // Distribute 30,000 curved grass tufts across natural meadows
  const tuftCount = 30000;
  const tuftMatrices = useMemo(() => {
    const dummy = new THREE.Object3D();
    const list: THREE.Matrix4[] = [];

    let seed = 384;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    for (let i = 0; i < tuftCount; i++) {
      const radius = 4 + rnd() * 155;
      const angle = rnd() * Math.PI * 2;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = getTerrainHeight(x, z);

      // Populate meadows above the river level and below steep alpine cliff lines
      if (y > WATER_LEVEL + 0.25 && y < 32) {
        dummy.position.set(x, y - 0.02, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const scale = 0.85 + rnd() * 0.65;
        dummy.scale.set(scale, scale * (0.9 + rnd() * 0.35), scale);
        dummy.updateMatrix();
        list.push(dummy.matrix.clone());
      }
    }

    return list;
  }, [tuftCount]);

  useEffect(() => {
    if (instancedMeshRef.current && tuftMatrices.length > 0) {
      tuftMatrices.forEach((mat, idx) => {
        instancedMeshRef.current!.setMatrixAt(idx, mat);
      });
      instancedMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [tuftMatrices]);

  useFrame((_state, delta) => {
    uniforms.uTime.value += delta;

    if (timeOfDay === 'dawn') {
      uniforms.uSunDirection.value.set(0.8, 0.25, -0.6).normalize();
      uniforms.uSunColor.value.set('#ff9d76');
    } else if (timeOfDay === 'golden_hour') {
      uniforms.uSunDirection.value.set(-0.75, 0.35, -0.45).normalize();
      uniforms.uSunColor.value.set('#ffa640');
    } else if (timeOfDay === 'sunset') {
      uniforms.uSunDirection.value.set(-0.85, 0.15, -0.3).normalize();
      uniforms.uSunColor.value.set('#ff5733');
    } else if (timeOfDay === 'night') {
      uniforms.uSunDirection.value.set(0.4, 0.8, 0.5).normalize();
      uniforms.uSunColor.value.set('#7d9bc9');
    } else {
      // morning / noon
      uniforms.uSunDirection.value.set(0.45, 0.82, 0.35).normalize();
      uniforms.uSunColor.value.set('#fff2de');
    }
  });

  return (
    <instancedMesh
      ref={instancedMeshRef}
      args={[grassGeo, grassMaterial, tuftMatrices.length]}
      receiveShadow
      castShadow
    />
  );
};
