import React, { useMemo } from 'react';
import * as THREE from 'three';
import { fbm, ridgeNoise, perlin2D } from '../utils/noise';

/**
 * Majestic Alpine Monolith Peaks:
 * Directly inspired by the reference video "the beauty of anime nature" (Anime Luna).
 * Features a towering sharp Matterhorn-style alpine horn in the north-northeast distance,
 * flanked by jagged snow-covered needles and layered mountain ridges with painted rock strata.
 */
export const AnimeAlpineHorizon: React.FC = () => {
  // 1. Hero Monolith Peak Geometry (North: x: 30, z: -480, height: 260m)
  const heroPeakGeometry = useMemo(() => {
    // Generate high-detail custom geological mountain mesh
    const width = 360;
    const depth = 320;
    const segments = 160;
    const geo = new THREE.PlaneGeometry(width, depth, segments, segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);

      // Radial distance from mountain horn center (x: 0, z: -20)
      const dist = Math.hypot(lx, lz + 20);

      // Matterhorn horn profile: exponential taper towards sky peak
      const hornBase = Math.exp(-Math.pow(dist / 95.0, 1.45)) * 240.0;
      
      // Secondary shoulder needles
      const shoulderLeft = Math.exp(-Math.hypot(lx + 70, lz + 10) / 45.0) * 165.0;
      const shoulderRight = Math.exp(-Math.hypot(lx - 55, lz + 35) / 50.0) * 145.0;

      // Sharp geological rock ridges and knife-edge arêtes
      const sharpArete = Math.abs(lx * 0.8 + (lz + 20) * 0.4);
      const spine = Math.exp(-sharpArete / 22.0) * 45.0;

      // Geological erosion gullies and rock fractures
      const rockStrata = ridgeNoise(lx * 0.018, lz * 0.018, 4) * 42.0;
      const rockGullies = fbm(lx * 0.035, lz * 0.035, 3) * 16.0;
      const microCrag = perlin2D(lx * 0.09, lz * 0.09) * 4.5;

      const totalHeight = hornBase + shoulderLeft + shoulderRight + spine + rockStrata + rockGullies + microCrag;
      pos.setY(i, Math.max(0, totalHeight));
    }

    geo.computeVertexNormals();
    return geo;
  }, []);

  // 2. Custom Anime Shading Material:
  // Features snow-line cap, granite rock face, sun-rim highlights, and aerial atmospheric perspective
  const mountainShader = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
        uSunColor: { value: new THREE.Color('#fff4e0') },
        uSkyColor: { value: new THREE.Color('#4d7ca6') },
        uShadowColor: { value: new THREE.Color('#1c2a38') },
        uRockLight: { value: new THREE.Color('#46505a') },
        uRockDark: { value: new THREE.Color('#222830') },
        uSnowColor: { value: new THREE.Color('#eef7ff') },
        uFogColor: { value: new THREE.Color('#cce2f0') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying float vHeight;

        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vNormal = normalize(normalMatrix * normal);
          vHeight = position.y;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uShadowColor;
        uniform vec3 uRockLight;
        uniform vec3 uRockDark;
        uniform vec3 uSnowColor;
        uniform vec3 uFogColor;

        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying float vHeight;

        void main() {
          vec3 n = normalize(vNormal);
          float slope = 1.0 - n.y;

          // 1. Anime Stylized Shading Bands (Ghibli / Shinkai light terminator)
          float NdotL = dot(n, uSunDir);
          float lightBand = smoothstep(-0.05, 0.15, NdotL);
          
          // 2. Granite Strata & Crevices
          vec3 rockColor = mix(uRockDark, uRockLight, lightBand * 0.7 + 0.3);

          // 3. Snow Coverage: accumulates on high peaks and gentler slopes
          float snowLine = smoothstep(115.0, 160.0, vHeight);
          float snowSlopeFactor = 1.0 - smoothstep(0.25, 0.65, slope);
          float snowAmount = clamp(snowLine * snowSlopeFactor * 1.3, 0.0, 1.0);

          // In anime nature, sunlit snow has brilliant white-gold glint
          vec3 snowSunlit = uSnowColor * (lightBand * 0.45 + 0.75);
          vec3 snowShadow = mix(uSnowColor, uSkyColor, 0.45) * 0.85;
          vec3 finalSnow = mix(snowShadow, snowSunlit, lightBand);

          vec3 baseColor = mix(rockColor, finalSnow, snowAmount);

          // Direct light vs cool blue sky bounce
          vec3 ambient = mix(uShadowColor, uSkyColor, n.y * 0.5 + 0.5);
          vec3 litColor = baseColor * (uSunColor * lightBand * 1.25 + ambient * 1.1);

          // Aerial Perspective / Distance Haze (Depth fading into anime azure sky)
          float dist = length(cameraPosition - vWorldPos);
          float haze = smoothstep(220.0, 750.0, dist);
          vec3 finalPixel = mix(litColor, uFogColor, haze * 0.78);

          gl_FragColor = vec4(finalPixel, 1.0);
        }
      `,
    });
  }, []);

  return (
    <group position={[35, 12, -490]}>
      {/* Towering Hero Peak */}
      <mesh geometry={heroPeakGeometry} material={mountainShader} receiveShadow />

      {/* Flanking Distant Western Ridge */}
      <mesh
        position={[-280, -15, -40]}
        rotation={[0, 0.35, 0]}
        scale={[0.85, 0.75, 0.85]}
        geometry={heroPeakGeometry}
        material={mountainShader}
        receiveShadow
      />

      {/* Flanking Distant Eastern Ridge */}
      <mesh
        position={[310, -30, 20]}
        rotation={[0, -0.45, 0]}
        scale={[0.92, 0.7, 0.92]}
        geometry={heroPeakGeometry}
        material={mountainShader}
        receiveShadow
      />
    </group>
  );
};
