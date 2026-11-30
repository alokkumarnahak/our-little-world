import * as THREE from 'three';

/**
 * Optical River & Lake Depth Shader:
 * - Beer-Lambert physical light absorption (crystal clear shallow shorelines, emerald deep channels)
 * - Submerged riverbed stones and silt visible through transparent water
 * - Animated sunlight refractive caustic patterns dancing on submerged gravel
 * - Shoreline lapping foam and meniscus where water meets pebble beaches
 * - Schlick Fresnel reflection (clear when looking down, mirror-like at grazing angles)
 * - Downstream Gerstner current dynamics with sunlight glints
 */
export const WaterShader = {
  uniforms: {
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff2df') },
    uShallowColor: { value: new THREE.Color('#3da89c') }, // Luminous glacial turquoise
    uDeepColor: { value: new THREE.Color('#0d332d') },    // Deep mountain emerald
    uSkyColor: { value: new THREE.Color('#7899b5') },
    uRiverPebbleColor: { value: new THREE.Color('#6b6354') },
    uRiverSiltColor: { value: new THREE.Color('#3b3327') },
    uFoamColor: { value: new THREE.Color('#f0f7f9') },
    uWaveScale: { value: 0.18 },
    uWaveSpeed: { value: 0.8 },
    uWaveHeight: { value: 0.06 },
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

    // Multi-harmonic downstream river current simulation
    vec3 gerstnerWave(vec3 pos, float time) {
      float k1 = uWaveScale * 2.2;
      float w1 = time * uWaveSpeed;
      // Primary downstream river current (flows towards south +Z)
      float phase1 = pos.x * k1 * 0.35 + pos.z * k1 * 0.95 + w1;
      float h1 = sin(phase1);

      // Secondary cross-current swell
      float k2 = uWaveScale * 3.8;
      float phase2 = -pos.x * k2 * 0.75 + pos.z * k2 * 0.45 - w1 * 1.15;
      float h2 = cos(phase2);

      // Fine micro water ripples
      float k3 = uWaveScale * 6.5;
      float phase3 = pos.x * k3 * 0.5 + pos.z * k3 * 0.8 + w1 * 1.65;
      float h3 = sin(phase3);

      float elevation = (h1 * 0.55 + h2 * 0.3 + h3 * 0.15) * uWaveHeight;
      return vec3(pos.x, pos.y + elevation, pos.z);
    }

    void main() {
      vUv = uv;
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vec3 displaced = gerstnerWave(worldPos.xyz, uTime);
      vElevation = displaced.y - worldPos.y;

      float delta = 0.08;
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

    // Procedural noise for riverbed gravel and shore foam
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
      vec3 viewDir = normalize(cameraPosition - vWorldPosition);
      vec3 normal = normalize(vNormal);

      // 1. Calculate Analytical River & Lake Bed Depth beneath current world coordinate
      float tZ = vWorldPosition.z * 0.016;
      float riverX = sin(tZ) * 26.0 + cos(tZ * 0.5) * 14.0 - 6.0;
      float distToRiver = abs(vWorldPosition.x - riverX);
      float riverWidth = 12.0 + sin(vWorldPosition.z * 0.04) * 3.0;

      float riverBedDepth = 0.0;
      if (distToRiver < riverWidth && vWorldPosition.z > -68.0) {
        float normDist = distToRiver / riverWidth;
        riverBedDepth = pow(cos(normDist * 1.57079), 1.7) * 3.2;
      }

      // Lake basin centered near (18, -18)
      float distToLake = length(vWorldPosition.xz - vec2(18.0, -18.0));
      float lakeInfluence = max(0.0, 1.0 - distToLake / 46.0);
      float lakeBedDepth = pow(lakeInfluence, 2.2) * 3.6;

      float totalDepth = max(riverBedDepth, lakeBedDepth);

      // 2. Submerged Riverbed Gravel & Silt beneath the water
      float pebbleNoise = noise(vWorldPosition.xz * 6.0) * 0.65 + noise(vWorldPosition.xz * 18.0) * 0.35;
      vec3 riverbed = mix(uRiverPebbleColor, uRiverSiltColor, pebbleNoise);

      // 3. Animated Sunlight Refractive Caustics on the riverbed
      vec2 cUv1 = vWorldPosition.xz * 0.38 + vec2(uTime * 0.32, uTime * 0.18);
      vec2 cUv2 = vWorldPosition.xz * 0.38 - vec2(uTime * 0.22, -uTime * 0.26);
      float c1 = sin(cUv1.x * 6.28 + cos(cUv1.y * 6.28));
      float c2 = cos(cUv2.x * 6.28 + sin(cUv2.y * 6.28));
      float caustics = pow(max(0.0, (c1 + c2) * 0.5), 3.8) * 1.7;
      // Caustics are bright in shallow waters and soften as depth increases
      float causticFade = smoothstep(2.6, 0.1, totalDepth) * max(0.0, uSunDirection.y);
      riverbed += uSunColor * caustics * causticFade * 0.72;

      // 4. Beer-Lambert Optical Light Absorption through Water Depth
      // Shallow water (<0.3m) is 90% transparent; deep water (>2.0m) absorbs red/yellow to form emerald jade
      float absorption = 1.0 - exp(-totalDepth * 1.45);
      vec3 waterColor = mix(uShallowColor, uDeepColor, smoothstep(0.2, 2.2, totalDepth));
      vec3 throughWater = mix(riverbed, waterColor, absorption);

      // 5. Physically-Based Schlick Fresnel Reflection
      float R0 = 0.025;
      float cosTheta = max(dot(viewDir, normal), 0.0);
      float fresnel = R0 + (1.0 - R0) * pow(1.0 - cosTheta, 4.5);

      // Specular Sun Reflection & Glint
      vec3 halfVec = normalize(uSunDirection + viewDir);
      float NdotH = max(dot(normal, halfVec), 0.0);
      float specular = pow(NdotH, 190.0) * 3.0;

      // Sky & Horizon Reflection Blend
      vec3 reflection = mix(uSkyColor, uSunColor, 0.32);
      vec3 finalSurface = mix(throughWater, reflection, fresnel);
      finalSurface += uSunColor * specular;

      // 6. Shoreline Lapping Foam & Edge Meniscus
      float shoreT = clamp(totalDepth / 0.22, 0.0, 1.0);
      float foamWave = sin(vWorldPosition.x * 3.2 + vWorldPosition.z * 3.2 + uTime * 2.4);
      float shoreFoam = smoothstep(0.35, 0.85, foamWave) * (1.0 - shoreT);
      finalSurface = mix(finalSurface, uFoamColor, shoreFoam * 0.82);

      // Organic Translucency: Clear at normal incidence, reflective at grazing angles
      float alpha = clamp(0.68 + absorption * 0.28 + fresnel * 0.32, 0.40, 0.98);

      gl_FragColor = vec4(finalSurface, alpha);
    }
  `
};
