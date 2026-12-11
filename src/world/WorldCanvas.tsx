import React, { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { SkyAtmosphere } from './SkyAtmosphere';
import { VolumetricGodRays } from './VolumetricGodRays';
import { Lighting } from './Lighting';
import { EarthLandscape } from './EarthLandscape';
import { TransparentRiver } from './TransparentRiver';
import { RiverbedDetails } from './RiverbedDetails';
import { NaturalWaterfall } from './NaturalWaterfall';
import { PhotorealisticGrass } from './PhotorealisticGrass';
import { ForestGroves } from './ForestGroves';
import { AnimeCloudscape } from './AnimeCloudscape';
import { AnimeAlpineHorizon } from './AnimeAlpineHorizon';
import { HillsideTrailAndMonolith } from './HillsideTrailAndMonolith';
import { LivingFauna } from './LivingFauna';
import { RomanticScenery } from './RomanticScenery';
import { SakuraHillRegion } from './regions/SakuraHillRegion';
import { LavenderTerraceRegion } from './regions/LavenderTerraceRegion';
import { AutumnMapleRegion } from './regions/AutumnMapleRegion';
import { BambooHollowRegion } from './regions/BambooHollowRegion';
import { SeaBeachRegion } from './regions/SeaBeachRegion';
import { SanctuaryTrailsAndBridges } from './SanctuaryTrailsAndBridges';
import { ValleyCopsesAndOutcrops } from './ValleyCopsesAndOutcrops';
import { RestingSpots } from '../sanctuary/RestingSpots';
import { SharedPresence } from '../sanctuary/SharedPresence';
import { PlayerCharacter } from '../sanctuary/PlayerCharacter';
import { NatureControls } from '../controls/NatureControls';
import { useSanctuaryStore, resolveLowQuality } from '../store/sanctuaryStore';

export const WorldCanvas: React.FC = () => {
  const qualityPreset = useSanctuaryStore((s) => s.qualityPreset);
  const isLowQuality = resolveLowQuality(qualityPreset);

  const dpr = useMemo(() => {
    if (typeof window === 'undefined') return 1;
    const native = window.devicePixelRatio || 1;
    return Math.min(native, isLowQuality ? 1.25 : 1.75);
  }, [isLowQuality]);

  return (
    <div className="w-full h-full relative cursor-grab active:cursor-grabbing">
      <Canvas
        camera={{ position: [0, 8.5, 24], fov: 50, near: 0.1, far: 1400 }}
        shadows={{ type: THREE.PCFShadowMap }}
        gl={{
          antialias: !isLowQuality,
          precision: 'highp',
          alpha: false,
          stencil: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
          powerPreference: 'default',
        }}
        dpr={dpr}
      >
        <Suspense fallback={null}>
          {/* Atmospheric Sky, Stars & Distance Fog */}
          <SkyAtmosphere />

          {/* Volumetric Crepuscular Sun Rays & Low-Lying Valley Mist (skipped on Low quality) */}
          {!isLowQuality && <VolumetricGodRays />}

          {/* Photometric Cinematic Lighting & Ambient Bounce */}
          <Lighting />

          {/* Continuous Alpine Valley & Mountain Panorama (360x360 High-Res Mesh) */}
          <EarthLandscape />

          {/* Majestic Alpine Monolith Peak & Horizon Panorama (from anime nature reference) */}
          <AnimeAlpineHorizon />

          {/* Hillside Trail & Ancient Stone Waymarker Obelisk */}
          <HillsideTrailAndMonolith />

          {/* Crystal-Clear Flowing River & Lake Water */}
          <TransparentRiver />

          {/* Natural Riverbed Cobbles, Stepping Stones & Current Wakes */}
          <RiverbedDetails />

          {/* Cascading Mountain Waterfall, Mist Spray & Gorge */}
          <NaturalWaterfall />

          {/* High-Fidelity 3D Curved Grass Tufts with Subsurface Scattering & Wind Waves */}
          <PhotorealisticGrass />

          {/* Dense Botanical Multi-Species Forest, Ferns, Logs & Wildflowers */}
          <ForestGroves />

          {/* Ghibli-Style Layered Cumulus & Horizon Cloudscape */}
          <AnimeCloudscape />

          {/* Wildlife: Butterflies, Soaring Birds & Fireflies */}
          <LivingFauna />

          {/* Waterfront Scenery: Weeping Willows, Water Lilies & Distant Sky Lanterns */}
          <RomanticScenery />

          {/* Region 2 Expansion: West Sakura Blossom Hill & Garden Arbor */}
          <SakuraHillRegion />

          {/* Region 3 Expansion: East Sunlit Lavender & Sunset Terraces */}
          <LavenderTerraceRegion />

          {/* Region 4 Expansion: South Autumn Maple & Lantern Creek */}
          <AutumnMapleRegion />

          {/* Region 5 Expansion: South-East Moonlit Firefly & Bamboo Hollow */}
          <BambooHollowRegion />

          {/* Region 6 Expansion: South-West Golden Crescent Sea Beach */}
          <SeaBeachRegion />

          {/* Unified Trail Network & Southern Maple Creek Footbridge */}
          <SanctuaryTrailsAndBridges />

          {/* Valley Micro-Topography: Meadow Copses, Granite Outcrops & Wildflowers */}
          <ValleyCopsesAndOutcrops />

          {/* Sanctuary Spots: Lakeside Campfire & Benches, Footbridge */}
          <RestingSpots />

          {/* User's 3D Traveler Character */}
          <PlayerCharacter />

          {/* Two-Person Presence Representation */}
          <SharedPresence />

          {/* Grounded Human Perspective & Locomotion */}
          <NatureControls />
        </Suspense>
      </Canvas>
    </div>
  );
};
