import React, { useMemo } from 'react';
import { Sky, Stars } from '@react-three/drei';
import { useWorldStore } from '../../store/worldStore';
import { TimeOfDay } from '../../types';

interface SkyConfig {
  sunPosition: [number, number, number];
  turbidity: number;
  rayleigh: number;
  mieCoefficient: number;
  mieDirectionalG: number;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  showStars: boolean;
}

const SKY_PRESETS: Record<TimeOfDay, SkyConfig> = {
  dawn: {
    sunPosition: [120, 18, -90],
    turbidity: 4.2,
    rayleigh: 2.5,
    mieCoefficient: 0.006,
    mieDirectionalG: 0.85,
    fogColor: '#7a7a8d',
    fogNear: 30,
    fogFar: 280,
    showStars: false,
  },
  morning: {
    sunPosition: [80, 95, -70],
    turbidity: 2.1,
    rayleigh: 0.8,
    mieCoefficient: 0.004,
    mieDirectionalG: 0.8,
    fogColor: '#b7d5eb',
    fogNear: 45,
    fogFar: 360,
    showStars: false,
  },
  noon: {
    sunPosition: [10, 180, 20],
    turbidity: 1.5,
    rayleigh: 0.5,
    mieCoefficient: 0.003,
    mieDirectionalG: 0.78,
    fogColor: '#cce6f8',
    fogNear: 60,
    fogFar: 420,
    showStars: false,
  },
  golden_hour: {
    sunPosition: [-110, 28, -60],
    turbidity: 5.5,
    rayleigh: 3.2,
    mieCoefficient: 0.008,
    mieDirectionalG: 0.88,
    fogColor: '#e0a98b',
    fogNear: 35,
    fogFar: 300,
    showStars: false,
  },
  sunset: {
    sunPosition: [-130, 8, -40],
    turbidity: 8.0,
    rayleigh: 4.5,
    mieCoefficient: 0.012,
    mieDirectionalG: 0.92,
    fogColor: '#8a5c68',
    fogNear: 25,
    fogFar: 250,
    showStars: true,
  },
  night: {
    sunPosition: [50, 80, 80],
    turbidity: 1.0,
    rayleigh: 0.1,
    mieCoefficient: 0.001,
    mieDirectionalG: 0.6,
    fogColor: '#0a101d',
    fogNear: 20,
    fogFar: 220,
    showStars: true,
  },
};

export const SkyAtmosphere: React.FC = () => {
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);
  const weather = useWorldStore((state) => state.settings.weather);

  const config = useMemo(() => {
    const base = SKY_PRESETS[timeOfDay] || SKY_PRESETS.golden_hour;
    // Weather adjustments
    if (weather === 'misty') {
      return {
        ...base,
        turbidity: base.turbidity + 4,
        fogNear: 15,
        fogFar: 140,
        fogColor: '#96a1a8',
      };
    }
    return base;
  }, [timeOfDay, weather]);

  return (
    <>
      {/* Three.js Fog blending distant mountains with sky */}
      <fog attach="fog" args={[config.fogColor, config.fogNear, config.fogFar]} />

      {/* Atmospheric Sky */}
      <Sky
        distance={450000}
        sunPosition={config.sunPosition}
        inclination={0}
        azimuth={0.25}
        turbidity={config.turbidity}
        rayleigh={config.rayleigh}
        mieCoefficient={config.mieCoefficient}
        mieDirectionalG={config.mieDirectionalG}
      />

      {/* Night Sky Stars */}
      {config.showStars && (
        <Stars
          radius={280}
          depth={80}
          count={3500}
          factor={4}
          saturation={0.5}
          fade
          speed={0.5}
        />
      )}
    </>
  );
};
