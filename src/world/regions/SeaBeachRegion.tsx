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

  // 1. Nearshore Surf & Wave Geometry (240m x 240m) + Open Horizon Ocean
  const oceanGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(240, 240, 120, 120);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const depths = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + BAY_X;
      const wz = pos.getZ(i) + BAY_Z;
      const bedY = getTerrainHeight(wx, wz);
      depths[i] = Math.max(-0.6, WATER_LEVEL - bedY);
    }

    geo.setAttribute('aDepth', new THREE.BufferAttribute(depths, 1));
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

        void main() {
          vDepth = aDepth;
          vec3 p = position;
          vec4 worldPos = modelMatrix * vec4(p, 1.0);
          vWorldXZ = worldPos.xz;

          float swellMask = smoothstep(0.05, 1.3, aDepth);
          float phase = worldPos.x * 0.14 - worldPos.z * 0.18 + uTime * 1.55;
          float w1 = sin(phase) * 0.14;
          float w2 = cos(worldPos.z * 0.25 + worldPos.x * 0.08 - uTime * 1.15) * 0.06;
          p.y += (w1 + w2) * swellMask;

          float dwdx = cos(phase) * 0.14 * 0.14 * swellMask;
          float dwdz = -cos(phase) * 0.14 * 0.18 * swellMask;
          vWaveNorm = normalize(vec3(-dwdx, 1.0, -dwdz));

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
          if (vDepth <= 0.01 || seaCoord < -8.0) discard;

          float depthT = smoothstep(0.05, 4.0, vDepth);
          vec3 baseCol = mix(uShallowColor, uDeepColor, depthT);

          // Multi-scale procedural ripple normals (zero grid aliasing)
          vec2 uv1 = vWorldXZ * 0.38 + vec2(uTime * 0.22, -uTime * 0.18);
          vec2 uv2 = vWorldXZ * 0.85 - vec2(uTime * 0.16, uTime * 0.26);
          float nx = (seaNoise(uv1) - 0.5) * 0.18 + (seaNoise(uv2) - 0.5) * 0.11;
          float nz = (seaNoise(uv1 + 7.3) - 0.5) * 0.18 + (seaNoise(uv2 + 3.1) - 0.5) * 0.11;
          vec3 N = normalize(vWaveNorm + vec3(nx, 0.0, nz));

          // Shallow sand-ripple caustics in clear turquoise water
          float caustic = pow(max(0.0, seaNoise(vWorldXZ * 0.55 + vec2(uTime * 0.18, -uTime * 0.14))), 3.0);
          baseCol += uSunColor * caustic * 0.16 * smoothstep(2.0, 0.12, vDepth);

          // Schlick Fresnel sky reflection + directional sun-path glints
          vec3 camPos = cameraPosition;
          vec3 worldPt = vec3(vWorldXZ.x, ${WATER_LEVEL.toFixed(2)}, vWorldXZ.y);
          vec3 viewDir = normalize(camPos - worldPt);
          float cosTheta = max(dot(viewDir, N), 0.0);
          float fresnel = 0.03 + 0.97 * pow(1.0 - cosTheta, 4.2);

          vec3 skyRefl = mix(uSkyColor, uSunColor, 0.36);
          vec3 col = mix(baseCol, skyRefl, fresnel * 0.74);

          vec3 halfVec = normalize(uSunDir + viewDir);
          float NdotH = max(dot(N, halfVec), 0.0);
          float sunPath = pow(NdotH, 160.0) * 2.2 + pow(NdotH, 28.0) * 0.28;
          col += uSunColor * sunPath * smoothstep(0.1, 0.8, vDepth);

          // Multi-band rhythmic shoreline surf foam
          float surfZone = smoothstep(0.75, 0.03, vDepth);
          float wA = smoothstep(0.45, 0.92, 0.5 + 0.5 * sin(vDepth * 15.0 - uTime * 2.3 + seaNoise(vWorldXZ * 0.2) * 1.4));
          float wB = smoothstep(0.65, 0.96, 0.5 + 0.5 * sin(vDepth * 24.0 - uTime * 3.1));
          float foam = surfZone * max(wA, wB * 0.7);
          col = mix(col, vec3(0.96, 0.99, 1.0), foam * 0.76);

          // Subtle atmospheric blend at outer edge
          float dist = length(camPos - worldPt);
          float haze = smoothstep(140.0, 520.0, dist);
          col = mix(col, uFogColor, haze * 0.45);

          float alpha = smoothstep(0.01, 0.22, vDepth) * mix(0.74, 0.96, depthT);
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
          if (seaCoord < 24.0) discard;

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

          float fadeIn = smoothstep(24.0, 54.0, seaCoord);
          gl_FragColor = vec4(col, 0.97 * fadeIn);
        }
      `,
    });
  }, [oceanUniforms]);

  // 2. 18 Swaying Coastal Palms along the Golden Coastline Dune (-365, 325)
  const palms = useMemo(() => {
    const list: Array<{ x: number; y: number; z: number; h: number; lean: number; rotY: number }> = [];
    for (let i = 0; i < 18; i++) {
      const along = -75 + (i / 17) * 150;
      const inland = 14 + (i % 3) * 8.0;
      // Coastline tangent: (0.69, 0.72), inward normal: (0.72, -0.69)
      const x = -365 + along * 0.69 + inland * 0.72;
      const z = 325 + along * 0.72 + inland * -0.69;
      if (Math.hypot(x - SPOT_X, z - SPOT_Z) < 5.5) continue;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.35) continue;
      list.push({
        x,
        y,
        z,
        h: 5.8 + (i % 4) * 1.1,
        lean: 0.14 + (i % 3) * 0.05,
        rotY: Math.atan2(-0.72, 0.69) + (i % 2 === 0 ? 0.25 : -0.25),
      });
    }
    return list;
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

      {/* Nearshore Rolling Surf & Turquoise Shallows */}
      <mesh position={[BAY_X, WATER_LEVEL, BAY_Z]} geometry={oceanGeo} material={oceanMat} />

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

      {/* Flanking Coastal Headland Boulders */}
      {[
        [-425, 275, 2.8],
        [-418, 282, 1.9],
        [-315, 395, 2.6],
        [-322, 388, 1.8],
      ].map(([hx, hz, hs], idx) => (
        <mesh
          key={`headland-rock-${idx}`}
          position={[hx, WATER_LEVEL + hs * 0.22, hz]}
          scale={[hs * 1.25, hs * 0.85, hs]}
          rotation={[0, idx * 1.1, 0]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[1.0, 0]} />
          <meshStandardMaterial color="#545a55" roughness={0.94} flatShading />
        </mesh>
      ))}

      {/* Swaying Coastal Palms */}
      {palms.map((p, idx) => (
        <group
          key={`palm-${idx}`}
          position={[p.x, p.y - 0.1, p.z]}
          rotation={[0, p.rotY, p.lean]}
        >
          {/* Segmented Trunk */}
          <mesh position={[0, p.h * 0.5, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.24, p.h, 7]} />
            <meshStandardMaterial color="#6e533e" roughness={0.9} />
          </mesh>
          {/* Radiating Palm Fronds */}
          {Array.from({ length: 7 }, (_, f) => {
            const fang = (f / 7) * Math.PI * 2;
            return (
              <mesh
                key={`frond-${f}`}
                position={[Math.cos(fang) * 1.15, p.h - 0.1, Math.sin(fang) * 1.15]}
                rotation={[-1.22, -fang + Math.PI / 2, 0]}
                castShadow
              >
                <planeGeometry args={[0.58, 2.6]} />
                <meshStandardMaterial
                  color={f % 2 === 0 ? '#3f7836' : '#4f8c42'}
                  roughness={0.82}
                  side={THREE.DoubleSide}
                />
              </mesh>
            );
          })}
        </group>
      ))}

      {/* Coastal Boulders & Driftwood */}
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
            position={[bp.x, bp.y + 0.1, bp.z]}
            scale={[bp.s * 1.2, bp.s * 0.7, bp.s]}
            rotation={[0, bp.rotY, 0]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[0.75, 0]} />
            <meshStandardMaterial color="#626862" roughness={0.94} flatShading />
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
