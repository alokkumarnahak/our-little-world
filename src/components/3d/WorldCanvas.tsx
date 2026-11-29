import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { SkyAtmosphere } from './SkyAtmosphere';
import { Lighting } from './Lighting';
import { ValleyTerrain } from './ValleyTerrain';
import { FlowingWater } from './FlowingWater';
import { InstancedFoliage } from './InstancedFoliage';
import { LivingFauna } from './LivingFauna';
import { AirborneAtmosphere } from './AirborneAtmosphere';
import { SanctuaryPlaces } from './SanctuaryPlaces';
import { ExplorationController } from './ExplorationController';

export const WorldCanvas: React.FC = () => {
  return (
    <div className="w-full h-full relative cursor-grab active:cursor-grabbing">
      <Canvas
        camera={{ position: [0, 9.5, 26], fov: 55, near: 0.1, far: 1200 }}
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
          {/* Atmospheric Sky, Stars & Rayleigh Scattering */}
          <SkyAtmosphere />

          {/* Photometric Cinematic Lighting & Ambient Fill */}
          <Lighting />

          {/* Continuous Alpine Valley Landscape */}
          <ValleyTerrain />

          {/* Flowing River & Lake Water with Gerstner Waves */}
          <FlowingWater />

          {/* Volumetric Grass Tufts, Wildflowers & Forest Pines */}
          <InstancedFoliage />

          {/* Living Wildlife: Butterflies, Soaring Birds & Fireflies */}
          <LivingFauna />

          {/* Airborne Living Atmosphere: Sunlit Pollen & Rain */}
          <AirborneAtmosphere />

          {/* Sanctuary Spots: Footbridge, Lakeside Campfire & Benches */}
          <SanctuaryPlaces />

          {/* Smooth Locomotion & Camera Tracking */}
          <ExplorationController />
        </Suspense>
      </Canvas>
    </div>
  );
};
