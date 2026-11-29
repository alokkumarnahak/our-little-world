import React, { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { SkyAtmosphere } from './SkyAtmosphere';
import { Lighting } from './Lighting';
import { ValleyTerrain } from './ValleyTerrain';
import { FlowingWater } from './FlowingWater';
import { NaturalWaterfall } from './NaturalWaterfall';
import { InstancedFoliage } from './InstancedFoliage';
import { AtmosphericClouds } from './AtmosphericClouds';
import { LivingFauna } from './LivingFauna';
import { AirborneAtmosphere } from './AirborneAtmosphere';
import { SanctuaryPlaces } from './SanctuaryPlaces';
import { ExplorationController } from './ExplorationController';

export const WorldCanvas: React.FC = () => {
  // Compute crisp native device pixel ratio (supports 1080p, 1440p, 4K, and high-DPI scaling)
  const dpr = useMemo(() => {
    if (typeof window === 'undefined') return 1.5;
    return Math.min(Math.max(window.devicePixelRatio, 1.5), 2.5);
  }, []);

  return (
    <div className="w-full h-full relative cursor-grab active:cursor-grabbing">
      <Canvas
        camera={{ position: [0, 8.5, 24], fov: 50, near: 0.1, far: 1400 }}
        shadows={{ type: THREE.PCFSoftShadowMap }}
        gl={{
          antialias: true,
          precision: 'highp',
          alpha: false,
          stencil: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
          powerPreference: 'high-performance',
        }}
        dpr={dpr}
      >
        <Suspense fallback={null}>
          {/* Atmospheric Sky, Stars & Distance Fog */}
          <SkyAtmosphere />

          {/* Photometric Cinematic Lighting & Ambient Bounce */}
          <Lighting />

          {/* Continuous Alpine Valley & Mountain Panorama (High-Res Mesh) */}
          <ValleyTerrain />

          {/* Crystal-Clear Flowing River & Lake Water */}
          <FlowingWater />

          {/* Cascading Mountain Waterfall, Mist Spray & Gorge */}
          <NaturalWaterfall />

          {/* Dense Botanical Multi-Species Forest, Ferns, Logs, Grass & Flowers */}
          <InstancedFoliage />

          {/* Drifting Volumetric Cloud Formations */}
          <AtmosphericClouds />

          {/* Wildlife: Butterflies, Soaring Birds & Fireflies */}
          <LivingFauna />

          {/* Airborne Pollen Motes & Weather Rain */}
          <AirborneAtmosphere />

          {/* Sanctuary Spots: Footbridge, Lakeside Campfire & Benches */}
          <SanctuaryPlaces />

          {/* Grounded Human Perspective & Locomotion */}
          <ExplorationController />
        </Suspense>
      </Canvas>
    </div>
  );
};
