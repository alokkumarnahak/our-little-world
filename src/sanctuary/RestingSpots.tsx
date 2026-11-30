import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore } from '../store/sanctuaryStore';
import { RestingSpot } from '../types';
import { createSoftGlowParticleTexture } from '../utils/natureTextures';

export const RESTING_SPOTS: RestingSpot[] = [
  {
    id: 'lakeside_dock',
    name: 'Lakeside Stargazing Dock',
    position: [23, 1.55, -14],
    lookAt: [-40, 10, -40],
    description: 'A quiet wooden pier over the calm lake with a warm blanket, cushions, and candle lantern for two.',
  },
  {
    id: 'shoreline_campfire',
    name: 'Lakeside Campfire for Two',
    position: [18, 1.6, -18],
    lookAt: [10, 2.5, -25],
    description: 'A crackling stone fire pit with split-log seats side-by-side facing the evening reflections on the water.',
  },
  {
    id: 'lavender_nook',
    name: 'Secluded Lavender River Nook',
    position: [-14, 2.35, -32],
    lookAt: [-28, 9, -72],
    description: 'An intimate wooden bench sheltered by wildflowers and weeping branches overlooking the waterfall gorge.',
  },
  {
    id: 'panorama_knoll',
    name: 'Valley Panorama Knoll',
    position: [-18, 5.8, 28],
    lookAt: [0, 2.5, 0],
    description: 'A scenic knoll bench with a panoramic vista across the entire green valley, river, and mountain horizon.',
  },
];

