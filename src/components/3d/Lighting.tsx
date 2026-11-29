import React, { useMemo } from 'react';
import { useWorldStore } from '../../store/worldStore';
import { TimeOfDay } from '../../types';

interface LightConfig {
  sunPosition: [number, number, number];
  sunColor: string;
  sunIntensity: number;
  skyColor: string;
  groundColor: string;
  hemiIntensity: number;
}

const LIGHTING_PRESETS: Record<TimeOfDay, LightConfig> = {
  dawn: {
    sunPosition: [120, 25, -90],
    sunColor: '#ff9d76',
    sunIntensity: 1.1,
    skyColor: '#6882a8',
    groundColor: '#2b332b',
    hemiIntensity: 0.6,
  },
  morning: {
    sunPosition: [80, 95, -70],
    sunColor: '#fff5df',
    sunIntensity: 1.5,
    skyColor: '#8ec5fc',
    groundColor: '#3d4d3d',
    hemiIntensity: 0.8,
  },
  noon: {
    sunPosition: [10, 180, 20],
    sunColor: '#ffffff',
    sunIntensity: 1.8,
    skyColor: '#bce0fd',
    groundColor: '#455945',
    hemiIntensity: 0.9,
  },
  golden_hour: {
    sunPosition: [-110, 38, -60],
    sunColor: '#ffad42',
    sunIntensity: 1.6,
    skyColor: '#fbc2eb',
    groundColor: '#3e2e28',
    hemiIntensity: 0.75,
  },
  sunset: {
    sunPosition: [-130, 15, -40],
    sunColor: '#ff5e3a',
    sunIntensity: 1.2,
    skyColor: '#a18cd1',
    groundColor: '#26222b',
    hemiIntensity: 0.55,
  },
  night: {
    sunPosition: [50, 80, 80], // Moonlight
    sunColor: '#9ec4f7',
    sunIntensity: 0.35,
    skyColor: '#0b132b',
    groundColor: '#070b14',
    hemiIntensity: 0.25,
  },
};

export const Lighting: React.FC = () => {
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);
  const config = useMemo(() => LIGHTING_PRESETS[timeOfDay] || LIGHTING_PRESETS.golden_hour, [timeOfDay]);

  return (
    <>
      {/* Directional Sun / Moon Light with Soft Shadows */}
      <directionalLight
        position={config.sunPosition}
        intensity={config.sunIntensity}
        color={config.sunColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={10}
        shadow-camera-far={450}
        shadow-camera-left={-120}
        shadow-camera-right={120}
        shadow-camera-top={120}
        shadow-camera-bottom={-120}
        shadow-bias={-0.0004}
      />

      {/* Natural Hemisphere Light (Sky bounce vs Earth bounce) */}
      <hemisphereLight
        args={[config.skyColor, config.groundColor, config.hemiIntensity]}
      />

      {/* Soft Ambient Fill */}
      <ambientLight intensity={0.25} color="#d4e0d7" />
    </>
  );
};
