import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../utils/terrainMath';
import { getRegionAt, isInSanctuaryClearing, WORLD_REGIONS } from './regions/regionRegistry';
import { useSanctuaryStore, resolveLowQuality } from '../store/sanctuaryStore';

/**
 * Generates delicate, ankle-soft manicured sanctuary meadow turf tufts (14cm-22cm tall)
 * with slender curved micro-blades for a calm, inviting romantic valley carpet.
 */
function createSoftMeadowTurfGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const bladesCount = 5;
  const segments = 2;
  let vertexOffset = 0;

  for (let b = 0; b < bladesCount; b++) {
    const bladeAngle = (b / bladesCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
    const cosA = Math.cos(bladeAngle);
    const sinA = Math.sin(bladeAngle);
    const radialOffset = 0.03 + Math.random() * 0.07;

    // Soft velvety turf height: 0.14m to 0.22m (no tall overgrown spikes!)
    const height = 0.14 + Math.random() * 0.08;
    const curl = 0.04 + Math.random() * 0.06;

    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      const y = t * height;
      const forwardCurl = Math.pow(t, 1.7) * curl;
      // Fine tapered micro-blade width (1.5cm at root down to 2mm tip)
      const width = (1.0 - t * 0.85) * 0.015;

      const perpX = -sinA * width;
      const perpZ = cosA * width;

      const centerX = cosA * (radialOffset + forwardCurl);
      const centerZ = sinA * (radialOffset + forwardCurl);

      positions.push(centerX - perpX, y, centerZ - perpZ);
      positions.push(centerX + perpX, y, centerZ + perpZ);

      uvs.push(0, t);
      uvs.push(1, t);

      normals.push(-sinA * 0.55, 0.8, cosA * 0.55);
      normals.push(sinA * 0.55, 0.8, -cosA * 0.55);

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
  const qualityPreset = useSanctuaryStore((state) => state.qualityPreset);
  const isLowQuality = resolveLowQuality(qualityPreset);

  const grassGeo = useMemo(() => createSoftMeadowTurfGeometry(), []);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(-0.7, 0.42, 0.35).normalize() },
    uSunColor: { value: new THREE.Color('#ffbe6b') },
  }), []);

  const grassMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uSunDirection = uniforms.uSunDirection;
      shader.uniforms.uSunColor = uniforms.uSunColor;

      shader.vertexShader = `
        uniform float uTime;
        varying vec3 vGrassWorldPos;
        varying vec2 vGrassUv;
        ${shader.vertexShader}
      `.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vGrassUv = uv;

        #ifdef USE_INSTANCING
          vec4 instPos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vGrassWorldPos = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;

          // Gentle serene breeze ripple across soft sanctuary lawn
          float windTime = uTime * 1.25;
          float wave1 = sin(instPos.x * 0.16 + instPos.z * 0.11 + windTime);
          float wave2 = cos(instPos.x * 0.07 - instPos.z * 0.09 + windTime * 0.6) * 0.45;
          float gust = (wave1 + wave2) * 0.07;

          float sway = pow(uv.y, 1.5) * gust;
          transformed.x += cos(0.78) * sway;
          transformed.z += sin(0.78) * sway;
        #else
          vGrassWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif
        `
      );

      shader.fragmentShader = `
        varying vec3 vGrassWorldPos;
        varying vec2 vGrassUv;
        uniform vec3 uSunDirection;
        uniform vec3 uSunColor;
        ${shader.fragmentShader}
      `.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>

        // Warm, soft sunlit alpine sanctuary lawn palette
        vec3 rootColor = vec3(0.14, 0.25, 0.09);
        vec3 midColor  = vec3(0.28, 0.46, 0.17);
        vec3 tipColor  = vec3(0.46, 0.62, 0.25);

        float tuftHash = fract(sin(dot(vGrassWorldPos.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 baseGrass = mix(rootColor, midColor, smoothstep(0.0, 0.45, vGrassUv.y));
        baseGrass = mix(baseGrass, tipColor, smoothstep(0.40, 1.0, vGrassUv.y));
        baseGrass += (tuftHash - 0.5) * vec3(0.04, 0.05, 0.02);

        float rootOcclusion = smoothstep(0.0, 0.32, vGrassUv.y) * 0.42 + 0.58;
        diffuseColor.rgb = baseGrass * rootOcclusion;

        // Warm backlit chlorophyll glow
        vec3 viewDirection = normalize(cameraPosition - vGrassWorldPos);
        float backlight = max(0.0, dot(-viewDirection, uSunDirection));
        float transmission = pow(backlight, 3.0) * pow(vGrassUv.y, 1.2) * 0.38;
        diffuseColor.rgb += uSunColor * transmission * vec3(0.58, 0.75, 0.26);
        `
      );
    };

    return mat;
  }, [uniforms]);

  // Distribute soft velvet turf across all active regions, respecting sanctuary clearings
  const tuftCount = 18000;
  const tuftMatrices = useMemo(() => {
    const dummy = new THREE.Object3D();
    const list: THREE.Matrix4[] = [];

    let seed = 384;
    const rnd = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    for (let i = 0; i < tuftCount; i++) {
      const region = WORLD_REGIONS[i % WORLD_REGIONS.length];
      if (region.grassProfile === 'excluded') continue;

      const maxR = region.floorRadius + region.blendRadius * 0.65;
      const radius = Math.sqrt(rnd()) * maxR;
      const angle = rnd() * Math.PI * 2;
      const x = region.center[0] + Math.cos(angle) * radius;
      const z = region.center[1] + Math.sin(angle) * radius;

      if (isInSanctuaryClearing(x, z)) continue;

      const y = getTerrainHeight(x, z);
      if (y > WATER_LEVEL + 0.28 && y < 22) {
        const activeRegion = getRegionAt(x, z);
        const heightMult = activeRegion.grassProfile === 'manicured' ? 0.92 : 1.15;

        dummy.position.set(x, y - 0.015, z);
        dummy.rotation.y = rnd() * Math.PI * 2;
        const scaleXZ = 0.85 + rnd() * 0.45;
        const scaleY = (0.8 + rnd() * 0.38) * heightMult;
        dummy.scale.set(scaleXZ, scaleY, scaleXZ);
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
      instancedMeshRef.current.count = isLowQuality
        ? Math.min(7500, tuftMatrices.length)
        : tuftMatrices.length;
    }
  }, [tuftMatrices, isLowQuality]);

  useFrame((_state, delta) => {
    uniforms.uTime.value += delta;

    if (timeOfDay === 'dawn') {
      uniforms.uSunDirection.value.set(0.75, 0.30, 0.42).normalize();
      uniforms.uSunColor.value.set('#ffb08a');
    } else if (timeOfDay === 'golden_hour') {
      uniforms.uSunDirection.value.set(-0.72, 0.38, 0.45).normalize();
      uniforms.uSunColor.value.set('#ffbe6b');
    } else if (timeOfDay === 'sunset') {
      uniforms.uSunDirection.value.set(-0.82, 0.22, 0.36).normalize();
      uniforms.uSunColor.value.set('#ff7b5c');
    } else if (timeOfDay === 'night') {
      uniforms.uSunDirection.value.set(0.4, 0.8, 0.5).normalize();
      uniforms.uSunColor.value.set('#8aaae0');
    } else {
      uniforms.uSunDirection.value.set(0.45, 0.82, 0.45).normalize();
      uniforms.uSunColor.value.set('#fff5df');
    }
  });

  useEffect(() => {
    return () => {
      grassGeo.dispose();
      grassMaterial.dispose();
    };
  }, [grassGeo, grassMaterial]);

  return (
    <instancedMesh
      ref={instancedMeshRef}
      args={[grassGeo, grassMaterial, tuftMatrices.length]}
    />
  );
};
