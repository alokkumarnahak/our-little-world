import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export const SanctuaryPlaces: React.FC = () => {
  const smokeRef = useRef<THREE.Points>(null);

  // Soft wisps of woodsmoke rising from the lakeside fire ring
  const smokeCount = 30;
  const { smokePositions, smokePhases } = useMemo(() => {
    const pos = new Float32Array(smokeCount * 3);
    const phases = new Float32Array(smokeCount);
    for (let i = 0; i < smokeCount; i++) {
      pos[i * 3] = 18 + (Math.random() - 0.5) * 0.4;
      pos[i * 3 + 1] = 1.6 + Math.random() * 2.5;
      pos[i * 3 + 2] = -18 + (Math.random() - 0.5) * 0.4;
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
        pos[idx + 1] += 0.015;
        pos[idx] += Math.sin(t * 0.5 + smokePhases[i]) * 0.005 + 0.004;

        if (pos[idx + 1] > 4.5) {
          pos[idx + 1] = 1.6;
          pos[idx] = 18 + (Math.random() - 0.5) * 0.3;
          pos[idx + 2] = -18 + (Math.random() - 0.5) * 0.3;
        }
      }
      smokeRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* ============================================================ */}
      {/* 1. RUSTIC TIMBER FOOTBRIDGE ACROSS THE VALLEY RIVER (x:-2, z:8) */}
      {/* ============================================================ */}
      <group position={[-2, 1.9, 8]} rotation={[0, -0.2, 0]}>
        {/* Walkway Deck Planks */}
        <mesh receiveShadow castShadow>
          <boxGeometry args={[3.2, 0.2, 14.5]} />
          <meshStandardMaterial
            color="#4a3728" // Weathered aged mountain cedar
            roughness={0.92}
            metalness={0.02}
          />
        </mesh>

        {/* Foundation River Pilings */}
        {[-1.3, 1.3].map((xOff, idx) => (
          <group key={idx}>
            {[-6.0, -2.0, 2.0, 6.0].map((zOff, pIdx) => (
              <mesh key={pIdx} position={[xOff, -1.2, zOff]} castShadow receiveShadow>
                <cylinderGeometry args={[0.18, 0.22, 2.8, 6]} />
                <meshStandardMaterial color="#32241a" roughness={0.96} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Timber Handrails */}
        {[-1.45, 1.45].map((xOff, idx) => (
          <group key={idx}>
            {/* Top Handrail */}
            <mesh position={[xOff, 1.0, 0]} castShadow>
              <boxGeometry args={[0.12, 0.14, 14.5]} />
              <meshStandardMaterial color="#553e2d" roughness={0.9} />
            </mesh>
            {/* Mid Rail */}
            <mesh position={[xOff, 0.5, 0]} castShadow>
              <boxGeometry args={[0.08, 0.08, 14.5]} />
              <meshStandardMaterial color="#3f2e21" roughness={0.92} />
            </mesh>
            {/* Vertical Posts */}
            {[-6.5, -3.2, 0, 3.2, 6.5].map((zOff, pIdx) => (
              <mesh key={pIdx} position={[xOff, 0.5, zOff]} castShadow>
                <boxGeometry args={[0.16, 1.1, 0.16]} />
                <meshStandardMaterial color="#3a291d" roughness={0.94} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* ============================================================ */}
      {/* 2. LAKESIDE SITTING SPOT: FIRE RING & LOG BENCHES (x:18, z:-18) */}
      {/* ============================================================ */}
      <group position={[18, 1.4, -18]}>
        {/* Riverstone Ring */}
        {Array.from({ length: 11 }).map((_, i) => {
          const angle = (i / 11) * Math.PI * 2;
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
              <meshStandardMaterial color="#4d504d" roughness={0.92} />
            </mesh>
          );
        })}

        {/* Charred Wood & Soft Embers */}
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.65, 0.7, 0.14, 8]} />
          <meshStandardMaterial
            color="#1d150f"
            emissive="#ea580c"
            emissiveIntensity={0.45}
            roughness={0.96}
          />
        </mesh>

        {/* Soft Warm Campfire Glow */}
        <pointLight
          position={[0, 0.45, 0]}
          color="#f97316"
          intensity={0.65}
          distance={7}
          decay={2}
        />

        {/* Wisps of smoke */}
        <points ref={smokeRef}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[smokePositions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            size={0.32}
            color="#c7d5dc"
            transparent
            opacity={0.28}
            depthWrite={false}
          />
        </points>

        {/* Split-Log Benches facing the lake */}
        {/* Bench 1 */}
        <group position={[-1.7, 0.24, 0.3]} rotation={[0, 0.3, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.26, 2.3, 8]} />
            <meshStandardMaterial color="#4a3728" roughness={0.88} />
          </mesh>
        </group>

        {/* Bench 2 */}
        <group position={[0.3, 0.24, 1.7]} rotation={[0, -1.15, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.26, 2.3, 8]} />
            <meshStandardMaterial color="#4a3728" roughness={0.88} />
          </mesh>
        </group>
      </group>

      {/* ============================================================ */}
      {/* 3. RIVER STEPPING STONES (x:12, z:22) */}
      {/* ============================================================ */}
      <group position={[12, 0.85, 22]}>
        {[-3.6, -2.2, -0.8, 0.6, 2.0, 3.4].map((offset, i) => (
          <mesh
            key={i}
            position={[offset, 0.38, (i % 2) * 0.3]}
            rotation={[0.08, i * 0.7, 0.04]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[0.55, 0.65, 0.35, 7]} />
            <meshStandardMaterial color="#555754" roughness={0.88} />
          </mesh>
        ))}
      </group>

      {/* ============================================================ */}
      {/* 4. SCENIC PANORAMA KNOLL BENCH (x:-18, z:28) */}
      {/* ============================================================ */}
      <group position={[-18, 5.6, 28]} rotation={[0, -0.65, 0]}>
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.08, 0.55]} />
          <meshStandardMaterial color="#553e2d" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.88, -0.24]} rotation={[0.15, 0, 0]} castShadow>
          <boxGeometry args={[1.8, 0.45, 0.06]} />
          <meshStandardMaterial color="#553e2d" roughness={0.86} />
        </mesh>
        {[-0.75, 0.75].map((xOff, idx) => (
          <group key={idx}>
            <mesh position={[xOff, 0.24, 0.2]} castShadow>
              <boxGeometry args={[0.08, 0.48, 0.08]} />
              <meshStandardMaterial color="#3a291d" roughness={0.94} />
            </mesh>
            <mesh position={[xOff, 0.44, -0.2]} castShadow>
              <boxGeometry args={[0.08, 0.88, 0.08]} />
              <meshStandardMaterial color="#3a291d" roughness={0.94} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