export const RestingSpots: React.FC = () => {
  const smokeRef = useRef<THREE.Points>(null);
  const lanternLightRef = useRef<THREE.PointLight>(null);
  const fireLightRef = useRef<THREE.PointLight>(null);
  const glowTexture = useMemo(() => createSoftGlowParticleTexture(), []);

  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  // Smoke & Ember particles for the couple's campfire
  const smokeCount = 35;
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
    const t = clock.getElapsedTime();

    // Campfire smoke animation
    if (smokeRef.current) {
      const pos = smokeRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < smokeCount; i++) {
        const idx = i * 3;
        pos[idx + 1] += 0.018;
        pos[idx] += Math.sin(t * 0.5 + smokePhases[i]) * 0.006 + 0.003;

        if (pos[idx + 1] > 4.8) {
          pos[idx + 1] = 1.6;
          pos[idx] = 18 + (Math.random() - 0.5) * 0.3;
          pos[idx + 2] = -18 + (Math.random() - 0.5) * 0.3;
        }
      }
      smokeRef.current.geometry.attributes.position.needsUpdate = true;
    }

    // Candle lantern soft flicker on the stargazing dock
    if (lanternLightRef.current) {
      const flicker = Math.sin(t * 8.0) * 0.08 + Math.cos(t * 14.0) * 0.04;
      lanternLightRef.current.intensity = 0.85 + flicker;
    }

    // Campfire warm flame flicker
    if (fireLightRef.current) {
      const flame = Math.sin(t * 11.0) * 0.15 + Math.cos(t * 17.0) * 0.08;
      fireLightRef.current.intensity = 1.1 + flame;
    }
  });

  return (
    <group>
      {/* ======================================================== */}
      {/* 1. LAKESIDE STARGAZING DOCK & PICNIC BLANKET FOR TWO    */}
      {/* ======================================================== */}
      <group
        position={[23, 1.32, -14]}
        rotation={[0, -0.42, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(RESTING_SPOTS[0]);
        }}
      >
        {/* Main Dock Wooden Deck Planks */}
        <mesh position={[0, 0, 0]} receiveShadow castShadow>
          <boxGeometry args={[3.8, 0.16, 7.5]} />
          <meshStandardMaterial color="#4a392b" roughness={0.88} />
        </mesh>

        {/* Pilings extending into the water & lakebed */}
        {[-1.6, 1.6].map((xOff, idx) => (
          <group key={idx}>
            {[-3.2, 0, 3.2].map((zOff, pIdx) => (
              <mesh key={pIdx} position={[xOff, -1.1, zOff]} castShadow receiveShadow>
                <cylinderGeometry args={[0.14, 0.16, 2.4, 7]} />
                <meshStandardMaterial color="#2d2218" roughness={0.96} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Cozy Woven Couple's Blanket */}
        <mesh position={[0, 0.10, -0.8]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 0.04, 2.8]} />
          <meshStandardMaterial
            color="#d8c5b2" // Warm woven ecru cream
            roughness={0.94}
          />
        </mesh>

        {/* Two Soft Pillows Side-by-Side */}
        <mesh position={[-0.55, 0.18, 0.2]} rotation={[-0.15, 0, 0]} castShadow>
          <boxGeometry args={[0.75, 0.14, 0.6]} />
          <meshStandardMaterial color="#a86b58" roughness={0.9} /> {/* Terracotta rose */}
        </mesh>
        <mesh position={[0.55, 0.18, 0.2]} rotation={[-0.15, 0, 0]} castShadow>
          <boxGeometry args={[0.75, 0.14, 0.6]} />
          <meshStandardMaterial color="#687e74" roughness={0.9} /> {/* Sage green */}
        </mesh>

        {/* Antique Brass Candle Lantern */}
        <group position={[1.35, 0.12, -2.4]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.13, 0.44, 6]} />
            <meshStandardMaterial
              color="#54442b"
              metalness={0.7}
              roughness={0.35}
            />
          </mesh>
          {/* Candle Flame Glow */}
          <pointLight
            ref={lanternLightRef}
            position={[0, 0.24, 0]}
            color="#ffaa44"
            intensity={0.85}
            distance={8.5}
            decay={2}
          />
        </group>
      </group>

      {/* ======================================================== */}
      {/* 2. RIVERSIDE CAMPFIRE & SPLIT-LOG BENCHES FOR TWO        */}
      {/* ======================================================== */}
      <group
        position={[18, 1.4, -18]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(RESTING_SPOTS[1]);
        }}
      >
        {/* Riverstone Ring */}
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i / 12) * Math.PI * 2;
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

        {/* Glowing Fire Coals */}
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.65, 0.7, 0.14, 8]} />
          <meshStandardMaterial
            color="#1d150f"
            emissive="#ea580c"
            emissiveIntensity={0.65}
            roughness={0.96}
          />
        </mesh>

        {/* Warm Flickering Campfire Light */}
        <pointLight
          ref={fireLightRef}
          position={[0, 0.55, 0]}
          color="#f97316"
          intensity={1.1}
          distance={10}
          decay={2}
        />

        {/* Rising Embers & Gentle Smoke */}
        <points ref={smokeRef}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[smokePositions, 3]} />
          </bufferGeometry>
          <pointsMaterial
            size={0.4}
            map={glowTexture}
            color="#dbe5ec"
            transparent
            opacity={0.3}
            depthWrite={false}
          />
        </points>

        {/* Twin Split-Log Seats Facing the Lake Reflections */}
        <group position={[-1.7, 0.24, 0.3]} rotation={[0, 0.3, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.26, 2.3, 8]} />
            <meshStandardMaterial color="#4a3728" roughness={0.88} />
          </mesh>
        </group>

        <group position={[0.3, 0.24, 1.7]} rotation={[0, -1.15, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.26, 0.26, 2.3, 8]} />
            <meshStandardMaterial color="#4a3728" roughness={0.88} />
          </mesh>
        </group>
      </group>

      {/* ======================================================== */}
      {/* 3. SECLUDED LAVENDER & WILD WILLOW RIVER NOOK           */}
      {/* ======================================================== */}
      <group
        position={[-14, 2.2, -32]}
        rotation={[0, 0.45, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(RESTING_SPOTS[2]);
        }}
      >
        {/* Handcrafted Cedar Couple's Bench */}
        <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.08, 0.55]} />
          <meshStandardMaterial color="#5e412f" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.86, -0.24]} rotation={[0.14, 0, 0]} castShadow>
          <boxGeometry args={[1.9, 0.45, 0.06]} />
          <meshStandardMaterial color="#5e412f" roughness={0.85} />
        </mesh>
        {[-0.8, 0.8].map((xOff, idx) => (
          <group key={idx}>
            <mesh position={[xOff, 0.23, 0.2]} castShadow>
              <boxGeometry args={[0.08, 0.46, 0.08]} />
              <meshStandardMaterial color="#3e2b20" roughness={0.92} />
            </mesh>
            <mesh position={[xOff, 0.43, -0.2]} castShadow>
              <boxGeometry args={[0.08, 0.86, 0.08]} />
              <meshStandardMaterial color="#3e2b20" roughness={0.92} />
            </mesh>
          </group>
        ))}

        {/* Surrounding Mountain Lavender Tufts */}
        {[-1.6, -1.2, 1.3, 1.7].map((xOff, idx) => (
          <mesh key={idx} position={[xOff, 0.35, (idx % 2) * 0.4 - 0.2]}>
            <cylinderGeometry args={[0.28, 0.08, 0.7, 5]} />
            <meshStandardMaterial color="#7a628c" roughness={0.8} /> {/* Wild mountain lavender */}
          </mesh>
        ))}
      </group>

      {/* ======================================================== */}
      {/* 4. RUSTIC TIMBER FOOTBRIDGE ACROSS STREAM (x:-2, z:8)    */}
      {/* ======================================================== */}
      <group position={[-2, 1.9, 8]} rotation={[0, -0.2, 0]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[3.2, 0.2, 14.5]} />
          <meshStandardMaterial color="#4a3728" roughness={0.92} metalness={0.02} />
        </mesh>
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
        {[-1.45, 1.45].map((xOff, idx) => (
          <group key={idx}>
            <mesh position={[xOff, 1.0, 0]} castShadow>
              <boxGeometry args={[0.12, 0.14, 14.5]} />
              <meshStandardMaterial color="#553e2d" roughness={0.9} />
            </mesh>
            <mesh position={[xOff, 0.5, 0]} castShadow>
              <boxGeometry args={[0.08, 0.08, 14.5]} />
              <meshStandardMaterial color="#3f2e21" roughness={0.92} />
            </mesh>
            {[-6.5, -3.2, 0, 3.2, 6.5].map((zOff, pIdx) => (
              <mesh key={pIdx} position={[xOff, 0.5, zOff]} castShadow>
                <boxGeometry args={[0.16, 1.1, 0.16]} />
                <meshStandardMaterial color="#3a291d" roughness={0.94} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* ======================================================== */}
      {/* 5. SCENIC PANORAMA KNOLL BENCH (x:-18, z:28)            */}
      {/* ======================================================== */}
      <group
        position={[-18, 5.6, 28]}
        rotation={[0, -0.65, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(RESTING_SPOTS[3]);
        }}
      >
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
