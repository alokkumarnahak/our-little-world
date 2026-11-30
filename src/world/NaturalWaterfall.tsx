import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WATERFALL_POS, WATERFALL_BOTTOM_Y } from '../utils/terrainMath';
import { createSoftGlowParticleTexture } from '../utils/natureTextures';

/**
 * Natural River-Fed Mountain Waterfall:
 * No artificial boxes, pipes, or flat overhangs!
 * 1. Upper Mountain Riverbed Ribbon: A winding, flowing mountain river running across the high plateau (z: -95 down to -69)
 *    inside the carved bedrock canyon.
 * 2. River Lip Rapids & Cresting Arc: The flowing mountain river accelerates into rapids and pours naturally over the rounded rock rim.
 * 3. Cascade Curtain: High-speed foaming water sheets breaking over organic granite boulders down the cliff face.
 * 4. Plunge Pool & Radial Ripples: The waterfall impacts the river below, continuing down the valley river.
 */
export const NaturalWaterfall: React.FC = () => {
  const upperRiverRef = useRef<THREE.Mesh>(null);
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

  // 3. Natural Upper Mountain River Mesh
  // Flows along the carved riverbed from z=-96 (y=17.5m) down to cliff edge z=-69.5 (y=14.5m)
  const upperRiverGeo = useMemo(() => {
    const width = 6.8;
    const length = 28.0;
    const segmentsX = 14;
    const segmentsZ = 32;
    const geo = new THREE.PlaneGeometry(width, length, segmentsX, segmentsZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i); // ranges from -14 to +14 (world z will be -83 + lz)
      const t = (lz + 14.0) / 28.0; // 0 (south/cliff) to 1 (north/plateau)

      // Natural downward slope of mountain stream bed:
      // at north (t=1, z=-97) y = 17.6m; at south (t=0, z=-69) y = 13.8m
      const streamY = 13.8 + t * 3.8;

      // Curved channel cross-section (deeper in middle, shallower at banks)
      const distFromCenter = Math.abs(lx) / (width / 2);
      const channelDip = Math.cos(distFromCenter * Math.PI * 0.5) * 0.45;

      pos.setY(i, streamY - (0.45 - channelDip));
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  // 4. Waterfall Cascading Curtain (curves out naturally from cliff rim at z=-69 down to plunge pool at z=-66.5, y=1.2m)
  const fallCurtainGeo = useMemo(() => {
    const width = 8.6;
    const height = 13.8;
    const segmentsX = 16;
    const segmentsY = 28;
    const geo = new THREE.PlaneGeometry(width, height, segmentsX, segmentsY);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const v = (pos.getY(i) + height / 2) / height; // 0 (bottom at plunge pool) to 1 (top at cliff lip)
      // Natural parabolic water arc falling under gravity:
      // Top lip arcs smoothly from horizontal river into vertical free-fall
      const arcZ = Math.pow(1.0 - v, 1.4) * 3.2;
      // Natural widening at bottom as water breaks into foam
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
      {/* 1. UPPER MOUNTAIN RIVER FLOWING ACROSS THE PLATEAU       */}
      {/* ======================================================== */}
      {/* Centered at (x: -28, z: -83), spanning from z: -97 to -69 */}
      <mesh
        ref={upperRiverRef}
        geometry={upperRiverGeo}
        position={[WATERFALL_POS.x, 0, -83.0]}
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
              // Rapid downhill flow towards the cliff lip (vUv.y -> 0 is cliff lip)
              float flow = vUv.y * 14.0 + uTime * 4.6;
              float rapids = sin(vUv.x * 16.0 + flow) * 0.5 + cos(flow * 2.2) * 0.5;
              
              // Increasing foam and white-water turbulence near the precipice (vUv.y < 0.25)
              float nearEdge = 1.0 - smoothstep(0.0, 0.35, vUv.y);
              float foam = smoothstep(0.3, 0.75, rapids) * 0.5 + nearEdge * 0.65;

              vec3 water = mix(uWaterColor, uFoamColor, foam * 0.85);
              water = mix(uDeepColor, water, 0.45);

              gl_FragColor = vec4(water, 0.88);
            }
          `}
          uniforms={waterfallUniforms}
          transparent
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
      {/* 5. NATURAL ROUNDED RIVER BED BOULDERS & GORGE CLIFFS    */}
      {/* ======================================================== */}
      {/* Natural granite riverbank boulders lining the upper river and cliff lip (no rectangular boxes) */}
      
      {/* Boulders lining upper riverbed banks (x = -32 to -24, z = -72 to -92) */}
      {[-3.8, 3.8].map((xSide, sIdx) => (
        <group key={sIdx}>
          {[-70, -75, -80, -85, -90].map((zPos, pIdx) => (
            <mesh
              key={pIdx}
              position={[
                WATERFALL_POS.x + xSide + (pIdx % 2 === 0 ? 0.4 : -0.4),
                14.2 + (pIdx * 0.8),
                zPos
              ]}
              rotation={[Math.sin(sIdx + pIdx) * 0.6, (sIdx + pIdx) * 0.9, Math.cos(sIdx) * 0.5]}
              castShadow
              receiveShadow
            >
              <dodecahedronGeometry args={[1.6 + ((sIdx + pIdx) % 3) * 0.5, 1]} />
              <meshStandardMaterial color="#3d423f" roughness={0.92} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Large weathered granite crags flanking the falling cascade */}
      {[-5.6, -4.2, 4.2, 5.6].map((xOff, idx) => (
        <group key={idx}>
          {[2.5, 6.5, 10.5].map((yOff, pIdx) => (
            <mesh
              key={pIdx}
              position={[
                WATERFALL_POS.x + xOff + (pIdx % 2 === 0 ? 0.3 : -0.3),
                yOff,
                -68.5 + (pIdx * 0.6) + (idx > 1 ? 0.4 : -0.4)
              ]}
              rotation={[Math.sin(idx + pIdx) * 0.4, (idx + pIdx) * 0.7, Math.cos(idx) * 0.3]}
              castShadow
              receiveShadow
            >
              <dodecahedronGeometry args={[2.2 + ((idx + pIdx) % 3) * 0.6, 1]} />
              <meshStandardMaterial
                color={yOff < 5.0 ? '#2a3628' : '#383d3b'}
                roughness={0.94}
              />
            </mesh>
          ))}
        </group>
      ))}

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
