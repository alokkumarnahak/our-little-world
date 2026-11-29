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
    sunPosition: [140, 20, -100],
    turbidity: 3.5,
    rayleigh: 2.2,
    mieCoefficient: 0.005,
    mieDirectionalG: 0.85,
    fogColor: '#7a8594',
    fogNear: 35,
    fogFar: 360,
    showStars: false,
  },
  morning: {
    sunPosition: [90, 110, -80],
    turbidity: 2.0,
    rayleigh: 0.7,
    mieCoefficient: 0.003,
    mieDirectionalG: 0.8,
    fogColor: '#c5dcee',
    fogNear: 55,
    fogFar: 440,
    showStars: false,
  },
  noon: {
    sunPosition: [15, 200, 25],
    turbidity: 1.4,
    rayleigh: 0.45,
    mieCoefficient: 0.002,
    mieDirectionalG: 0.76,
    fogColor: '#cde4f4',
    fogNear: 70,
    fogFar: 500,
    showStars: false,
  },
  golden_hour: {
    sunPosition: [-120, 32, -65],
    turbidity: 4.8,
    rayleigh: 2.8,
    mieCoefficient: 0.007,
    mieDirectionalG: 0.88,
    fogColor: '#dfa68e',
    fogNear: 40,
    fogFar: 380,
    showStars: false,
  },
  sunset: {
    sunPosition: [-140, 10, -45],
    turbidity: 7.2,
    rayleigh: 4.0,
    mieCoefficient: 0.011,
    mieDirectionalG: 0.92,
    fogColor: '#8a596c',
    fogNear: 30,
    fogFar: 320,
    showStars: true,
  },
  night: {
    sunPosition: [60, 90, 90],
    turbidity: 1.0,
    rayleigh: 0.1,
    mieCoefficient: 0.001,
    mieDirectionalG: 0.6,
    fogColor: '#0a111e',
    fogNear: 25,
    fogFar: 260,
    showStars: true,
  },
};

export const SkyAtmosphere: React.FC = () => {
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);
  const weather = useWorldStore((state) => state.settings.weather);

  const config = useMemo(() => {
    const base = SKY_PRESETS[timeOfDay] || SKY_PRESETS.golden_hour;
    if (weather === 'misty') {
      return {
        ...base,
        turbidity: base.turbidity + 3.5,
        fogNear: 15,
        fogFar: 160,
        fogColor: '#98a5ad',
      };
    }
    return base;
  }, [timeOfDay, weather]);

  return (
    <>
      <fog attach="fog" args={[config.fogColor, config.fogNear, config.fogFar]} />

      <Sky
        distance={450000}
        sunPosition={config.sunPosition}
        turbidity={config.turbidity}
        rayleigh={config.rayleigh}
        mieCoefficient={config.mieCoefficient}
        mieDirectionalG={config.mieDirectionalG}
      />

      {config.showStars && (
        <Stars
          radius={320}
          depth={90}
          count={3800}
          factor={4}
          saturation={0.4}
          fade
          speed={0.4}
        />
      )}
    </>
  );
};
