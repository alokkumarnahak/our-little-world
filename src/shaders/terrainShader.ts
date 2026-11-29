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

    // Fast multi-octave noise for natural micro-texture synthesis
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
        freq *= 2.1;
        amp *= 0.48;
      }
      return total;
    }

    void main() {
      vec3 normal = normalize(vNormal);
      float slope = 1.0 - normal.y; // 0 = flat ground, 1 = vertical cliff
      float height = vWorldPosition.y;

      // Multi-scale procedural texture synthesis
      float micro = noise(vWorldPosition.xz * 1.8) * 0.35;
      float macro = fbm(vWorldPosition.xz * 0.08) * 0.65;
      float rockVein = noise(vec2(vWorldPosition.x * 0.04, vWorldPosition.y * 0.25));

      // 1. Base Alpine Meadow Grass (Warm olive green with dry golden straw undertones)
      vec3 grass = mix(uGrassMeadowColor, uGrassDryColor, smoothstep(0.4, 0.85, macro + micro));
      grass = mix(grass, uGrassMossColor, smoothstep(0.15, 0.55, 1.0 - macro));

      // 2. Forest Floor & Soil patches (damp organic loam under trees and in hollows)
      float humusFactor = smoothstep(0.65, 0.95, macro) * (1.0 - smoothstep(0.25, 0.6, slope));
      vec3 soil = mix(grass, uForestHumusColor, humusFactor * 0.65);

      // 3. Riverbed Pebbles, Tumbled Stones and Wet Silt along water boundary
      float waterDist = height - uWaterLevel;
      float riverbedFactor = smoothstep(1.6, -0.6, waterDist);
      vec3 pebbles = mix(uRiverPebbleColor, uRiverSiltColor, micro * 1.4);
      vec3 ground = mix(soil, pebbles, riverbedFactor);

      // 4. Weathered Alpine Granite Rock (Cliffs, rocky ledges, mountain ridges)
      vec3 rock = mix(uRockGraniteColor, uRockDarkColor, rockVein * 0.8 + micro * 0.4);
      float cliffThreshold = 0.26 + micro * 0.12;
      float rockFactor = smoothstep(cliffThreshold, cliffThreshold + 0.28, slope);
      // Higher elevations expose more bare rock even on gentler slopes
      float alpineExpose = smoothstep(24.0, 55.0, height) * 0.75;
      rockFactor = clamp(rockFactor + alpineExpose, 0.0, 1.0);
      ground = mix(ground, rock, rockFactor);

      // 5. Alpine Snow Caps on high peaks (only clings to flatter surfaces)
      float snowThreshold = 42.0 + macro * 8.0;
      float snowFactor = smoothstep(snowThreshold, snowThreshold + 12.0, height);
      snowFactor *= (1.0 - smoothstep(0.38, 0.7, slope));
      ground = mix(ground, uSnowColor, snowFactor);

      // =========================================================
      // Physically-Based Shading, Sun & Sky Hemispheric Light
      // =========================================================
      float NdotL = max(dot(normal, uSunDirection), 0.0);
      // Soft half-Lambert wrap to simulate light permeating through natural foliage
      float lightWrap = pow(NdotL * 0.65 + 0.35, 1.4);
      vec3 directSun = uSunColor * lightWrap;

      // Hemispheric ambient: top surfaces receive cool sky light, underside gets warm earth bounce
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

      // Subtle specular sheen on wet riverbed gravel near water level
      if (waterDist < 1.2 && waterDist > -1.5) {
        vec3 viewDir = normalize(cameraPosition - vWorldPosition);
        vec3 halfV = normalize(uSunDirection + viewDir);
        float spec = pow(max(dot(normal, halfV), 0.0), 32.0) * (1.0 - smoothstep(0.0, 1.2, waterDist));
        litSurface += uSunColor * spec * 0.35;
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
