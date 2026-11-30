import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WATERFALL_POS, WATERFALL_BOTTOM_Y, WATER_LEVEL, getTerrainHeight } from '../utils/terrainMath';
import { createSoftGlowParticleTexture } from '../utils/natureTextures';

/**
 * Natural Glacial Mountain River & Waterfall:
 * - Fluid velocity dynamics: smooth organic water streams, avoiding linear stripes
 * - Translucent water volume with Beer-Lambert absorption
 * - Realistic white-water rapids foam with Voronoi cellular aeration
 * - Sunlight specular glitter highlights along the fast-moving water surfaces
 * - Soft volumetric mist spray and radial ripples at the plunge basin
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
      uGlacialColor: { value: new THREE.Color('#4dc9be') },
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

  // 2. Volumetric Mist Particles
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
  const alpineRiverGeo = useMemo(() => {
    const segmentsZ = 72;
    const segmentsX = 10;
    const width = 8.5;

    const geo = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const zStart = -69.2;
    const zEnd = -225.0;

    for (let iz = 0; iz <= segmentsZ; iz++) {
      const fracZ = iz / segmentsZ;
      const z = zStart + (zEnd - zStart) * fracZ;

      const centerX = -28.0 + Math.sin(z * 0.035) * 5.0 + Math.cos(z * 0.015) * 3.0;
      const nextZ = z - 1.0;
      const nextX = -28.0 + Math.sin(nextZ * 0.035) * 5.0 + Math.cos(nextZ * 0.015) * 3.0;
      const dx = nextX - centerX;
      const dz = nextZ - z;
      const len = Math.hypot(dx, dz);
      const nx = -dz / len;
      const nz = dx / len;

      for (let ix = 0; ix <= segmentsX; ix++) {
        const fracX = ix / segmentsX;
        const offset = (fracX - 0.5) * width;

        const vx = centerX + nx * offset;
        const vz = z + nz * offset;

        const bedHeight = getTerrainHeight(vx, vz);
        const vy = bedHeight + 0.38;

        vertices.push(vx, vy, vz);
        // fracZ = 0 is cliff edge (-69.2m), fracZ = 1 is peak source (-225m)
        // Downstream progress: 0.0 at mountain peak source, 14.0 at cliff edge lip
        const downstreamProgress = (1.0 - fracZ) * 14.0;
        uvs.push(fracX, downstreamProgress);
      }
    }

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

  // 4. Waterfall Cascading Curtain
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
      const lipCurve = Math.pow(Math.max(0, (v - 0.82) / 0.18), 2.0) * -0.35;

      pos.setX(i, pos.getX(i) * widen);
      pos.setZ(i, pos.getZ(i) + arcZ + lipCurve);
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
      <mesh ref={alpineRiverRef} geometry={alpineRiverGeo}>
        <shaderMaterial
          vertexShader={`
            varying vec2 vUv;
            varying vec3 vWorldPos;
            varying vec3 vNormal;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec3 uSunDirection;
            uniform vec3 uSunColor;
            uniform vec3 uWaterColor;
            uniform vec3 uGlacialColor;
            uniform vec3 uDeepColor;
            uniform vec3 uFoamColor;

            varying vec2 vUv;
            varying vec3 vWorldPos;
            varying vec3 vNormal;

            float hash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }
            float noise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                         mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
            }

            void main() {
              vec3 viewDir = normalize(cameraPosition - vWorldPos);
              vec3 norm = normalize(vNormal);

              // Downhill mountain torrent flow:
              // vUv.y ranges from 0.0 at mountain peak source to 14.0 at cliff edge.
              // Subtracting uTime causes features to move towards higher vUv.y (downhill towards cliff edge)
              float t = uTime * 3.6;
              vec2 flowCoord = vec2(vUv.x * 2.8, vUv.y - t);
              float n1 = noise(flowCoord * 4.2);
              float n2 = noise(flowCoord * 8.4 + vec2(n1 * 1.3, 0.0));
              float rapids = n1 * 0.6 + n2 * 0.4;

              // White-water foam in rocky chutes
              float foam = smoothstep(0.46, 0.76, rapids);

              // Glacial turquoise gradient in high snow peaks
              float alpineHeight = smoothstep(20.0, 115.0, vWorldPos.y);
              vec3 waterTone = mix(uWaterColor, uGlacialColor, alpineHeight * 0.7);

              vec3 litWater = mix(waterTone, uFoamColor, foam * 0.85);
              litWater = mix(uDeepColor, litWater, 0.7);

              // Sunlight specular glint on rushing water
              vec3 halfVec = normalize(uSunDirection + viewDir);
              float spec = pow(max(dot(norm, halfVec), 0.0), 120.0) * 2.8;
              litWater += uSunColor * spec;

              gl_FragColor = vec4(litWater, 0.88);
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
            varying vec3 vNormal;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormal = normalize(normalMatrix * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec3 uSunDirection;
            uniform vec3 uSunColor;
            uniform vec3 uWaterColor;
            uniform vec3 uDeepColor;
            uniform vec3 uFoamColor;

            varying vec2 vUv;
            varying vec3 vWorldPos;
            varying vec3 vNormal;

            float hash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
            }
            float noise(vec2 p) {
              vec2 i = floor(p);
              vec2 f = fract(p);
              f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                         mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
            }

            void main() {
              vec3 viewDir = normalize(cameraPosition - vWorldPos);
              vec3 norm = normalize(vNormal);

              // Downward gravity-accelerated waterfall plunge:
              // In PlaneGeometry, vUv.y = 1.0 is the top cliff lip and vUv.y = 0.0 is the plunge pool.
              // Flow progress along the fall from top (0.0) to bottom (1.0):
              float flowProgress = 1.0 - vUv.y;

              // Water plunges downward with gravity acceleration:
              // As uTime increases, evaluating at (flowProgress - speed * uTime) moves the pattern
              // down the cascade (from high vUv.y to low vUv.y) in the physical direction of gravity!
              float speed = 6.2;
              float flowY = flowProgress * 4.2 + pow(flowProgress, 1.35) * 1.8 - uTime * speed;

              // Vertical fluid strands stretched in the direction of gravity
              vec2 uvF = vec2(vUv.x * 4.0, flowY);
              vec2 uvFast = vec2(vUv.x * 8.5, flowY * 1.35);

              float n1 = noise(uvF * 2.6);
              float n2 = noise(uvF * 6.2 + vec2(n1 * 1.1, 0.0));
              float n3 = noise(uvFast * 3.2);
              float rapids = n1 * 0.52 + n2 * 0.32 + n3 * 0.16;

              float foam = smoothstep(0.36, 0.74, rapids);
              // Bottom plunge accumulates dense white aerated foam
              float impactFoam = smoothstep(0.32, 0.0, vUv.y);
              foam = clamp(foam + impactFoam * 0.85, 0.0, 1.0);

              vec3 water = mix(uWaterColor, uFoamColor, foam * 0.92);
              water = mix(uDeepColor, water, vUv.y * 0.35 + 0.65);

              // Shimmering vertical water highlights & sunlight glints
              vec3 halfVec = normalize(uSunDirection + viewDir);
              float spec = pow(max(dot(norm, halfVec), 0.0), 90.0) * 3.4;
              water += uSunColor * spec * (1.0 - foam * 0.45);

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
        position={[WATERFALL_POS.x, WATER_LEVEL + 0.02, -66.5]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[11.8, 64]} />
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
              vec2 p = (vUv - vec2(0.5)) * 2.0;
              float r = length(p);
              float angle = atan(p.y, p.x);

              // Radial expanding shock ripples from impact point
              float ripples = sin(r * 28.0 - uTime * 6.5 + sin(angle * 6.0) * 0.4);
              float churn = smoothstep(0.2, 0.8, ripples);

              // Heavy white water boiling aeration at the waterfall impact center
              float impactCenter = 1.0 - smoothstep(0.0, 0.45, r);
              float impactChurn = pow(impactCenter, 1.2) * 0.95;

              // Outer pool expanding waves
              float outerFade = 1.0 - smoothstep(0.65, 0.98, r);
              float foamIntensity = (churn * 0.45 + impactChurn) * outerFade;

              vec3 col = mix(uWaterColor, uFoamColor, clamp(foamIntensity * 1.2, 0.0, 1.0));
              float alpha = clamp(foamIntensity * 0.92, 0.0, 0.95);
              gl_FragColor = vec4(col, alpha);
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

      {/* River stones and granite boulders framing the plunge pool basin */}
      {Array.from({ length: 14 }).map((_, i) => {
        const angle = (i / 14) * Math.PI * 2;
        const r = 9.2 + ((i * 7) % 5) * 0.55;
        const bx = WATERFALL_POS.x + Math.cos(angle) * r;
        const bz = -66.5 + Math.sin(angle) * (r * 0.9);
        const by = getTerrainHeight(bx, bz);
        const scale = 1.4 + (i % 3) * 0.5;
        return (
          <mesh
            key={i}
            position={[bx, by + scale * 0.35, bz]}
            rotation={[Math.sin(i * 1.7), i * 0.85, Math.cos(i * 2.3)]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[scale, 1]} />
            <meshStandardMaterial color={i % 2 === 0 ? "#3d423f" : "#4a4e49"} roughness={0.92} />
          </mesh>
        );
      })}
    </group>
  );
};
