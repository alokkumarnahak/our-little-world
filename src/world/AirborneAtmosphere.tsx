import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore } from '../store/sanctuaryStore';

export const AirborneAtmosphere: React.FC = () => {
  const weather = useSanctuaryStore((state) => state.weather);
  const pollenRef = useRef<THREE.Points>(null);
  const petalsRef = useRef<THREE.Points>(null);
  const rainRef = useRef<THREE.Points>(null);

  const pollenCount = 350;
  const { pollenPositions, pollenVelocities } = useMemo(() => {
    const pos = new Float32Array(pollenCount * 3);
    const vel = new Float32Array(pollenCount * 3);

    for (let i = 0; i < pollenCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 80;
      pos[i * 3 + 1] = 1.0 + Math.random() * 12;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 80;

      vel[i * 3] = (Math.random() - 0.5) * 0.3;
      vel[i * 3 + 1] = (Math.random() - 0.5) * 0.15;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
    }

    return { pollenPositions: pos, pollenVelocities: vel };
  }, []);

  // Drifting Wild Rose & Alpine Blossom Petals
  const petalCount = 180;
  const { petalPositions, petalPhases } = useMemo(() => {
    const pos = new Float32Array(petalCount * 3);
    const phases = new Float32Array(petalCount);

    for (let i = 0; i < petalCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 75;
      pos[i * 3 + 1] = 1.5 + Math.random() * 8.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 75;
      phases[i] = Math.random() * Math.PI * 2;
    }

    return { petalPositions: pos, petalPhases: phases };
  }, []);

  const rainCount = 1500;
  const rainPositions = useMemo(() => {
    const pos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 110;
      pos[i * 3 + 1] = Math.random() * 35;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 110;
    }
    return pos;
  }, []);

  useFrame((_state, delta) => {
    // 1. Pollen Motes
    if (pollenRef.current) {
      const pos = pollenRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < pollenCount; i++) {
        const idx = i * 3;
        pos[idx] += (pollenVelocities[idx] + 0.08) * delta * 5.0;
        pos[idx + 1] += Math.sin(pos[idx] * 0.5) * 0.015;
        pos[idx + 2] += (pollenVelocities[idx + 2] + 0.04) * delta * 5.0;

        if (pos[idx] > 40) pos[idx] = -40;
        if (pos[idx + 2] > 40) pos[idx + 2] = -40;
        if (pos[idx + 1] < 1.0) pos[idx + 1] = 12.0;
        if (pos[idx + 1] > 13.0) pos[idx + 1] = 1.5;
      }
      pollenRef.current.geometry.attributes.position.needsUpdate = true;
    }

    // 2. Romantic Drifting Blossom Petals
    if (petalsRef.current) {
      const pos = petalsRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < petalCount; i++) {
        const idx = i * 3;
        pos[idx + 1] -= 0.65 * delta; // Slow floating descent
        pos[idx] += (Math.sin(pos[idx + 1] * 1.5 + petalPhases[i]) * 0.45 + 0.35) * delta;
        pos[idx + 2] += (Math.cos(pos[idx + 1] * 1.2 + petalPhases[i]) * 0.35 + 0.25) * delta;

        if (pos[idx + 1] < 1.0) {
          pos[idx + 1] = 9.5;
          pos[idx] = (Math.random() - 0.5) * 75;
          pos[idx + 2] = (Math.random() - 0.5) * 75;
        }
      }
      petalsRef.current.geometry.attributes.position.needsUpdate = true;
    }

    // 3. Rain
    if (rainRef.current) {
      const isRainy = weather === 'gentle_rain' || weather === 'misty';
      rainRef.current.visible = isRainy;

      if (isRainy) {
        const pos = rainRef.current.geometry.attributes.position.array as Float32Array;
        const fallSpeed = 22.0 * delta;
        for (let i = 0; i < rainCount; i++) {
          const idx = i * 3;
          pos[idx + 1] -= fallSpeed;
          pos[idx] += 4.0 * delta;

          if (pos[idx + 1] < 0.8) {
            pos[idx + 1] = 32.0;
            pos[idx] = (Math.random() - 0.5) * 110;
            pos[idx + 2] = (Math.random() - 0.5) * 110;
          }
        }
        rainRef.current.geometry.attributes.position.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {/* Sunlit Airborne Pollen Motes */}
      <points ref={pollenRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[pollenPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.16}
          color="#ffeaa7"
          transparent
          opacity={0.65}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Romantic Drifting Blossom Petals */}
      <points ref={petalsRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[petalPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.24}
          color="#fbcfe8" // Delicate wild rose petal pink
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </points>

      {/* Rain Droplets */}
      <points ref={rainRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[rainPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.12}
          color="#bcdbe8"
          transparent
          opacity={0.55}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
