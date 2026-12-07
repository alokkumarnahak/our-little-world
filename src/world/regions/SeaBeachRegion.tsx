import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../../utils/terrainMath';
import { useSanctuaryStore } from '../../store/sanctuaryStore';
import { RestingSpot } from '../../types';
import { REGION_CENTERS } from './regionRegistry';

const [BEACH_CX, BEACH_CZ] = REGION_CENTERS.beach;
const BAY_X = -410;
const BAY_Z = 370;

// Place beachfront bench & campfire 22m inland from seaCoord=0 (-365, 325) on guaranteed dry sand
const SPOT_X = -349.2;
const SPOT_Z = 309.8;
const SPOT_Y = getTerrainHeight(SPOT_X, SPOT_Z);
// Face SW directly out toward the open sea horizon
const SPOT_ROT_Y = Math.atan2(-0.72, 0.69);

export const SEA_BEACH_SPOT: RestingSpot = {
  id: 'sea_beach_campfire',
  name: 'Golden Crescent Sea Beach',
  position: [SPOT_X, SPOT_Y + 1.15, SPOT_Z],
  lookAt: [SPOT_X - 18.0, SPOT_Y + 0.35, SPOT_Z + 17.2],
  description:
    'A golden sandy coastline opening out to an endless turquoise-sapphire sea horizon, with rolling surf, coastal palms, and a beachside campfire.',
};

/**
 * Region 6: South-West Golden Crescent Sea Beach (`center: [-235, 240]`)
 * - 165m × 165m animated open ocean & rolling shoreline surf shader
 * - 18 swaying coastal palm trees along the upper sandy dune crescent
 * - Beachfront driftwood log bench & flickering stone-ringed campfire
 * - Smooth coastal boulders, weathered driftwood & 9 wheeling seagulls
 */
