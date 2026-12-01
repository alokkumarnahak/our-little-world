import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore } from '../store/sanctuaryStore';
import { RestingSpot } from '../types';
import { createSoftGlowParticleTexture, createLavenderSprayTexture } from '../utils/natureTextures';
import { SAKURA_HILL_SPOT } from '../world/regions/SakuraHillRegion';
import { LAVENDER_TERRACE_SPOT, createLavenderBushGeometry } from '../world/regions/LavenderTerraceRegion';

export const RESTING_SPOTS: RestingSpot[] = [
  {
    id: 'lakeside_dock',
    name: 'Lakeside Stargazing Dock',
    // Shore is at z=-38 (y=1.24), dock extends south into lake water to z=-27
    // Couple sits on blanket at (18, 1.68, -32) looking south across the lily-dotted lake
    position: [18, 1.68, -32],
    lookAt: [16, 4.9, -12], // Looking across the dock lanterns, lily pads, lake reflections & distant sky
    description: 'A quiet wooden pier extending over the calm lake with a warm blanket, cushions, and glowing lanterns for two.',
  },
  {
    id: 'shoreline_campfire',
    name: 'Lakeside Campfire for Two',
    // Solid dry grassy meadow at x=10, z=-42 (ground y=1.59)
    position: [10, 1.68, -42],
    lookAt: [18, 1.8, -25], // Looking toward the lake reflections & water
    description: 'A crackling stone fire pit on the grassy lake shore with twin split-log seats facing the water reflections.',
  },
  {
    id: 'lavender_nook',
    name: 'Secluded Lavender River Nook',
    // Overlook bluff at x=-22, z=-50 (ground y=2.72) framing the full waterfall cascade & plunge pool
    position: [-22, 2.78, -50],
    lookAt: [-28, 7.2, -67.5], // Centered between plunge pool and cliff crest
    description: 'An intimate cedar bench sheltered by wild mountain lavender overlooking the waterfall gorge.',
  },
  {
    id: 'panorama_knoll',
    name: 'Valley Panorama Knoll',
    // High rolling meadow knoll at x=-18, z=28 (ground y=4.17) facing northeast across the green valley & sakura groves
    position: [-18, 4.25, 28],
    lookAt: [4, 4.8, 6], // Looking northeast across the meadow, footbridge, river, and lake
    description: 'A scenic knoll bench with a panoramic vista across the green valley, river, and lake.',
  },
  SAKURA_HILL_SPOT,
  LAVENDER_TERRACE_SPOT,
];

