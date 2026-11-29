import * as THREE from 'three';

export const TerrainShader = {
  uniforms: {
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff2df') },
    uAmbientColor: { value: new THREE.Color('#333d36') },
    uSkyColor: { value: new THREE.Color('#7899b5') },
    uWaterLevel: { value: 1.15 },
    uFogNear: { value: 65.0 },
    uFogFar: { value: 460.0 },
    uFogColor: { value: new THREE.Color('#cce2f0') },
    uCloudOffset: { value: new THREE.Vector2(0, 0) },

    // Photorealistic Calibrated Earth Palette
    uRiverPebbleColor: { value: new THREE.Color('#6b6354') },
    uRiverSiltColor: { value: new THREE.Color('#423a2e') },
    uForestHumusColor: { value: new THREE.Color('#33281d') },
    uGrassMeadowColor: { value: new THREE.Color('#3b4f2c') },
    uGrassDryColor: { value: new THREE.Color('#636544') },
    uGrassMossColor: { value: new THREE.Color('#2b3d22') },
    uRockGraniteColor: { value: new THREE.Color('#464845') },
    uRockDarkColor: { value: new THREE.Color('#292b28') },
    uSnowColor: { value: new THREE.Color('#dbe7f0') },
  },

  vertexShader: `
    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    varying float vDistance;

    void main() {
      vUv = uv;
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPos.xyz;
      vNormal = normalize(normalMatrix * normal);
      vDistance = length(cameraPosition - worldPos.xyz);
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,

  fragmentShader: `
    uniform float uTime;
    uniform vec3 uSunDirection;
    uniform vec3 uSunColor;
    uniform vec3 uAmbientColor;
    uniform vec3 uSkyColor;
    uniform float uWaterLevel;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform vec3 uFogColor;
    uniform vec2 uCloudOffset;

    uniform vec3 uRiverPebbleColor;
    uniform vec3 uRiverSiltColor;
    uniform vec3 uForestHumusColor;
    uniform vec3 uGrassMeadowColor;
    uniform vec3 uGrassDryColor;
    uniform vec3 uGrassMossColor;
    uniform vec3 uRockGraniteColor;
    uniform vec3 uRockDarkColor;
    uniform vec3 uSnowColor;

    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    varying float vDistance;

    // Ultra-sharp multi-frequency procedural noise
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    
    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float total = 0.0;
      float amp = 1.0;
      float freq = 1.0;
      for (int i = 0; i < 4; i++) {
        total += noise(p * freq) * amp;
        freq *= 2.15;
        amp *= 0.48;
      }
      return total;
    }

    void main() {
      vec3 normal = normalize(vNormal);
      float slope = 1.0 - normal.y;
      float height = vWorldPosition.y;

      // Ultra-high pixel-density micro-textures:
      // Macro variation (0.08 frequency)
      float macro = fbm(vWorldPosition.xz * 0.08) * 0.65;
      // Mid-level clumps & soil patches (1.8 frequency)
      float mid = noise(vWorldPosition.xz * 1.8) * 0.35;
      // Ultra-fine micro pebble and soil granule pixels (16.0 frequency)
      float microGranules = noise(vWorldPosition.xz * 16.0) * 0.22;
      // Pixel-level crystalline spark (54.0 frequency)
      float pixelFibers = hash(floor(vWorldPosition.xz * 48.0)) * 0.12;

      float compositeDetail = macro + mid + microGranules + pixelFibers;

      // 1. Natural Alpine Meadow Grass (Muted olive green with micro-pixel variations)
      vec3 grass = mix(uGrassMeadowColor, uGrassDryColor, smoothstep(0.35, 0.85, compositeDetail));
      grass = mix(grass, uGrassMossColor, smoothstep(0.15, 0.55, 1.0 - macro));
      // Subtle micro-blade pixel texture
      grass += vec3(0.02, 0.03, 0.01) * (microGranules * 2.0 - 0.2);

      // 2. Forest Floor & Organic Loam under trees and in hollows
      float humusFactor = smoothstep(0.62, 0.95, macro) * (1.0 - smoothstep(0.25, 0.6, slope));
      vec3 soil = mix(grass, uForestHumusColor + vec3(microGranules * 0.05), humusFactor * 0.7);

      // 3. Riverbed Pebbles, Tumbled Stones and Wet Silt
      float waterDist = height - uWaterLevel;
      float riverbedFactor = smoothstep(1.6, -0.6, waterDist);
      vec3 pebbles = mix(uRiverPebbleColor, uRiverSiltColor, mid * 1.3 + microGranules * 0.8);
      // High-pixel pebble flecks
      pebbles += vec3(pixelFibers * 0.15);
      vec3 ground = mix(soil, pebbles, riverbedFactor);

      // 4. Weathered Alpine Granite Rock (Cliffs, rocky ledges, mountain ridges)
      float rockVein = noise(vec2(vWorldPosition.x * 0.04, vWorldPosition.y * 0.28));
      vec3 rock = mix(uRockGraniteColor, uRockDarkColor, rockVein * 0.75 + microGranules * 0.5);
      // Mineral crystals in granite
      rock += vec3(pixelFibers * 0.18);

      float cliffThreshold = 0.26 + mid * 0.12;
      float rockFactor = smoothstep(cliffThreshold, cliffThreshold + 0.28, slope);
      float alpineExpose = smoothstep(24.0, 55.0, height) * 0.75;
      rockFactor = clamp(rockFactor + alpineExpose, 0.0, 1.0);
      ground = mix(ground, rock, rockFactor);

      // 5. Alpine Snow Caps on high peaks
      float snowThreshold = 42.0 + macro * 8.0;
      float snowFactor = smoothstep(snowThreshold, snowThreshold + 12.0, height);
      snowFactor *= (1.0 - smoothstep(0.38, 0.7, slope));
      ground = mix(ground, uSnowColor + vec3(pixelFibers * 0.1), snowFactor);

      // =========================================================
      // Physically-Based Shading, Direct Sunlight & Sky Ambient
      // =========================================================
      float NdotL = max(dot(normal, uSunDirection), 0.0);
      float lightWrap = pow(NdotL * 0.65 + 0.35, 1.4);
      vec3 directSun = uSunColor * lightWrap;

      float hemiFactor = normal.y * 0.5 + 0.5;
      vec3 ambientLight = mix(uAmbientColor, uSkyColor, hemiFactor * 0.65);

      // =========================================================
      // Moving Cloud Shadows across the landscape
      // =========================================================
      vec2 cloudCoord = vWorldPosition.xz * 0.008 + uCloudOffset;
      float cloudVal = fbm(cloudCoord);
      float cloudShadow = smoothstep(0.48, 0.78, cloudVal);
      float shadowMultiplier = 1.0 - cloudShadow * 0.42;

      // Final illuminated surface
      vec3 litSurface = ground * (directSun * shadowMultiplier * 0.95 + ambientLight * 1.05);

      // Wet riverbed gravel specular reflection near water
      if (waterDist < 1.2 && waterDist > -1.5) {
        vec3 viewDir = normalize(cameraPosition - vWorldPosition);
        vec3 halfV = normalize(uSunDirection + viewDir);
        float spec = pow(max(dot(normal, halfV), 0.0), 40.0) * (1.0 - smoothstep(0.0, 1.2, waterDist));
        litSurface += uSunColor * spec * 0.38;
      }

      // =========================================================
      // Natural Atmospheric Aerial Perspective (Distance Haze)
      // =========================================================
      float fogDistance = smoothstep(uFogNear, uFogFar, vDistance);
      vec3 finalColor = mix(litSurface, uFogColor, fogDistance * 0.88);

      gl_FragColor = vec4(finalColor, 1.0);
    }
  `
};
