import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WATERFALL_POS, WATERFALL_BOTTOM_Y } from '../utils/terrainMath';
import { createSoftGlowParticleTexture } from '../utils/natureTextures';

/**
 * Natural Multi-Tiered Mountain Waterfall & Cascade:
 * Replaces the single flat quad with:
 * 1. Multi-tiered natural stone ledges, mossy granite boulders, and natural rock overhangs.
 * 2. Curved parabolic water curtain falling in multiple layered cascading sheets (upper fall, mid-ledge splash, lower plunge).
 * 3. Animated white-water rapids, turbulent foam, and circular radial ripple impact on the plunge pool.
 * 4. Realistic volumetric mist spray rising softly from the impact zone with additive particle glow.
 */
export const NaturalWaterfall: React.FC = () => {
  const upperFallRef = useRef<THREE.Mesh>(null);
  const lowerFallRef = useRef<THREE.Mesh>(null);
  const poolRipplesRef = useRef<THREE.Mesh>(null);
  const mistPointsRef = useRef<THREE.Points>(null);
  const glowTexture = useMemo(() => createSoftGlowParticleTexture(), []);

  // 1. Water Fall Shader Uniforms
  const waterfallUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#fff4e0') },
      uWaterColor: { value: new THREE.Color('#2a6b65') },
      uDeepColor: { value: new THREE.Color('#143d3a') },
      uFoamColor: { value: new THREE.Color('#f0f9fc') },
    };
  }, []);

  // 2. Plunge Pool Impact Uniforms
  const poolUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uWaterColor: { value: new THREE.Color('#1f5550') },
      uFoamColor: { value: new THREE.Color('#eaf6fa') },
    };
  }, []);

  // 3. Volumetric Mist Particles rising from the plunge impact
  const mistCount = 90;
  const { mistPositions, mistVelocities } = useMemo(() => {
    const pos = new Float32Array(mistCount * 3);
    const vel = new Float32Array(mistCount * 3);

    for (let i = 0; i < mistCount; i++) {
      pos[i * 3] = WATERFALL_POS.x + (Math.random() - 0.5) * 8.5;
      pos[i * 3 + 1] = WATERFALL_BOTTOM_Y + 0.3 + Math.random() * 4.5;
      pos[i * 3 + 2] = WATERFALL_POS.z + 1.5 + Math.random() * 6.5;

      vel[i * 3] = (Math.random() - 0.5) * 0.02;
      vel[i * 3 + 1] = 0.035 + Math.random() * 0.035;
      vel[i * 3 + 2] = 0.02 + Math.random() * 0.025;
    }

    return { mistPositions: pos, mistVelocities: vel };
  }, []);

  // 4. Natural Curved Geometries for Upper and Lower Cascades
  const upperGeo = useMemo(() => {
    // Falls from y=16.5 to mid ledge y=9.0, slightly curving outward
    const width = 8.5;
    const height = 7.8;
    const geo = new THREE.PlaneGeometry(width, height, 16, 20);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = (pos.getY(i) + height / 2) / height; // 0 to 1
      // Natural outward gravity arc curve: z displacement
      const arcZ = Math.sin(v * Math.PI) * 1.2 + (1.0 - v) * 0.8;
      pos.setZ(i, pos.getZ(i) + arcZ);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const lowerGeo = useMemo(() => {
    // Falls from mid ledge y=9.0 down to plunge pool y=1.2
    const width = 10.2;
    const height = 8.2;
    const geo = new THREE.PlaneGeometry(width, height, 18, 24);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = (pos.getY(i) + height / 2) / height;
      const arcZ = Math.sin(v * Math.PI) * 1.5 + (1.0 - v) * 1.4;
      // Slight widening at the bottom
      const widen = 1.0 + (1.0 - v) * 0.25;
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

        // Reset particle once it floats high enough
        if (pos[idx + 1] > WATERFALL_BOTTOM_Y + 7.8) {
          pos[idx + 1] = WATERFALL_BOTTOM_Y + 0.2;
          pos[idx] = WATERFALL_POS.x + (Math.random() - 0.5) * 8.0;
          pos[idx + 2] = WATERFALL_POS.z + 1.2 + Math.random() * 4.0;
        }
      }
      mistPointsRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* ======================================================== */}
      {/* 1. UPPER CASCADING WATER SHEET (Top gorge to mid shelf)  */}
      {/* ======================================================== */}
      <mesh
        ref={upperFallRef}
        geometry={upperGeo}
        position={[WATERFALL_POS.x, 12.8, WATERFALL_POS.z - 0.6]}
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
              // High-speed downward turbulent flow
              float flow = vUv.y * 5.0 + uTime * 4.6;
              float wavesX = sin(vUv.x * 14.0 + sin(flow * 4.0));
              float wavesY = cos(flow * 10.0 + wavesX * 1.5);
              
              // Multi-frequency foaming ribbons
              float churn = sin(flow * 16.0 - vUv.x * 8.0) * 0.5 + 0.5;
              float foam = smoothstep(0.25, 0.72, wavesY * 0.5 + churn * 0.5);

              vec3 water = mix(uWaterColor, uFoamColor, foam * 0.88);
              water = mix(uDeepColor, water, vUv.y * 0.4 + 0.6);

              float alpha = 0.82 + foam * 0.18;
              gl_FragColor = vec4(water, alpha);
            }
          `}
          uniforms={waterfallUniforms}
          transparent
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* ======================================================== */}
      {/* 2. LOWER CASCADING WATER SHEET (Mid shelf to plunge pool) */}
      {/* ======================================================== */}
      <mesh
        ref={lowerFallRef}
        geometry={lowerGeo}
        position={[WATERFALL_POS.x, 5.2, WATERFALL_POS.z + 0.8]}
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
              float flow = vUv.y * 6.0 + uTime * 5.2;
              float streaks = sin(vUv.x * 18.0 + sin(flow * 3.0));
              float rapids = cos(flow * 14.0 + streaks * 2.0);
              
              float foam = smoothstep(0.2, 0.68, rapids * 0.6 + streaks * 0.4);

              // Bottom impact accumulates dense white foam
              float impactFoam = smoothstep(0.35, 0.0, vUv.y);
              foam = clamp(foam + impactFoam * 0.7, 0.0, 1.0);

              vec3 water = mix(uWaterColor, uFoamColor, foam * 0.92);
              float alpha = 0.85 + foam * 0.15;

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
        position={[WATERFALL_POS.x, WATERFALL_BOTTOM_Y + 0.08, WATERFALL_POS.z + 3.2]}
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

              // Concentric expanding shockwave ripples
              float ripples = sin(r * 24.0 - uTime * 6.5 + sin(angle * 6.0));
              float churn = smoothstep(0.2, 0.8, ripples);

              // Dense white foam at center, fading out to clear water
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
      {/* 5. MULTI-TIERED GEOLOGICAL ROCK LEDGES & GORGE BOULDERS  */}
      {/* ======================================================== */}
      {/* Natural granite boulders framing the upper falls, mid shelf, and plunge pool */}
      {/* Mid shelf splash ledge (y=9.0) */}
      <mesh
        position={[WATERFALL_POS.x, 8.8, WATERFALL_POS.z + 0.3]}
        rotation={[0.1, 0.2, -0.05]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[11.5, 1.8, 3.2]} />
        <meshStandardMaterial color="#3b3f3c" roughness={0.92} />
      </mesh>

      {/* Flanking gorge canyon rocks */}
      {[-5.8, -4.2, 4.2, 5.8].map((xOff, idx) => (
        <group key={idx}>
          {[1.6, 5.2, 9.4, 13.8].map((yOff, pIdx) => (
            <mesh
              key={pIdx}
              position={[
                WATERFALL_POS.x + xOff + (pIdx % 2 === 0 ? 0.4 : -0.4),
                WATERFALL_BOTTOM_Y + yOff,
                WATERFALL_POS.z + (idx > 1 ? 0.6 : -0.6) + (pIdx * 0.4)
              ]}
              rotation={[Math.sin(idx + pIdx) * 0.5, (idx + pIdx) * 0.8, Math.cos(idx) * 0.4]}
              castShadow
              receiveShadow
            >
              <dodecahedronGeometry args={[2.2 + ((idx + pIdx) % 3) * 0.6, 1]} />
              <meshStandardMaterial
                color={pIdx < 2 ? '#2e3a2c' : '#3e423e'} // mossy dark green at bottom, granite grey above
                roughness={0.94}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* Plunge pool river stones & tumbled pebbles */}
      {Array.from({ length: 8 }).map((_, i) => {
        const angle = (i / 8) * Math.PI * 2;
        const r = 5.2 + (i % 3) * 0.9;
        return (
          <mesh
            key={i}
            position={[
              WATERFALL_POS.x + Math.cos(angle) * r,
              WATERFALL_BOTTOM_Y + 0.25,
              WATERFALL_POS.z + 3.2 + Math.sin(angle) * (r * 0.75)
            ]}
            rotation={[Math.random(), Math.random(), Math.random()]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[0.9 + (i % 2) * 0.5, 0]} />
            <meshStandardMaterial color="#424744" roughness={0.9} />
          </mesh>
        );
      })}
    </group>
  );
};
