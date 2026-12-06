import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight, WATER_LEVEL } from '../../utils/terrainMath';
import { useSanctuaryStore } from '../../store/sanctuaryStore';
import { RestingSpot } from '../../types';

const BAY_X = -122;
const BAY_Z = 152;

const LIGHTHOUSE_X = -144;
const LIGHTHOUSE_Z = 116;
const LIGHTHOUSE_Y = getTerrainHeight(LIGHTHOUSE_X, LIGHTHOUSE_Z);

const PIER_X = -110.5;
const PIER_Z = 128.5;
// Local +Z extends SSW out into the turquoise bay; bench faces local +Z toward bay, sea stacks & lighthouse
const PIER_ROT_Y = Math.atan2(BAY_X - PIER_X, BAY_Z - PIER_Z);
const PIER_Y = WATER_LEVEL + 0.78;

const BENCH_LOCAL_Z = 0.85;
const BENCH_WORLD_X = PIER_X + Math.sin(PIER_ROT_Y) * BENCH_LOCAL_Z;
const BENCH_WORLD_Z = PIER_Z + Math.cos(PIER_ROT_Y) * BENCH_LOCAL_Z;

export const COASTAL_COVE_SPOT: RestingSpot = {
  id: 'coastal_cove_pier',
  name: 'Turquoise Cove Pier',
  position: [BENCH_WORLD_X, PIER_Y + 1.18, BENCH_WORLD_Z],
  lookAt: [-133.5, 3.2, 142.0],
  description:
    'A weathered cedar pier with a moored rowboat, brass dock lanterns, and panoramic views of the turquoise cove, sea stacks, and lighthouse.',
};

/**
 * Region 6 Expansion: South-West Turquoise Coastal Cove & Sea Stacks (`center: [-118, 134]`)
 * - Animated turquoise ocean cove with depth-feathered shoreline surf & rolling swells
 * - 3 sculpted granite sea stacks with mossy crowns and surf foam collars
 * - Whitewashed cliffside lighthouse with rotating warm amber beacon
 * - Weathered cedar cove pier with dock lanterns, cushioned bench & coastal throw
 * - Wind-bent coastal pines, shore boulders, and 7 circling seabirds
 */
