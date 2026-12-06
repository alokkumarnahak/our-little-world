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
import { createSoftGlowParticleTexture } from '../utils/natureTextures';
import { useSanctuaryStore } from '../store/sanctuaryStore';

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

/** Outward-arching riverside fern rosette geometry for damp cut-banks and bridge corners. */
function createRiversideFernGeo(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const verts: number[] = [];
  const idx: number[] = [];
  const fronds = 7;
  for (let f = 0; f < fronds; f++) {
    const ang = (f / fronds) * Math.PI * 2 + 0.15;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const px = -sa;
    const pz = ca;
    const len = 0.58 + (f % 3) * 0.12;
    const h = 0.24 + (f % 2) * 0.08;
    const w = 0.095;
    const base = verts.length / 3;

    verts.push(-px * 0.02, 0.02, -pz * 0.02);
    verts.push(px * 0.02, 0.02, pz * 0.02);
    verts.push(ca * len * 0.48 - px * w, h, sa * len * 0.48 - pz * w);
    verts.push(ca * len * 0.48 + px * w, h, sa * len * 0.48 + pz * w);
    verts.push(ca * len, h * 0.42, sa * len);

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
 * - Arching riverside ferns, wild blue water-iris clumps, mossy driftwood & low river mist
 */
export const RiverbedDetails: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const cobblesRef = useRef<THREE.InstancedMesh>(null);
  const reedsRef = useRef<THREE.InstancedMesh>(null);
  const fernsRef = useRef<THREE.InstancedMesh>(null);
  const mistRef = useRef<THREE.Points>(null);

  const cobbleGeo = useMemo(() => createRiverCobbleGeo(), []);
  const reedGeo = useMemo(() => createBankReedGeo(), []);
  const fernGeo = useMemo(() => createRiversideFernGeo(), []);
  const mistTex = useMemo(() => createSoftGlowParticleTexture(), []);

  const {
    cobbleMatrices,
    cobbleColors,
    emergingWakes,
    steppingStones,
    reedMatrices,
    fernMatrices,
    irisClumps,
    driftwoodLogs,
    mistData,
  } = useMemo(() => {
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

      const fMats: THREE.Matrix4[] = [];
      const irises: Array<{ x: number; y: number; z: number; rotY: number }> = [];
      const driftwoods: Array<{ x: number; y: number; z: number; rotY: number; len: number; r: number }> = [];

      // 4. Arching Riverside Ferns & Wild Water-Iris Clumps along damp cut-banks
      for (let z = 14; z < zEnd - 12; z += 4.2) {
        const cx = getRiverCenterX(z);
        const halfW = getRiverHalfWidth(z);
        for (const side of [-1, 1]) {
          const seedVal = seeded(z * 1.9 + side * 7.1);
          if (seedVal < 0.35) continue;
          const fx = cx + side * (halfW + 0.55 + seeded(z * 3.1 + side) * 1.1);
          const fz = z + (seeded(z * 4.7 + side) - 0.5) * 2.2;
          if (Math.abs(fz - 32) < 3.0 || Math.abs(fz - 56) < 2.2) continue;
          const fy = getTerrainHeight(fx, fz);
          if (fy < getRiverSurfaceY(fz) + 0.05) continue;

          const sc = 0.85 + seeded(z * 5.9 + side) * 0.55;
          dummy.position.set(fx, fy - 0.02, fz);
          dummy.rotation.set(0, seeded(z * 6.7 + side) * Math.PI * 2, 0);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          fMats.push(dummy.matrix.clone());

          if (seedVal > 0.78 && irises.length < 28) {
            irises.push({
              x: fx - side * 0.38,
              y: getTerrainHeight(fx - side * 0.38, fz),
              z: fz + 0.25,
              rotY: seeded(z * 8.1) * Math.PI * 2,
            });
          }
        }
      }

      // 5. Mossy Weathered Driftwood Logs resting on inside-bend gravel bars
      const logZPositions = [22, 43, 68, 86, 108, 126, 146];
      logZPositions.forEach((lz, i) => {
        const cx = getRiverCenterX(lz);
        const halfW = getRiverHalfWidth(lz);
        const d2x = getRiverCenterX(lz + 4) - 2 * cx + getRiverCenterX(lz - 4);
        const side = d2x >= 0 ? 1 : -1;
        const lx = cx + side * (halfW - 0.35);
        const ly = Math.max(getTerrainHeight(lx, lz), getRiverSurfaceY(lz) - 0.05);
        const [tx, tz] = getRiverTangent(lz);
        driftwoods.push({
          x: lx,
          y: ly + 0.01,
          z: lz,
          rotY: Math.atan2(tx, tz) + (seeded(i * 11.3) - 0.5) * 0.55,
          len: 2.2 + seeded(i * 5.7) * 1.4,
          r: 0.11 + seeded(i * 9.1) * 0.06,
        });
      });

      // 6. Low Drifting River Mist Wisps (90 soft particles from plunge pool down through valley)
      const mistCount = 90;
      const mistBase = new Float32Array(mistCount * 3);
      const mistPhases = new Float32Array(mistCount);
      for (let m = 0; m < mistCount; m++) {
        const mz = -58 + (m / mistCount) * 172;
        const mx = getRiverCenterX(mz) + (seeded(m * 13.7) - 0.5) * 6.5;
        const my = getRiverSurfaceY(mz) + 0.28 + seeded(m * 17.3) * 0.65;
        mistBase[m * 3] = mx;
        mistBase[m * 3 + 1] = my;
        mistBase[m * 3 + 2] = mz;
        mistPhases[m] = seeded(m * 19.1) * Math.PI * 2;
      }
      const mistGeo = new THREE.BufferGeometry();
      mistGeo.setAttribute('position', new THREE.BufferAttribute(mistBase.slice(), 3));

      return {
        cobbleMatrices: cMats,
        cobbleColors: cCols,
        emergingWakes: wakes,
        steppingStones: steps,
        reedMatrices: rMats,
        fernMatrices: fMats,
        irisClumps: irises,
        driftwoodLogs: driftwoods,
        mistData: { geo: mistGeo, base: mistBase, phases: mistPhases, count: mistCount },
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
    if (fernsRef.current) {
      fernMatrices.forEach((m, i) => fernsRef.current!.setMatrixAt(i, m));
      fernsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [cobbleMatrices, cobbleColors, reedMatrices, fernMatrices]);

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

  useFrame(({ clock }, delta) => {
    wakeShader.uniforms.uTime.value += delta;

    if (mistRef.current) {
      const t = clock.getElapsedTime();
      const posAttr = mistRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < mistData.count; i++) {
        const ph = mistData.phases[i];
        const bx = mistData.base[i * 3];
        const by = mistData.base[i * 3 + 1];
        const bz = mistData.base[i * 3 + 2];
        const driftZ = ((t * 0.45 + i * 1.9) % 12.0) - 6.0;
        arr[i * 3] = bx + Math.sin(t * 0.32 + ph) * 0.75;
        arr[i * 3 + 1] = by + Math.sin(t * 0.45 + ph) * 0.14;
        arr[i * 3 + 2] = bz + driftZ;
      }
      posAttr.needsUpdate = true;
    }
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

      {/* Arching Emerald Riverside Ferns */}
      {fernMatrices.length > 0 && (
        <instancedMesh
          ref={fernsRef}
          args={[fernGeo, undefined, fernMatrices.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#3d6f32" roughness={0.84} side={THREE.DoubleSide} />
        </instancedMesh>
      )}

      {/* Wild Violet-Blue Water-Iris Clumps along Shallow Margins */}
      {irisClumps.map((ir, idx) => (
        <group key={`iris-${idx}`} position={[ir.x, ir.y, ir.z]} rotation={[0, ir.rotY, 0]}>
          {[-0.12, 0.0, 0.14].map((ox, k) => (
            <group key={`iris-stem-${k}`} position={[ox, 0, (k - 1) * 0.09]}>
              <mesh position={[0, 0.24, 0]}>
                <cylinderGeometry args={[0.012, 0.016, 0.48, 5]} />
                <meshStandardMaterial color="#3f6e34" roughness={0.8} />
              </mesh>
              <mesh position={[0, 0.48, 0]}>
                <dodecahedronGeometry args={[0.065, 0]} />
                <meshStandardMaterial
                  color={k === 1 ? '#6e5cd6' : '#5848b8'}
                  roughness={0.55}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Mossy Weathered Driftwood Logs on Inside-Bend Gravel Bars */}
      {driftwoodLogs.map((d, idx) => (
        <group
          key={`driftwood-${idx}`}
          position={[d.x, d.y, d.z]}
          rotation={[0, d.rotY, 0]}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[d.r * 0.78, d.r, d.len, 7]} />
            <meshStandardMaterial color="#594738" roughness={0.94} />
          </mesh>
          <mesh position={[0, d.r * 0.7, 0]} scale={[d.r * 1.4, d.r * 0.45, d.len * 0.45]}>
            <dodecahedronGeometry args={[0.5, 0]} />
            <meshStandardMaterial color="#3d6933" roughness={0.95} />
          </mesh>
        </group>
      ))}

      {/* Low Drifting River Mist Wisps */}
      <points ref={mistRef} geometry={mistData.geo}>
        <pointsMaterial
          map={mistTex}
          color={
            timeOfDay === 'golden_hour'
              ? '#ffe7c4'
              : timeOfDay === 'sunset'
                ? '#ffd0c4'
                : timeOfDay === 'night'
                  ? '#a8c2e8'
                  : '#eef6fa'
          }
          size={2.6}
          transparent
          opacity={timeOfDay === 'noon' ? 0.08 : 0.16}
          depthWrite={false}
          sizeAttenuation
        />
      </points>
    </group>
  );
};
