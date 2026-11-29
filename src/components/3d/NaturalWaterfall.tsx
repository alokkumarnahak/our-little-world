import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { WATERFALL_POS, WATERFALL_TOP_Y, WATERFALL_BOTTOM_Y } from '../../utils/terrainMath';

export const NaturalWaterfall: React.FC = () => {
  const fallMeshRef = useRef<THREE.Mesh>(null);
  const foamMeshRef = useRef<THREE.Mesh>(null);
  const mistPointsRef = useRef<THREE.Points>(null);

  // 1. Vertical Cascading Water Shader
  const waterfallUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSunColor: { value: new THREE.Color('#fff2df') },
      uWaterColor: { value: new THREE.Color('#3b7a74') },
      uFoamColor: { value: new THREE.Color('#eef7fa') },
    };
  }, []);

  // 2. Churning Whitewater Foam Pool at Base
  const foamUniforms = useMemo(() => {
    return {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color('#e6f4f8') },
    };
  }, []);

  // 3. Billowing Spray Mist Particles
  const mistCount = 60;
  const { mistPositions, mistPhases } = useMemo(() => {
    const pos = new Float32Array(mistCount * 3);
    const phases = new Float32Array(mistCount);

    for (let i = 0; i < mistCount; i++) {
      pos[i * 3] = WATERFALL_POS.x + (Math.random() - 0.5) * 8.0;
      pos[i * 3 + 1] = WATERFALL_BOTTOM_Y + 0.5 + Math.random() * 5.0;
      pos[i * 3 + 2] = WATERFALL_POS.z + 1.0 + Math.random() * 6.0;
      phases[i] = Math.random() * Math.PI * 2;
    }

    return { mistPositions: pos, mistPhases: phases };
  }, []);

  useFrame((_state, delta) => {
    if (fallMeshRef.current) {
      const mat = fallMeshRef.current.material as THREE.ShaderMaterial;
      if (mat && mat.uniforms) mat.uniforms.uTime.value += delta;
    }
    if (foamMeshRef.current) {
      const mat = foamMeshRef.current.material as THREE.ShaderMaterial;
      if (mat && mat.uniforms) mat.uniforms.uTime.value += delta;
    }
    if (mistPointsRef.current) {
      const pos = mistPointsRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < mistCount; i++) {
        const idx = i * 3;
        pos[idx + 1] += 0.04;
        pos[idx] += Math.sin(pos[idx + 1] * 0.5 + mistPhases[i]) * 0.02;
        pos[idx + 2] += 0.025; // drift outward with current

        if (pos[idx + 1] > WATERFALL_BOTTOM_Y + 7.5) {
          pos[idx + 1] = WATERFALL_BOTTOM_Y + 0.2;
          pos[idx] = WATERFALL_POS.x + (Math.random() - 0.5) * 7.0;
          pos[idx + 2] = WATERFALL_POS.z + 1.0 + Math.random() * 4.0;
        }
      }
      mistPointsRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  const fallHeight = WATERFALL_TOP_Y - WATERFALL_BOTTOM_Y;
  const centerY = (WATERFALL_TOP_Y + WATERFALL_BOTTOM_Y) / 2;

  return (
    <group>
      {/* 1. Cascading Water Curtain */}
      <mesh
        ref={fallMeshRef}
        position={[WATERFALL_POS.x, centerY, WATERFALL_POS.z]}
        rotation={[0.15, 0, 0]}
      >
        <planeGeometry args={[10.5, fallHeight, 16, 24]} />
        <shaderMaterial
          vertexShader={`
            varying vec2 vUv;
            varying vec3 vWorldPosition;
            void main() {
              vUv = uv;
              vec4 worldPos = modelMatrix * vec4(position, 1.0);
              vWorldPosition = worldPos.xyz;
              gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
          `}
          fragmentShader={`
            uniform float uTime;
            uniform vec3 uSunColor;
            uniform vec3 uWaterColor;
            uniform vec3 uFoamColor;
            varying vec2 vUv;
            varying vec3 vWorldPosition;

            float hash(vec2 p) {
              return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
            }

            void main() {
              // Rapid downward sheet flow
              float flowY = vUv.y * 3.0 + uTime * 3.8;
              float flowX = vUv.x * 6.0;

              float n1 = sin(flowY * 8.0 + sin(flowX * 3.0));
              float n2 = cos(flowY * 14.0 - flowX * 4.0);
              float foam = smoothstep(0.1, 0.7, n1 * 0.5 + n2 * 0.5);

              vec3 water = mix(uWaterColor, uFoamColor, foam * 0.85);
              float alpha = 0.75 + foam * 0.25;

              gl_FragColor = vec4(water, alpha);
            }
          `}
          uniforms={waterfallUniforms}
          transparent
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 2. Plunge Pool Whitewater Foam Ring */}
      <mesh
        ref={foamMeshRef}
        position={[WATERFALL_POS.x, WATERFALL_BOTTOM_Y + 0.05, WATERFALL_POS.z + 2.5]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[7.0, 32]} />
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
            uniform vec3 uColor;
            varying vec2 vUv;

            void main() {
              vec2 center = vUv - vec2(0.5);
              float dist = length(center) * 2.0;
              
              // Churning bubbling foam pattern
              float angle = atan(center.y, center.x);
              float churn = sin(dist * 12.0 - uTime * 4.0 + sin(angle * 5.0));
              float foam = smoothstep(0.2, 0.7, churn) * (1.0 - smoothstep(0.4, 0.95, dist));

              gl_FragColor = vec4(uColor, foam * 0.75);
            }
          `}
          uniforms={foamUniforms}
          transparent
          depthWrite={false}
        />
      </mesh>

      {/* 3. Billowing Spray Mist Particles */}
      <points ref={mistPointsRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[mistPositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.65}
          color="#dbeaf2"
          transparent
          opacity={0.32}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* 4. Cascade Gorge Granite Boulders */}
      {[-4.5, 4.5].map((xOff, idx) => (
        <group key={idx}>
          {[0, 3.5, 7.0].map((yOff, pIdx) => (
            <mesh
              key={pIdx}
              position={[WATERFALL_POS.x + xOff, WATERFALL_BOTTOM_Y + yOff, WATERFALL_POS.z - 1.0]}
              rotation={[Math.random(), Math.random(), Math.random()]}
              castShadow
              receiveShadow
            >
              <dodecahedronGeometry args={[2.5 + Math.random() * 1.5, 1]} />
              <meshStandardMaterial color="#3e403d" roughness={0.92} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
};
