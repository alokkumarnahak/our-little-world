import React, { useMemo } from 'react';

export const MountainRange: React.FC = () => {
  // Distant majestic mountain ring encircling the valley
  const mountainGeometries = useMemo(() => {
    const peaks: { pos: [number, number, number]; scale: [number, number, number]; rot: number }[] = [];
    const count = 18;
    const ringRadius = 260;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const dist = ringRadius + (Math.sin(i * 3.7) * 35);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      const height = 90 + ((i % 5) * 18);
      const width = 110 + ((i % 3) * 25);

      peaks.push({
        pos: [x, height * 0.4, z],
        scale: [width, height, width],
        rot: angle + Math.PI / 4,
      });
    }

    return peaks;
  }, []);

  return (
    <group>
      {mountainGeometries.map((m, idx) => (
        <mesh
          key={idx}
          position={m.pos}
          scale={m.scale}
          rotation={[0, m.rot, 0]}
        >
          {/* Low-subdivision cone representing distant ridge formations */}
          <coneGeometry args={[1, 1, 5]} />
          <meshStandardMaterial
            color="#27342b"
            roughness={0.95}
            metalness={0.05}
            flatShading
          />
        </mesh>
      ))}
    </group>
  );
};
