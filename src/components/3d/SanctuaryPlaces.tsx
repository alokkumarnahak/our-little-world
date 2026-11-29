import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export const SanctuaryPlaces: React.FC = () => {
  const smokeRef = useRef<THREE.Points>(null);

  // Smoke particles rising from the lakeside campfire
  const smokeCount = 30;
  const { smokePositions, smokePhases } = useMemo(() => {
    const pos = new Float32Array(smokeCount * 3);
    const phases = new Float32Array(smokeCount);
    for (let i = 0; i < smokeCount; i++) {
      pos[i * 3] = 18 + (Math.random() - 0.5) * 0.4;
      pos[i * 3 + 1] = 1.6 + Math.random() * 2.5;
      pos[i * 3 + 2] = -38 + (Math.random() - 0.5) * 0.4;
      phases[i] = Math.random() * Math.PI * 2;
    }
    return { smokePositions: pos, smokePhases: phases };
  }, []);

  useFrame(({ clock }) => {
    if (smokeRef.current) {
      const t = clock.getElapsedTime();
      const pos = smokeRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < smokeCount; i++) {
        const idx = i * 3;
        // Float upward
        pos[idx + 1] += 0.015;
        // Drift gently with the wind
        pos[idx] += Math.sin(t * 0.5 + smokePhases[i]) * 0.006 + 0.004;

        if (pos[idx + 1] > 4.2) {
          pos[idx + 1] = 1.6;
          pos[idx] = 18 + (Math.random() - 0.5) * 0.3;
          pos[idx + 2] = -38 + (Math.random() - 0.5) * 0.3;
        }
      }
      smokeRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* ============================================================ */}
      {/* 1. RUSTIC TIMBER FOOTBRIDGE ACROSS THE VALLEY RIVER (x:0, z:-5) */}
      {/* ============================================================ */}
      <group position={[0, 2.2, -5]} rotation={[0, 0.15, 0]}>
        {/* Arched Walkway Planks */}
        <mesh receiveShadow castShadow>
          <boxGeometry args={[3.2, 0.22, 14.5]} />
          <meshStandardMaterial
            color="#5a4230"
            roughness={0.88}
            metalness={0.04}
          />
        </mesh>

        {/* Support Pilings embedded in riverbanks */}
        {[-1.3, 1.3].map((xOffset, idx) => (
          <group key={idx}>
            {[-6.0, -2.0, 2.0, 6.0].map((zOffset, pIdx) => (
              <mesh key={pIdx} position={[xOffset, -1.2, zOffset]} castShadow receiveShadow>
                <cylinderGeometry args={[0.18, 0.22, 2.8, 6]} />
                <meshStandardMaterial color="#3b2b20" roughness={0.95} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Rustic Handrails */}
        {[-1.45, 1.45].map((xOffset, idx) => (
          <group key={idx}>
            {/* Top Rail */}
            <mesh position={[xOffset, 1.0, 0]} castShadow>
              <boxGeometry args={[0.12, 0.14, 14.5]} />
              <meshStandardMaterial color="#684e3a" roughness={0.85} />
            </mesh>
            {/* Mid Rail */}
            <mesh position={[xOffset, 0.5, 0]} castShadow>
              <boxGeometry args={[0.08, 0.08, 14.5]} />
              <meshStandardMaterial color="#503c2c" roughness={0.9} />
            </mesh>
            {/* Posts */}
            {[-6.5, -3.2, 0, 3.2, 6.5].map((zOffset, pIdx) => (
              <mesh key={pIdx} position={[xOffset, 0.5, zOffset]} castShadow>
                <boxGeometry args={[0.16, 1.1, 0.16]} />
                <meshStandardMaterial color="#443224" roughness={0.9} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* ============================================================ */}
      {/* 2. LAKESIDE GATHERING SPOT: FIRE RING & LOG BENCHES (x:18, z:-38) */}
      {/* ============================================================ */}
      <group position={[18, 1.5, -38]}>
        {/* Stone Ring around Fire */}
        {Array.from({ length: 10 }).map((_, i) => {
          const angle = (i / 10) * Math.PI * 2;
          const r = 0.95;
          return (
            <mesh
              key={i}
              position={[Math.cos(angle) * r, 0.08, Math.sin(angle) * r]}
              rotation={[Math.random(), Math.random(), Math.random()]}
              castShadow
              receiveShadow
            >
              <dodecahedronGeometry args={[0.22, 0]} />
              <meshStandardMaterial color="#555856" roughness={0.9} />
            </mesh>
          );
        })}

        {/* Glowing Soft Embers */}
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.65, 0.7, 0.15, 8]} />
          <meshStandardMaterial
            color="#221812"
            emissive="#ff5511"
            emissiveIntensity={0.65}
            roughness={0.95}
          />
        </mesh>

        {/* Soft Fire Embers Point Light */}
        <pointLight
          position={[0, 0.5, 0]}
          color="#ff7a36"
          intensity={0.8}
          distance={8}
          decay={2}
        />

        {/* Smoke Motes */}
        <points ref={smokeRef}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[smokePositions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            size={0.35}
            color="#cbd7de"
            transparent
            opacity={0.35}
            depthWrite={false}
          />
        </points>

        {/* Split-Log Benches for Two People to Sit Facing the Lake */}
        {/* Bench 1 */}
        <group position={[-1.8, 0.25, 0.4]} rotation={[0, 0.35, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.28, 0.28, 2.4, 8]} />
            <meshStandardMaterial color="#5a4230" roughness={0.85} />
          </mesh>
        </group>

        {/* Bench 2 */}
        <group position={[0.4, 0.25, 1.8]} rotation={[0, -1.2, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.28, 0.28, 2.4, 8]} />
            <meshStandardMaterial color="#5a4230" roughness={0.85} />
          </mesh>
        </group>
      </group>

      {/* ============================================================ */}
      {/* 3. RIVER STEPPING STONES (x:14, z:8) */}
      {/* ============================================================ */}
      <group position={[14, 0.85, 8]}>
        {[-3.5, -2.1, -0.7, 0.7, 2.1, 3.5].map((offset, i) => (
          <mesh
            key={i}
            position={[offset, 0.4, (i % 2) * 0.35]}
            rotation={[0.1, i * 0.8, 0.05]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[0.55, 0.65, 0.35, 7]} />
            <meshStandardMaterial color="#626663" roughness={0.85} />
          </mesh>
        ))}
      </group>

      {/* ============================================================ */}
      {/* 4. HILLTOP OVERLOOK CEDAR BENCH (x:-18, z:12) */}
      {/* ============================================================ */}
      <group position={[-18, 5.8, 12]} rotation={[0, -0.7, 0]}>
        {/* Bench Seat */}
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.08, 0.55]} />
          <meshStandardMaterial color="#6a4c37" roughness={0.8} />
        </mesh>
        {/* Backrest */}
        <mesh position={[0, 0.9, -0.24]} rotation={[0.15, 0, 0]} castShadow>
          <boxGeometry args={[1.8, 0.45, 0.06]} />
          <meshStandardMaterial color="#6a4c37" roughness={0.8} />
        </mesh>
        {/* Legs */}
        {[-0.75, 0.75].map((xOff, idx) => (
          <group key={idx}>
            <mesh position={[xOff, 0.25, 0.2]} castShadow>
              <boxGeometry args={[0.08, 0.5, 0.08]} />
              <meshStandardMaterial color="#4a3526" roughness={0.9} />
            </mesh>
            <mesh position={[xOff, 0.45, -0.2]} castShadow>
              <boxGeometry args={[0.08, 0.9, 0.08]} />
              <meshStandardMaterial color="#4a3526" roughness={0.9} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
