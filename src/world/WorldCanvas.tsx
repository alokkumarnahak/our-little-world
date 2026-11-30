import React, { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { SkyAtmosphere } from './SkyAtmosphere';
import { VolumetricGodRays } from './VolumetricGodRays';
import { Lighting } from './Lighting';
import { EarthLandscape } from './EarthLandscape';
import { TransparentRiver } from './TransparentRiver';
import { NaturalWaterfall } from './NaturalWaterfall';
import { PhotorealisticGrass } from './PhotorealisticGrass';
import { ForestGroves } from './ForestGroves';
import { AtmosphericClouds } from './AtmosphericClouds';
import { LivingFauna } from './LivingFauna';
import { AirborneAtmosphere } from './AirborneAtmosphere';
import { RestingSpots } from '../sanctuary/RestingSpots';
import { SharedPresence } from '../sanctuary/SharedPresence';
import { NatureControls } from '../controls/NatureControls';

export const WorldCanvas: React.FC = () => {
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

          {/* Volumetric Crepuscular Sun Rays & Low-Lying Valley Mist */}
          <VolumetricGodRays />

          {/* Photometric Cinematic Lighting & Ambient Bounce */}
          <Lighting />

          {/* Continuous Alpine Valley & Mountain Panorama (360x360 High-Res Mesh) */}
          <EarthLandscape />

          {/* Crystal-Clear Flowing River & Lake Water */}
          <TransparentRiver />

          {/* Cascading Mountain Waterfall, Mist Spray & Gorge */}
          <NaturalWaterfall />

          {/* High-Fidelity 3D Curved Grass Tufts with Subsurface Scattering & Wind Waves */}
          <PhotorealisticGrass />

          {/* Dense Botanical Multi-Species Forest, Ferns, Logs & Wildflowers */}
          <ForestGroves />

          {/* Drifting Volumetric Cloud Formations */}
          <AtmosphericClouds />

          {/* Wildlife: Butterflies, Soaring Birds & Fireflies */}
          <LivingFauna />

          {/* Airborne Pollen Motes & Weather Rain */}
          <AirborneAtmosphere />

          {/* Sanctuary Spots: Lakeside Campfire & Benches, Footbridge */}
          <RestingSpots />

          {/* Two-Person Presence Representation */}
          <SharedPresence />

          {/* Grounded Human Perspective & Locomotion */}
          <NatureControls />
        </Suspense>
      </Canvas>
    </div>
  );
};
