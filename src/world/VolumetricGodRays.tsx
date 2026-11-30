import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useSanctuaryStore } from '../store/sanctuaryStore';
import { TimeOfDay } from '../types';

interface GodRayConfig {
  sunPos: [number, number, number];
  rayColor: string;
  intensity: number;
  mistColor: string;
  mistOpacity: number;
  coronaColor: string;
}

const RAY_PRESETS: Record<TimeOfDay, GodRayConfig> = {
  dawn: {
    sunPos: [140, 28, -100],
    rayColor: '#ffb38a',
    intensity: 0.65,
    mistColor: '#a1b2c4',
    mistOpacity: 0.28,
    coronaColor: '#ff8a5c',
  },
  morning: {
    sunPos: [90, 110, -80],
    rayColor: '#fff4dc',
    intensity: 0.75,
    mistColor: '#d2e4f0',
    mistOpacity: 0.20,
    coronaColor: '#fffae8',
  },
  noon: {
    sunPos: [15, 200, 25],
    rayColor: '#ffffff',
    intensity: 0.50,
    mistColor: '#e0effa',
    mistOpacity: 0.12,
    coronaColor: '#ffffff',
  },
  golden_hour: {
    sunPos: [-120, 36, -65],
    rayColor: '#ffb852',
    intensity: 0.95,
    mistColor: '#e8be9e',
    mistOpacity: 0.35,
    coronaColor: '#ffa834',
  },
  sunset: {
    sunPos: [-140, 14, -45],
    rayColor: '#ff6e4a',
    intensity: 0.80,
    mistColor: '#9c6f80',
    mistOpacity: 0.32,
    coronaColor: '#ff4820',
  },
  night: {
    sunPos: [60, 90, 90],
    rayColor: '#7fa3d6',
    intensity: 0.25,
    mistColor: '#121e33',
    mistOpacity: 0.22,
    coronaColor: '#8eb6eb',
  },
};

export const VolumetricGodRays: React.FC = () => {
  const timeOfDay = useSanctuaryStore((state) => state.timeOfDay);
  const raysGroupRef = useRef<THREE.Group>(null);
  const mistMeshRef = useRef<THREE.Mesh>(null);
  const coronaRef = useRef<THREE.Mesh>(null);

  const config = useMemo(() => RAY_PRESETS[timeOfDay] || RAY_PRESETS.golden_hour, [timeOfDay]);

  // 1. Volumetric God Ray Shaft Geometry (Layered planar beam fans)
  const rayGeometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const beamCount = 18;
    let vOffset = 0;

    for (let i = 0; i < beamCount; i++) {
      const angle = (i / beamCount) * Math.PI * 2;
      const widthTop = 4.0;
      const widthBottom = 42.0;
      const length = 260.0;

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      // Top narrow apex (near sun source)
      positions.push(-widthTop * sinA, length, widthTop * cosA);
      uvs.push(0, 1);
      positions.push(widthTop * sinA, length, -widthTop * cosA);
      uvs.push(1, 1);

      // Bottom flared projection (cutting across the valley floor)
      positions.push(-widthBottom * sinA, 0, widthBottom * cosA);
      uvs.push(0, 0);
      positions.push(widthBottom * sinA, 0, -widthBottom * cosA);
      uvs.push(1, 0);

      indices.push(vOffset, vOffset + 2, vOffset + 1);
      indices.push(vOffset + 1, vOffset + 2, vOffset + 3);
      vOffset += 4;
    }

    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  }, []);

  // Volumetric Sunbeam Shader
  const rayMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(config.rayColor) },
        uIntensity: { value: config.intensity },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }

        void main() {
          // Columnar light shaft density variation drifting with wind
          float shaft = noise(vec2(vUv.x * 12.0 + uTime * 0.08, vUv.y * 2.0));
          float shaftDetail = noise(vec2(vUv.x * 28.0 - uTime * 0.04, vUv.y * 6.0)) * 0.5;
          float beam = smoothstep(0.18, 0.78, shaft + shaftDetail);

          // Soft lateral edge fade (so beams don't have hard edges)
          float edgeFade = sin(vUv.x * 3.14159);
          
          // Distance fade along beam length (soft near ground, glowing near sun)
          float lengthFade = pow(vUv.y, 0.75) * (1.0 - pow(1.0 - vUv.y, 4.0));

          float alpha = beam * edgeFade * lengthFade * uIntensity * 0.38;

          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }, [config]);

  // 2. Low-Lying Valley Mist Blanket
  const mistMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(config.mistColor) },
        uOpacity: { value: config.mistOpacity },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }

        void main() {
          // Drifting river valley mist swirls
          vec2 mistCoord = vWorldPos.xz * 0.015 + vec2(uTime * 0.018, uTime * 0.012);
          float m1 = noise(mistCoord);
          float m2 = noise(mistCoord * 2.4 - vec2(uTime * 0.015)) * 0.5;
          float density = smoothstep(0.25, 0.85, m1 + m2);

          // Radial edge falloff around the valley perimeter
          float dist = length(vWorldPos.xz);
          float radialFade = smoothstep(180.0, 40.0, dist);

          float alpha = density * radialFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }, [config]);

  // 3. Sun Optical Corona Glare
  const coronaMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(config.coronaColor) },
        uIntensity: { value: config.intensity },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec2 vUv;
        void main() {
          float dist = length(vUv - vec2(0.5)) * 2.0;
          float glow = pow(max(0.0, 1.0 - dist), 3.2);
          gl_FragColor = vec4(uColor, glow * uIntensity * 0.85);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }, [config]);

  useFrame((_state, delta) => {
    // Update ray animation time
    if (rayMaterial.uniforms) rayMaterial.uniforms.uTime.value += delta;
    if (mistMaterial.uniforms) mistMaterial.uniforms.uTime.value += delta;

    // Smoothly orient the god ray cone along the active sun vector
    if (raysGroupRef.current) {
      const sunVec = new THREE.Vector3(...config.sunPos).normalize();
      // Target center of valley (0, 4, 0)
      const origin = new THREE.Vector3(sunVec.x * 120, sunVec.y * 120, sunVec.z * 120);
      raysGroupRef.current.position.copy(origin);
      raysGroupRef.current.lookAt(0, 2.5, 0);
    }

    // Position sun corona at distant sun coordinates
    if (coronaRef.current) {
      const sunDir = new THREE.Vector3(...config.sunPos).normalize();
      coronaRef.current.position.copy(sunDir.multiplyScalar(280));
      coronaRef.current.lookAt(0, 0, 0);
    }
  });

  return (
    <group>
      {/* 1. Volumetric Sunlight Shafts (God Rays) */}
      <group ref={raysGroupRef}>
        <mesh geometry={rayGeometry} material={rayMaterial} />
      </group>

      {/* 2. Low-Lying Valley Floor River Mist Layer */}
      <mesh
        ref={mistMeshRef}
        position={[0, 2.4, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={mistMaterial}
      >
        <planeGeometry args={[360, 360, 1, 1]} />
      </mesh>

      {/* 3. Optical Sun Corona Glare */}
      <mesh ref={coronaRef} material={coronaMaterial}>
        <planeGeometry args={[75, 75]} />
      </mesh>
    </group>
  );
};
