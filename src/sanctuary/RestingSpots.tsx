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
    position: [22, 1.48, 15],
    lookAt: [-10, 6, -35],
    description: 'A quiet wooden pier extending over the calm lake with a warm blanket, cushions, and candle lantern for two.',
  },
  {
    id: 'shoreline_campfire',
    name: 'Lakeside Campfire for Two',
    position: [10, 2.25, 14],
    lookAt: [20, 1.8, -10],
    description: 'A crackling stone fire pit on the grassy lake shore with twin split-log seats facing the water reflections.',
  },
  {
    id: 'lavender_nook',
    name: 'Secluded Lavender River Nook',
    position: [-16, 2.55, -52],
    lookAt: [-28, 11, -72],
    description: 'An intimate cedar bench sheltered by wild mountain lavender overlooking the waterfall gorge.',
  },
  {
    id: 'panorama_knoll',
    name: 'Valley Panorama Knoll',
    position: [-18, 5.75, 28],
    lookAt: [6, 2.5, 0],
    description: 'A scenic knoll bench with a panoramic vista across the green valley, river, lake, and mountain horizon.',
  },
];

export const RestingSpots: React.FC = () => {
  const smokeRef = useRef<THREE.Points>(null);
  const lanternLightRef = useRef<THREE.PointLight>(null);
  const fireLightRef = useRef<THREE.PointLight>(null);
  const glowTexture = useMemo(() => createSoftGlowParticleTexture(), []);

  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  // Campfire embers & smoke particles
  const smokeCount = 28;
  const { smokePositions, smokePhases } = useMemo(() => {
    const pos = new Float32Array(smokeCount * 3);
    const phases = new Float32Array(smokeCount);
    for (let i = 0; i < smokeCount; i++) {
      pos[i * 3] = 10 + (Math.random() - 0.5) * 0.35;
      pos[i * 3 + 1] = 2.45 + Math.random() * 2.2;
      pos[i * 3 + 2] = 14 + (Math.random() - 0.5) * 0.35;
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
        pos[idx] += Math.sin(t * 0.5 + smokePhases[i]) * 0.005 + 0.003;

        if (pos[idx + 1] > 5.5) {
          pos[idx + 1] = 2.45;
          pos[idx] = 10 + (Math.random() - 0.5) * 0.3;
          pos[idx + 2] = 14 + (Math.random() - 0.5) * 0.3;
        }
      }
      smokeRef.current.geometry.attributes.position.needsUpdate = true;
    }

    // Candle lantern soft warm flicker
    if (lanternLightRef.current) {
      const flicker = Math.sin(t * 7.5) * 0.07 + Math.cos(t * 13.0) * 0.04;
      lanternLightRef.current.intensity = 0.85 + flicker;
    }

    // Campfire flame flicker
    if (fireLightRef.current) {
      const flame = Math.sin(t * 11.0) * 0.14 + Math.cos(t * 16.0) * 0.08;
      fireLightRef.current.intensity = 1.15 + flame;
    }
  });

  return (
    <group>
      {/* ======================================================== */}
      {/* 1. LAKESIDE STARGAZING DOCK & PICNIC BLANKET FOR TWO    */}
      {/* ======================================================== */}
      {/* Anchored on shore at z:20, extending north into water to z:13 */}
      <group
        position={[22, 1.40, 16.5]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(RESTING_SPOTS[0]);
        }}
      >
        {/* Main Dock Wooden Deck Planks */}
        <mesh position={[0, 0, 0]} receiveShadow castShadow>
          <boxGeometry args={[3.4, 0.16, 7.8]} />
          <meshStandardMaterial color="#4a392b" roughness={0.88} />
        </mesh>

        {/* Pilings extending into the water & lakebed */}
        {[-1.5, 1.5].map((xOff, idx) => (
          <group key={idx}>
            {[-3.0, 0, 3.0].map((zOff, pIdx) => (
              <mesh key={pIdx} position={[xOff, -1.0, zOff]} castShadow receiveShadow>
                <cylinderGeometry args={[0.13, 0.15, 2.2, 7]} />
                <meshStandardMaterial color="#2d2218" roughness={0.96} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Cozy Woven Couple's Blanket (at the lake-facing end of the dock) */}
        <mesh position={[0, 0.10, -1.5]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 0.04, 2.6]} />
          <meshStandardMaterial color="#d8c5b2" roughness={0.94} />
        </mesh>

        {/* Two Soft Pillows Side-by-Side */}
        <mesh position={[-0.5, 0.18, -0.6]} rotation={[-0.15, 0, 0]} castShadow>
          <boxGeometry args={[0.7, 0.14, 0.55]} />
          <meshStandardMaterial color="#a86b58" roughness={0.9} /> {/* Terracotta rose */}
        </mesh>
        <mesh position={[0.5, 0.18, -0.6]} rotation={[-0.15, 0, 0]} castShadow>
          <boxGeometry args={[0.7, 0.14, 0.55]} />
          <meshStandardMaterial color="#687e74" roughness={0.9} /> {/* Sage green */}
        </mesh>

        {/* Antique Brass Candle Lantern */}
        <group position={[1.2, 0.12, -2.8]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.13, 0.44, 6]} />
            <meshStandardMaterial color="#54442b" metalness={0.7} roughness={0.35} />
          </mesh>
          <pointLight
            ref={lanternLightRef}
            position={[0, 0.24, 0]}
            color="#ffaa44"
            intensity={0.85}
            distance={9.0}
            decay={2}
          />
        </group>
      </group>

      {/* ======================================================== */}
      {/* 2. RIVERSIDE CAMPFIRE & SPLIT-LOG BENCHES FOR TWO        */}
      {/* ======================================================== */}
      {/* Positioned on solid grassy meadow shelf at (10, 2.15, 14) */}
      <group
        position={[10, 2.15, 14]}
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
          intensity={1.15}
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

        {/* Twin Split-Log Seats Facing the Lake Water Reflections */}
        <group position={[-1.7, 0.24, 0.3]} rotation={[0, 0.35, 0]}>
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
      {/* Positioned on the picturesque bluff at (-16, 2.5, -52) */}
      <group
        position={[-16, 2.5, -52]}
        rotation={[0, 0.55, 0]}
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
            <meshStandardMaterial color="#7a628c" roughness={0.8} />
          </mesh>
        ))}
      </group>

      {/* ======================================================== */}
      {/* 4. RUSTIC TIMBER FOOTBRIDGE SPANNING THE RIVER (z:0)    */}
      {/* ======================================================== */}
      {/* Accurately positioned over river centerline at x:8.0, z:0 */}
      <group position={[8.0, 2.15, 0]} rotation={[0, 0, 0]}>
        {/* Bridge Main Deck spanning 14m from x:1 to x:15 across the river */}
        <mesh rotation={[0, 0, 0]} receiveShadow castShadow>
          <boxGeometry args={[14.2, 0.22, 3.2]} />
          <meshStandardMaterial color="#4a3728" roughness={0.92} metalness={0.02} />
        </mesh>

        {/* Bridge Support Pilings down into riverbed */}
        {[-4.5, 0, 4.5].map((xOff, idx) => (
          <group key={idx}>
            {[-1.3, 1.3].map((zOff, pIdx) => (
              <mesh key={pIdx} position={[xOff, -1.3, zOff]} castShadow receiveShadow>
                <cylinderGeometry args={[0.18, 0.22, 2.6, 6]} />
                <meshStandardMaterial color="#32241a" roughness={0.96} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Handrails & Posts */}
        {[-1.45, 1.45].map((zOff, idx) => (
          <group key={idx}>
            <mesh position={[0, 1.0, zOff]} castShadow>
              <boxGeometry args={[14.2, 0.12, 0.14]} />
              <meshStandardMaterial color="#553e2d" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.5, zOff]} castShadow>
              <boxGeometry args={[14.2, 0.08, 0.08]} />
              <meshStandardMaterial color="#3f2e21" roughness={0.92} />
            </mesh>
            {[-6.0, -3.0, 0, 3.0, 6.0].map((xOff, pIdx) => (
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
        position={[-18, 5.65, 28]}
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
