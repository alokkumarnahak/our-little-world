import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { createLavenderSprayTexture } from '../utils/natureTextures';
import { createLavenderBushGeometry } from '../world/regions/LavenderTerraceRegion';

interface ValleyPanoramaKnollProps {
  position: [number, number, number];
  rotationY?: number;
  onSelectSpot: () => void;
}

export const ValleyPanoramaKnoll: React.FC<ValleyPanoramaKnollProps> = ({
  position,
  rotationY = 1.907,
  onSelectSpot,
}) => {
  const lanternLeftRef = useRef<THREE.PointLight>(null);
  const lanternRightRef = useRef<THREE.PointLight>(null);

  const lavenderTex = useMemo(() => createLavenderSprayTexture(), []);
  const lavenderGeo = useMemo(() => createLavenderBushGeometry(), []);

  // Split-rail front overlook post angles (open framing across +Z valley vista)
  const railPosts = useMemo(() => {
    const angles = [-1.15, -0.58, 0.0, 0.58, 1.15];
    const radius = 2.15;
    return angles.map((a, idx) => ({
      x: Math.sin(a) * radius,
      z: Math.cos(a) * radius,
      rotY: a,
      isCorner: idx === 0 || idx === angles.length - 1,
    }));
  }, []);

  // Segment beams connecting adjacent front balustrade posts
  const railSegments = useMemo(() => {
    const segs: {
      midX: number;
      midZ: number;
      length: number;
      rotY: number;
    }[] = [];
    for (let i = 0; i < railPosts.length - 1; i++) {
      const p1 = railPosts[i];
      const p2 = railPosts[i + 1];
      const dx = p2.x - p1.x;
      const dz = p2.z - p1.z;
      segs.push({
        midX: (p1.x + p2.x) * 0.5,
        midZ: (p1.z + p2.z) * 0.5,
        length: Math.hypot(dx, dz),
        rotY: Math.atan2(dx, dz),
      });
    }
    return segs;
  }, [railPosts]);

  // Wild lavender & alpine flower clusters ringing the fieldstone overlook base
  const knollLavender = useMemo(
    () => [
      { pos: [-2.35, 0.08, 1.45], scale: 0.92, rotY: 0.4 },
      { pos: [-2.55, 0.05, 0.55], scale: 1.02, rotY: 1.3 },
      { pos: [-2.42, 0.06, -0.65], scale: 0.94, rotY: 2.2 },
      { pos: [2.38, 0.08, 1.42], scale: 0.94, rotY: 1.1 },
      { pos: [2.56, 0.05, 0.52], scale: 1.04, rotY: 2.5 },
      { pos: [2.44, 0.06, -0.62], scale: 0.9, rotY: 0.7 },
      { pos: [-1.45, 0.02, 2.35], scale: 0.78, rotY: 1.8 },
      { pos: [1.48, 0.02, 2.32], scale: 0.8, rotY: 2.9 },
    ],
    []
  );

  // Granite border boulders grounding the stone terrace plinth into the hilltop grass
  const plinthBoulders = useMemo(() => {
    const count = 14;
    return Array.from({ length: count }).map((_, i) => {
      const a = (i / count) * Math.PI * 2 + 0.15;
      const r = 2.42 + (i % 2) * 0.16;
      const s = 0.34 + (i % 3) * 0.11;
      return {
        pos: [Math.sin(a) * r, 0.12, Math.cos(a) * r] as [number, number, number],
        scale: [s * 1.25, s * 0.7, s] as [number, number, number],
        rotY: a * 1.7,
        color: i % 2 === 0 ? '#525750' : '#636159',
      };
    });
  }, []);

  const tripodLegs = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0);
    return [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang) => {
      const foot = new THREE.Vector3(Math.sin(ang) * 0.24, 0.0, Math.cos(ang) * 0.24);
      const apex = new THREE.Vector3(0, 0.94, 0);
      const dir = new THREE.Vector3().subVectors(apex, foot);
      const len = dir.length();
      const mid = new THREE.Vector3().addVectors(foot, apex).multiplyScalar(0.5);
      const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.normalize());
      return { pos: [mid.x, mid.y, mid.z] as [number, number, number], quat, len };
    });
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (lanternLeftRef.current) {
      lanternLeftRef.current.intensity = 0.72 + Math.sin(t * 6.2) * 0.06;
    }
    if (lanternRightRef.current) {
      lanternRightRef.current.intensity = 0.72 + Math.cos(t * 6.9 + 1.0) * 0.06;
    }
  });

  return (
    <group
      position={position}
      rotation={[0, rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelectSpot();
      }}
    >
      {/* Stone & Moss Plinth skirt sinking deeply into knoll soil */}
      <mesh position={[0, 0.24, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.38, 2.68, 0.86, 12]} />
        <meshStandardMaterial color="#555951" roughness={0.94} />
      </mesh>

      {/* Border Granite Cobbles Anchoring Plinth into Grass */}
      {plinthBoulders.map((b, idx) => (
        <mesh
          key={`plinth-stone-${idx}`}
          position={b.pos}
          rotation={[0, b.rotY, 0]}
          scale={b.scale}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={b.color} roughness={0.93} />
        </mesh>
      ))}

      {/* Elevated Weathered Cedar Overlook Timber Platform (surface at y=0.73) */}
      <mesh position={[0, 0.67, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.36, 2.4, 0.12, 12]} />
        <meshStandardMaterial color="#6b4b34" roughness={0.86} />
      </mesh>

      {/* Subtle plank decking strips for tactile wood grain detail */}
      {[-1.5, -1.0, -0.5, 0.0, 0.5, 1.0, 1.5].map((zOff, idx) => {
        const chord = Math.sqrt(Math.max(0.4, 2.15 * 2.15 - zOff * zOff)) * 1.92;
        return (
          <mesh key={`plank-${idx}`} position={[0, 0.735, zOff]} receiveShadow>
            <boxGeometry args={[chord, 0.015, 0.42]} />
            <meshStandardMaterial
              color={idx % 2 === 0 ? '#78553b' : '#6f4e36'}
              roughness={0.85}
            />
          </mesh>
        );
      })}

      {/* Stepped Granite & Cedar Garden Steps Descending Toward Trail on -X/+Z flank */}
      <group position={[0, 0, -2.55]}>
        <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.65, 0.24, 0.62]} />
          <meshStandardMaterial color="#61635b" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.2, -0.52]} castShadow receiveShadow>
          <boxGeometry args={[1.85, 0.22, 0.62]} />
          <meshStandardMaterial color="#585b53" roughness={0.93} />
        </mesh>
      </group>

      {/* Open Split-Rail Cedar Overlook Balustrade along front vista arc */}
      {railPosts.map((post, idx) => (
        <group key={`post-${idx}`} position={[post.x, 0.73, post.z]}>
          <mesh position={[0, 0.34, 0]} castShadow>
            <cylinderGeometry args={[0.052, 0.06, 0.68, 8]} />
            <meshStandardMaterial color="#4c3423" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.69, 0]} castShadow>
            <boxGeometry args={[0.13, 0.04, 0.13]} />
            <meshStandardMaterial color="#6a4932" roughness={0.84} />
          </mesh>

          {/* Warm Lanterns on the Outer Left & Right Corner Posts */}
          {post.isCorner && (
            <group position={[0, 0.71, 0]}>
              <mesh position={[0, 0.09, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.15, 8]} />
                <meshStandardMaterial
                  color="#fff1cc"
                  emissive="#ffad3d"
                  emissiveIntensity={2.0}
                  roughness={0.3}
                />
              </mesh>
              <mesh position={[0, 0.19, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                <coneGeometry args={[0.12, 0.08, 4]} />
                <meshStandardMaterial color="#3c2a1d" roughness={0.86} />
              </mesh>
              <pointLight
                ref={idx === 0 ? lanternLeftRef : lanternRightRef}
                position={[0, 0.12, 0]}
                color="#ffc266"
                intensity={0.72}
                distance={6.0}
                decay={2}
              />
            </group>
          )}
        </group>
      ))}

      {/* Thin Horizontal Top & Mid Cedar Rails connecting front posts */}
      {railSegments.map((seg, idx) => (
        <group
          key={`rail-${idx}`}
          position={[seg.midX, 0.73, seg.midZ]}
          rotation={[0, seg.rotY, 0]}
        >
          <mesh position={[0, 0.62, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.032, 0.032, seg.length, 7]} />
            <meshStandardMaterial color="#694831" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.32, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, seg.length, 6]} />
            <meshStandardMaterial color="#583c29" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {/* Low Open-Slat Panoramic Cedar Lounge Bench (never walls off the vista) */}
      <group position={[0, 0.73, -0.35]}>
        {[-0.86, 0.86].map((xOff, idx) => (
          <group key={`bench-leg-${idx}`}>
            <mesh position={[xOff, 0.2, 0.2]} castShadow>
              <boxGeometry args={[0.075, 0.4, 0.075]} />
              <meshStandardMaterial color="#422d1e" roughness={0.9} />
            </mesh>
            <mesh position={[xOff, 0.38, -0.22]} castShadow>
              <boxGeometry args={[0.075, 0.76, 0.075]} />
              <meshStandardMaterial color="#422d1e" roughness={0.9} />
            </mesh>
            <mesh position={[xOff, 0.56, 0.01]} castShadow>
              <boxGeometry args={[0.095, 0.05, 0.55]} />
              <meshStandardMaterial color="#704d35" roughness={0.82} />
            </mesh>
          </group>
        ))}

        {/* Cedar Seat Planks */}
        {[-0.14, 0.0, 0.14].map((zOff, idx) => (
          <mesh key={`seat-${idx}`} position={[0, 0.4, zOff]} castShadow receiveShadow>
            <boxGeometry args={[1.84, 0.045, 0.12]} />
            <meshStandardMaterial color="#704d35" roughness={0.83} />
          </mesh>
        ))}

        {/* Sleek Open Lower Backrest Rail so camera looks smoothly over onto cushion & valley */}
        {[0.58, 0.7].map((yOff, idx) => (
          <mesh
            key={`back-${idx}`}
            position={[0, yOff, -0.23 - idx * 0.015]}
            rotation={[0.14, 0, 0]}
            castShadow
          >
            <boxGeometry args={[1.84, 0.055, 0.04]} />
            <meshStandardMaterial color="#6a4831" roughness={0.84} />
          </mesh>
        ))}

        {/* Plush Oatmeal Seat Cushions */}
        {[-0.43, 0.43].map((xOff, idx) => (
          <mesh key={`cushion-${idx}`} position={[xOff, 0.445, 0.01]} castShadow receiveShadow>
            <boxGeometry args={[0.74, 0.058, 0.42]} />
            <meshStandardMaterial color="#ddd0ba" roughness={0.93} />
          </mesh>
        ))}

        {/* Golden-Ochre Woven Throw Blanket draped warmly across right seat */}
        <group position={[0.46, 0.482, 0.02]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.58, 0.028, 0.45]} />
            <meshStandardMaterial color="#c48a43" roughness={0.93} />
          </mesh>
          <mesh position={[0, -0.085, 0.22]} rotation={[0.08, 0, 0]} castShadow>
            <boxGeometry args={[0.58, 0.18, 0.028]} />
            <meshStandardMaterial color="#c48a43" roughness={0.93} />
          </mesh>
          <mesh position={[0, -0.155, 0.226]} rotation={[0.08, 0, 0]}>
            <boxGeometry args={[0.582, 0.022, 0.03]} />
            <meshStandardMaterial color="#e6dac6" roughness={0.9} />
          </mesh>
        </group>
      </group>

      {/* Cozy Oak Side Stump Table with Two Mugs on Left Deck Side */}
      <group position={[-1.34, 0.73, -0.22]}>
        <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.18, 0.2, 0.4, 10]} />
          <meshStandardMaterial color="#463223" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.402, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[0.176, 10]} />
          <meshStandardMaterial color="#a47f57" roughness={0.86} />
        </mesh>
        <mesh position={[-0.05, 0.445, 0.02]} castShadow>
          <cylinderGeometry args={[0.034, 0.032, 0.075, 10]} />
          <meshStandardMaterial color="#e8dfd2" roughness={0.48} />
        </mesh>
        <mesh position={[0.06, 0.445, -0.04]} castShadow>
          <cylinderGeometry args={[0.034, 0.032, 0.075, 10]} />
          <meshStandardMaterial color="#587058" roughness={0.5} />
        </mesh>
      </group>

      {/* Brass Panoramic Spyglass Telescope on Properly Converged Oak Tripod */}
      <group position={[1.45, 0.73, 0.88]}>
        {tripodLegs.map((leg, idx) => (
          <mesh
            key={`tripod-${idx}`}
            position={leg.pos}
            quaternion={leg.quat}
            castShadow
          >
            <cylinderGeometry args={[0.015, 0.022, leg.len, 6]} />
            <meshStandardMaterial color="#4a3423" roughness={0.85} />
          </mesh>
        ))}
        {/* Brass Tripod Head Hub & Yoke */}
        <mesh position={[0, 0.94, 0]} castShadow>
          <cylinderGeometry args={[0.042, 0.048, 0.07, 10]} />
          <meshStandardMaterial color="#9e7838" metalness={0.75} roughness={0.32} />
        </mesh>
        {/* Brass Mount Head & Optical Tube facing +Z valley */}
        <group position={[0, 1.0, 0]} rotation={[-0.08, -0.12, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.048, 0.032, 0.62, 12]} />
            <meshStandardMaterial color="#b88e46" metalness={0.78} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0, 0.315]}>
            <cylinderGeometry args={[0.052, 0.05, 0.06, 12]} />
            <meshStandardMaterial color="#8f6b2f" metalness={0.75} roughness={0.32} />
          </mesh>
        </group>
      </group>

      {/* Deck-Edge Cedar Planter Boxes with Fresh Mountain Lavender */}
      {[-1.98, 1.98].map((xOff, idx) => (
        <group key={`planter-${idx}`} position={[xOff, 0.73, 0.92]} rotation={[0, idx === 0 ? -0.42 : 0.42, 0]}>
          <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.38, 0.28, 0.68]} />
            <meshStandardMaterial color="#583c28" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.27, 0]}>
            <boxGeometry args={[0.32, 0.04, 0.62]} />
            <meshStandardMaterial color="#2b2119" roughness={0.95} />
          </mesh>
          <mesh
            geometry={lavenderGeo}
            position={[0, 0.26, 0]}
            rotation={[0, idx * 1.1, 0]}
            scale={[0.66, 0.72, 0.66]}
          >
            <meshStandardMaterial
              map={lavenderTex}
              alphaTest={0.35}
              roughness={0.78}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      ))}

      {/* Mountain Lavender Framing Outer Stone Plinth */}
      {knollLavender.map((lav, idx) => (
        <mesh
          key={`knoll-lav-${idx}`}
          geometry={lavenderGeo}
          position={lav.pos as [number, number, number]}
          rotation={[0, lav.rotY, 0]}
          scale={[lav.scale, lav.scale, lav.scale]}
        >
          <meshStandardMaterial
            map={lavenderTex}
            alphaTest={0.35}
            roughness={0.78}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
    </group>
  );
};
