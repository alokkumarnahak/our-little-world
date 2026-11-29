import React from 'react';
import { EffectComposer, Bloom, Vignette, N8AO } from '@react-three/postprocessing';

const AnyVignette = Vignette as any;
const AnyBloom = Bloom as any;
const AnyN8AO = N8AO as any;

export const CinematicEffects: React.FC = () => {
  return (
    <EffectComposer multisampling={4}>
      {/* High-fidelity contact shadows in rock crevices & under foliage */}
      <AnyN8AO
        aoRadius={1.8}
        intensity={1.6}
        distanceFalloff={0.4}
        color="#08100c"
      />

      {/* Gentle sunlight bloom on water glints & horizon */}
      <AnyBloom
        luminanceThreshold={0.85}
        luminanceSmoothing={0.25}
        intensity={0.35}
        mipmapBlur
      />

      {/* Natural camera lens vignette */}
      <AnyVignette
        eskil={false}
        offset={0.22}
        darkness={0.45}
      />
    </EffectComposer>
  );
};
