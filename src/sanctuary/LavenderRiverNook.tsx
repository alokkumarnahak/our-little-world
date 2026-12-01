import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { createLavenderSprayTexture } from '../utils/natureTextures';
import { createLavenderBushGeometry } from '../world/regions/LavenderTerraceRegion';

interface LavenderRiverNookProps {
  position: [number, number, number];
  rotationY?: number;
  onSelectSpot: () => void;
}

export const LavenderRiverNook: React.FC<LavenderRiverNookProps> = ({
  position,
  rotationY = -2.793,
  onSelectSpot,
}) => {
  const lanternLeftRef = useRef<THREE.PointLight>(null);
  const lanternRightRef = useRef<THREE.PointLight>(null);

  const lavenderTex = useMemo(() => createLavenderSprayTexture(), []);
  const lavenderGeo = useMemo(() => createLavenderBushGeometry(), []);

  // Fitted natural slate flagstones grounding the terrace into the bluff turf
  const flagstones = useMemo(
    () => [
      { pos: [0, 0.025, 0.08], r: 0.72, rot: 0.2, color: '#585c58' },
      { pos: [-0.72, 0.022, 0.16], r: 0.56, rot: 0.9, color: '#64625b' },
      { pos: [0.74, 0.022, 0.12], r: 0.58, rot: 1.7, color: '#525652' },
      { pos: [-0.36, 0.02, 0.72], r: 0.52, rot: 2.3, color: '#615f58' },
      { pos: [0.38, 0.02, 0.76], r: 0.54, rot: 0.6, color: '#555955' },
      { pos: [-1.05, 0.018, 0.78], r: 0.44, rot: 1.2, color: '#5c5b55' },
      { pos: [1.08, 0.018, 0.74], r: 0.45, rot: 2.8, color: '#4f534f' },
      { pos: [0.0, 0.015, 1.22], r: 0.48, rot: 1.5, color: '#5b5d58' },
      { pos: [-0.62, 0.015, 1.24], r: 0.36, rot: 0.4, color: '#66635c' },
      { pos: [0.64, 0.015, 1.26], r: 0.38, rot: 2.1, color: '#535753' },
    ],
    []
  );

  // Mossy river stones bordering the overlook bluff terrace
  const rimStones = useMemo(
    () => [
      { pos: [-1.42, 0.06, 1.25], scale: [0.32, 0.16, 0.24], rotY: 0.4, color: '#4c524a' },
      { pos: [-1.08, 0.05, 1.48], scale: [0.24, 0.13, 0.2], rotY: 1.3, color: '#5a5c54' },
      { pos: [1.14, 0.05, 1.44], scale: [0.26, 0.14, 0.22], rotY: 2.1, color: '#4e544c' },
      { pos: [1.46, 0.06, 1.2], scale: [0.34, 0.17, 0.25], rotY: 0.8, color: '#585952' },
      { pos: [-1.72, 0.07, 0.38], scale: [0.28, 0.15, 0.24], rotY: 1.9, color: '#4c5049' },
      { pos: [1.74, 0.07, 0.42], scale: [0.3, 0.16, 0.23], rotY: 2.6, color: '#565850' },
    ],
    []
  );

  // Rich border of blooming mountain lavender framing the bench & waterfall corners
  const lavenderTufts = useMemo(
    () => [
      // Left bluff framing cascading toward waterfall corner
      { pos: [-1.38, 0.0, -0.35], rotY: 0.3, scale: 0.95 },
      { pos: [-1.62, 0.0, 0.15], rotY: 1.4, scale: 1.08 },
      { pos: [-1.46, 0.0, 0.68], rotY: 2.5, scale: 1.0 },
      { pos: [-1.85, 0.0, 0.82], rotY: 0.8, scale: 0.9 },
      { pos: [-1.25, 0.0, 1.32], rotY: 1.9, scale: 0.82 },
      { pos: [-1.75, 0.0, 1.36], rotY: 3.1, scale: 0.76 },
      { pos: [-0.95, 0.0, -0.68], rotY: 0.6, scale: 0.88 },
      // Right bluff framing cascading toward waterfall corner
      { pos: [1.42, 0.0, -0.32], rotY: 1.1, scale: 0.96 },
      { pos: [1.66, 0.0, 0.18], rotY: 2.2, scale: 1.1 },
      { pos: [1.48, 0.0, 0.72], rotY: 0.5, scale: 0.98 },
      { pos: [1.88, 0.0, 0.86], rotY: 1.7, scale: 0.88 },
      { pos: [1.28, 0.0, 1.34], rotY: 2.8, scale: 0.84 },
      { pos: [1.78, 0.0, 1.38], rotY: 0.9, scale: 0.78 },
      { pos: [1.02, 0.0, -0.66], rotY: 2.4, scale: 0.86 },
    ],
    []
  );

  // Wild fern blade Geometry tucked among border stones
  const fernGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const verts: number[] = [];
    const idx: number[] = [];
    for (let f = 0; f < 7; f++) {
      const ang = (f / 7) * Math.PI * 2 + 0.2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = -sa * 0.07;
      const pz = ca * 0.07;
      const base = verts.length / 3;
      verts.push(0, 0.02, 0);
      verts.push(ca * 0.24 + px, 0.2, sa * 0.24 + pz);
      verts.push(ca * 0.52, 0.11, sa * 0.52);
      verts.push(ca * 0.24 - px, 0.2, sa * 0.24 - pz);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (lanternLeftRef.current) {
      lanternLeftRef.current.intensity = 0.65 + Math.sin(t * 6.4) * 0.06;
    }
    if (lanternRightRef.current) {
      lanternRightRef.current.intensity = 0.65 + Math.cos(t * 7.1 + 1.2) * 0.06;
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
      {/* Fitted Slate Flagstone Overlook Patio */}
      {flagstones.map((st, idx) => (
        <mesh
          key={`flag-${idx}`}
          position={st.pos as [number, number, number]}
          rotation={[0, st.rot, 0]}
          receiveShadow
        >
          <cylinderGeometry args={[st.r, st.r * 1.05, 0.055, 7]} />
          <meshStandardMaterial color={st.color} roughness={0.92} />
        </mesh>
      ))}

      {/* Mossy Bluff Edge River Stones */}
      {rimStones.map((stone, idx) => (
        <mesh
          key={`rim-${idx}`}
          position={stone.pos as [number, number, number]}
          rotation={[0, stone.rotY, 0]}
          scale={stone.scale as [number, number, number]}
          castShadow
          receiveShadow
        >
          <dodecahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color={stone.color} roughness={0.94} />
        </mesh>
      ))}

      {/* Woodland Ferns tucked beside terrace edges */}
      {[
        [-1.32, 0.02, 0.95],
        [1.34, 0.02, 0.98],
        [-1.88, 0.01, -0.05],
        [1.9, 0.01, -0.02],
      ].map((fPos, idx) => (
        <mesh
          key={`fern-${idx}`}
          geometry={fernGeo}
          position={fPos as [number, number, number]}
          rotation={[0, idx * 1.3, 0]}
          castShadow
        >
          <meshStandardMaterial color="#3c6132" roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* Handcrafted Slatted Cedar Love-Bench */}
      <group position={[0, 0.04, 0]}>
        {/* Timber legs */}
        {[-0.84, 0.84].map((xOff, idx) => (
          <group key={`legs-${idx}`}>
            <mesh position={[xOff, 0.21, 0.21]} castShadow>
              <boxGeometry args={[0.075, 0.42, 0.075]} />
              <meshStandardMaterial color="#422d1f" roughness={0.9} />
            </mesh>
            <mesh position={[xOff, 0.43, -0.22]} castShadow>
              <boxGeometry args={[0.075, 0.86, 0.075]} />
              <meshStandardMaterial color="#422d1f" roughness={0.9} />
            </mesh>
            {/* Rounded Cedar Armrests */}
            <mesh position={[xOff, 0.62, 0.01]} castShadow>
              <boxGeometry args={[0.095, 0.055, 0.56]} />
              <meshStandardMaterial color="#6e4b34" roughness={0.82} />
            </mesh>
            <mesh position={[xOff, 0.51, 0.21]} castShadow>
              <boxGeometry args={[0.065, 0.22, 0.065]} />
              <meshStandardMaterial color="#4a3324" roughness={0.88} />
            </mesh>
          </group>
        ))}

        {/* Slatted Cedar Seat */}
        {[-0.14, 0.0, 0.14].map((zOff, idx) => (
          <mesh key={`seat-${idx}`} position={[0, 0.42, zOff]} castShadow receiveShadow>
            <boxGeometry args={[1.82, 0.045, 0.12]} />
            <meshStandardMaterial color="#6e4b34" roughness={0.83} />
          </mesh>
        ))}

        {/* Lower Airy Slatted Cedar Backrest so vista, cushions & shawl remain open */}
        {[0.58, 0.72].map((yOff, idx) => (
          <mesh
            key={`back-${idx}`}
            position={[0, yOff, -0.23 - idx * 0.015]}
            rotation={[0.14, 0, 0]}
            castShadow
          >
            <boxGeometry args={[1.82, 0.07, 0.042]} />
            <meshStandardMaterial color="#684731" roughness={0.84} />
          </mesh>
        ))}

        {/* Plush Oatmeal Seat Cushions for Two */}
        {[-0.42, 0.42].map((xOff, idx) => (
          <mesh key={`cushion-${idx}`} position={[xOff, 0.465, 0.01]} castShadow receiveShadow>
            <boxGeometry args={[0.74, 0.06, 0.42]} />
            <meshStandardMaterial color="#d8cbb6" roughness={0.94} />
          </mesh>
        ))}

        {/* Draped Lavender-Heather Wool Shawl across left side */}
        <group position={[-0.48, 0.505, 0.02]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.56, 0.028, 0.45]} />
            <meshStandardMaterial color="#7d6487" roughness={0.94} />
          </mesh>
          <mesh position={[0, -0.085, 0.22]} rotation={[0.08, 0, 0]} castShadow>
            <boxGeometry args={[0.56, 0.18, 0.028]} />
            <meshStandardMaterial color="#7d6487" roughness={0.94} />
          </mesh>
          <mesh position={[0, -0.155, 0.226]} rotation={[0.08, 0, 0]}>
            <boxGeometry args={[0.562, 0.022, 0.03]} />
            <meshStandardMaterial color="#dfd4c2" roughness={0.9} />
          </mesh>
        </group>

        {/* Two Soft Accent Pillows tucked at corners */}
        <mesh
          position={[-0.64, 0.58, -0.12]}
          rotation={[0.28, 0.35, 0.18]}
          scale={[0.19, 0.12, 0.14]}
          castShadow
        >
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#ded3c0" roughness={0.92} />
        </mesh>
        <mesh
          position={[0.64, 0.58, -0.12]}
          rotation={[0.28, -0.35, -0.18]}
          scale={[0.19, 0.12, 0.14]}
          castShadow
        >
          <sphereGeometry args={[1, 14, 10]} />
          <meshStandardMaterial color="#6e7f68" roughness={0.92} />
        </mesh>
      </group>

      {/* Twin Warm Stone & Cedar Overlook Lanterns flanking the waterfall terrace in clear view */}
      {[-1.72, 1.72].map((xOff, idx) => (
        <group key={`lantern-${idx}`} position={[xOff, 0.02, 1.55]}>
          {/* Carved Granite Plinth */}
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.26, 0.32, 0.26]} />
            <meshStandardMaterial color="#585c56" roughness={0.92} />
          </mesh>
          {/* Cedar Post */}
          <mesh position={[0, 0.39, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.095, 0.16, 6]} />
            <meshStandardMaterial color="#4b3525" roughness={0.88} />
          </mesh>
          {/* Warm Frosted Glass Core */}
          <mesh position={[0, 0.54, 0]}>
            <cylinderGeometry args={[0.075, 0.075, 0.18, 8]} />
            <meshStandardMaterial
              color="#fff1cc"
              emissive="#ffaf42"
              emissiveIntensity={2.0}
              roughness={0.3}
            />
          </mesh>
          {/* Gabled Cedar Lantern Cap */}
          <mesh position={[0, 0.66, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <coneGeometry args={[0.15, 0.095, 4]} />
            <meshStandardMaterial color="#422e20" roughness={0.86} />
          </mesh>
          <pointLight
            ref={idx === 0 ? lanternLeftRef : lanternRightRef}
            position={[0, 0.56, 0]}
            color="#ffc36e"
            intensity={0.75}
            distance={6.0}
            decay={2}
          />
        </group>
      ))}

      {/* Dense Wild Mountain Lavender Tufts Flanking Terrace & Overlook */}
      {lavenderTufts.map((tuft, idx) => (
        <mesh
          key={`lav-${idx}`}
          geometry={lavenderGeo}
          position={tuft.pos as [number, number, number]}
          rotation={[0, tuft.rotY, 0]}
          scale={[tuft.scale, tuft.scale, tuft.scale]}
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
