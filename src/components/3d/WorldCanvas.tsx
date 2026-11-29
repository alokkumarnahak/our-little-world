import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { SkyAtmosphere } from './SkyAtmosphere';
import { Lighting } from './Lighting';
import { ValleyTerrain } from './ValleyTerrain';
import { FlowingWater } from './FlowingWater';
import { InstancedFoliage } from './InstancedFoliage';
import { AtmosphericMist } from './AtmosphericMist';
import { ExplorationController } from './ExplorationController';
import { CinematicEffects } from './CinematicEffects';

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
          {/* Atmospheric Sky, Stars, & Rayleigh Scattering */}
          <SkyAtmosphere />

          {/* Cinematic Photometric Sunlight & Ambient Bounce */}
          <Lighting />

          {/* Continuous Alpine Valley & Mountain Panorama */}
          <ValleyTerrain />

          {/* Photorealistic River & Glacial Lake Water */}
          <FlowingWater />

          {/* Organic Tiered Pine Trees, Swaying Grass Tufts & Wildflowers */}
          <InstancedFoliage />

          {/* Soft Low-Hanging Mountain Valley Mist */}
          <AtmosphericMist />

          {/* Smooth Locomotion & Camera Tracking */}
          <ExplorationController />

          {/* Cinematic SSAO (N8AO), Soft Bloom & Natural Color Grading */}
          <CinematicEffects />
        </Suspense>
      </Canvas>
    </div>
  );
};
