import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WATERFALL_POS, WATERFALL_BOTTOM_Y } from '../utils/terrainMath';
import { createSoftGlowParticleTexture } from '../utils/natureTextures';

/**
 * Natural Mountain Cliff Waterfall & Spring:
 * 1. Deep mountain cleft/crevice in the high rock bluff (z = -73 to -71, y = 17m to 19m) from which the natural spring gushes.
 * 2. Upper mountain feeding stream flowing through a granite bedrock chute before plunging.
 * 3. Upper cascade hugging the cliff face and breaking over natural granite ledges down to a mid-shelf.
 * 4. Lower cascading sheet bursting forward over the mid-shelf into the river plunge pool.
 * 5. Volumetric droplet mist rising from the rock impact zones.
 */
export const NaturalWaterfall: React.FC = () => {
  const upperStreamRef = useRef<THREE.Mesh>(null);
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
      pos[i * 3 + 2] = -67.5 + Math.random() * 5.5;

      vel[i * 3] = (Math.random() - 0.5) * 0.02;
      vel[i * 3 + 1] = 0.035 + Math.random() * 0.035;
      vel[i * 3 + 2] = 0.02 + Math.random() * 0.025;
    }

    return { mistPositions: pos, mistVelocities: vel };
  }, []);

  // 4. Upper Mountain Feeding Stream (flows from deep inside mountain cleft at z=-77 down to cliff lip z=-72)
  const streamGeo = useMemo(() => {
    const width = 6.0;
    const length = 7.0;
    const geo = new THREE.PlaneGeometry(width, length, 12, 12);
    // Slope down towards the cliff lip
    geo.rotateX(-Math.PI / 2 + 0.32);
    return geo;
  }, []);

  // 5. Upper Cascade (hugging the steep mountain rock from y=17.5m down to mid-shelf y=9.5m)
  const upperGeo = useMemo(() => {
    const width = 7.8;
    const height = 8.5;
    const geo = new THREE.PlaneGeometry(width, height, 16, 20);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = (pos.getY(i) + height / 2) / height;
      // Follows natural cliff curvature
      const arcZ = Math.sin(v * Math.PI) * 0.8 + (1.0 - v) * 0.9;
      pos.setZ(i, pos.getZ(i) + arcZ);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 6. Lower Cascade (plunging from mid-shelf y=9.5m down to river plunge pool y=2.0m)
  const lowerGeo = useMemo(() => {
    const width = 9.5;
    const height = 8.0;
    const geo = new THREE.PlaneGeometry(width, height, 18, 24);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = (pos.getY(i) + height / 2) / height;
      const arcZ = Math.sin(v * Math.PI) * 1.3 + (1.0 - v) * 1.5;
      const widen = 1.0 + (1.0 - v) * 0.28;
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
          pos[idx + 2] = -67.5 + Math.random() * 4.0;
        }
      }
      mistPointsRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* ======================================================== */}
      {/* 1. UPPER MOUNTAIN SPRING STREAM (Inside Mountain Cleft)  */}
      {/* ======================================================== */}
      {/* Water gushes out from inside the rock chasm at z=-75, y=18.5m down to lip at z=-72 */}
      <mesh
        ref={upperStreamRef}
        geometry={streamGeo}
        position={[WATERFALL_POS.x, 18.2, -74.5]}
      >
        <shaderMaterial
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec3 uWaterColor;
            uniform vec3 uFoamColor;
            varying vec2 vUv;

            void main() {
              float flow = vUv.y * 8.0 + uTime * 4.2;
              float waves = sin(vUv.x * 12.0 + flow);
              float foam = smoothstep(0.3, 0.75, sin(flow * 12.0) * 0.5 + waves * 0.5);

              vec3 col = mix(uWaterColor, uFoamColor, foam * 0.7);
              gl_FragColor = vec4(col, 0.88);
            }
          `}
          uniforms={waterfallUniforms}
          transparent
        />
      </mesh>

      {/* ======================================================== */}
      {/* 2. UPPER CASCADE (Hugging cliff face from y=17.5m to 9.5m)*/}
      {/* ======================================================== */}
      <mesh
        ref={upperFallRef}
        geometry={upperGeo}
        position={[WATERFALL_POS.x, 13.5, -71.2]}
      >
        <shaderMaterial
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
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
              float flow = vUv.y * 5.0 + uTime * 4.8;
              float wavesX = sin(vUv.x * 14.0 + sin(flow * 4.0));
              float wavesY = cos(flow * 10.0 + wavesX * 1.5);
              
              float churn = sin(flow * 16.0 - vUv.x * 8.0) * 0.5 + 0.5;
              float foam = smoothstep(0.25, 0.72, wavesY * 0.5 + churn * 0.5);

              vec3 water = mix(uWaterColor, uFoamColor, foam * 0.88);
              water = mix(uDeepColor, water, vUv.y * 0.4 + 0.6);

              float alpha = 0.84 + foam * 0.16;
              gl_FragColor = vec4(water, alpha);
            }
          `}
          uniforms={waterfallUniforms}
          transparent
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* ======================================================== */}
      {/* 3. LOWER CASCADE (Plunging from y=9.5m to pool y=2.0m)  */}
      {/* ======================================================== */}
      <mesh
        ref={lowerFallRef}
        geometry={lowerGeo}
        position={[WATERFALL_POS.x, 5.8, -69.2]}
      >
        <shaderMaterial
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              vec4 wp = modelMatrix * vec4(position, 1.0);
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
              float flow = vUv.y * 6.0 + uTime * 5.4;
              float streaks = sin(vUv.x * 18.0 + sin(flow * 3.0));
              float rapids = cos(flow * 14.0 + streaks * 2.0);
              
              float foam = smoothstep(0.2, 0.68, rapids * 0.6 + streaks * 0.4);

              float impactFoam = smoothstep(0.35, 0.0, vUv.y);
              foam = clamp(foam + impactFoam * 0.7, 0.0, 1.0);

              vec3 water = mix(uWaterColor, uFoamColor, foam * 0.92);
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
      {/* 4. PLUNGE POOL RADIAL IMPACT FOAM & RIPPLES             */}
      {/* ======================================================== */}
      <mesh
        ref={poolRipplesRef}
        position={[WATERFALL_POS.x, WATERFALL_BOTTOM_Y + 0.08, -66.8]}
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
      {/* 5. NATURAL VOLUMETRIC MIST & DROPLET SPRAY              */}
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
      {/* 6. NATURAL MOUNTAIN CLIFF ROCK ENCLOSURE & CLEFT GORGE   */}
      {/* ======================================================== */}
      {/* Massive rocky mountain overhangs and cleft gorge flanking the spring source */}
      
      {/* High Mountain Spring Headwall & Overhang (y=19.5m, z=-76) */}
      <mesh
        position={[WATERFALL_POS.x, 20.2, -76.5]}
        rotation={[0.15, 0, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[16.0, 4.5, 5.0]} />
        <meshStandardMaterial color="#333735" roughness={0.92} />
      </mesh>

      {/* Mid shelf splash ledge (y=9.2m, z=-70.5) */}
      <mesh
        position={[WATERFALL_POS.x, 9.2, -70.5]}
        rotation={[0.08, 0.15, -0.05]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[12.5, 2.0, 3.8]} />
        <meshStandardMaterial color="#383c39" roughness={0.94} />
      </mesh>

      {/* Flanking canyon rock walls that form the gorge */}
      {[-6.2, -4.6, 4.6, 6.2].map((xOff, idx) => (
        <group key={idx}>
          {[2.5, 7.0, 12.0, 17.5].map((yOff, pIdx) => (
            <mesh
              key={pIdx}
              position={[
                WATERFALL_POS.x + xOff + (pIdx % 2 === 0 ? 0.4 : -0.4),
                yOff,
                -71.5 + (pIdx * 1.1) + (idx > 1 ? 0.5 : -0.5)
              ]}
              rotation={[Math.sin(idx + pIdx) * 0.4, (idx + pIdx) * 0.7, Math.cos(idx) * 0.3]}
              castShadow
              receiveShadow
            >
              <dodecahedronGeometry args={[2.5 + ((idx + pIdx) % 3) * 0.7, 1]} />
              <meshStandardMaterial
                color={yOff < 5.0 ? '#263324' : '#3a3e3c'}
                roughness={0.94}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* Riverbed plunge pool stones & boulders */}
      {Array.from({ length: 10 }).map((_, i) => {
        const angle = (i / 10) * Math.PI * 2;
        const r = 5.5 + (i % 3) * 0.8;
        return (
          <mesh
            key={i}
            position={[
              WATERFALL_POS.x + Math.cos(angle) * r,
              WATERFALL_BOTTOM_Y + 0.3,
              -66.8 + Math.sin(angle) * (r * 0.7)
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
