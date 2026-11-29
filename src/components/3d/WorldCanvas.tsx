import React, { Suspense } from 'react';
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
  return (
    <div className="w-full h-full relative cursor-grab active:cursor-grabbing">
      <Canvas
        camera={{ position: [0, 8.5, 24], fov: 52, near: 0.1, far: 1400 }}
        shadows={{ type: THREE.PCFSoftShadowMap }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
          powerPreference: 'high-performance',
        }}
        dpr={[1, 2]}
      >
        <Suspense fallback={null}>
          {/* Atmospheric Sky, Stars & Distance Fog */}
          <SkyAtmosphere />

          {/* Photometric Cinematic Lighting & Ambient Bounce */}
          <Lighting />

          {/* Continuous Alpine Valley & Mountain Panorama */}
          <ValleyTerrain />

          {/* Crystal-Clear Flowing River & Lake Water */}
          <FlowingWater />

          {/* Cascading Mountain Waterfall, Mist Spray & Gorge */}
          <NaturalWaterfall />

          {/* Multi-Species Forest, Ferns, Logs, Grass & Flowers */}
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
