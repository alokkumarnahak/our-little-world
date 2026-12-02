import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTerrainHeight } from '../utils/terrainMath';
import {
  getRiverCenterX,
  getRiverHalfWidth,
  getRiverSurfaceY,
  getRiverTangent,
  getRiverZBounds,
} from '../utils/riverMath';

function seeded(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Smooth flattened river cobble geometry for natural stream margins and riffles. */
function createRiverCobbleGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 10, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const warp = 1 + Math.sin(x * 3.1 + z * 2.4) * 0.14;
    pos.setXYZ(i, x * warp, (y < 0 ? y * 0.45 : y * 0.72), z * warp);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Graceful curved sedge reed tuft for riverbank corners and bridge abutments. */
function createBankReedGeo(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const verts: number[] = [];
  const idx: number[] = [];
  const blades = 7;
  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI * 2 + 0.25;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const px = -sa;
    const pz = ca;
    const h = 0.42 + (b % 3) * 0.12;
    const lean = 0.24 + (b % 2) * 0.1;
    const base = verts.length / 3;

    verts.push(-px * 0.025, 0, -pz * 0.025);
    verts.push(px * 0.025, 0, pz * 0.025);
    verts.push(ca * lean * 0.5 - px * 0.014, h * 0.65, sa * lean * 0.5 - pz * 0.014);
    verts.push(ca * lean * 0.5 + px * 0.014, h * 0.65, sa * lean * 0.5 + pz * 0.014);
    verts.push(ca * lean, h * 0.96, sa * lean);

    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    idx.push(base + 2, base + 3, base + 4);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Natural Small-River Details:
 * - Submerged & emerging mossy river cobbles along stream bends & shallow margins
 * - Animated V-shaped whitewater riffle wakes downstream of emerging mid-stream rocks
 * - Curved 7-stone stepping-stone creek crossing at z = 56
 * - Footbridge abutment stones & delicate riverbank sedge clusters
 */
export const RiverbedDetails: React.FC = () => {
  const cobblesRef = useRef<THREE.InstancedMesh>(null);
  const reedsRef = useRef<THREE.InstancedMesh>(null);

  const cobbleGeo = useMemo(() => createRiverCobbleGeo(), []);
  const reedGeo = useMemo(() => createBankReedGeo(), []);

  const { cobbleMatrices, cobbleColors, emergingWakes, steppingStones, reedMatrices } =
    useMemo(() => {
      const { zEnd } = getRiverZBounds();
      const dummy = new THREE.Object3D();

      const cMats: THREE.Matrix4[] = [];
      const cCols: THREE.Color[] = [];
      const wakes: { pos: [number, number, number]; rotY: number; scale: number }[] = [];
      const rMats: THREE.Matrix4[] = [];

      const stoneShades = [
        new THREE.Color('#5a5d55'),
        new THREE.Color('#6b665b'),
        new THREE.Color('#4b5248'),
        new THREE.Color('#736d60'),
      ];

      // 1. Riverbed & Shallow Bank Cobbles from Lake Outlet (z=16) down to Stream End
      let idx = 0;
      for (let z = 14; z < zEnd - 8; z += 2.6) {
        const cx = getRiverCenterX(z);
        const halfW = getRiverHalfWidth(z);
        const surfY = getRiverSurfaceY(z);
        const [tx, tz] = getRiverTangent(z);
        const streamRotY = Math.atan2(tx, tz);

        // Scatter 3 stones per slice along both banks + occasional mid-stream emerging riffle rock
        for (let k = 0; k < 3; k++) {
          idx++;
          const side = k === 0 ? -1 : k === 1 ? 1 : seeded(idx * 3.7) > 0.5 ? -0.35 : 0.35;
          const lateralFrac =
            k < 2 ? 0.72 + seeded(idx * 2.1) * 0.36 : 0.15 + seeded(idx * 4.9) * 0.45;
          const sx = cx + side * halfW * lateralFrac;
          const sz = z + (seeded(idx * 5.3) - 0.5) * 1.8;

          // Keep clear of Timber Footbridge pilings (z=32) and stepping stones (z=56)
          if (Math.abs(sz - 32) < 2.4 && k === 2) continue;
          if (Math.abs(sz - 56) < 2.4) continue;

          const bedY = getTerrainHeight(sx, sz);
          const rx = 0.22 + seeded(idx * 6.1) * 0.34;
          const ry = 0.14 + seeded(idx * 7.3) * 0.22;
          const rz = 0.2 + seeded(idx * 8.9) * 0.3;

          dummy.position.set(sx, bedY + ry * 0.28, sz);
          dummy.rotation.set(
            (seeded(idx * 1.1) - 0.5) * 0.25,
            seeded(idx * 9.7) * Math.PI * 2,
            (seeded(idx * 1.7) - 0.5) * 0.25
          );
          dummy.scale.set(rx, ry, rz);
          dummy.updateMatrix();
          cMats.push(dummy.matrix.clone());
          cCols.push(stoneShades[idx % stoneShades.length]);

          // Add subtle V-shaped current wake behind mid-stream stones breaching surface
          if (k === 2 && bedY + ry * 0.9 > surfY - 0.05 && wakes.length < 18) {
            wakes.push({
              pos: [sx + tx * 0.45, surfY + 0.025, sz + tz * 0.45],
              rotY: streamRotY,
              scale: 0.75 + rx * 1.1,
            });
          }
        }

        // Occasional delicate riverside sedge reeds along outer bank edge
        if (Math.round(z) % 5 === 0) {
          for (const bankSide of [-1, 1]) {
            const rSeed = z * 13 + bankSide * 7;
            if (seeded(rSeed) > 0.42) {
              const rx = cx + bankSide * (halfW + 0.35 + seeded(rSeed + 1) * 0.55);
              const rz = z + (seeded(rSeed + 2) - 0.5) * 1.4;
              const ry = getTerrainHeight(rx, rz);
              if (ry > surfY - 0.08 && ry < surfY + 0.65) {
                dummy.position.set(rx, ry - 0.02, rz);
                dummy.rotation.set(0, seeded(rSeed + 3) * Math.PI * 2, 0);
                const rs = 0.85 + seeded(rSeed + 4) * 0.45;
                dummy.scale.set(rs, rs, rs);
                dummy.updateMatrix();
                rMats.push(dummy.matrix.clone());
              }
            }
          }
        }
      }

      // 2. Natural 7-Stone Stepping-Stone Crossing across narrow riffle at z = 56
      const crossZ = 56.0;
      const crossCenterX = getRiverCenterX(crossZ);
      const crossHalfW = getRiverHalfWidth(crossZ);
      const crossSurfY = getRiverSurfaceY(crossZ);
      const steps: { pos: [number, number, number]; rotY: number; scale: [number, number, number] }[] = [];

      for (let i = 0; i < 7; i++) {
        const frac = i / 6 - 0.5;
        const sx = crossCenterX + frac * (crossHalfW * 1.75);
        const arcZ = crossZ + Math.cos(frac * Math.PI) * 0.9;
        const topY = crossSurfY + 0.11 + (i % 2) * 0.02;
        const bedY = getTerrainHeight(sx, arcZ);
        const height = Math.max(0.4, topY - bedY + 0.15);
        steps.push({
          pos: [sx, topY - height * 0.5, arcZ],
          rotY: i * 0.85,
          scale: [0.56 + (i % 2) * 0.08, height, 0.48 + ((i + 1) % 2) * 0.08],
        });
      }

      return {
        cobbleMatrices: cMats,
        cobbleColors: cCols,
        emergingWakes: wakes,
        steppingStones: steps,
        reedMatrices: rMats,
      };
    }, []);

  useEffect(() => {
    if (cobblesRef.current) {
      cobbleMatrices.forEach((m, i) => {
        cobblesRef.current!.setMatrixAt(i, m);
        cobblesRef.current!.setColorAt(i, cobbleColors[i]);
      });
      cobblesRef.current.instanceMatrix.needsUpdate = true;
      if (cobblesRef.current.instanceColor) cobblesRef.current.instanceColor.needsUpdate = true;
    }
    if (reedsRef.current) {
      reedMatrices.forEach((m, i) => reedsRef.current!.setMatrixAt(i, m));
      reedsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [cobbleMatrices, cobbleColors, reedMatrices]);

  const wakeShader = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          // V-shaped whitewater wake crescent trailing downstream (+Z -> 1.0 - vUv.y)
          float y = 1.0 - vUv.y;
          float x = abs(vUv.x - 0.5) * 2.0;
          float vArm = abs(x - y * 0.68);
          float line = smoothstep(0.22, 0.02, vArm);
          float pulse = 0.65 + 0.35 * sin(y * 12.0 - uTime * 5.2);
          float fade = smoothstep(0.0, 0.15, y) * (1.0 - smoothstep(0.45, 1.0, y));
          float alpha = line * pulse * fade * 0.45;
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(0.95, 0.98, 1.0, alpha);
        }
      `,
    });
  }, []);

  useFrame((_state, delta) => {
    wakeShader.uniforms.uTime.value += delta;
  });

  return (
    <group>
      {/* Riverbed & Shallow Bank Cobbles */}
      {cobbleMatrices.length > 0 && (
        <instancedMesh
          ref={cobblesRef}
          args={[cobbleGeo, undefined, cobbleMatrices.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial roughness={0.86} metalness={0.05} />
        </instancedMesh>
      )}

      {/* Riverside Bank Sedge Reeds */}
      {reedMatrices.length > 0 && (
        <instancedMesh
          ref={reedsRef}
          args={[reedGeo, undefined, reedMatrices.length]}
          receiveShadow
        >
          <meshStandardMaterial color="#466e35" roughness={0.82} side={THREE.DoubleSide} />
        </instancedMesh>
      )}

      {/* Flat Mossy Stepping-Stone Crossing Downstream of Footbridge (z = 56) */}
      {steppingStones.map((st, idx) => (
        <mesh
          key={`step-${idx}`}
          position={st.pos}
          rotation={[0, st.rotY, 0]}
          scale={st.scale}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.92, 1.02, 1, 8]} />
          <meshStandardMaterial color="#5d6159" roughness={0.9} />
        </mesh>
      ))}

      {/* Subtle Whitewater Riffle Wakes Downstream of Emerging Rocks */}
      {emergingWakes.map((w, idx) => (
        <mesh
          key={`wake-${idx}`}
          position={w.pos}
          rotation={[-Math.PI / 2, 0, w.rotY]}
          scale={[w.scale, w.scale * 1.4, 1]}
          material={wakeShader}
        >
          <planeGeometry args={[1.1, 1.4]} />
        </mesh>
      ))}
    </group>
  );
};