export const CoastalCoveRegion: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const setActiveRestingSpot = useSanctuaryStore((state) => state.setActiveRestingSpot);

  const beaconRef = useRef<THREE.Group>(null);
  const gullsRef = useRef<THREE.Group>(null);
  const boatRef = useRef<THREE.Group>(null);

  // 1. Custom Turquoise Cove Water Mesh with Vertex Depth Attribute
  const waterGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(92, 92, 84, 84);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const depths = new Float32Array(pos.count);

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + BAY_X;
      const wz = pos.getZ(i) + BAY_Z;
      const bedY = getTerrainHeight(wx, wz);
      depths[i] = Math.max(-0.5, WATER_LEVEL - bedY);
    }

    geo.setAttribute('aDepth', new THREE.BufferAttribute(depths, 1));
    return geo;
  }, []);

  const waterUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunColor: { value: new THREE.Color('#ffd394') },
      uShallowColor: { value: new THREE.Color('#34c4b6') },
      uDeepColor: { value: new THREE.Color('#0c5470') },
    }),
    []
  );

  const waterMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute float aDepth;
        uniform float uTime;
        varying float vDepth;
        varying vec2 vWorldXZ;
        varying float vWave;

        void main() {
          vDepth = aDepth;
          vec3 p = position;
          vec4 worldPos = modelMatrix * vec4(p, 1.0);
          vWorldXZ = worldPos.xz;

          float swellMask = smoothstep(0.05, 1.1, aDepth);
          float w1 = sin(worldPos.x * 0.22 + worldPos.z * 0.16 + uTime * 1.45) * 0.08;
          float w2 = cos(worldPos.z * 0.34 - worldPos.x * 0.12 + uTime * 1.1) * 0.05;
          float wave = (w1 + w2) * swellMask;
          p.y += wave;
          vWave = wave;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunColor;
        uniform vec3 uShallowColor;
        uniform vec3 uDeepColor;
        varying float vDepth;
        varying vec2 vWorldXZ;
        varying float vWave;

        void main() {
          if (vDepth <= 0.01) discard;

          float depthT = smoothstep(0.05, 3.2, vDepth);
          vec3 baseCol = mix(uShallowColor, uDeepColor, depthT);

          // Gentle shoreline surf & wave crest highlights
          float surfLine = smoothstep(0.32, 0.04, vDepth) * (0.55 + 0.45 * sin(vDepth * 24.0 - uTime * 2.6));
          float sparkle = pow(max(0.0, sin(vWorldXZ.x * 0.7 + uTime * 1.8) * cos(vWorldXZ.y * 0.65 - uTime * 1.3)), 6.0);

          vec3 col = mix(baseCol, vec3(0.92, 0.98, 1.0), surfLine * 0.55);
          col += uSunColor * sparkle * 0.22 * smoothstep(0.1, 0.6, vDepth);

          float alpha = smoothstep(0.01, 0.22, vDepth) * mix(0.68, 0.92, depthT);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }, [waterUniforms]);

  // 2. Sculpted Granite Sea Stacks
  const seaStacks = useMemo(
    () => [
      { x: -136, z: 158, r: 4.2, h: 11.5, rot: 0.4 },
      { x: -115, z: 168, r: 3.4, h: 8.6, rot: 1.7 },
      { x: -99, z: 153, r: 2.8, h: 6.4, rot: 2.5 },
    ],
    []
  );

  // 3. Wind-Bent Coastal Pines on the Headland & Eastern Bluff
  const coastalPines = useMemo(() => {
    const spots: Array<[number, number, number, number]> = [
      [-152, 108, 1.15, 0.14],
      [-147, 102, 1.0, 0.12],
      [-136, 108, 0.95, 0.16],
      [-155, 122, 1.2, 0.11],
      [-132, 114, 0.9, 0.15],
      [-94, 118, 1.1, -0.1],
      [-89, 126, 1.05, -0.12],
      [-96, 134, 0.92, -0.08],
      [-102, 112, 1.15, 0.08],
      [-84, 138, 1.0, -0.14],
    ];
    return spots.map(([x, z, scale, lean]) => ({
      x,
      y: getTerrainHeight(x, z),
      z,
      scale,
      lean,
    }));
  }, []);

  // 4. Circling Coastal Gulls
  const gullSeeds = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        radius: 12 + (i % 3) * 6,
        speed: 0.22 + (i % 4) * 0.05,
        phase: i * 0.92,
        height: 11.5 + (i % 3) * 2.4,
      })),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    waterUniforms.uTime.value = t;

    if (timeOfDay === 'night') {
      waterUniforms.uSunColor.value.set('#8ab8ff');
      waterUniforms.uShallowColor.value.set('#1a6b73');
      waterUniforms.uDeepColor.value.set('#072b42');
    } else if (timeOfDay === 'sunset') {
      waterUniforms.uSunColor.value.set('#ff9066');
      waterUniforms.uShallowColor.value.set('#2aa69e');
      waterUniforms.uDeepColor.value.set('#0f4466');
    } else if (timeOfDay === 'golden_hour') {
      waterUniforms.uSunColor.value.set('#ffd394');
      waterUniforms.uShallowColor.value.set('#34c4b6');
      waterUniforms.uDeepColor.value.set('#0c5470');
    } else {
      waterUniforms.uSunColor.value.set('#fff5d6');
      waterUniforms.uShallowColor.value.set('#3ad1c0');
      waterUniforms.uDeepColor.value.set('#0e6385');
    }

    if (beaconRef.current) {
      beaconRef.current.rotation.y = t * 0.65;
    }

    if (boatRef.current) {
      boatRef.current.position.y = WATER_LEVEL + 0.06 + Math.sin(t * 1.3) * 0.04;
      boatRef.current.rotation.z = Math.sin(t * 1.1) * 0.035;
      boatRef.current.rotation.x = Math.cos(t * 0.9) * 0.025;
    }

    if (gullsRef.current) {
      gullsRef.current.children.forEach((child, idx) => {
        const g = gullSeeds[idx];
        const ang = t * g.speed + g.phase;
        child.position.set(
          BAY_X + Math.cos(ang) * g.radius,
          g.height + Math.sin(t * 1.4 + g.phase) * 0.55,
          BAY_Z + Math.sin(ang) * g.radius
        );
        child.rotation.y = -ang;
      });
    }
  });

  const isBeaconLit =
    timeOfDay === 'golden_hour' ||
    timeOfDay === 'sunset' ||
    timeOfDay === 'night' ||
    timeOfDay === 'dawn';

  return (
    <group name="coastal-cove-region">
      {/* Turquoise Cove Ocean Surface */}
      <mesh position={[BAY_X, WATER_LEVEL, BAY_Z]} geometry={waterGeo} material={waterMat} />

      {/* 3 Organic Granite Sea Stacks with Mossy Crowns & Surf Rings */}
      {seaStacks.map((st, idx) => (
        <group key={`sea-stack-${idx}`} position={[st.x, WATER_LEVEL - 1.5, st.z]} rotation={[0, st.rot, 0]}>
          {/* Lower Craggy Base */}
          <mesh position={[0, st.h * 0.25, 0]} scale={[1.05, st.h * 0.28, 0.92]} castShadow receiveShadow>
            <dodecahedronGeometry args={[st.r * 0.95, 1]} />
            <meshStandardMaterial color="#585f5b" roughness={0.95} flatShading />
          </mesh>
          {/* Mid Spire */}
          <mesh position={[st.r * 0.12, st.h * 0.55, -st.r * 0.08]} scale={[0.78, st.h * 0.26, 0.72]} castShadow receiveShadow>
            <dodecahedronGeometry args={[st.r * 0.8, 1]} />
            <meshStandardMaterial color="#646b67" roughness={0.93} flatShading />
          </mesh>
          {/* Upper Peak */}
          <mesh position={[-st.r * 0.08, st.h * 0.78, st.r * 0.06]} scale={[0.56, st.h * 0.2, 0.54]} castShadow receiveShadow>
            <dodecahedronGeometry args={[st.r * 0.65, 0]} />
            <meshStandardMaterial color="#6e7570" roughness={0.92} flatShading />
          </mesh>
          {/* Side Sea-Boulder Buttress */}
          <mesh position={[st.r * 0.42, st.h * 0.22, st.r * 0.2]} scale={[0.9, 0.75, 0.85]} castShadow receiveShadow>
            <dodecahedronGeometry args={[st.r * 0.56, 0]} />
            <meshStandardMaterial color="#4e5450" roughness={0.95} flatShading />
          </mesh>
          {/* Mossy Grass Crown */}
          <mesh position={[-st.r * 0.08, st.h * 0.9, st.r * 0.06]} scale={[1.0, 0.45, 1.0]} receiveShadow>
            <dodecahedronGeometry args={[st.r * 0.36, 1]} />
            <meshStandardMaterial color="#476e35" roughness={0.9} />
          </mesh>
          {/* White Surf Collar */}
          <mesh position={[0, 1.54, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[st.r * 0.85, st.r * 1.15, 18]} />
            <meshBasicMaterial color="#e6f9ff" transparent opacity={0.45} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}

      {/* Cliffside Coastal Lighthouse on NW Bluff */}
      <group position={[LIGHTHOUSE_X, LIGHTHOUSE_Y, LIGHTHOUSE_Z]}>
        {/* Granite Foundation */}
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.3, 2.6, 1.3, 10]} />
          <meshStandardMaterial color="#5d635e" roughness={0.92} />
        </mesh>
        {/* Tapered Whitewashed Tower */}
        <mesh position={[0, 5.8, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.05, 1.55, 9.6, 14]} />
          <meshStandardMaterial color="#f2efe8" roughness={0.82} />
        </mesh>
        {/* Crimson Trim Band */}
        <mesh position={[0, 7.6, 0]}>
          <cylinderGeometry args={[1.22, 1.27, 1.1, 14]} />
          <meshStandardMaterial color="#b34234" roughness={0.75} />
        </mesh>
        {/* Gallery Deck */}
        <mesh position={[0, 10.65, 0]} castShadow>
          <cylinderGeometry args={[1.45, 1.25, 0.32, 14]} />
          <meshStandardMaterial color="#2e3538" roughness={0.7} />
        </mesh>
        {/* Glowing Lantern Room */}
        <mesh position={[0, 11.45, 0]}>
          <cylinderGeometry args={[0.9, 0.9, 1.3, 12]} />
          <meshStandardMaterial
            color="#fff6d6"
            emissive="#ffbe55"
            emissiveIntensity={isBeaconLit ? 2.6 : 0.6}
            roughness={0.25}
          />
        </mesh>
        {/* Crimson Dome Cupola */}
        <mesh position={[0, 12.45, 0]} castShadow>
          <coneGeometry args={[1.15, 1.15, 12]} />
          <meshStandardMaterial color="#a63a2e" roughness={0.7} />
        </mesh>

        {/* Rotating Beacon Light & Cones */}
        <group ref={beaconRef} position={[0, 11.45, 0]}>
          {isBeaconLit && (
            <>
              <pointLight
                color="#ffd080"
                intensity={timeOfDay === 'night' ? 4.2 : 2.2}
                distance={28}
                decay={1.6}
              />
              <mesh position={[0, 0, 10.5]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[3.2, 21.0, 14, 1, true]} />
                <meshBasicMaterial
                  color="#ffe49e"
                  transparent
                  opacity={timeOfDay === 'night' ? 0.16 : 0.08}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </>
          )}
        </group>
      </group>

      {/* Weathered Cedar Cove Pier & Resting Spot */}
      <group
        position={[PIER_X, PIER_Y, PIER_Z]}
        rotation={[0, PIER_ROT_Y, 0]}
        onClick={(e) => {
          e.stopPropagation();
          setActiveRestingSpot(COASTAL_COVE_SPOT);
        }}
      >
        {/* Cedar Deck Planks */}
        <mesh position={[0, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 0.16, 7.6]} />
          <meshStandardMaterial color="#6e533e" roughness={0.86} />
        </mesh>
        {/* Support Pilings sunk to seabed */}
        {[
          [-1.45, -3.2],
          [1.45, -3.2],
          [-1.45, 0.0],
          [1.45, 0.0],
          [-1.45, 3.3],
          [1.45, 3.3],
        ].map(([px, pz], i) => (
          <mesh key={`pier-post-${i}`} position={[px, -1.4, pz]} castShadow>
            <cylinderGeometry args={[0.12, 0.13, 3.4, 8]} />
            <meshStandardMaterial color="#473528" roughness={0.92} />
          </mesh>
        ))}

        {/* Two Warm Brass Dock Lanterns at Water-Facing End (local +Z) */}
        {[-1.35, 1.35].map((lx, i) => (
          <group key={`pier-lantern-${i}`} position={[lx, 0.5, 3.45]}>
            <mesh position={[0, -0.2, 0]} castShadow>
              <cylinderGeometry args={[0.07, 0.08, 0.55, 8]} />
              <meshStandardMaterial color="#3c2b20" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <cylinderGeometry args={[0.13, 0.11, 0.24, 8]} />
              <meshStandardMaterial
                color="#fff2cf"
                emissive="#ffb84d"
                emissiveIntensity={isBeaconLit ? 2.4 : 0.45}
              />
            </mesh>
            {isBeaconLit && (
              <pointLight
                position={[0, 0.22, 0]}
                color="#ffc46e"
                intensity={timeOfDay === 'night' ? 2.4 : 1.3}
                distance={11}
                decay={1.8}
              />
            )}
          </group>
        ))}

        {/* Mooring Bollards & Rope Side Rails */}
        {[-1.5, 1.5].map((rx, sideIdx) => (
          <group key={`pier-rail-${sideIdx}`}>
            {[-2.2, 0.2, 2.5].map((rz, j) => (
              <mesh key={`bollard-${sideIdx}-${j}`} position={[rx, 0.36, rz]} castShadow>
                <cylinderGeometry args={[0.075, 0.085, 0.65, 8]} />
                <meshStandardMaterial color="#473426" roughness={0.9} />
              </mesh>
            ))}
            <mesh position={[rx, 0.55, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 4.8, 6]} />
              <meshStandardMaterial color="#b59d78" roughness={0.95} />
            </mesh>
          </group>
        ))}

        {/* Brass Coastal Spyglass on Front-Right Pier Corner */}
        <group position={[1.15, 0.08, 2.75]} rotation={[0, -0.25, 0]}>
          <mesh position={[0, 0.48, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.05, 0.96, 8]} />
            <meshStandardMaterial color="#3d2c20" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.98, 0.05]} rotation={[Math.PI / 2 - 0.12, 0, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.065, 0.55, 10]} />
            <meshStandardMaterial color="#c99b49" roughness={0.32} metalness={0.78} />
          </mesh>
        </group>

        {/* Cushioned Cedar Pier Bench */}
        <group position={[0, 0.08, BENCH_LOCAL_Z]}>
          <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
            <boxGeometry args={[2.25, 0.09, 0.68]} />
            <meshStandardMaterial color="#59402e" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.64, -0.29]} castShadow>
            <boxGeometry args={[2.25, 0.42, 0.08]} />
            <meshStandardMaterial color="#59402e" roughness={0.82} />
          </mesh>
          {[-0.9, 0.9].map((lx, i) => (
            <mesh key={`pbench-leg-${i}`} position={[lx, 0.17, 0]} castShadow>
              <boxGeometry args={[0.12, 0.34, 0.56]} />
              <meshStandardMaterial color="#422f22" roughness={0.88} />
            </mesh>
          ))}
          {/* Navy & Cream Coastal Cushions */}
          <mesh position={[-0.5, 0.43, 0.02]} castShadow>
            <boxGeometry args={[0.88, 0.09, 0.56]} />
            <meshStandardMaterial color="#2c4a66" roughness={0.92} />
          </mesh>
          <mesh position={[0.5, 0.43, 0.02]} castShadow>
            <boxGeometry args={[0.88, 0.09, 0.56]} />
            <meshStandardMaterial color="#345675" roughness={0.92} />
          </mesh>
          <mesh position={[0.65, 0.49, 0.05]} rotation={[0, -0.15, 0]} castShadow>
            <boxGeometry args={[0.52, 0.05, 0.44]} />
            <meshStandardMaterial color="#ede6d6" roughness={0.95} />
          </mesh>
        </group>
      </group>

      {/* Gently Bobbing Wooden Rowboat Moored Beside the Pier */}
      <group ref={boatRef} position={[-115.2, WATER_LEVEL + 0.06, 133.2]} rotation={[0, -0.35, 0]}>
        <mesh position={[0, 0.18, 0]} scale={[1.0, 0.55, 2.2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.72, 0.48, 0.72, 10]} />
          <meshStandardMaterial color="#6e4b34" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0.36, 0]} scale={[0.88, 0.2, 2.0]}>
          <cylinderGeometry args={[0.65, 0.42, 0.4, 10]} />
          <meshStandardMaterial color="#422c1e" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.4, 0]} castShadow>
          <boxGeometry args={[1.15, 0.06, 0.28]} />
          <meshStandardMaterial color="#875f43" roughness={0.82} />
        </mesh>
      </group>

      {/* Coastal Shore Boulders & Driftwood along the Sandy Crescent */}
      {[
        [-105.5, 127.0, 0.85],
        [-117.5, 124.2, 0.95],
        [-127.0, 123.5, 1.1],
        [-103.0, 134.5, 0.75],
        [-134.0, 128.0, 1.05],
      ].map(([bx, bz, bs], idx) => (
        <mesh
          key={`shore-boulder-${idx}`}
          position={[bx, getTerrainHeight(bx, bz) + 0.1, bz]}
          scale={[bs * 1.2, bs * 0.7, bs]}
          rotation={[0, idx * 1.3, 0]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[0.75, 0]} />
          <meshStandardMaterial color="#5c625d" roughness={0.94} flatShading />
        </mesh>
      ))}

      {/* Wind-Sculpted Coastal Pines */}
      {coastalPines.map((p, idx) => (
        <group
          key={`coastal-pine-${idx}`}
          position={[p.x, p.y, p.z]}
          scale={p.scale}
          rotation={[0, idx * 1.1, p.lean]}
        >
          <mesh position={[0, 2.2, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.24, 4.4, 7]} />
            <meshStandardMaterial color="#4f3b2c" roughness={0.92} />
          </mesh>
          {[
            [0.2, 3.8, 0, 1.5, 0.85],
            [-0.25, 4.6, 0.15, 1.25, 0.78],
            [0.1, 5.2, -0.1, 0.95, 0.7],
          ].map(([cx, cy, cz, cr, ch], j) => (
            <mesh key={`cp-canopy-${j}`} position={[cx, cy, cz]} scale={[1, ch / cr, 1]} castShadow>
              <dodecahedronGeometry args={[cr, 1]} />
              <meshStandardMaterial color={j % 2 === 0 ? '#2f5938' : '#3b6b43'} roughness={0.86} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Circling Coastal Gulls */}
      <group ref={gullsRef}>
        {gullSeeds.map((_, idx) => (
          <group key={`gull-${idx}`}>
            <mesh position={[-0.24, 0, 0]} rotation={[0, 0, 0.28]}>
              <boxGeometry args={[0.48, 0.03, 0.14]} />
              <meshStandardMaterial color="#f5f7fa" roughness={0.6} />
            </mesh>
            <mesh position={[0.24, 0, 0]} rotation={[0, 0, -0.28]}>
              <boxGeometry args={[0.48, 0.03, 0.14]} />
              <meshStandardMaterial color="#f5f7fa" roughness={0.6} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};