export const SeaBeachRegion: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  const gullsRef = useRef<THREE.Group>(null);
  const flameRef = useRef<THREE.Mesh>(null);
  const sailboatRef = useRef<THREE.Group>(null);
  const palmsRef = useRef<THREE.Group>(null);

  // 1. Nearshore Surf & Wave Geometry (960m along full coastline x 202m offshore) + Open Horizon Ocean
  const oceanGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(960, 202, 360, 110);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const depths = new Float32Array(pos.count);

    const len = Math.hypot(-0.72, 0.69);
    const nx = -0.72 / len;
    const nz = 0.69 / len;
    const tx = 0.69 / len;
    const tz = 0.72 / len;

    for (let i = 0; i < pos.count; i++) {
      const along = pos.getX(i);
      const seaDist = pos.getZ(i) + 89.0; // spans seaCoord in [-12, +190]
      const wx = -365.0 + along * tx + seaDist * nx;
      const wz = 325.0 + along * tz + seaDist * nz;
      pos.setX(i, wx);
      pos.setZ(i, wz);

      const bedY = getTerrainHeight(wx, wz);
      depths[i] = Math.max(-0.6, WATER_LEVEL - bedY);
    }

    pos.needsUpdate = true;
    geo.setAttribute('aDepth', new THREE.BufferAttribute(depths, 1));
    geo.computeBoundingSphere();
    return geo;
  }, []);

  const oceanUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.72, 0.28, 0.55).normalize() },
      uSunColor: { value: new THREE.Color('#ffd599') },
      uSkyColor: { value: new THREE.Color('#7aa9cf') },
      uFogColor: { value: new THREE.Color('#dfb4a6') },
      uShallowColor: { value: new THREE.Color('#38cfc0') },
      uDeepColor: { value: new THREE.Color('#0a4a6e') },
    }),
    []
  );

  const oceanMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: oceanUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute float aDepth;
        uniform float uTime;
        varying float vDepth;
        varying vec2 vWorldXZ;
        varying vec3 vWaveNorm;
        varying float vWaveCrest;
        varying float vSwashPhase;

        void main() {
          vDepth = aDepth;
          vec3 p = position;
          vec4 worldPos = modelMatrix * vec4(p, 1.0);
          vWorldXZ = worldPos.xz;

          // Shoreward coordinates: seaCoord increases offshore, along runs parallel to the bay
          float seaCoord = (worldPos.x + 365.0) * -0.72 + (worldPos.z - 325.0) * 0.69;
          float along = (worldPos.x + 365.0) * 0.69 + (worldPos.z - 325.0) * 0.72;

          // Shoaling envelope: full swell offshore, peaking in 0.5..3m depth, tapering at water's edge
          float swellMask = smoothstep(0.02, 0.9, aDepth);
          float shoalBoost = 1.0 + smoothstep(3.8, 0.7, aDepth) * 0.45 * smoothstep(0.05, 0.45, aDepth);

          // 3 layered shoreward rolling wave trains
          float phase1 = seaCoord * 0.24 + uTime * 1.65 + sin(along * 0.035) * 1.1;
          float phase2 = seaCoord * 0.44 + along * 0.11 + uTime * 2.25;
          float phase3 = seaCoord * 0.82 - along * 0.17 + uTime * 3.05;

          float h1 = sin(phase1) * 0.24 * shoalBoost;
          float h2 = sin(phase2) * 0.095;
          float h3 = sin(phase3) * 0.04;
          float waveH = (h1 + h2 + h3) * swellMask;

          // Subtle Gerstner horizontal surge pinching wave crests shoreward
          float surge = cos(phase1) * 0.22 * swellMask;
          p.x += (-0.72) * surge;
          p.z += (0.69) * surge;
          p.y += waveH;

          // Analytical surface normal along shoreward & alongshore axes
          float dSdSea = (cos(phase1) * 0.24 * 0.24 * shoalBoost + cos(phase2) * 0.095 * 0.44 + cos(phase3) * 0.04 * 0.82) * swellMask;
          float dSdAlong = (cos(phase1) * 0.24 * shoalBoost * cos(along * 0.035) * 0.038 + cos(phase2) * 0.095 * 0.11 - cos(phase3) * 0.04 * 0.17) * swellMask;
          float dwdx = dSdSea * (-0.72) + dSdAlong * 0.69;
          float dwdz = dSdSea * 0.69 + dSdAlong * 0.72;
          vWaveNorm = normalize(vec3(-dwdx, 1.0, -dwdz));

          vWaveCrest = clamp((sin(phase1) * 0.7 + sin(phase2) * 0.3) * swellMask, 0.0, 1.0);
          vSwashPhase = sin(phase1);

          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uFogColor;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        varying float vDepth;
        varying vec2 vWorldXZ;
        varying vec3 vWaveNorm;
        varying float vWaveCrest;
        varying float vSwashPhase;

        float seaHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float seaNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(seaHash(i), seaHash(i + vec2(1.0, 0.0)), f.x),
            mix(seaHash(i + vec2(0.0, 1.0)), seaHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          float seaCoord = (vWorldXZ.x + 365.0) * -0.72 + (vWorldXZ.y - 325.0) * 0.69;
          if (vDepth <= -0.04 || seaCoord < -8.0) discard;

          float depthT = smoothstep(0.04, 4.2, vDepth);
          vec3 baseCol = mix(uShallowColor, uDeepColor, depthT);

          // Translucent aquamarine subsurface glow through sunlit wave crests
          float sss = pow(max(0.0001, vWaveCrest), 1.6) * smoothstep(3.8, 0.35, vDepth);
          baseCol += vec3(0.14, 0.52, 0.48) * sss * 0.65;

          // Multi-scale procedural ripple normals (zero grid aliasing)
          vec2 uv1 = vWorldXZ * 0.38 + vec2(uTime * 0.22, -uTime * 0.18);
          vec2 uv2 = vWorldXZ * 0.85 - vec2(uTime * 0.16, uTime * 0.26);
          float nx = (seaNoise(uv1) - 0.5) * 0.18 + (seaNoise(uv2) - 0.5) * 0.11;
          float nz = (seaNoise(uv1 + 7.3) - 0.5) * 0.18 + (seaNoise(uv2 + 3.1) - 0.5) * 0.11;
          vec3 N = normalize(vWaveNorm + vec3(nx, 0.0, nz));

          // Shallow sand-ripple caustics in clear turquoise water
          float caustic = pow(max(0.0001, seaNoise(vWorldXZ * 0.55 + vec2(uTime * 0.18, -uTime * 0.14))), 3.0);
          baseCol += uSunColor * caustic * 0.16 * smoothstep(2.0, 0.12, vDepth);

          // Schlick Fresnel sky reflection + directional sun-path glints
          vec3 camPos = cameraPosition;
          vec3 worldPt = vec3(vWorldXZ.x, ${WATER_LEVEL.toFixed(2)}, vWorldXZ.y);
          vec3 viewDir = normalize(camPos - worldPt);
          float cosTheta = max(dot(viewDir, N), 0.0);
          float fresnel = 0.03 + 0.97 * pow(max(0.0001, 1.0 - cosTheta), 4.2);

          vec3 skyRefl = mix(uSkyColor, uSunColor, 0.36);
          vec3 col = mix(baseCol, skyRefl, fresnel * 0.74);

          vec3 halfVec = normalize(uSunDir + viewDir);
          float NdotH = max(dot(N, halfVec), 0.0001);
          float sunPath = pow(NdotH, 160.0) * 2.2 + pow(NdotH, 28.0) * 0.28;
          col += uSunColor * sunPath * smoothstep(0.08, 0.8, vDepth);

          // Breaking wave-crest whitecaps in shallow surf zone + lacy shore swash
          float lace = seaNoise(vWorldXZ * 0.55 + vec2(uTime * 0.12, -uTime * 0.12));
          float breakerZone = smoothstep(2.4, 0.35, vDepth) * smoothstep(0.08, 0.35, vDepth);
          float crestWhitecap = smoothstep(0.56, 0.88, vWaveCrest + lace * 0.25) * breakerZone;

          float swashZone = smoothstep(0.58, -0.02, vDepth);
          float swashWave = smoothstep(0.32, 0.88, 0.5 + 0.5 * sin(vDepth * 14.0 - uTime * 2.4 + lace * 2.2) + vSwashPhase * 0.18);
          float shoreEdge = smoothstep(0.16, 0.0, vDepth) * smoothstep(0.28, 0.75, lace + 0.35);
          float foam = clamp(max(crestWhitecap * 0.88, swashZone * max(swashWave, shoreEdge)), 0.0, 1.0);
          col = mix(col, vec3(0.97, 0.99, 1.0), foam * 0.82);

          // Subtle atmospheric blend at outer edge
          float dist = length(camPos - worldPt);
          float haze = smoothstep(140.0, 520.0, dist);
          col = mix(col, uFogColor, haze * 0.45);

          float edgeFade = 1.0 - smoothstep(135.0, 185.0, seaCoord);
          float alpha = smoothstep(-0.02, 0.20, vDepth) * mix(0.76, 0.97, depthT);
          alpha = max(alpha, foam * 0.85 * smoothstep(-0.03, 0.04, vDepth)) * edgeFade;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }, [oceanUniforms]);

  const horizonOceanMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: oceanUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vWorldXZ;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldXZ = worldPos.xz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uFogColor;
        uniform vec3 uDeepColor;
        varying vec2 vWorldXZ;

        float hHash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float hNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hHash(i), hHash(i + vec2(1.0, 0.0)), f.x),
            mix(hHash(i + vec2(0.0, 1.0)), hHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }

        void main() {
          float seaCoord = (vWorldXZ.x + 365.0) * -0.72 + (vWorldXZ.y - 325.0) * 0.69;
          if (seaCoord < 130.0) discard;

          vec3 worldPt = vec3(vWorldXZ.x, ${(WATER_LEVEL - 0.04).toFixed(2)}, vWorldXZ.y);
          float dist = length(cameraPosition - worldPt);
          vec3 viewDir = normalize(cameraPosition - worldPt);

          // Distance-attenuated wave normal so horizon stays silky smooth with zero grid dots
          float detailFade = 1.0 - smoothstep(120.0, 480.0, dist);
          vec2 uv1 = vWorldXZ * 0.24 + vec2(uTime * 0.18, -uTime * 0.14);
          float nx = (hNoise(uv1) - 0.5) * 0.14 * detailFade;
          float nz = (hNoise(uv1 + 5.7) - 0.5) * 0.14 * detailFade;
          vec3 N = normalize(vec3(nx, 1.0, nz));

          float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(viewDir, N), 0.0), 4.0);
          vec3 skyRefl = mix(uSkyColor, uSunColor, 0.36);
          vec3 col = mix(uDeepColor, skyRefl, fresnel * 0.8);

          vec3 halfVec = normalize(uSunDir + viewDir);
          float NdotH = max(dot(N, halfVec), 0.0);
          float sunPath = pow(NdotH, 140.0) * 1.8 + pow(NdotH, 24.0) * 0.24;
          col += uSunColor * sunPath;

          // Seamless atmospheric horizon mist blend into the sky
          float horizonHaze = smoothstep(220.0, 880.0, dist);
          col = mix(col, uFogColor, horizonHaze * 0.88);

          float fadeIn = smoothstep(130.0, 175.0, seaCoord);
          gl_FragColor = vec4(col, 0.97 * fadeIn);
        }
      `,
    });
  }, [oceanUniforms]);

  // 2. 18 Swaying Curved Coconut Palms along the Golden Coastline Dune (-365, 325)
  const palms = useMemo(() => {
    const list: Array<{ x: number; y: number; z: number; h: number; lean: number; rotY: number }> = [];
    for (let i = 0; i < 18; i++) {
      const along = -82 + (i / 17) * 164;
      const inland = 18 + (i % 3) * 9.5 + Math.sin(i * 1.7) * 3.0;
      // Coastline tangent: (0.69, 0.72), inward normal: (0.72, -0.69)
      const x = -365 + along * 0.69 + inland * 0.72;
      const z = 325 + along * 0.72 + inland * -0.69;
      if (Math.hypot(x - SPOT_X, z - SPOT_Z) < 6.5) continue;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.35) continue;
      list.push({
        x,
        y,
        z,
        h: 6.2 + (i % 4) * 1.15,
        lean: 0.16 + (i % 3) * 0.055,
        rotY: Math.atan2(-0.72, 0.69) + ((i % 5) - 2) * 0.16,
      });
    }
    return list;
  }, []);

  // 2b. Coastal Dune Grass Tufts & Seashells
  const duneTufts = useMemo(() => {
    const tufts: Array<{ x: number; y: number; z: number; s: number; rotY: number }> = [];
    for (let i = 0; i < 42; i++) {
      const along = -86 + (i / 41) * 172 + Math.sin(i * 2.3) * 2.2;
      const inland = 28 + (i % 4) * 6.8 + Math.cos(i * 1.9) * 2.5;
      const x = -365 + along * 0.69 + inland * 0.72;
      const z = 325 + along * 0.72 + inland * -0.69;
      if (Math.hypot(x - SPOT_X, z - SPOT_Z) < 5.0) continue;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.6) continue;
      tufts.push({
        x,
        y,
        z,
        s: 0.75 + (i % 3) * 0.28,
        rotY: (i * 1.37) % (Math.PI * 2),
      });
    }
    return tufts;
  }, []);

  const tideShells = useMemo(() => {
    const shells: Array<{ x: number; y: number; z: number; rotY: number; isStar: boolean; color: string }> = [];
    const palette = ['#f4ead8', '#edd7c4', '#e4b89e', '#d9cbb8'];
    for (let i = 0; i < 18; i++) {
      const along = -55 + (i / 17) * 110;
      const inland = 3.5 + (i % 4) * 2.1;
      const x = -365 + along * 0.69 + inland * 0.72;
      const z = 325 + along * 0.72 + inland * -0.69;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL - 0.05 || y > WATER_LEVEL + 0.85) continue;
      shells.push({
        x,
        y,
        z,
        rotY: (i * 1.7) % (Math.PI * 2),
        isStar: i % 6 === 2,
        color: i % 6 === 2 ? '#d97652' : palette[i % palette.length],
      });
    }
    return shells;
  }, []);

  // 2c. Coastal Sea-Grape Shrubs along Upper Dunes & Headland Bluffs
  const coastalShrubs = useMemo(() => {
    const shrubs: Array<{ x: number; y: number; z: number; s: number; rotY: number }> = [];
    for (let i = 0; i < 22; i++) {
      const along = -92 + (i / 21) * 184 + Math.sin(i * 2.1) * 4.0;
      const inland = 36 + (i % 4) * 6.5 + Math.cos(i * 1.4) * 3.0;
      const x = -365 + along * 0.69 + inland * 0.72;
      const z = 325 + along * 0.72 + inland * -0.69;
      if (Math.hypot(x - SPOT_X, z - SPOT_Z) < 6.0) continue;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.9) continue;
      shrubs.push({
        x,
        y,
        z,
        s: 0.75 + (i % 3) * 0.32,
        rotY: (i * 1.1) % (Math.PI * 2),
      });
    }
    return shrubs;
  }, []);

  // Beached Wooden Rowboat resting on upper foreshore
  const rowboatPos = useMemo(() => {
    const along = -34;
    const inland = 10.5;
    const x = -365 + along * 0.69 + inland * 0.72;
    const z = 325 + along * 0.72 + inland * -0.69;
    const y = getTerrainHeight(x, z);
    return { x, y, z };
  }, []);

  // 3. Smooth Coastal Boulders & Driftwood along the Tide Line
  const beachProps = useMemo(() => {
    const items: Array<{ x: number; y: number; z: number; s: number; isDriftwood: boolean; rotY: number }> = [];
    for (let i = 0; i < 14; i++) {
      const along = -70 + (i / 13) * 140;
      const inland = 6 + (i % 3) * 5.0;
      const x = -365 + along * 0.69 + inland * 0.72;
      const z = 325 + along * 0.72 + inland * -0.69;
      if (Math.hypot(x - SPOT_X, z - SPOT_Z) < 4.5) continue;
      const y = getTerrainHeight(x, z);
      items.push({
        x,
        y,
        z,
        s: 0.65 + (i % 3) * 0.35,
        isDriftwood: i % 3 === 1,
        rotY: (i * 0.9) % (Math.PI * 2),
      });
    }
    return items;
  }, []);

  // 4. 9 Wheeling Coastal Seagulls
  const gullSeeds = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => ({
        radius: 22 + (i % 3) * 11,
        speed: 0.18 + (i % 4) * 0.04,
        phase: i * 0.75,
        height: 12.5 + (i % 3) * 2.8,
      })),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    oceanUniforms.uTime.value = t;

    if (timeOfDay === 'night') {
      oceanUniforms.uSunDir.value.set(-0.55, 0.45, 0.68).normalize();
      oceanUniforms.uSunColor.value.set('#8ab8ff');
      oceanUniforms.uSkyColor.value.set('#142847');
      oceanUniforms.uFogColor.value.set('#0a1428');
      oceanUniforms.uShallowColor.value.set('#186872');
      oceanUniforms.uDeepColor.value.set('#06243b');
    } else if (timeOfDay === 'sunset') {
      oceanUniforms.uSunDir.value.set(-0.78, 0.18, 0.58).normalize();
      oceanUniforms.uSunColor.value.set('#ff9668');
      oceanUniforms.uSkyColor.value.set('#c46d82');
      oceanUniforms.uFogColor.value.set('#b86f7c');
      oceanUniforms.uShallowColor.value.set('#28aba0');
      oceanUniforms.uDeepColor.value.set('#0d3d5e');
    } else if (timeOfDay === 'golden_hour') {
      oceanUniforms.uSunDir.value.set(-0.72, 0.26, 0.64).normalize();
      oceanUniforms.uSunColor.value.set('#ffd599');
      oceanUniforms.uSkyColor.value.set('#9ab8d4');
      oceanUniforms.uFogColor.value.set('#dfb4a6');
      oceanUniforms.uShallowColor.value.set('#38cfc0');
      oceanUniforms.uDeepColor.value.set('#0a4a6e');
    } else {
      oceanUniforms.uSunDir.value.set(-0.45, 0.68, 0.52).normalize();
      oceanUniforms.uSunColor.value.set('#fff6dc');
      oceanUniforms.uSkyColor.value.set('#6ba4d6');
      oceanUniforms.uFogColor.value.set('#c4e0f5');
      oceanUniforms.uShallowColor.value.set('#3cd9c6');
      oceanUniforms.uDeepColor.value.set('#0c5c82');
    }

    if (sailboatRef.current) {
      const sailAlong = Math.sin(t * 0.045) * 45;
      sailboatRef.current.position.set(
        -465 + sailAlong * 0.69,
        WATER_LEVEL + Math.sin(t * 1.1) * 0.06,
        425 + sailAlong * 0.72
      );
      sailboatRef.current.rotation.z = Math.sin(t * 0.9) * 0.03;
    }

    if (flameRef.current) {
      const flick = 0.92 + Math.sin(t * 11.0) * 0.1 + Math.cos(t * 17.0) * 0.06;
      flameRef.current.scale.set(flick, flick * 1.15, flick);
    }

    if (palmsRef.current) {
      palmsRef.current.children.forEach((palm, idx) => {
        palm.rotation.z = Math.sin(t * 0.85 + idx * 0.7) * 0.018;
      });
    }

    if (gullsRef.current) {
      gullsRef.current.children.forEach((child, idx) => {
        const g = gullSeeds[idx];
        const ang = t * g.speed + g.phase;
        child.position.set(
          BAY_X + Math.cos(ang) * g.radius,
          g.height + Math.sin(t * 1.3 + g.phase) * 0.65,
          BAY_Z + Math.sin(ang) * g.radius
        );
        child.rotation.y = -ang;
      });
    }
  });

  const isEvening = timeOfDay !== 'noon';

  return (
    <group name="sea-beach-region">
      {/* Vast Open Horizon Sea (stretches SW to sky horizon with zero mountains) */}
      <mesh
        position={[BEACH_CX - 550, WATER_LEVEL - 0.04, BEACH_CZ + 550]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={horizonOceanMat}
      >
        <planeGeometry args={[1600, 1600, 1, 1]} />
      </mesh>

      {/* Nearshore Rolling Surf & Turquoise Shallows (full 960m NW-SE coastal span) */}
      <mesh position={[0, WATER_LEVEL, 0]} geometry={oceanGeo} material={oceanMat} />

      {/* Distant Wooden Sailboat Gliding Along Horizon */}
      <group ref={sailboatRef} position={[-465, WATER_LEVEL, 425]} rotation={[0, 0.78, 0]}>
        <mesh position={[0, 0.35, 0]} scale={[1, 0.5, 2.6]} castShadow>
          <cylinderGeometry args={[0.9, 0.55, 0.9, 8]} />
          <meshStandardMaterial color="#5c3e2b" roughness={0.85} />
        </mesh>
        <mesh position={[0, 2.8, 0]}>
          <cylinderGeometry args={[0.05, 0.07, 4.6, 6]} />
          <meshStandardMaterial color="#422d1e" roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.9, 0.45]} rotation={[0, Math.PI / 2, 0]}>
          <coneGeometry args={[1.45, 3.6, 3]} />
          <meshStandardMaterial color="#f5efe4" roughness={0.7} side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Curved Coconut Palms along the Upper Golden Dunes */}
      <group ref={palmsRef}>
      {palms.map((p, idx) => {
        const segH = p.h / 3;
        return (
          <group
            key={`palm-${idx}`}
            position={[p.x, p.y - 0.12, p.z]}
            rotation={[0, p.rotY, 0]}
          >
            {/* 3-Segment Curved Trunk Leaning Toward the Sea */}
            <group rotation={[0, 0, p.lean * 0.45]}>
              <mesh position={[0, segH * 0.5, 0]} castShadow>
                <cylinderGeometry args={[0.19, 0.26, segH + 0.1, 7]} />
                <meshStandardMaterial color="#6e533e" roughness={0.92} />
              </mesh>
              <group position={[0, segH, 0]} rotation={[0, 0, p.lean * 0.6]}>
                <mesh position={[0, segH * 0.5, 0]} castShadow>
                  <cylinderGeometry args={[0.15, 0.19, segH + 0.1, 7]} />
                  <meshStandardMaterial color="#785b44" roughness={0.91} />
                </mesh>
                <group position={[0, segH, 0]} rotation={[0, 0, p.lean * 0.7]}>
                  <mesh position={[0, segH * 0.5, 0]} castShadow>
                    <cylinderGeometry args={[0.11, 0.15, segH + 0.08, 7]} />
                    <meshStandardMaterial color="#7f624a" roughness={0.9} />
                  </mesh>
                  {/* Coconut Cluster */}
                  {[0, 2.1, 4.2].map((ca, ci) => (
                    <mesh
                      key={`coco-${ci}`}
                      position={[Math.cos(ca) * 0.18, segH - 0.06, Math.sin(ca) * 0.18]}
                      castShadow
                    >
                      <sphereGeometry args={[0.12, 7, 7]} />
                      <meshStandardMaterial color="#4e3622" roughness={0.85} />
                    </mesh>
                  ))}
                  {/* 9 Arched Two-Segment Palm Fronds */}
                  {Array.from({ length: 9 }, (_, f) => {
                    const fang = (f / 9) * Math.PI * 2 + (idx % 3) * 0.3;
                    const droop = f % 2 === 0 ? -0.35 : -0.52;
                    return (
                      <group key={`frond-${f}`} position={[0, segH, 0]} rotation={[0, fang, 0]}>
                        <mesh position={[0.75, 0.18, 0]} rotation={[0, 0, 0.22 + droop * 0.3]} castShadow>
                          <boxGeometry args={[1.55, 0.04, 0.42]} />
                          <meshStandardMaterial
                            color={f % 2 === 0 ? '#3a7432' : '#4a883e'}
                            roughness={0.82}
                          />
                        </mesh>
                        <mesh position={[1.95, -0.08, 0]} rotation={[0, 0, -0.38 + droop * 0.5]} castShadow>
                          <boxGeometry args={[1.3, 0.03, 0.32]} />
                          <meshStandardMaterial
                            color={f % 2 === 0 ? '#44823a' : '#579648'}
                            roughness={0.8}
                          />
                        </mesh>
                      </group>
                    );
                  })}
                </group>
              </group>
            </group>
          </group>
        );
      })}
      </group>

      {/* Coastal Sea-Grape Shrubs along Upper Dunes & Bluffs */}
      {coastalShrubs.map((sh, idx) => (
        <group
          key={`cshrub-${idx}`}
          position={[sh.x, sh.y + 0.15, sh.z]}
          rotation={[0, sh.rotY, 0]}
          scale={[sh.s, sh.s, sh.s]}
        >
          <mesh position={[0, 0.22, 0]} scale={[1.25, 0.78, 1.1]} castShadow receiveShadow>
            <dodecahedronGeometry args={[0.62, 1]} />
            <meshStandardMaterial color={idx % 2 === 0 ? '#416f36' : '#4f8041'} roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0.38, 0.15, 0.2]} scale={[0.9, 0.65, 0.85]} castShadow>
            <dodecahedronGeometry args={[0.45, 1]} />
            <meshStandardMaterial color="#588a48" roughness={0.9} flatShading />
          </mesh>
        </group>
      ))}

      {/* Beached Wooden Rowboat Resting on Upper Foreshore */}
      <group
        position={[rowboatPos.x, rowboatPos.y + 0.14, rowboatPos.z]}
        rotation={[0.06, SPOT_ROT_Y + 0.35, -0.08]}
      >
        <mesh position={[0, 0.22, 0]} scale={[1.0, 0.48, 2.3]} castShadow receiveShadow>
          <cylinderGeometry args={[0.78, 0.48, 0.72, 8]} />
          <meshStandardMaterial color="#6e4b32" roughness={0.88} />
        </mesh>
        {/* Wooden Thwart Seats */}
        {[-0.45, 0.35].map((rz, ri) => (
          <mesh key={`thwart-${ri}`} position={[0, 0.38, rz]} castShadow>
            <boxGeometry args={[1.05, 0.06, 0.26]} />
            <meshStandardMaterial color="#8c6747" roughness={0.86} />
          </mesh>
        ))}
        {/* Resting Oars */}
        {[-0.25, 0.25].map((ox, oi) => (
          <mesh
            key={`oar-${oi}`}
            position={[ox, 0.43, 0.05]}
            rotation={[Math.PI / 2 - 0.06, oi === 0 ? 0.14 : -0.14, 0]}
            castShadow
          >
            <cylinderGeometry args={[0.03, 0.03, 2.0, 6]} />
            <meshStandardMaterial color="#a6815b" roughness={0.85} />
          </mesh>
        ))}
      </group>

      {/* Coastal Dune Grass Tufts */}
      {duneTufts.map((dt, idx) => (
        <group
          key={`dune-tuft-${idx}`}
          position={[dt.x, dt.y - 0.04, dt.z]}
          rotation={[0, dt.rotY, 0]}
          scale={[dt.s, dt.s, dt.s]}
        >
          {[-0.25, 0, 0.25].map((tilt, bi) => (
            <mesh
              key={`blade-${bi}`}
              position={[tilt * 0.22, 0.26, (bi - 1) * 0.08]}
              rotation={[tilt * 0.6, bi * 0.7, tilt * 0.85]}
              castShadow
            >
              <coneGeometry args={[0.045, 0.62, 4]} />
              <meshStandardMaterial color={bi === 1 ? '#798e49' : '#96a156'} roughness={0.88} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Tide-Line Seashells & Starfish */}
      {tideShells.map((sh, idx) =>
        sh.isStar ? (
          <mesh
            key={`shell-${idx}`}
            position={[sh.x, sh.y + 0.025, sh.z]}
            rotation={[-Math.PI / 2, 0, sh.rotY]}
          >
            <circleGeometry args={[0.13, 5]} />
            <meshStandardMaterial color={sh.color} roughness={0.85} />
          </mesh>
        ) : (
          <mesh
            key={`shell-${idx}`}
            position={[sh.x, sh.y + 0.025, sh.z]}
            rotation={[0.2, sh.rotY, 0.1]}
            scale={[1.2, 0.55, 0.9]}
          >
            <sphereGeometry args={[0.075, 6, 5]} />
            <meshStandardMaterial color={sh.color} roughness={0.75} />
          </mesh>
        )
      )}

      {/* Small Smooth Coastal Pebbles & Driftwood */}
      {beachProps.map((bp, idx) =>
        bp.isDriftwood ? (
          <mesh
            key={`bprop-${idx}`}
            position={[bp.x, bp.y + 0.08, bp.z]}
            rotation={[Math.PI / 2, 0, bp.rotY]}
            castShadow
            receiveShadow
          >
            <cylinderGeometry args={[0.12, 0.16, 2.4 * bp.s, 7]} />
            <meshStandardMaterial color="#7c6855" roughness={0.94} />
          </mesh>
        ) : (
          <mesh
            key={`bprop-${idx}`}
            position={[bp.x, bp.y + 0.06, bp.z]}
            scale={[bp.s * 1.15, bp.s * 0.55, bp.s * 0.95]}
            rotation={[0, bp.rotY, 0]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[0.28, 1]} />
            <meshStandardMaterial color="#8b8173" roughness={0.92} />
          </mesh>
        )
      )}

      {/* Beachfront Driftwood Bench & Stone-Ringed Campfire (Resting Spot) */}
      <group
        position={[SPOT_X, SPOT_Y, SPOT_Z]}
        rotation={[0, SPOT_ROT_Y, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(SEA_BEACH_SPOT);
        }}
      >
        {/* Driftwood Log Bench */}
        <group position={[0, 0, 0]}>
          <mesh position={[0, 0.34, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.2, 0.22, 2.4, 8]} />
            <meshStandardMaterial color="#6e5440" roughness={0.9} />
          </mesh>
          {[-0.85, 0.85].map((lx, i) => (
            <mesh key={`blog-${i}`} position={[lx, 0.16, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.16, 0.36, 7]} />
              <meshStandardMaterial color="#543f2e" roughness={0.92} />
            </mesh>
          ))}
          {/* Woven Cream & Coral-Sand Cushions */}
          <mesh position={[-0.48, 0.54, 0]} castShadow>
            <boxGeometry args={[0.84, 0.08, 0.52]} />
            <meshStandardMaterial color="#e8decb" roughness={0.94} />
          </mesh>
          <mesh position={[0.48, 0.54, 0]} castShadow>
            <boxGeometry args={[0.84, 0.08, 0.52]} />
            <meshStandardMaterial color="#d48c6a" roughness={0.94} />
          </mesh>
        </group>

        {/* Woven Coastal Blanket & Wicker Basket */}
        <group position={[2.25, 0.02, 0.35]} rotation={[0, -0.25, 0]}>
          <mesh position={[0, 0.015, 0]} receiveShadow>
            <boxGeometry args={[1.65, 0.03, 1.25]} />
            <meshStandardMaterial color="#e6d3b3" roughness={0.96} />
          </mesh>
          <mesh position={[0.42, 0.18, -0.28]} castShadow>
            <cylinderGeometry args={[0.2, 0.16, 0.3, 8]} />
            <meshStandardMaterial color="#b38856" roughness={0.92} />
          </mesh>
        </group>

        {/* 4 Warm Bamboo Beach Lantern Posts Framing Sanctuary */}
        {[
          [-2.5, -0.5],
          [2.5, -0.5],
          [-3.1, 4.3],
          [3.1, 4.3],
        ].map(([lx, lz], li) => (
          <group key={`beach-lantern-${li}`} position={[lx, 0, lz]}>
            <mesh position={[0, 0.72, 0]} castShadow>
              <cylinderGeometry args={[0.045, 0.06, 1.44, 6]} />
              <meshStandardMaterial color="#7c6346" roughness={0.9} />
            </mesh>
            <mesh position={[0, 1.5, 0]}>
              <cylinderGeometry args={[0.11, 0.09, 0.22, 6]} />
              <meshStandardMaterial
                color="#ffd896"
                emissive="#ff9234"
                emissiveIntensity={isEvening ? 2.4 : 0.45}
                roughness={0.5}
              />
            </mesh>
          </group>
        ))}

        {/* Stone-Ringed Beach Campfire 3.2m Ahead */}
        <group position={[0, -0.08, 3.2]}>
          {Array.from({ length: 10 }, (_, i) => {
            const ang = (i / 10) * Math.PI * 2;
            return (
              <mesh
                key={`fire-stone-${i}`}
                position={[Math.cos(ang) * 0.55, 0.08, Math.sin(ang) * 0.55]}
                castShadow
              >
                <dodecahedronGeometry args={[0.15, 0]} />
                <meshStandardMaterial color="#5c615b" roughness={0.94} />
              </mesh>
            );
          })}
          {/* Crossed Firewood */}
          <mesh position={[0, 0.08, 0]} rotation={[0, 0.5, Math.PI / 2]}>
            <cylinderGeometry args={[0.05, 0.06, 0.72, 6]} />
            <meshStandardMaterial color="#3b291c" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.08, 0]} rotation={[0, -0.6, Math.PI / 2]}>
            <cylinderGeometry args={[0.05, 0.06, 0.72, 6]} />
            <meshStandardMaterial color="#3b291c" roughness={0.95} />
          </mesh>
          {/* Warm Campfire Flame */}
          <mesh ref={flameRef} position={[0, 0.28, 0]}>
            <coneGeometry args={[0.18, 0.45, 7]} />
            <meshStandardMaterial
              color="#ffcf70"
              emissive="#ff7b24"
              emissiveIntensity={isEvening ? 3.2 : 1.4}
              transparent
              opacity={0.9}
            />
          </mesh>
          {isEvening && (
            <pointLight
              position={[0, 0.45, 0]}
              color="#ff9d47"
              intensity={timeOfDay === 'night' ? 3.5 : 2.0}
              distance={14}
              decay={1.8}
            />
          )}
        </group>
      </group>

      {/* 9 Wheeling Seagulls */}
      <group ref={gullsRef}>
        {gullSeeds.map((_, idx) => (
          <group key={`beach-gull-${idx}`}>
            <mesh position={[-0.24, 0, 0]} rotation={[0, 0, 0.28]}>
              <boxGeometry args={[0.48, 0.03, 0.14]} />
              <meshStandardMaterial color="#f7f9fc" roughness={0.6} />
            </mesh>
            <mesh position={[0.24, 0, 0]} rotation={[0, 0, -0.28]}>
              <boxGeometry args={[0.48, 0.03, 0.14]} />
              <meshStandardMaterial color="#f7f9fc" roughness={0.6} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
