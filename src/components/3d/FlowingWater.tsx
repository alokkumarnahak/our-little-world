import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { WATER_LEVEL } from '../../utils/terrainMath';
import { createWaterRippleTexture } from '../../utils/natureTextures';
import { useWorldStore } from '../../store/worldStore';

export const FlowingWater: React.FC = () => {
  const waterRef = useRef<Water>(null);
  const timeOfDay = useWorldStore((state) => state.settings.timeOfDay);

  const waterNormals = useMemo(() => createWaterRippleTexture(512), []);

  const waterGeo = useMemo(() => {
    return new THREE.PlaneGeometry(360, 360, 64, 64);
  }, []);

  const config = useMemo(() => {
    return {
      textureWidth: 512,
      textureHeight: 512,
      waterNormals,
      sunDirection: new THREE.Vector3(0.5, 0.7, 0.4).normalize(),
      sunColor: 0xfff2df,
      waterColor: 0x1b4742, // Alpine glacial river turquoise
      distortionScale: 3.2,
      fog: true,
    };
  }, [waterNormals]);

  // Animate water flow
  useFrame((_state, delta) => {
    if (waterRef.current) {
      waterRef.current.material.uniforms['time'].value += delta * 0.7;

      if (timeOfDay === 'dawn') {
        waterRef.current.material.uniforms['sunColor'].value.set('#ff9d76');
        waterRef.current.material.uniforms['waterColor'].value.set('#163533');
      } else if (timeOfDay === 'golden_hour') {
        waterRef.current.material.uniforms['sunColor'].value.set('#ffa640');
        waterRef.current.material.uniforms['waterColor'].value.set('#20453d');
      } else if (timeOfDay === 'sunset') {
        waterRef.current.material.uniforms['sunColor'].value.set('#ff5733');
        waterRef.current.material.uniforms['waterColor'].value.set('#1a2928');
      } else if (timeOfDay === 'night') {
        waterRef.current.material.uniforms['sunColor'].value.set('#7d9bc9');
        waterRef.current.material.uniforms['waterColor'].value.set('#061214');
      } else {
        waterRef.current.material.uniforms['sunColor'].value.set('#fff2de');
        waterRef.current.material.uniforms['waterColor'].value.set('#1b4742');
      }
    }
  });

  return (
    <primitive
      object={useMemo(() => {
        const obj = new Water(waterGeo, config);
        obj.rotation.x = -Math.PI / 2;
        obj.position.y = WATER_LEVEL;
        return obj;
      }, [waterGeo, config])}
      ref={waterRef}
    />
  );
};
