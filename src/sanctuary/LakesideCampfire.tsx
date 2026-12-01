import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { createSoftGlowParticleTexture } from '../utils/natureTextures';

function deterministicNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** Smoothly displaced river cobble geometry flattened gently at the base so it seats naturally into soil. */
function createRiverCobbleGeometry(
  seed: number,
  rx: number,
  ry: number,
  rz: number
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 14, 10);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const n1 = Math.sin(x * 2.7 + seed * 3.1) * Math.cos(z * 2.5 - seed * 1.9);
    const n2 = Math.sin(y * 3.4 + z * 2.2 + seed * 5.3) * 0.5;
    const warp = 1.0 + n1 * 0.14 + n2 * 0.08;

    const nx = x * warp * rx;
    // Slightly flatten bottom so stones sit embedded in hearth apron
    const rawY = y < -0.2 ? -0.2 + (y + 0.2) * 0.35 : y;
    const ny = rawY * (1.0 + n2 * 0.08) * ry;
    const nz = z * warp * rz;

    pos.setXYZ(i, nx, ny, nz);
  }

  geo.computeVertexNormals();
  return geo;
}

/** Organic weathered timber log geometry with subtle bark irregularity along length. */
function createWeatheredLogGeometry(
  seed: number,
  radiusTop: number,
  radiusBottom: number,
  length: number
): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, length, 10, 5);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.001) {
      const theta = Math.atan2(z, x);
      const ridge =
        Math.sin(theta * 5 + y * 2.4 + seed * 4.1) * 0.045 +
        Math.cos(y * 4.5 + seed * 2.3) * 0.03;
      pos.setX(i, x * (1 + ridge));
      pos.setZ(i, z * (1 + ridge));
    }
  }

  geo.computeVertexNormals();
  return geo;
}

