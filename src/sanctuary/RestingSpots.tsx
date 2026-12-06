import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore } from '../store/sanctuaryStore';
import { RestingSpot } from '../types';
import { SAKURA_HILL_SPOT } from '../world/regions/SakuraHillRegion';
import { LAVENDER_TERRACE_SPOT } from '../world/regions/LavenderTerraceRegion';
import { AUTUMN_CREEK_SPOT } from '../world/regions/AutumnMapleRegion';
import { BAMBOO_HOLLOW_SPOT } from '../world/regions/BambooHollowRegion';
import { COASTAL_COVE_SPOT } from '../world/regions/CoastalCoveRegion';
import { LakesideCampfire } from './LakesideCampfire';
import { LavenderRiverNook } from './LavenderRiverNook';
import { ValleyPanoramaKnoll } from './ValleyPanoramaKnoll';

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
    // Main split-log bench behind campfire (x=8.45, z=-43.55, y=1.84) framing fire pit, seats & lake
    position: [8.45, 1.84, -43.55],
    lookAt: [13.5, 2.58, -33.5], // Framed slightly higher so flames & hearth sit cleanly beneath the UI pill
    description: 'A crackling riverstone fire pit with glowing embers, split-log benches draped in warm blankets, and lantern light beside the lake.',
  },
  {
    id: 'lavender_nook',
    name: 'Secluded Lavender River Nook',
    // Elevated viewpoint over cedar love-bench on stone bluff terrace (x=-21.7, z=-49.2)
    position: [-21.7, 3.34, -49.2],
    lookAt: [-27.8, 3.65, -66.5], // Frames bench cushions, lavender tufts, warm lanterns & full waterfall cascade
    description: 'An intimate cedar bench on a flagstone bluff sheltered by wild mountain lavender and warm lanterns overlooking the waterfall.',
  },
  {
    id: 'panorama_knoll',
    name: 'Valley Panorama Knoll',
    // Cushioned bench on raised fieldstone & cedar overlook deck at (-18.3, 5.42, 28.1)
    position: [-18.3, 5.42, 28.1],
    lookAt: [22.0, 5.3, 14.0], // Panoramic ENE sweep across footbridge, winding river, lake coves & lavender terrace
    description: 'An elevated fieldstone and cedar overlook deck with a spyglass, warm lanterns, and panoramic valley vistas.',
  },
  SAKURA_HILL_SPOT,
  LAVENDER_TERRACE_SPOT,
  AUTUMN_CREEK_SPOT,
  BAMBOO_HOLLOW_SPOT,
  COASTAL_COVE_SPOT,
];

export const RestingSpots: React.FC = () => {
  const lanternLightRef = useRef<THREE.PointLight>(null);

  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Candle lantern soft warm flicker
    if (lanternLightRef.current) {
      const flicker = Math.sin(t * 7.5) * 0.07 + Math.cos(t * 13.0) * 0.04;
      lanternLightRef.current.intensity = 0.85 + flicker;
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
      <LakesideCampfire
        position={[10, 1.59, -42]}
        onSelectSpot={() => setActiveRestingSpot(RESTING_SPOTS[1])}
      />

      {/* ======================================================== */}
      {/* 3. SECLUDED LAVENDER & WILD WILLOW RIVER NOOK           */}
      {/* ======================================================== */}
      <LavenderRiverNook
        position={[-22, 2.72, -50]}
        rotationY={-2.793}
        onSelectSpot={() => setActiveRestingSpot(RESTING_SPOTS[2])}
      />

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
              <group key={pIdx} position={[xOff, 0.5, zOff]}>
                <mesh castShadow>
                  <boxGeometry args={[0.16, 1.1, 0.16]} />
                  <meshStandardMaterial color="#3a291d" roughness={0.94} />
                </mesh>
                {(pIdx === 0 || pIdx === 4) && (
                  <group position={[0, 0.7, 0]}>
                    <mesh>
                      <cylinderGeometry args={[0.1, 0.09, 0.22, 6]} />
                      <meshStandardMaterial
                        color="#fff2cf"
                        emissive="#ffaf42"
                        emissiveIntensity={2.2}
                      />
                    </mesh>
                    <mesh position={[0, 0.14, 0]}>
                      <coneGeometry args={[0.15, 0.09, 4]} />
                      <meshStandardMaterial color="#3b2b1e" roughness={0.85} />
                    </mesh>
                    {zOff > 0 && (
                      <pointLight
                        position={[0, 0.02, 0]}
                        color="#ffb85c"
                        intensity={1.6}
                        distance={11}
                        decay={1.8}
                      />
                    )}
                  </group>
                )}
              </group>
            ))}
          </group>
        ))}
      </group>

      {/* ======================================================== */}
      {/* 5. SCENIC PANORAMA KNOLL OVERLOOK DECK (x:-18, y=4.17, z:28) */}
      {/* ======================================================== */}
      <ValleyPanoramaKnoll
        position={[-18, 4.17, 28]}
        rotationY={1.907}
        onSelectSpot={() => setActiveRestingSpot(RESTING_SPOTS[3])}
      />
    </group>
  );
};