export const RestingSpots: React.FC = () => {
  const smokeRef = useRef<THREE.Points>(null);
  const lanternLightRef = useRef<THREE.PointLight>(null);
  const fireLightRef = useRef<THREE.PointLight>(null);
  const glowTexture = useMemo(() => createSoftGlowParticleTexture(), []);
  const lavenderTex = useMemo(() => createLavenderSprayTexture(), []);
  const benchLavenderGeo = useMemo(() => createLavenderBushGeometry(), []);

  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  // Campfire embers & smoke particles at campfire position (x:10, y:1.60, z:-42)
  const smokeCount = 28;
  const { smokePositions, smokePhases } = useMemo(() => {
    const pos = new Float32Array(smokeCount * 3);
    const phases = new Float32Array(smokeCount);
    for (let i = 0; i < smokeCount; i++) {
      pos[i * 3] = 10 + (Math.random() - 0.5) * 0.35;
      pos[i * 3 + 1] = 1.85 + Math.random() * 2.2;
      pos[i * 3 + 2] = -42 + (Math.random() - 0.5) * 0.35;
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

        if (pos[idx + 1] > 4.8) {
          pos[idx + 1] = 1.85;
          pos[idx] = 10 + (Math.random() - 0.5) * 0.3;
          pos[idx + 2] = -42 + (Math.random() - 0.5) * 0.3;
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
      {/* Shore at (18, -40, y=1.44), extends north into lake to z=-27 */}
      {/* Center of dock deck is at (18, 1.52, -33.5), length is 13m   */}
      <group
        position={[18, 1.52, -33.5]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(RESTING_SPOTS[0]);
        }}
      >
        {/* Main Dock Wooden Deck Planks */}
        <mesh position={[0, 0, 0]} receiveShadow castShadow>
          <boxGeometry args={[3.4, 0.16, 13.0]} />
          <meshStandardMaterial color="#4a392b" roughness={0.88} />
        </mesh>

        {/* Pilings extending into the water & lakebed */}
        {[-1.5, 1.5].map((xOff, idx) => (
          <group key={idx}>
            {[-5.0, -2.5, 0, 2.5, 5.0].map((zOff, pIdx) => (
              <mesh key={pIdx} position={[xOff, -1.2, zOff]} castShadow receiveShadow>
                <cylinderGeometry args={[0.13, 0.15, 2.6, 7]} />
                <meshStandardMaterial color="#2d2218" roughness={0.96} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Cozy Woven Couple's Blanket (at the lake-facing end of the dock, towards z > 0 in local space) */}
        <mesh position={[0, 0.10, 1.5]} castShadow receiveShadow>
          <boxGeometry args={[2.2, 0.04, 2.6]} />
          <meshStandardMaterial color="#d8c5b2" roughness={0.94} />
        </mesh>

        {/* Two Soft Pillows Side-by-Side: positioned at the southern end of the blanket (local z = 0.5) */}
        {/* so that persons lie/sit looking forward (north into the lake at local z = +3) */}
        <mesh position={[-0.5, 0.18, 0.5]} rotation={[0.15, 0, 0]} castShadow>
          <boxGeometry args={[0.7, 0.14, 0.55]} />
          <meshStandardMaterial color="#a86b58" roughness={0.9} /> {/* Terracotta rose */}
        </mesh>
        <mesh position={[0.5, 0.18, 0.5]} rotation={[0.15, 0, 0]} castShadow>
          <boxGeometry args={[0.7, 0.14, 0.55]} />
          <meshStandardMaterial color="#687e74" roughness={0.9} /> {/* Sage green */}
        </mesh>

        {/* Antique Brass Candle Lantern placed beside the blanket */}
        <group position={[1.2, 0.12, 1.2]}>
          <mesh position={[0, 0.22, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.13, 0.44, 6]} />
            <meshStandardMaterial color="#54442b" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.075, 0.085, 0.28, 6]} />
            <meshStandardMaterial color="#ffd580" emissive="#ff9f33" emissiveIntensity={1.6} />
          </mesh>
          <pointLight
            ref={lanternLightRef}
            position={[0, 0.24, 0]}
            color="#ffaa44"
            intensity={1.15}
            distance={12.0}
            decay={2}
          />
        </group>

        {/* Warm Timber Pier Post Lanterns at the Lake-End Corners */}
        {[-1.48, 1.48].map((xPost, pIdx) => (
          <group key={pIdx} position={[xPost, 0.55, 6.1]}>
            <mesh position={[0, 0, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.09, 1.1, 6]} />
              <meshStandardMaterial color="#3b2b1e" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.68, 0]}>
              <boxGeometry args={[0.24, 0.3, 0.24]} />
              <meshStandardMaterial color="#ffe09c" emissive="#ffa438" emissiveIntensity={1.45} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.88, 0]} rotation={[0, Math.PI / 4, 0]}>
              <coneGeometry args={[0.24, 0.14, 4]} />
              <meshStandardMaterial color="#2e2218" roughness={0.85} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ======================================================== */}
      {/* 2. RIVERSIDE CAMPFIRE & SPLIT-LOG BENCHES FOR TWO        */}
      {/* ======================================================== */}
      {/* Solid dry meadow at x=10, ground y=1.59, z=-42 (above water y=1.15) */}
      <group
        position={[10, 1.59, -42]}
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

        {/* Twin Split-Log Seats on the south and west edges of fire pit, facing northeast to lake */}
        <group position={[-1.7, 0.22, 0.3]} rotation={[0, 0.35, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.24, 0.24, 2.2, 8]} />
            <meshStandardMaterial color="#4a3728" roughness={0.88} />
          </mesh>
        </group>

        <group position={[0.3, 0.22, -1.7]} rotation={[0, -0.25, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.24, 0.24, 2.2, 8]} />
            <meshStandardMaterial color="#4a3728" roughness={0.88} />
          </mesh>
        </group>
      </group>

      {/* ======================================================== */}
      {/* 3. SECLUDED LAVENDER & WILD WILLOW RIVER NOOK           */}
      {/* ======================================================== */}
      {/* Grounded on overlook bluff at x=-22, ground y=2.72, z=-50 */}
      {/* Bench faces north-northwest (-2.80 rad) looking directly at the waterfall & plunge pool (-28, -67.5) */}
      <group
        position={[-22, 2.72, -50]}
        rotation={[0, -2.80, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(RESTING_SPOTS[2]);
        }}
      >
        {/* Handcrafted Cedar Couple's Bench: Seat at +Z / center, Backrest at -Z */}
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.9, 0.08, 0.55]} />
          <meshStandardMaterial color="#5e412f" roughness={0.85} />
        </mesh>
        {/* Backrest positioned on -Z side with slight lean back */}
        <mesh position={[0, 0.84, -0.24]} rotation={[0.14, 0, 0]} castShadow>
          <boxGeometry args={[1.9, 0.45, 0.06]} />
          <meshStandardMaterial color="#5e412f" roughness={0.85} />
        </mesh>
        {[-0.8, 0.8].map((xOff, idx) => (
          <group key={idx}>
            <mesh position={[xOff, 0.22, 0.2]} castShadow>
              <boxGeometry args={[0.08, 0.44, 0.08]} />
              <meshStandardMaterial color="#3e2b20" roughness={0.92} />
            </mesh>
            <mesh position={[xOff, 0.42, -0.2]} castShadow>
              <boxGeometry args={[0.08, 0.84, 0.08]} />
              <meshStandardMaterial color="#3e2b20" roughness={0.92} />
            </mesh>
          </group>
        ))}

        {/* Surrounding Mountain Lavender Bushes */}
        {[-1.55, -1.15, 1.25, 1.65].map((xOff, idx) => (
          <mesh
            key={idx}
            geometry={benchLavenderGeo}
            position={[xOff, 0.0, (idx % 2) * 0.35 - 0.15]}
            rotation={[0, idx * 1.1, 0]}
            scale={[0.92, 0.92, 0.92]}
          >
            <meshStandardMaterial
              map={lavenderTex}
              alphaTest={0.35}
              roughness={0.78}
              side={THREE.DoubleSide}
            />
          </mesh>
        ))}
      </group>

      {/* ======================================================== */}
      {/* 4. RUSTIC TIMBER FOOTBRIDGE SPANNING THE RIVER (z:32)   */}
      {/* ======================================================== */}
      {/* River is between x:17 and x:26 (water y=0.55 to 1.15).    */}
      {/* Banks are at x:15 (y=1.62) and x:28 (y=1.61).             */}
      {/* Bridge spans 14m centered at x:21.5, y:1.75, z:32.        */}
      <group position={[21.5, 1.75, 32]} rotation={[0, 0, 0]}>
        {/* Bridge Main Deck spanning from west bank to east bank */}
        <mesh rotation={[0, 0, 0]} receiveShadow castShadow>
          <boxGeometry args={[14.2, 0.22, 3.2]} />
          <meshStandardMaterial color="#4a3728" roughness={0.92} metalness={0.02} />
        </mesh>

        {/* Bridge Support Pilings down into riverbed */}
        {[-4.5, 0, 4.5].map((xOff, idx) => (
          <group key={idx}>
            {[-1.3, 1.3].map((zOff, pIdx) => (
              <mesh key={pIdx} position={[xOff, -0.9, zOff]} castShadow receiveShadow>
                <cylinderGeometry args={[0.18, 0.22, 1.9, 6]} />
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
      {/* 5. SCENIC PANORAMA KNOLL BENCH (x:-18, ground y=4.17, z:28) */}
      {/* ======================================================== */}
      {/* Bench faces northeast (rotation 2.45 rad) looking across the entire green valley and peak */}
      {/* Backrest on -Z side in local space; seat on +Z facing towards the vista */}
      <group
        position={[-18, 4.17, 28]}
        rotation={[0, 2.45, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(RESTING_SPOTS[3]);
        }}
      >
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.08, 0.55]} />
          <meshStandardMaterial color="#553e2d" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.84, -0.24]} rotation={[0.15, 0, 0]} castShadow>
          <boxGeometry args={[1.8, 0.45, 0.06]} />
          <meshStandardMaterial color="#553e2d" roughness={0.86} />
        </mesh>
        {[-0.75, 0.75].map((xOff, idx) => (
          <group key={idx}>
            <mesh position={[xOff, 0.22, 0.2]} castShadow>
              <boxGeometry args={[0.08, 0.44, 0.08]} />
              <meshStandardMaterial color="#3a291d" roughness={0.94} />
            </mesh>
            <mesh position={[xOff, 0.42, -0.2]} castShadow>
              <boxGeometry args={[0.08, 0.84, 0.08]} />
              <meshStandardMaterial color="#3a291d" roughness={0.94} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
