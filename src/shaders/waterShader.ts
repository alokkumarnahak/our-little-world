import * as THREE from 'three';

/**
 * Optical River & Lake Depth Shader:
 * - True downstream tangent flow using vertex-encoded spline arc length (vStreamArc) & cross-stream offset
 * - Crystal-clear depth-feathered margins over refractive submerged river gravel (no milky edge stripe)
 * - Beer-Lambert absorption (clear shallow pebbles -> glacial turquoise -> deep emerald channel)
 * - Animated sunlight caustics drifting downstream & subtle riffle current foam streaks
 */
export const WaterShader = {
  uniforms: {
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff4e0') },
    uShallowColor: { value: new THREE.Color('#38b2a3') },
    uDeepColor: { value: new THREE.Color('#0d3832') },
    uSkyColor: { value: new THREE.Color('#689bc4') },
    uRiverPebbleColor: { value: new THREE.Color('#6c6352') },
    uRiverSiltColor: { value: new THREE.Color('#3a3225') },
    uFoamColor: { value: new THREE.Color('#f4fafc') },
    uWaveScale: { value: 0.22 },
    uWaveSpeed: { value: 1.05 },
    uWaveHeight: { value: 0.035 },
  },

  vertexShader: `
    attribute float aWaterDepth;
    attribute float aStreamArc;
    attribute float aCrossCoord;
    attribute float aFlowSpeed;
    attribute float aMask;

    uniform float uTime;
    uniform float uWaveScale;
    uniform float uWaveSpeed;
    uniform float uWaveHeight;

    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying float vWaterDepth;
    varying float vStreamArc;
    varying float vCrossCoord;
    varying float vFlowSpeed;
    varying float vMask;

    vec3 streamWave(vec3 pos, float arc, float crossC, float speed, float depth, float time) {
      float depthDamp = smoothstep(0.0, 0.35, depth);
      float w1 = sin(arc * 1.45 - time * speed * 2.2 + crossC * 0.8);
      float w2 = cos(arc * 2.7 - time * speed * 3.1 - crossC * 1.7);
      float w3 = sin(pos.x * uWaveScale * 4.5 + pos.z * uWaveScale * 3.8 + time * uWaveSpeed);
      float elevation = (w1 * 0.45 + w2 * 0.3 + w3 * 0.25) * uWaveHeight * depthDamp;
      return vec3(pos.x, pos.y + elevation, pos.z);
    }

    void main() {
      vWaterDepth = aWaterDepth;
      vStreamArc = aStreamArc;
      vCrossCoord = aCrossCoord;
      vFlowSpeed = aFlowSpeed;
      vMask = aMask;

      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vec3 displaced = streamWave(worldPos.xyz, aStreamArc, aCrossCoord, aFlowSpeed, aWaterDepth, uTime);

      float d = 0.08;
      vec3 pX = streamWave(worldPos.xyz + vec3(d, 0.0, 0.0), aStreamArc, aCrossCoord + d, aFlowSpeed, aWaterDepth, uTime);
      vec3 pZ = streamWave(worldPos.xyz + vec3(0.0, 0.0, d), aStreamArc + d, aCrossCoord, aFlowSpeed, aWaterDepth, uTime);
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
    varying float vWaterDepth;
    varying float vStreamArc;
    varying float vCrossCoord;
    varying float vFlowSpeed;
    varying float vMask;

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

    // Directional downstream ripples aligned with river tangent + gentle lake cross-ripples
    vec3 getFlowingWaterNormal(vec3 worldPos, vec3 geomNormal, float arc, float crossC, float speed, float time) {
      float flowT = time * speed;
      vec2 streamCoord = vec2(arc, crossC);

      vec2 uv1 = streamCoord * vec2(0.9, 1.8) - vec2(flowT * 1.15, 0.0);
      vec2 uv2 = streamCoord * vec2(1.9, 3.4) - vec2(flowT * 1.75, sin(arc * 0.4 + time * 0.5) * 0.18);
      vec2 uv3 = worldPos.xz * 4.5 + vec2(time * 0.35, -time * 0.28);

      float n1 = noise(uv1) * 2.0 - 1.0;
      float n2 = noise(uv2) * 2.0 - 1.0;
      float n3 = noise(uv3) * 2.0 - 1.0;

      vec3 rippleNormal = normalize(vec3(n1 * 0.09 + n3 * 0.04, 1.0, n2 * 0.09 + n3 * 0.04));
      return normalize(geomNormal + rippleNormal * 0.48);
    }

    void main() {
      if (vMask < 0.01 || vWaterDepth <= 0.005) discard;

      vec3 viewDir = normalize(cameraPosition - vWorldPosition);
      vec3 normal = getFlowingWaterNormal(vWorldPosition, vNormal, vStreamArc, vCrossCoord, vFlowSpeed, uTime);

      // 1. Refracted Submerged Riverbed Pebbles & Gravel
      vec2 refractedCoords = vWorldPosition.xz + normal.xz * 0.16;
      float pebbleNoise = noise(refractedCoords * 5.8) * 0.65 + noise(refractedCoords * 17.0) * 0.35;
      vec3 riverbed = mix(uRiverPebbleColor, uRiverSiltColor, pebbleNoise);

      // 2. Downstream-Drifting Refractive Caustic Filaments
      vec2 cUv1 = vec2(vStreamArc - uTime * vFlowSpeed * 0.85, vCrossCoord) * 0.55;
      vec2 cUv2 = refractedCoords * 0.45 - vec2(uTime * 0.18, -uTime * 0.22);
      float c1 = sin(cUv1.x * 6.28 + cos(cUv1.y * 6.28));
      float c2 = cos(cUv2.x * 6.28 + sin(cUv2.y * 6.28));
      float caustics = pow(max(0.0, (c1 + c2) * 0.5), 3.4) * 1.75;
      float causticFade = smoothstep(2.4, 0.08, vWaterDepth) * max(0.0, uSunDirection.y);
      riverbed += uSunColor * caustics * causticFade * 0.8;

      // 3. Crystal-Clear Beer-Lambert Optical Absorption
      float absorption = 1.0 - exp(-vWaterDepth * 1.15);
      vec3 waterColor = mix(uShallowColor, uDeepColor, smoothstep(0.18, 2.0, vWaterDepth));
      vec3 throughWater = mix(riverbed, waterColor, absorption);

      // 4. Schlick Fresnel Sky Reflection & Crisp Sunlight Specular Path
      float R0 = 0.032;
      float cosTheta = max(dot(viewDir, normal), 0.0);
      float fresnel = R0 + (1.0 - R0) * pow(1.0 - cosTheta, 4.2);

      vec3 halfVec = normalize(uSunDirection + viewDir);
      float NdotH = max(dot(normal, halfVec), 0.0);
      float specular = pow(NdotH, 180.0) * 5.2;
      float shimmer = pow(NdotH, 32.0) * 0.55;

      vec3 horizonGlow = mix(uSkyColor, uSunColor, 0.44);
      vec3 reflection = mix(uSkyColor * 1.05, horizonGlow, smoothstep(0.15, 0.85, fresnel));
      vec3 finalSurface = mix(throughWater, reflection, clamp(fresnel * 1.12, 0.0, 0.92));
      finalSurface += uSunColor * (specular + shimmer);

      // 5. Subtle Whitewater Riffle Current Threads in Narrow & Shallow Stream Sections
      float isStream = smoothstep(0.45, 1.05, vFlowSpeed);
      float streakCoord = noise(vec2(vStreamArc * 0.42 - uTime * vFlowSpeed * 1.45, vCrossCoord * 1.85));
      float centerRiffle = smoothstep(0.14, 0.85, vWaterDepth) * (1.0 - smoothstep(1.25, 2.2, vWaterDepth));
      float riffleFoam = smoothstep(0.66, 0.9, streakCoord) * isStream * centerRiffle * 0.38;
      finalSurface = mix(finalSurface, uFoamColor, riffleFoam);

      // 6. Feathered Transparent Shoreline Margin revealing wet gravel cleanly
      float edgeFeather = smoothstep(0.0, 0.16, vWaterDepth);
      float alpha = edgeFeather * clamp(0.64 + absorption * 0.32 + fresnel * 0.25, 0.0, 0.97) * vMask;

      gl_FragColor = vec4(finalSurface, alpha);
    }
  `,
};
