import React, { useMemo } from 'react';
import { useSanctuaryStore, resolveLowQuality } from '../store/sanctuaryStore';
import { TimeOfDay } from '../types';

interface LightConfig {
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  skyColor: string;
  groundColor: string;
  hemiIntensity: number;
  ambientIntensity: number;
}

const LIGHTING_PRESETS: Record<TimeOfDay, LightConfig> = {
  dawn: {
    sunPosition: [130, 38, 55],
    sunColor: '#ffad85',
    sunIntensity: 1.45,
    skyColor: '#8aa4cc',
    groundColor: '#3f4c3d',
    hemiIntensity: 0.92,
    ambientIntensity: 0.36,
  },
  morning: {
    sunPosition: [85, 118, 55],
    sunColor: '#fff6e3',
    sunIntensity: 1.75,
    skyColor: '#9dd0ff',
    groundColor: '#4c5e47',
    hemiIntensity: 1.05,
    ambientIntensity: 0.42,
  },
  noon: {
    sunPosition: [20, 200, 35],
    sunColor: '#ffffff',
    sunIntensity: 1.85,
    skyColor: '#c2e4ff',
    groundColor: '#566b4e',
    hemiIntensity: 1.05,
    ambientIntensity: 0.42,
  },
  golden_hour: {
    sunPosition: [-110, 46, 52],
    sunColor: '#ffbb63',
    sunIntensity: 1.85,
    skyColor: '#f0b6ba',
    groundColor: '#57463a',
    hemiIntensity: 1.02,
    ambientIntensity: 0.42,
  },
  sunset: {
    sunPosition: [-135, 24, 42],
    sunColor: '#ff7452',
    sunIntensity: 1.38,
    skyColor: '#ad7b94',
    groundColor: '#3b2c33',
    hemiIntensity: 0.78,
    ambientIntensity: 0.32,
  },
  night: {
    sunPosition: [60, 95, 90],
    sunColor: '#9dbbeb',
    sunIntensity: 0.45,
    skyColor: '#1a2a4d',
    groundColor: '#0e1624',
    hemiIntensity: 0.38,
    ambientIntensity: 0.18,
  },
};

export const Lighting: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const qualityPreset = useSanctuaryStore((state) => state.qualityPreset);
  const isLowQuality = resolveLowQuality(qualityPreset);
  const shadowSize = isLowQuality ? 1024 : 1536;
  const config = useMemo(() => LIGHTING_PRESETS[timeOfDay] || LIGHTING_PRESETS.golden_hour, [timeOfDay]);

  return (
    <>
      <directionalLight
        position={config.sunPosition}
        intensity={config.sunIntensity}
        color={config.sunColor}
        castShadow
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-near={10}
        shadow-camera-far={540}
        shadow-camera-left={-185}
        shadow-camera-right={185}
        shadow-camera-top={185}
        shadow-camera-bottom={-185}
        shadow-bias={-0.0005}
        shadow-normalBias={0.12}
      />

      <hemisphereLight
        args={[config.skyColor, config.groundColor, config.hemiIntensity]}
      />

      {/* Soft sky-scattered atmospheric fill from southern sky so north cliffs & hillsides stay luminous */}
      <directionalLight
        position={[55, 62, 115]}
        intensity={timeOfDay === 'night' ? 0.22 : 0.62}
        color={config.skyColor}
      />

      <ambientLight intensity={config.ambientIntensity} color="#d9e5dc" />
    </>
  );
};
