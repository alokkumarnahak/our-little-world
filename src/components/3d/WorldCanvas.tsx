import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { SkyAtmosphere } from './SkyAtmosphere';
import { Lighting } from './Lighting';
import { ValleyTerrain } from './ValleyTerrain';
import { FlowingWater } from './FlowingWater';
import { InstancedFoliage } from './InstancedFoliage';
import { MountainRange } from './MountainRange';
import { ExplorationController } from './ExplorationController';

export const WorldCanvas: React.FC = () => {
  return (
    <div className="w-full h-full relative cursor-grab active:cursor-grabbing">
      <Canvas
        camera={{ position: [0, 8.5, 24], fov: 58, near: 0.1, far: 800 }}
        shadows={{ type: THREE.PCFSoftShadowMap }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
          powerPreference: 'high-performance',
        }}
        dpr={[1, 2]}
      >
        <Suspense fallback={null}>
          {/* Atmospheric Sky, Stars, & Distance Fog */}
          <SkyAtmosphere />

          {/* Cinematic Sunlight, Shadows & Ambient Bounce */}
          <Lighting />

          {/* Valley Floor & Mountain Ridges with Procedural Biome Shading */}
          <ValleyTerrain />

          {/* Animated River & Lake Surface */}
          <FlowingWater />

          {/* Instanced Swaying Grass, Wildflowers & Forest Trees */}
          <InstancedFoliage />

          {/* Distant Mountain Silhouettes */}
          <MountainRange />

          {/* Camera Exploration & Player Locomotion */}
          <ExplorationController />
        </Suspense>
      </Canvas>
    </div>
  );
};
