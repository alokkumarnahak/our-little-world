import React, { useMemo } from 'react';
import { getTerrainHeight } from '../utils/terrainMath';

/**
 * Hillside Trail & Mossy Slate Trail Cairn:
 * Guides visitors along an organic stone footpath climbing gently from the meadow
 * up to the Valley Panorama Knoll overlook, flanked off-axis by a natural stacked slate cairn.
 */
export const HillsideTrailAndMonolith: React.FC = () => {
  // 1. Winding Trail Pavers leading from the valley path up to the Panorama Knoll steps
  const trailStones = useMemo(() => {
    const points: [number, number][] = [
      [6, 14],
      [2, 16],
      [-2, 18],
      [-5.5, 20.5],
      [-9, 23],
      [-12, 25],
      [-14.8, 26.8],
    ];

    const stones: {
      pos: [number, number, number];
      rot: number;
      scale: [number, number, number];
      color: string;
    }[] = [];

    const shades = ['#6b675e', '#5e5c55', '#746f66', '#565851'];

    for (let i = 0; i < points.length - 1; i++) {
      const [x1, z1] = points[i];
      const [x2, z2] = points[i + 1];

      for (let s = 0; s < 4; s++) {
        const t = s / 4.0;
        const seed = i * 7 + s * 3;
        const jx = Math.sin(seed * 2.1) * 0.32;
        const jz = Math.cos(seed * 1.7) * 0.32;
        const x = x1 + (x2 - x1) * t + jx;
        const z = z1 + (z2 - z1) * t + jz;
        const y = getTerrainHeight(x, z);

        stones.push({
          pos: [x, y + 0.025, z],
          rot: (seed * 0.9) % Math.PI,
          scale: [
            0.7 + ((seed % 3) * 0.14),
            0.12,
            0.58 + ((seed % 4) * 0.1),
          ],
          color: shades[seed % shades.length],
        });
      }
    }

    return stones;
  }, []);

  // 2. Natural Stacked Slate Waymarker Cairn seated modestly off the left verge of the path
  const cairnPos: [number, number, number] = useMemo(() => {
    const x = -11.5;
    const z = 19.0;
    const y = getTerrainHeight(x, z);
    return [x, y, z];
  }, []);

  const cairnTiers = useMemo(
    () => [
      { y: 0.14, rx: 0.62, ry: 0.18, rz: 0.56, rotY: 0.2, color: '#535850' },
      { y: 0.38, rx: 0.48, ry: 0.16, rz: 0.44, rotY: 1.1, color: '#5f635a' },
      { y: 0.59, rx: 0.36, ry: 0.14, rz: 0.33, rotY: 2.0, color: '#6b6d63' },
      { y: 0.77, rx: 0.25, ry: 0.12, rz: 0.24, rotY: 0.7, color: '#5a6054' },
      { y: 0.92, rx: 0.16, ry: 0.1, rz: 0.15, rotY: 1.6, color: '#6d7066' },
    ],
    []
  );

  return (
    <group>
      {/* Natural Stacked River-Slate Trail Cairn beside footpath */}
      <group position={cairnPos}>
        {cairnTiers.map((tier, idx) => (
          <mesh
            key={`cairn-${idx}`}
            position={[0, tier.y, 0]}
            rotation={[0, tier.rotY, 0]}
            scale={[tier.rx, tier.ry, tier.rz]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[1, 1]} />
            <meshStandardMaterial color={tier.color} roughness={0.92} />
          </mesh>
        ))}

        {/* Small tucked moss cushions at cairn base */}
        {[
          [-0.48, 0.08, 0.34],
          [0.44, 0.07, -0.32],
        ].map((pos, idx) => (
          <mesh
            key={`moss-${idx}`}
            position={pos as [number, number, number]}
            scale={[0.24, 0.12, 0.2]}
            receiveShadow
          >
            <sphereGeometry args={[1, 10, 8]} />
            <meshStandardMaterial color="#456333" roughness={0.94} />
          </mesh>
        ))}
      </group>

      {/* Natural weathered stone pavers embedded flush along hillside path */}
      {trailStones.map((st, idx) => (
        <mesh
          key={`paver-${idx}`}
          position={st.pos}
          rotation={[0, st.rot, 0]}
          scale={st.scale}
          receiveShadow
        >
          <cylinderGeometry args={[0.48, 0.54, 0.12, 7]} />
          <meshStandardMaterial color={st.color} roughness={0.94} />
        </mesh>
      ))}
    </group>
  );
};
