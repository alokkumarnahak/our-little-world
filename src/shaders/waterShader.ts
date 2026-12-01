import * as THREE from 'three';

/**
 * Optical River & Lake Depth Shader:
 * - Multi-octave continuous flow normals with micro-ripples and sunlight spark glints
 * - Beer-Lambert physical light absorption (crystal clear shallows, translucent turquoise, deep mountain jade)
 * - Refractive underwater gravel & pebble distortion
 * - Animated sunlight caustic web patterns on submerged riverbed
 * - Physically-based Schlick Fresnel with realistic water specular glints
 * - Shoreline meniscus & subtle lapping foam
 */
export const WaterShader = {
  uniforms: {
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff4e0') },
    uShallowColor: { value: new THREE.Color('#38b2a3') }, // Glacial turquoise
    uDeepColor: { value: new THREE.Color('#0d3832') },    // Deep mountain emerald
    uSkyColor: { value: new THREE.Color('#689bc4') },
    uRiverPebbleColor: { value: new THREE.Color('#62594a') },
    uRiverSiltColor: { value: new THREE.Color('#383023') },
    uFoamColor: { value: new THREE.Color('#f0f9fc') },
    uWaveScale: { value: 0.16 },
    uWaveSpeed: { value: 0.85 },
    uWaveHeight: { value: 0.05 },
  },

  vertexShader: `
    uniform float uTime;
    uniform float uWaveScale;
    uniform float uWaveSpeed;
    uniform float uWaveHeight;

    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    varying float vElevation;

    // Gerstner wave displacement
    vec3 gerstnerWave(vec3 pos, float time) {
      float k1 = uWaveScale * 2.0;
      float w1 = time * uWaveSpeed;
      // Main river current southward down valley
      float phase1 = pos.x * k1 * 0.3 + pos.z * k1 * 0.95 + w1;
      float h1 = sin(phase1);

      // Cross-swells & eddies
      float k2 = uWaveScale * 3.6;
      float phase2 = -pos.x * k2 * 0.7 + pos.z * k2 * 0.4 - w1 * 1.1;
      float h2 = cos(phase2);

      // Fine ripples
      float k3 = uWaveScale * 7.0;
      float phase3 = pos.x * k3 * 0.6 + pos.z * k3 * 0.8 + w1 * 1.7;
      float h3 = sin(phase3);

      float elevation = (h1 * 0.52 + h2 * 0.32 + h3 * 0.16) * uWaveHeight;
      return vec3(pos.x, pos.y + elevation, pos.z);
    }

    void main() {
      vUv = uv;
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vec3 displaced = gerstnerWave(worldPos.xyz, uTime);
      vElevation = displaced.y - worldPos.y;

      float delta = 0.06;
      vec3 pX = gerstnerWave(worldPos.xyz + vec3(delta, 0.0, 0.0), uTime);
      vec3 pZ = gerstnerWave(worldPos.xyz + vec3(0.0, 0.0, delta), uTime);
      vNormal = normalize(cross(pZ - displaced, pX - displaced));

      vWorldPosition = displaced;
      gl_Position = projectionMatrix * viewMatrix * vec4(displaced, 1.0);
    }
  `,

  fragmentShader: `
    uniform float uTime;
    uniform vec3 uSunDirection;
    uniform vec3 uSunColor;
    uniform vec3 uShallowColor;
    uniform vec3 uDeepColor;
    uniform vec3 uSkyColor;
    uniform vec3 uRiverPebbleColor;
    uniform vec3 uRiverSiltColor;
    uniform vec3 uFoamColor;

    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    varying float vElevation;

    // Procedural noise for water ripple perturbation and riverbed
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

    // High frequency procedural water normal perturbation
    vec3 getWaterNormal(vec3 worldPos, vec3 geomNormal, float time) {
      vec2 uv1 = worldPos.xz * 1.8 + vec2(time * 0.4, time * 0.65);
      vec2 uv2 = worldPos.xz * 3.4 - vec2(time * 0.5, -time * 0.35);
      vec2 uv3 = worldPos.xz * 8.0 + vec2(time * 0.8, time * 0.9);

      float n1 = noise(uv1) * 2.0 - 1.0;
      float n2 = noise(uv2) * 2.0 - 1.0;
      float n3 = noise(uv3) * 2.0 - 1.0;

      vec3 rippleNormal = normalize(vec3(n1 * 0.08 + n3 * 0.04, 1.0, n2 * 0.08 + n3 * 0.04));
      return normalize(geomNormal + rippleNormal * 0.45);
    }

    void main() {
      vec3 viewDir = normalize(cameraPosition - vWorldPosition);
      vec3 normal = getWaterNormal(vWorldPosition, vNormal, uTime);

      // 1. Calculate Analytical River, Plunge Pool & Lake Bed Depth
      float tZ = vWorldPosition.z * 0.016;
      float valleyRiverX = sin(tZ) * 26.0 + cos(tZ * 0.5) * 14.0 - 6.0;

      float riverX = valleyRiverX;
      if (vWorldPosition.z <= -66.5) {
        riverX = -28.0;
      } else if (vWorldPosition.z < -46.0) {
        float blend = (vWorldPosition.z - (-66.5)) / (-46.0 - (-66.5));
        float smoothBlend = blend * blend * (3.0 - 2.0 * blend);
        riverX = mix(-28.0, valleyRiverX, smoothBlend);
      }

      float distToRiver = abs(vWorldPosition.x - riverX);
      float riverWidth = 12.0 + sin(vWorldPosition.z * 0.04) * 3.0;

      float riverBedDepth = 0.0;
      if (distToRiver < riverWidth && vWorldPosition.z > -67.0) {
        float normDist = distToRiver / riverWidth;
        riverBedDepth = pow(max(0.0, cos(normDist * 1.57079)), 1.7) * 3.4;
      }

      // Waterfall plunge pool basin centered at (-28.0, -61.5)
      vec2 poolOffset = vec2((vWorldPosition.x - (-28.0)) / 11.0, (vWorldPosition.z - (-61.5)) / 7.5);
      float distToPlungePool = length(poolOffset);
      float poolInfluence = max(0.0, 1.0 - distToPlungePool);
      float plungePoolDepth = pow(poolInfluence, 1.45) * 4.5;

      // Lake basin centered near (18, -18)
      float distToLake = length(vWorldPosition.xz - vec2(18.0, -18.0));
      float lakeInfluence = max(0.0, 1.0 - distToLake / 46.0);
      float lakeBedDepth = pow(lakeInfluence, 2.2) * 3.6;

      float totalDepth = max(max(riverBedDepth, lakeBedDepth), plungePoolDepth);

      // 2. Submerged Riverbed Gravel & Silt with Refractive Ripple Distortion
      vec2 refractedCoords = vWorldPosition.xz + normal.xz * 0.18;
      float pebbleNoise = noise(refractedCoords * 5.5) * 0.65 + noise(refractedCoords * 16.0) * 0.35;
      vec3 riverbed = mix(uRiverPebbleColor, uRiverSiltColor, pebbleNoise);

      // 3. Animated Refractive Caustics Dancing on the Riverbed
      vec2 cUv1 = refractedCoords * 0.42 + vec2(uTime * 0.35, uTime * 0.22);
      vec2 cUv2 = refractedCoords * 0.42 - vec2(uTime * 0.25, -uTime * 0.28);
      float c1 = sin(cUv1.x * 6.28 + cos(cUv1.y * 6.28));
      float c2 = cos(cUv2.x * 6.28 + sin(cUv2.y * 6.28));
      float caustics = pow(max(0.0, (c1 + c2) * 0.5), 3.5) * 1.8;
      float causticFade = smoothstep(2.8, 0.1, totalDepth) * max(0.0, uSunDirection.y);
      riverbed += uSunColor * caustics * causticFade * 0.75;

      // 4. Optical Beer-Lambert Absorption
      float absorption = 1.0 - exp(-totalDepth * 1.25);
      vec3 waterColor = mix(uShallowColor, uDeepColor, smoothstep(0.2, 2.4, totalDepth));
      vec3 throughWater = mix(riverbed, waterColor, absorption);

      // 5. Physically-Based Fresnel Reflection
      float R0 = 0.022;
      float cosTheta = max(dot(viewDir, normal), 0.0);
      float fresnel = R0 + (1.0 - R0) * pow(1.0 - cosTheta, 4.8);

      // Sharp Sunlight Specular Glint
      vec3 halfVec = normalize(uSunDirection + viewDir);
      float NdotH = max(dot(normal, halfVec), 0.0);
      float specular = pow(NdotH, 220.0) * 4.2;
      // Soft secondary sunlight shimmer
      float shimmer = pow(NdotH, 32.0) * 0.45;

      vec3 reflection = mix(uSkyColor, uSunColor, 0.35);
      vec3 finalSurface = mix(throughWater, reflection, fresnel);
      finalSurface += uSunColor * (specular + shimmer);

      // 6. Shoreline Lapping Foam & Edge Wetness
      float shoreT = clamp(totalDepth / 0.24, 0.0, 1.0);
      float foamWave = sin(vWorldPosition.x * 3.4 + vWorldPosition.z * 3.4 + uTime * 2.6);
      float shoreFoam = smoothstep(0.38, 0.88, foamWave) * (1.0 - shoreT);
      finalSurface = mix(finalSurface, uFoamColor, shoreFoam * 0.85);

      float alpha = clamp(0.72 + absorption * 0.24 + fresnel * 0.28, 0.42, 0.98);

      gl_FragColor = vec4(finalSurface, alpha);
    }
  `
};
