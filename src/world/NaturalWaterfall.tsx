import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WATERFALL_POS, WATERFALL_BOTTOM_Y, getTerrainHeight } from '../utils/terrainMath';
import { createSoftGlowParticleTexture } from '../utils/natureTextures';

/**
 * Natural Glacial Mountain River & Waterfall:
 * The river now originates high in the alpine peaks (z: -220, y: 142m),
 * flowing rapidly through high mountain gorges, snowfields, and rocky alpine chutes
 * across the entire mountain range before cascading over the cliff into the sanctuary valley!
 */
export const NaturalWaterfall: React.FC = () => {
  const alpineRiverRef = useRef<THREE.Mesh>(null);
  const fallMeshRef = useRef<THREE.Mesh>(null);
  const poolRipplesRef = useRef<THREE.Mesh>(null);
  const mistPointsRef = useRef<THREE.Points>(null);
  const glowTexture = useMemo(() => createSoftGlowParticleTexture(), []);

  // 1. Water Material Shader Uniforms
  const waterfallUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#fff4e0') },
      uWaterColor: { value: new THREE.Color('#2e7a72') },
      uGlacialColor: { value: new THREE.Color('#4dc9be') }, // luminous high-altitude glacial turquoise
      uDeepColor: { value: new THREE.Color('#133d39') },
      uFoamColor: { value: new THREE.Color('#f0f9fc') },
    };
  }, []);

  const poolUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uWaterColor: { value: new THREE.Color('#1f5550') },
      uFoamColor: { value: new THREE.Color('#eaf6fa') },
    };
  }, []);

  // 2. Volumetric Mist Particles rising from the plunge impact
  const mistCount = 90;
  const { mistPositions, mistVelocities } = useMemo(() => {
    const pos = new Float32Array(mistCount * 3);
    const vel = new Float32Array(mistCount * 3);

    for (let i = 0; i < mistCount; i++) {
      pos[i * 3] = WATERFALL_POS.x + (Math.random() - 0.5) * 8.5;
      pos[i * 3 + 1] = WATERFALL_BOTTOM_Y + 0.3 + Math.random() * 4.5;
      pos[i * 3 + 2] = -67.0 + Math.random() * 5.0;

      vel[i * 3] = (Math.random() - 0.5) * 0.02;
      vel[i * 3 + 1] = 0.035 + Math.random() * 0.035;
      vel[i * 3 + 2] = 0.02 + Math.random() * 0.025;
    }

    return { mistPositions: pos, mistVelocities: vel };
  }, []);

  // 3. Continuous Alpine Mountain River Ribbon
  // Traces from the snow-capped peak snowfields at z = -225 (y=145m)
  // down along the carved mountain gorge to the waterfall lip at z = -69.5 (y=14m)
  const alpineRiverGeo = useMemo(() => {
    const segmentsZ = 72; // smooth longitudinal curve down the mountainside
    const segmentsX = 10;
    const width = 8.5;

    // Build custom geometry with vertices mapped onto the carved mountain slope
    const geo = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const zStart = -69.2;
    const zEnd = -225.0;

    for (let iz = 0; iz <= segmentsZ; iz++) {
      const fracZ = iz / segmentsZ;
      const z = zStart + (zEnd - zStart) * fracZ;

      // Sinuous river path through the mountains
      const centerX = -28.0 + Math.sin(z * 0.035) * 5.0 + Math.cos(z * 0.015) * 3.0;
      // Tangent direction for perpendicular bank offset
      const nextZ = z - 1.0;
      const nextX = -28.0 + Math.sin(nextZ * 0.035) * 5.0 + Math.cos(nextZ * 0.015) * 3.0;
      const dx = nextX - centerX;
      const dz = nextZ - z;
      const len = Math.hypot(dx, dz);
      const nx = -dz / len;
      const nz = dx / len;

      for (let ix = 0; ix <= segmentsX; ix++) {
        const fracX = ix / segmentsX; // 0 to 1
        const offset = (fracX - 0.5) * width;

        const vx = centerX + nx * offset;
        const vz = z + nz * offset;

        // Sample terrain height in the carved canyon bed, water sits ~0.4m above the bed
        const bedHeight = getTerrainHeight(vx, vz);
        const vy = bedHeight + 0.38;

        vertices.push(vx, vy, vz);
        uvs.push(fracX, fracZ * 12.0); // repeat UVs along river length
      }
    }

    // Indices for grid quads
    for (let iz = 0; iz < segmentsZ; iz++) {
      for (let ix = 0; ix < segmentsX; ix++) {
        const a = iz * (segmentsX + 1) + ix;
        const b = a + 1;
        const c = a + (segmentsX + 1);
        const d = c + 1;
        indices.push(a, b, c);
        indices.push(b, d, c);
      }
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    return geo;
  }, []);

  // 4. Waterfall Cascading Curtain (curves out naturally from cliff rim at z=-69.2 down to plunge pool)
  const fallCurtainGeo = useMemo(() => {
    const width = 8.6;
    const height = 13.8;
    const segmentsX = 16;
    const segmentsY = 28;
    const geo = new THREE.PlaneGeometry(width, height, segmentsX, segmentsY);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = (pos.getY(i) + height / 2) / height;
      const arcZ = Math.pow(1.0 - v, 1.4) * 3.2;
      const widen = 1.0 + Math.pow(1.0 - v, 1.2) * 0.35;

      pos.setX(i, pos.getX(i) * widen);
      pos.setZ(i, pos.getZ(i) + arcZ);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  useFrame((_state, delta) => {
    waterfallUniforms.uTime.value += delta;
    poolUniforms.uTime.value += delta;

    if (mistPointsRef.current) {
      const pos = mistPointsRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < mistCount; i++) {
        const idx = i * 3;
        pos[idx] += mistVelocities[idx];
        pos[idx + 1] += mistVelocities[idx + 1];
        pos[idx + 2] += mistVelocities[idx + 2];

        if (pos[idx + 1] > WATERFALL_BOTTOM_Y + 7.8) {
          pos[idx + 1] = WATERFALL_BOTTOM_Y + 0.2;
          pos[idx] = WATERFALL_POS.x + (Math.random() - 0.5) * 8.0;
          pos[idx + 2] = -67.0 + Math.random() * 4.0;
        }
      }
      mistPointsRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* ======================================================== */}
      {/* 1. HIGH ALPINE GLACIAL RIVER RUSHING DOWN FROM PEAKS     */}
      {/* ======================================================== */}
      {/* Flows all the way from high alpine peaks (z: -225, y: 145m) down to cliff lip (z: -69.2) */}
      <mesh ref={alpineRiverRef} geometry={alpineRiverGeo}>
        <shaderMaterial
          vertexShader={`
            varying vec2 vUv;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec3 uWaterColor;
            uniform vec3 uGlacialColor;
            uniform vec3 uDeepColor;
            uniform vec3 uFoamColor;
            varying vec2 vUv;
            varying vec3 vWorldPos;

            void main() {
              // High velocity downhill mountain torrent flow
              float flow = vUv.y * 3.5 - uTime * 4.2;
              float rapids = sin(vUv.x * 14.0 + flow * 2.0) * 0.5 + cos(flow * 3.0) * 0.5;

              // White-water rapids foam
              float foam = smoothstep(0.35, 0.78, rapids);

              // Glacial turquoise color tone in high snow peaks (height > 40m)
              float alpineHeight = smoothstep(20.0, 110.0, vWorldPos.y);
              vec3 waterTone = mix(uWaterColor, uGlacialColor, alpineHeight * 0.75);
              vec3 litWater = mix(waterTone, uFoamColor, foam * 0.85);
              litWater = mix(uDeepColor, litWater, 0.65);

              gl_FragColor = vec4(litWater, 0.90);
            }
          `}
          uniforms={waterfallUniforms}
          transparent
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* ======================================================== */}
      {/* 2. CASCADING WATERFALL CURTAIN (Pouring over cliff lip)   */}
      {/* ======================================================== */}
      <mesh
        ref={fallMeshRef}
        geometry={fallCurtainGeo}
        position={[WATERFALL_POS.x, 7.8, -69.2]}
      >
        <shaderMaterial
          vertexShader={`
            varying vec2 vUv;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec3 uWaterColor;
            uniform vec3 uDeepColor;
            uniform vec3 uFoamColor;
            varying vec2 vUv;

            void main() {
              float flow = vUv.y * 6.5 + uTime * 5.6;
              float streaks = sin(vUv.x * 18.0 + sin(flow * 3.5));
              float rapids = cos(flow * 14.0 + streaks * 2.0);
              
              float foam = smoothstep(0.2, 0.68, rapids * 0.6 + streaks * 0.4);

              // Heavy impact foam at the bottom
              float impactFoam = smoothstep(0.35, 0.0, vUv.y);
              foam = clamp(foam + impactFoam * 0.75, 0.0, 1.0);

              vec3 water = mix(uWaterColor, uFoamColor, foam * 0.92);
              water = mix(uDeepColor, water, vUv.y * 0.35 + 0.65);

              float alpha = 0.86 + foam * 0.14;
              gl_FragColor = vec4(water, alpha);
            }
          `}
          uniforms={waterfallUniforms}
          transparent
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* ======================================================== */}
      {/* 3. PLUNGE POOL RADIAL IMPACT FOAM & RIPPLES             */}
      {/* ======================================================== */}
      <mesh
        ref={poolRipplesRef}
        position={[WATERFALL_POS.x, WATERFALL_BOTTOM_Y + 0.08, -66.5]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.2, 8.5, 36, 8]} />
        <shaderMaterial
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec3 uWaterColor;
            uniform vec3 uFoamColor;
            varying vec2 vUv;

            void main() {
              vec2 p = vUv - vec2(0.5);
              float r = length(p) * 2.0;
              float angle = atan(p.y, p.x);

              float ripples = sin(r * 24.0 - uTime * 6.5 + sin(angle * 6.0));
              float churn = smoothstep(0.2, 0.8, ripples);

              float centerFade = 1.0 - smoothstep(0.05, 0.95, r);
              float foamIntensity = churn * centerFade + pow(1.0 - smoothstep(0.0, 0.45, r), 1.5) * 0.8;

              vec3 col = mix(uWaterColor, uFoamColor, foamIntensity);
              gl_FragColor = vec4(col, foamIntensity * 0.85);
            }
          `}
          uniforms={poolUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* ======================================================== */}
      {/* 4. NATURAL VOLUMETRIC MIST & DROPLET SPRAY              */}
      {/* ======================================================== */}
      <points ref={mistPointsRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[mistPositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.85}
          map={glowTexture}
          color="#dbeaf2"
          transparent
          opacity={0.38}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* ======================================================== */}
      {/* 5. ALPINE RIVERBANK BOULDERS & GORGE CLIFF CRAGS        */}
      {/* ======================================================== */}
      {/* Weathered granite boulders along the mountain riverbank chutes */}
      {[-72, -82, -94, -110, -130, -155, -185].map((zPos, pIdx) => {
        const cX = -28.0 + Math.sin(zPos * 0.035) * 5.0 + Math.cos(zPos * 0.015) * 3.0;
        const bY = getTerrainHeight(cX - 4.5, zPos);
        const bYRight = getTerrainHeight(cX + 4.5, zPos);
        return (
          <group key={pIdx}>
            <mesh
              position={[cX - 4.5, bY + 0.4, zPos]}
              rotation={[Math.sin(pIdx) * 0.6, pIdx * 0.8, Math.cos(pIdx) * 0.5]}
              castShadow
              receiveShadow
            >
              <dodecahedronGeometry args={[2.0 + (pIdx % 3) * 0.6, 1]} />
              <meshStandardMaterial color="#3d4340" roughness={0.92} />
            </mesh>
            <mesh
              position={[cX + 4.5, bYRight + 0.4, zPos]}
              rotation={[Math.cos(pIdx) * 0.6, pIdx * 0.7, Math.sin(pIdx) * 0.5]}
              castShadow
              receiveShadow
            >
              <dodecahedronGeometry args={[1.9 + ((pIdx + 1) % 3) * 0.5, 1]} />
              <meshStandardMaterial color="#3d4340" roughness={0.92} />
            </mesh>
          </group>
        );
      })}

      {/* River stones scattered around the plunge pool */}
      {Array.from({ length: 8 }).map((_, i) => {
        const angle = (i / 8) * Math.PI * 2;
        const r = 5.2 + (i % 3) * 0.8;
        return (
          <mesh
            key={i}
            position={[
              WATERFALL_POS.x + Math.cos(angle) * r,
              WATERFALL_BOTTOM_Y + 0.25,
              -66.5 + Math.sin(angle) * (r * 0.7)
            ]}
            rotation={[Math.random(), Math.random(), Math.random()]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[0.85 + (i % 2) * 0.45, 0]} />
            <meshStandardMaterial color="#424744" roughness={0.9} />
          </mesh>
        );
      })}
    </group>
  );
};
