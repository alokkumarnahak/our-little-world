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
    sunPosition: [140, 28, -100],
    sunColor: '#ff9d76',
    sunIntensity: 1.15,
    skyColor: '#637996',
    groundColor: '#283028',
    hemiIntensity: 0.65,
  },
  morning: {
    sunPosition: [90, 110, -80],
    sunColor: '#fff5df',
    sunIntensity: 1.5,
    skyColor: '#8ec5fc',
    groundColor: '#3d4d3d',
    hemiIntensity: 0.8,
  },
  noon: {
    sunPosition: [15, 200, 25],
    sunColor: '#ffffff',
    sunIntensity: 1.7,
    skyColor: '#bce0fd',
    groundColor: '#455945',
    hemiIntensity: 0.85,
  },
  golden_hour: {
    sunPosition: [-120, 36, -65],
    sunColor: '#ffaa44',
    sunIntensity: 1.55,
    skyColor: '#e098a8',
    groundColor: '#3d302a',
    hemiIntensity: 0.72,
  },
  sunset: {
    sunPosition: [-140, 14, -45],
    sunColor: '#ff5c3b',
    sunIntensity: 1.15,
    skyColor: '#8a627a',
    groundColor: '#252028',
    hemiIntensity: 0.52,
  },
  night: {
    sunPosition: [60, 90, 90],
    sunColor: '#8eaedb',
    sunIntensity: 0.3,
    skyColor: '#0b1328',
    groundColor: '#070b12',
    hemiIntensity: 0.22,
  },
};

export const Lighting: React.FC = () => {
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);
  const config = useMemo(() => LIGHTING_PRESETS[timeOfDay] || LIGHTING_PRESETS.golden_hour, [timeOfDay]);

  return (
    <>
      <directionalLight
        position={config.sunPosition}
        intensity={config.sunIntensity}
        color={config.sunColor}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={10}
        shadow-camera-far={480}
        shadow-camera-left={-130}
        shadow-camera-right={130}
        shadow-camera-top={130}
        shadow-camera-bottom={-130}
        shadow-bias={-0.0003}
      />

      <hemisphereLight
        args={[config.skyColor, config.groundColor, config.hemiIntensity]}
      />

      <ambientLight intensity={0.2} color="#cddad0" />
    </>
  );
};