/** Procedural radial hearth soil, soot ash, and pebble apron texture fading into surrounding grass. */
function createHearthApronTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.5);
  grad.addColorStop(0.0, 'rgba(18, 13, 10, 0.98)');
  grad.addColorStop(0.24, 'rgba(32, 25, 20, 0.94)');
  grad.addColorStop(0.42, 'rgba(62, 50, 38, 0.85)');
  grad.addColorStop(0.68, 'rgba(84, 70, 52, 0.52)');
  grad.addColorStop(0.88, 'rgba(88, 76, 56, 0.16)');
  grad.addColorStop(1.0, 'rgba(88, 76, 56, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle natural grit & ash flecks
  for (let i = 0; i < 650; i++) {
    const a = deterministicNoise(i * 1.37) * Math.PI * 2;
    const rad = Math.sqrt(deterministicNoise(i * 2.91)) * size * 0.44;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    const speckR = 0.8 + deterministicNoise(i * 4.11) * 1.9;
    const distNorm = rad / (size * 0.5);
    const alpha = Math.max(0, (1 - distNorm) * 0.35);
    const warmAsh = deterministicNoise(i * 7.3) > 0.55;
    ctx.fillStyle = warmAsh
      ? `rgba(110, 96, 80, ${alpha.toFixed(3)})`
      : `rgba(24, 19, 15, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, speckR, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface SplitLogBenchProps {
  position: [number, number, number];
  rotationY: number;
  blanketColor: string;
  trimColor: string;
}

/** Hewn split-log lakeside bench with notched supports and a draped cozy wool blanket. */
const SplitLogBench: React.FC<SplitLogBenchProps> = ({
  position,
  rotationY,
  blanketColor,
  trimColor,
}) => {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Two heavy notched support chocks resting on turf */}
      {[-0.72, 0.72].map((xOff, idx) => (
        <mesh
          key={idx}
          position={[xOff, 0.11, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[0.13, 0.15, 0.5, 10]} />
          <meshStandardMaterial color="#3c2b1e" roughness={0.92} />
        </mesh>
      ))}

      {/* Rounded rough bark underside of split log */}
      <mesh
        position={[0, 0.22, 0]}
        rotation={[0, 0, Math.PI / 2]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry args={[0.21, 0.22, 2.04, 12, 1, false, 0, Math.PI]} />
        <meshStandardMaterial color="#3d2c1f" roughness={0.93} />
      </mesh>

      {/* Flat hewn heartwood top plank */}
      <mesh position={[0, 0.245, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.04, 0.065, 0.44]} />
        <meshStandardMaterial color="#876140" roughness={0.85} />
      </mesh>

      {/* Light wood-grain cut end caps */}
      {[-1.022, 1.022].map((endX, idx) => (
        <mesh key={idx} position={[endX, 0.24, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.19, 12]} />
          <meshStandardMaterial color="#aa845c" roughness={0.88} side={THREE.DoubleSide} />
        </mesh>
      ))}

      {/* Draped woven wool throw blanket across seat */}
      <group position={[-0.22, 0.285, 0.01]}>
        {/* Top folded blanket */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.038, 0.47]} />
          <meshStandardMaterial color={blanketColor} roughness={0.92} />
        </mesh>
        {/* Front hanging blanket edge facing the campfire (+Z local) */}
        <mesh position={[0, -0.075, 0.225]} rotation={[0.12, 0, 0]} castShadow>
          <boxGeometry args={[0.92, 0.16, 0.032]} />
          <meshStandardMaterial color={blanketColor} roughness={0.92} />
        </mesh>
        {/* Woven cream stripe near bottom hem */}
        <mesh position={[0, -0.135, 0.233]} rotation={[0.12, 0, 0]}>
          <boxGeometry args={[0.922, 0.024, 0.034]} />
          <meshStandardMaterial color={trimColor} roughness={0.9} />
        </mesh>
      </group>

      {/* Small cozy lumbar pillow */}
      <mesh
        position={[-0.6, 0.335, -0.04]}
        rotation={[0.25, 0.2, 0.15]}
        scale={[0.22, 0.11, 0.16]}
        castShadow
      >
        <sphereGeometry args={[1, 14, 10]} />
        <meshStandardMaterial color={trimColor} roughness={0.92} />
      </mesh>
    </group>
  );
};

interface LakesideCampfireProps {
  position: [number, number, number];
  onSelectSpot: () => void;
}

export const LakesideCampfire: React.FC<LakesideCampfireProps> = ({
  position,
  onSelectSpot,
}) => {
  const sparkRef = useRef<THREE.Points>(null);
  const smokeRef = useRef<THREE.Points>(null);
  const fireLightRef = useRef<THREE.PointLight>(null);
  const lanternLightRef = useRef<THREE.PointLight>(null);

  const glowTexture = useMemo(() => createSoftGlowParticleTexture(), []);
  const hearthApronTex = useMemo(() => createHearthApronTexture(), []);

  // 18 smooth varied riverstones forming an organic campfire ring
  const stoneRing = useMemo(() => {
    const colors = ['#4e5254', '#5f5951', '#3f4346', '#696157', '#4a4642'];
    return Array.from({ length: 18 }).map((_, i) => {
      const baseAngle = (i / 18) * Math.PI * 2;
      const angle = baseAngle + (deterministicNoise(i * 3.1) - 0.5) * 0.14;
      const r = 0.87 + deterministicNoise(i * 7.7) * 0.12;
      const rx = 0.16 + deterministicNoise(i * 2.3) * 0.09;
      const ry = 0.11 + deterministicNoise(i * 5.9) * 0.07;
      const rz = 0.15 + deterministicNoise(i * 9.1) * 0.08;
      return {
        geo: createRiverCobbleGeometry(i + 1.5, rx, ry, rz),
        pos: [Math.cos(angle) * r, ry * 0.42, Math.sin(angle) * r] as [number, number, number],
        rot: [
          (deterministicNoise(i * 4.3) - 0.5) * 0.25,
          angle + deterministicNoise(i * 6.7) * 1.2,
          (deterministicNoise(i * 8.9) - 0.5) * 0.25,
        ] as [number, number, number],
        color: colors[i % colors.length],
      };
    });
  }, []);

  // Small scattered river pebbles resting in the soil apron around the ring
  const apronPebbles = useMemo(() => {
    return Array.from({ length: 20 }).map((_, i) => {
      const angle = (i / 20) * Math.PI * 2 + deterministicNoise(i * 11.3) * 0.45;
      const r = 1.15 + deterministicNoise(i * 13.7) * 0.78;
      const s = 0.045 + deterministicNoise(i * 17.1) * 0.055;
      return {
        geo: createRiverCobbleGeometry(i + 30.2, s * 1.25, s * 0.65, s),
        pos: [Math.cos(angle) * r, s * 0.2, Math.sin(angle) * r] as [number, number, number],
        rotY: deterministicNoise(i * 19.3) * Math.PI * 2,
        color: i % 2 === 0 ? '#57534c' : '#45484a',
      };
    });
  }, []);

  // 7 natural charred firewood logs (base cross + teepee + resting edge log)
  const fireLogs = useMemo(() => {
    const specs = [
      // 2 sturdy cross-base logs resting in the coal bed
      { pos: [0.02, 0.12, -0.05], rot: [0.06, 0.45, 1.52], len: 0.94, rTop: 0.065, rBot: 0.078, seed: 1 },
      { pos: [-0.04, 0.15, 0.04], rot: [-0.08, -0.82, 1.49], len: 0.9, rTop: 0.06, rBot: 0.072, seed: 2 },
      // 4 leaning teepee logs framing the central flames
      { pos: [-0.18, 0.28, 0.16], rot: [0.46, 0.35, -0.44], len: 0.86, rTop: 0.052, rBot: 0.068, seed: 3 },
      { pos: [0.19, 0.27, 0.15], rot: [0.44, -0.45, 0.46], len: 0.84, rTop: 0.048, rBot: 0.066, seed: 4 },
      { pos: [0.15, 0.29, -0.19], rot: [-0.46, 0.55, 0.44], len: 0.88, rTop: 0.054, rBot: 0.07, seed: 5 },
      { pos: [-0.17, 0.28, -0.18], rot: [-0.45, -0.5, -0.42], len: 0.82, rTop: 0.046, rBot: 0.064, seed: 6 },
      // 1 resting foreground edge log
      { pos: [0.34, 0.11, 0.42], rot: [1.46, 0.2, 0.65], len: 0.62, rTop: 0.05, rBot: 0.058, seed: 7 },
    ];
    return specs.map((s) => ({
      ...s,
      geo: createWeatheredLogGeometry(s.seed, s.rTop, s.rBot, s.len),
    }));
  }, []);

  // Spare split firewood stack neatly piled near the northeast ring edge inside warm firelight
  const spareLogs = useMemo(() => {
    const specs = [
      { pos: [1.34, 0.072, -0.78], rot: [Math.PI / 2, 0.12, 0.56], seed: 11 },
      { pos: [1.44, 0.072, -0.68], rot: [Math.PI / 2, -0.08, 0.56], seed: 12 },
      { pos: [1.39, 0.165, -0.73], rot: [Math.PI / 2, 0.05, 0.58], seed: 13 },
      { pos: [1.50, 0.072, -0.58], rot: [Math.PI / 2, 0.15, 0.54], seed: 14 },
    ];
    return specs.map((s) => ({
      ...s,
      geo: createWeatheredLogGeometry(s.seed, 0.062, 0.068, 0.68),
    }));
  }, []);

  // Mounded charcoal ember bed geometry & pulsing cracked coal ShaderMaterial
  const emberBedGeo = useMemo(() => {
    const geo = new THREE.SphereGeometry(0.62, 24, 14);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const bump = Math.sin(x * 16) * Math.cos(z * 16) * 0.025;
      const ny = y < 0 ? y * 0.05 : y * 0.23 + bump;
      pos.setXYZ(i, x, ny, z);
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const emberMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vLocalPos;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i + vec2(0.0, 0.0)), hash2(i + vec2(1.0, 0.0)), u.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec2 p = vLocalPos.xz * 9.5;
          float n1 = noise2(p);
          float n2 = noise2(p * 2.3 + vec2(3.7, 1.9));
          float ridge = 1.0 - abs(n1 * 2.0 - 1.0);
          float crack = pow(clamp(ridge * 0.72 + n2 * 0.42, 0.0, 1.0), 2.8);

          float rad = length(vLocalPos.xz);
          float centerHeat = smoothstep(0.62, 0.1, rad);
          float pulse = 0.78 + 0.22 * sin(uTime * 2.1 + n1 * 6.28);
          float glow = clamp(crack * centerHeat * pulse * 1.45, 0.0, 1.0);

          vec3 charColor = vec3(0.075, 0.055, 0.045);
          vec3 crimson = vec3(0.85, 0.14, 0.02);
          vec3 amber = vec3(1.0, 0.56, 0.08);
          vec3 hotCore = vec3(1.0, 0.86, 0.45);

          vec3 col = mix(charColor, crimson, smoothstep(0.05, 0.35, glow));
          col = mix(col, amber, smoothstep(0.32, 0.72, glow));
          col = mix(col, hotCore, smoothstep(0.72, 1.0, glow));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, []);

  // Multi-layered volumetric flame ShaderMaterial
  const flameMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vSheet;

        void main() {
          vUv = uv;
          vec3 pos = position;
          // Use world position X phase subtly so overlapping flame sheets wave independently
          float h = uv.y;
          float sway = sin(uTime * 4.2 + h * 5.2 + pos.z * 8.0) * 0.075 * h;
          float flutter = cos(uTime * 7.6 - h * 7.0 + pos.x * 6.0) * 0.04 * h;
          pos.x += sway + flutter;
          pos.z += cos(uTime * 3.4 + h * 4.5) * 0.045 * h;
          vSheet = fract(abs(modelMatrix[0][0] * 1.7 + modelMatrix[0][2] * 2.3));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vSheet;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash2(i + vec2(0.0, 0.0)), hash2(i + vec2(1.0, 0.0)), u.x),
            mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise2(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          float x = (vUv.x - 0.5) * 2.0;
          float y = vUv.y;

          // Organic flickering turbulence rising upward
          vec2 flowUv = vec2(x * 1.6 + vSheet * 4.1, y * 2.4 - uTime * 2.85);
          float turb = fbm(flowUv);
          float detail = fbm(flowUv * 2.1 - vec2(0.0, uTime * 1.9));

          // Teardrop flame envelope tapering into licking tongues
          float widthEnvelope = mix(0.74, 0.14, pow(y, 0.72));
          float distortedX = x + (turb - 0.5) * (0.28 + 0.55 * y);
          float shape = 1.0 - smoothstep(widthEnvelope * 0.42, widthEnvelope, abs(distortedX));

          float bottomFade = smoothstep(0.0, 0.14, y);
          float topBreakup = 1.0 - smoothstep(0.55, 0.98, y + (detail - 0.5) * 0.38);
          float alpha = clamp(shape * bottomFade * topBreakup * 1.15, 0.0, 1.0);

          if (alpha < 0.015) discard;

          // Color temperature gradient: hot white-gold heart -> amber -> deep orange flame tongue
          vec3 blueTint = vec3(0.42, 0.65, 1.0);
          vec3 hotGold = vec3(1.0, 0.93, 0.72);
          vec3 brightAmber = vec3(1.0, 0.58, 0.11);
          vec3 deepFlame = vec3(0.92, 0.22, 0.03);

          float coreMask = (1.0 - smoothstep(0.0, 0.52, abs(distortedX) / max(widthEnvelope, 0.01))) * (1.0 - smoothstep(0.12, 0.55, y));
          vec3 col = mix(deepFlame, brightAmber, smoothstep(0.25, 0.78, alpha));
          col = mix(col, hotGold, clamp(coreMask * 1.25, 0.0, 1.0));
          col = mix(col, blueTint, smoothstep(0.14, 0.02, y) * coreMask * 0.25);

          gl_FragColor = vec4(col * 1.15, alpha * 0.88);
        }
      `,
    });
  }, []);

  // Curved multi-plane flame sheets for full 360-degree 3D volume
  const flamePlanes = useMemo(() => {
    return [0, 1, 2, 3, 4].map((i) => {
      const geo = new THREE.PlaneGeometry(0.76, 1.02, 8, 16);
      const pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const px = pos.getX(k);
        const py = pos.getY(k);
        // Slight bowl curvature so each flame ribbon catches light from multiple angles
        const curveZ = -px * px * 0.22 + Math.sin((py + 0.51) * Math.PI) * 0.04;
        pos.setZ(k, curveZ);
      }
      geo.computeVertexNormals();
      return {
        geo,
        rotY: (i / 5) * Math.PI,
        scale: i % 2 === 0 ? [1.0, 1.05, 1.0] : [0.85, 0.88, 0.85],
        offsetY: i % 2 === 0 ? 0.54 : 0.48,
      };
    });
  }, []);

  // Local-coordinate rising glowing embers/sparks
  const sparkCount = 44;
  const { sparkPositions, sparkSeeds } = useMemo(() => {
    const pos = new Float32Array(sparkCount * 3);
    const seeds = new Float32Array(sparkCount);
    for (let i = 0; i < sparkCount; i++) {
      pos[i * 3] = (deterministicNoise(i * 1.9) - 0.5) * 0.42;
      pos[i * 3 + 1] = 0.22 + deterministicNoise(i * 3.7) * 2.2;
      pos[i * 3 + 2] = (deterministicNoise(i * 5.3) - 0.5) * 0.42;
      seeds[i] = deterministicNoise(i * 7.1) * Math.PI * 2;
    }
    return { sparkPositions: pos, sparkSeeds: seeds };
  }, []);

  // Local-coordinate gentle drifting woodsmoke wisps
  const smokeCount = 28;
  const { smokePositions, smokePhases } = useMemo(() => {
    const pos = new Float32Array(smokeCount * 3);
    const phases = new Float32Array(smokeCount);
    for (let i = 0; i < smokeCount; i++) {
      pos[i * 3] = (deterministicNoise(i * 2.3 + 40) - 0.5) * 0.42;
      pos[i * 3 + 1] = 0.78 + deterministicNoise(i * 4.1 + 40) * 3.1;
      pos[i * 3 + 2] = (deterministicNoise(i * 6.7 + 40) - 0.5) * 0.42;
      phases[i] = deterministicNoise(i * 8.3 + 40) * Math.PI * 2;
    }
    return { smokePositions: pos, smokePhases: phases };
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    emberMat.uniforms.uTime.value = t;
    flameMat.uniforms.uTime.value = t;

    // Lively swirling amber sparks rising from the fire core
    if (sparkRef.current) {
      const pos = sparkRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < sparkCount; i++) {
        const idx = i * 3;
        const seed = sparkSeeds[i];
        const riseRate = 0.55 + (i % 5) * 0.14;
        pos[idx + 1] += riseRate * dt;
        pos[idx] += Math.sin(t * 2.3 + seed + pos[idx + 1] * 2.0) * 0.22 * dt + 0.04 * dt;
        pos[idx + 2] += Math.cos(t * 1.9 + seed + pos[idx + 1] * 1.8) * 0.22 * dt + 0.03 * dt;

        if (pos[idx + 1] > 2.65) {
          pos[idx + 1] = 0.2 + (seed % 0.18);
          pos[idx] = Math.sin(seed * 3.1 + t) * 0.18;
          pos[idx + 2] = Math.cos(seed * 2.7 + t) * 0.18;
        }
      }
      sparkRef.current.geometry.attributes.position.needsUpdate = true;
    }

    // Soft woodsmoke wisps curling upward with light shoreline breeze
    if (smokeRef.current) {
      const pos = smokeRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < smokeCount; i++) {
        const idx = i * 3;
        const phase = smokePhases[i];
        pos[idx + 1] += 0.46 * dt;
        pos[idx] += (Math.sin(t * 0.75 + phase) * 0.14 + 0.09) * dt;
        pos[idx + 2] += (Math.cos(t * 0.62 + phase) * 0.12 + 0.07) * dt;

        if (pos[idx + 1] > 4.0) {
          pos[idx + 1] = 0.78;
          pos[idx] = Math.sin(phase * 5.0) * 0.14;
          pos[idx + 2] = Math.cos(phase * 4.0) * 0.14;
        }
      }
      smokeRef.current.geometry.attributes.position.needsUpdate = true;
    }

    // Warm organic campfire glow flicker
    if (fireLightRef.current) {
      const flicker =
        Math.sin(t * 10.5) * 0.2 +
        Math.cos(t * 17.3) * 0.12 +
        Math.sin(t * 4.2) * 0.08;
      fireLightRef.current.intensity = 3.1 + flicker;
    }

    // Cozy side lantern gentle flame pulse
    if (lanternLightRef.current) {
      lanternLightRef.current.intensity = 0.42 + Math.sin(t * 6.8) * 0.05;
    }
  });

  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelectSpot();
      }}
    >
      {/* Hearth Soil, Soot Ash & Pebble Apron */}
      <mesh
        position={[0, 0.015, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[2.55, 36]} />
        <meshStandardMaterial
          map={hearthApronTex}
          transparent
          depthWrite={false}
          roughness={0.96}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>

      {/* Scattered Small River Pebbles around Apron */}
      {apronPebbles.map((p, idx) => (
        <mesh
          key={`pebble-${idx}`}
          geometry={p.geo}
          position={p.pos}
          rotation={[0, p.rotY, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={p.color} roughness={0.86} />
        </mesh>
      ))}

      {/* Smooth Displaced Riverstone Ring */}
      {stoneRing.map((stone, idx) => (
        <mesh
          key={`stone-${idx}`}
          geometry={stone.geo}
          position={stone.pos}
          rotation={stone.rot}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={stone.color} roughness={0.9} metalness={0.04} />
        </mesh>
      ))}

      {/* Glowing Cracked Charcoal & Ember Mound */}
      <mesh geometry={emberBedGeo} material={emberMat} position={[0, 0.025, 0]} />

      {/* Charred Split Firewood Teepee & Cross Logs */}
      {fireLogs.map((log, idx) => (
        <group key={`log-${idx}`} position={log.pos as [number, number, number]} rotation={log.rot as [number, number, number]}>
          <mesh geometry={log.geo} castShadow receiveShadow>
            <meshStandardMaterial color="#2a1d15" roughness={0.93} />
          </mesh>
          {/* Subtle inner ember glow tucked deeper near charcoal bed */}
          {idx < 6 && (
            <mesh position={[0, -log.len * 0.28, 0]}>
              <cylinderGeometry args={[log.rBot * 0.85, log.rBot * 0.9, log.len * 0.2, 8]} />
              <meshStandardMaterial
                color="#1c0d07"
                emissive="#c93e08"
                emissiveIntensity={0.95}
                roughness={0.95}
              />
            </mesh>
          )}
          {/* Unburnt outer cut wood grain end */}
          <mesh position={[0, log.len * 0.502, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[log.rTop * 0.88, 10]} />
            <meshStandardMaterial color="#6e4e31" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Multi-Layered Volumetric Animated Flames */}
      {flamePlanes.map((sheet, idx) => (
        <mesh
          key={`flame-${idx}`}
          geometry={sheet.geo}
          material={flameMat}
          position={[0, sheet.offsetY, 0]}
          rotation={[0, sheet.rotY, 0]}
          scale={sheet.scale as [number, number, number]}
        />
      ))}

      {/* Borderless Soft Radial Flame Heart Glow */}
      <sprite position={[0, 0.36, 0]} scale={[1.18, 0.96, 1]}>
        <spriteMaterial
          map={glowTexture}
          color="#ff8c24"
          transparent
          opacity={0.34}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Primary Flickering Campfire Point Light */}
      <pointLight
        ref={fireLightRef}
        position={[0, 0.72, 0]}
        color="#ff8c38"
        intensity={3.1}
        distance={18}
        decay={1.75}
      />

      {/* Rising Glowing Ember Sparks */}
      <points ref={sparkRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[sparkPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.095}
          map={glowTexture}
          color="#ffb74d"
          transparent
          opacity={0.92}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>

      {/* Soft Rising Woodsmoke Wisps */}
      <points ref={smokeRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[smokePositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.58}
          map={glowTexture}
          color="#d5dde4"
          transparent
          opacity={0.14}
          depthWrite={false}
        />
      </points>

      {/* Spare Split Firewood Stack neatly beside the eastern ring edge */}
      {spareLogs.map((log, idx) => (
        <group key={`spare-${idx}`} position={log.pos as [number, number, number]} rotation={log.rot as [number, number, number]}>
          <mesh geometry={log.geo} castShadow receiveShadow>
            <meshStandardMaterial color="#4a3627" roughness={0.91} />
          </mesh>
          <mesh position={[0, 0.341, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.06, 10]} />
            <meshStandardMaterial color="#a68057" roughness={0.88} />
          </mesh>
          <mesh position={[0, -0.341, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.064, 10]} />
            <meshStandardMaterial color="#a68057" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {/* Cozy Twin Split-Log Benches Facing the Fire & Lake Reflections */}
      {/* Main bench on NW shore facing SE toward fire and lake dock */}
      <SplitLogBench
        position={[-1.55, 0, -1.55]}
        rotationY={Math.PI / 4}
        blanketColor="#b25042"
        trimColor="#cfc1ab"
      />

      {/* Second bench on W shore facing E/SE toward fire and water */}
      <SplitLogBench
        position={[-2.15, 0, 0.35]}
        rotationY={1.45}
        blanketColor="#c78846"
        trimColor="#d6c8b3"
      />

      {/* Oak Side Stump Holding Brass Camp Lantern & Two Warm Ceramic Mugs */}
      <group position={[-2.18, 0, -0.82]}>
        <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.21, 0.24, 0.36, 12]} />
          <meshStandardMaterial color="#3f2d20" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.362, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[0.205, 12]} />
          <meshStandardMaterial color="#a68259" roughness={0.88} />
        </mesh>

        {/* Warm Brass Camp Lantern */}
        <group position={[-0.04, 0.36, -0.03]}>
          <mesh position={[0, 0.025, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.08, 0.05, 10]} />
            <meshStandardMaterial color="#59462d" metalness={0.65} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.105, 0]}>
            <cylinderGeometry args={[0.048, 0.048, 0.11, 10]} />
            <meshStandardMaterial
              color="#fff0c2"
              emissive="#ffae38"
              emissiveIntensity={2.0}
              roughness={0.25}
            />
          </mesh>
          <mesh position={[0, 0.175, 0]} castShadow>
            <coneGeometry args={[0.075, 0.045, 10]} />
            <meshStandardMaterial color="#59462d" metalness={0.65} roughness={0.38} />
          </mesh>
          <mesh position={[0, 0.195, 0]} rotation={[0, Math.PI / 4, 0]}>
            <torusGeometry args={[0.055, 0.007, 6, 14, Math.PI]} />
            <meshStandardMaterial color="#4a3a25" metalness={0.7} roughness={0.4} />
          </mesh>
          <pointLight
            ref={lanternLightRef}
            position={[0, 0.12, 0]}
            color="#ffc366"
            intensity={0.42}
            distance={3.8}
            decay={2}
          />
        </group>

        {/* Two Cozy Enamel/Ceramic Mugs */}
        <group position={[0.09, 0.4, 0.05]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.034, 0.032, 0.076, 10]} />
            <meshStandardMaterial color="#e6dfd3" roughness={0.5} />
          </mesh>
          <mesh position={[0.032, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <torusGeometry args={[0.018, 0.005, 6, 10, Math.PI]} />
            <meshStandardMaterial color="#e6dfd3" roughness={0.5} />
          </mesh>
        </group>
        <group position={[0.02, 0.4, 0.11]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.034, 0.032, 0.076, 10]} />
            <meshStandardMaterial color="#824036" roughness={0.52} />
          </mesh>
          <mesh position={[0.032, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <torusGeometry args={[0.018, 0.005, 6, 10, Math.PI]} />
            <meshStandardMaterial color="#824036" roughness={0.52} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
