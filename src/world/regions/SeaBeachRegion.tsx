import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../../utils/terrainMath';
import { useSanctuaryStore } from '../../store/sanctuaryStore';
import { RestingSpot } from '../../types';
import { REGION_CENTERS } from './regionRegistry';

const [BEACH_CX, BEACH_CZ] = REGION_CENTERS.beach;
const BAY_X = BEACH_CX - 26;
const BAY_Z = BEACH_CZ + 34;

const SPOT_X = BEACH_CX + 18.0;
const SPOT_Z = BEACH_CZ - 22.0;
const SPOT_Y = getTerrainHeight(SPOT_X, SPOT_Z);
// Face SW toward the campfire, golden surf, and open ocean
const SPOT_ROT_Y = Math.atan2(BAY_X - SPOT_X, BAY_Z - SPOT_Z);

export const SEA_BEACH_SPOT: RestingSpot = {
  id: 'sea_beach_campfire',
  name: 'Golden Crescent Sea Beach',
  position: [SPOT_X, SPOT_Y + 1.15, SPOT_Z],
  lookAt: [BAY_X + 10.0, WATER_LEVEL + 0.45, BAY_Z - 14.0],
  description:
    'A warm golden-sand crescent beach with rolling turquoise ocean surf, swaying coastal palms, driftwood, and a beachside campfire.',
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

  // 1. Open Ocean & Rolling Surf Geometry with Vertex Depth
  const oceanGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(165, 165, 108, 108);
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
      uSunColor: { value: new THREE.Color('#ffd599') },
      uSkyColor: { value: new THREE.Color('#7aa9cf') },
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
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        varying float vDepth;
        varying vec2 vWorldXZ;
        varying vec3 vWaveNorm;

        void main() {
          if (vDepth <= 0.01) discard;

          float depthT = smoothstep(0.05, 3.8, vDepth);
          vec3 baseCol = mix(uShallowColor, uDeepColor, depthT);

          // Schlick Fresnel sky reflection
          vec3 viewDir = normalize(cameraPosition - vec3(vWorldXZ.x, ${WATER_LEVEL.toFixed(2)}, vWorldXZ.y));
          float cosTheta = max(dot(viewDir, vWaveNorm), 0.0);
          float fresnel = 0.03 + 0.97 * pow(1.0 - cosTheta, 4.2);
          vec3 skyRefl = mix(uSkyColor, uSunColor, 0.35);
          vec3 col = mix(baseCol, skyRefl, fresnel * 0.72);

          // Rhythmic rolling shoreline surf foam bands
          float surfBand = smoothstep(0.55, 0.03, vDepth);
          float surfWave = 0.5 + 0.5 * sin(vDepth * 18.0 - uTime * 2.4);
          float foam = surfBand * smoothstep(0.35, 0.88, surfWave);
          col = mix(col, vec3(0.95, 0.98, 1.0), foam * 0.72);

          // Sunlit ocean sparkles
          float sparkle = pow(max(0.0, sin(vWorldXZ.x * 0.55 + uTime * 1.9) * cos(vWorldXZ.y * 0.5 - uTime * 1.4)), 7.0);
          col += uSunColor * sparkle * 0.28 * smoothstep(0.15, 0.8, vDepth);

          float alpha = smoothstep(0.01, 0.24, vDepth) * mix(0.72, 0.94, depthT);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }, [oceanUniforms]);

  // 2. 18 Swaying Coastal Palms along the Dry Golden Dune Crescent
  const palms = useMemo(() => {
    const list: Array<{ x: number; y: number; z: number; h: number; lean: number; rotY: number }> = [];
    for (let i = 0; i < 18; i++) {
      const ang = -Math.PI * 0.85 + (i / 17) * Math.PI * 0.78;
      const rad = 60 + (i % 3) * 6.0;
      const x = BAY_X + Math.cos(ang) * rad;
      const z = BAY_Z + Math.sin(ang) * rad;
      if (Math.hypot(x - SPOT_X, z - SPOT_Z) < 4.5) continue;
      const y = getTerrainHeight(x, z);
      if (y < WATER_LEVEL + 0.35) continue;
      list.push({
        x,
        y,
        z,
        h: 5.8 + (i % 4) * 1.1,
        lean: 0.14 + (i % 3) * 0.05,
        rotY: ang + Math.PI,
      });
    }
    return list;
  }, []);

  // 3. Smooth Coastal Boulders & Driftwood along the Tide Line
  const beachProps = useMemo(() => {
    const items: Array<{ x: number; y: number; z: number; s: number; isDriftwood: boolean; rotY: number }> = [];
    for (let i = 0; i < 14; i++) {
      const ang = -Math.PI * 0.85 + (i / 13) * Math.PI * 0.78;
      const rad = 50 + (i % 3) * 3.0;
      const x = BAY_X + Math.cos(ang) * rad;
      const z = BAY_Z + Math.sin(ang) * rad;
      if (Math.hypot(x - SPOT_X, z - SPOT_Z) < 4.5) continue;
      const y = getTerrainHeight(x, z);
      items.push({
        x,
        y,
        z,
        s: 0.65 + (i % 3) * 0.35,
        isDriftwood: i % 3 === 1,
        rotY: ang + 1.2,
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
      oceanUniforms.uSunColor.value.set('#8ab8ff');
      oceanUniforms.uSkyColor.value.set('#142847');
      oceanUniforms.uShallowColor.value.set('#186872');
      oceanUniforms.uDeepColor.value.set('#06243b');
    } else if (timeOfDay === 'sunset') {
      oceanUniforms.uSunColor.value.set('#ff9668');
      oceanUniforms.uSkyColor.value.set('#c46d82');
      oceanUniforms.uShallowColor.value.set('#28aba0');
      oceanUniforms.uDeepColor.value.set('#0d3d5e');
    } else if (timeOfDay === 'golden_hour') {
      oceanUniforms.uSunColor.value.set('#ffd599');
      oceanUniforms.uSkyColor.value.set('#9ab8d4');
      oceanUniforms.uShallowColor.value.set('#38cfc0');
      oceanUniforms.uDeepColor.value.set('#0a4a6e');
    } else {
      oceanUniforms.uSunColor.value.set('#fff6dc');
      oceanUniforms.uSkyColor.value.set('#6ba4d6');
      oceanUniforms.uShallowColor.value.set('#3cd9c6');
      oceanUniforms.uDeepColor.value.set('#0c5c82');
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
      {/* Open Ocean & Rolling Surf */}
      <mesh position={[BAY_X, WATER_LEVEL, BAY_Z]} geometry={oceanGeo} material={oceanMat} />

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
