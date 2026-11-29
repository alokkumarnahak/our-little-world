import * as THREE from 'three';

export const TerrainShader = {
  uniforms: {
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff0d6') },
    uAmbientColor: { value: new THREE.Color('#323b36') },
    uSkyColor: { value: new THREE.Color('#7899b5') },
    uWaterLevel: { value: 1.2 },
    uFogNear: { value: 60.0 },
    uFogFar: { value: 450.0 },
    uFogColor: { value: new THREE.Color('#cce2f0') },

    // Photorealistic Biome Colors
    uRiverGravelColor: { value: new THREE.Color('#7d7363') },
    uRiverSiltColor: { value: new THREE.Color('#4c4335') },
    uGrassMeadowColor: { value: new THREE.Color('#435c34') },
    uGrassDryColor: { value: new THREE.Color('#696b48') },
    uGrassMossColor: { value: new THREE.Color('#2e4023') },
    uRockGraniteColor: { value: new THREE.Color('#464744') },
    uRockDarkColor: { value: new THREE.Color('#2b2c2a') },
    uSnowColor: { value: new THREE.Color('#e0eaf2') },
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
    uniform vec3 uSunDirection;
    uniform vec3 uSunColor;
    uniform vec3 uAmbientColor;
    uniform vec3 uSkyColor;
    uniform float uWaterLevel;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform vec3 uFogColor;

    uniform vec3 uRiverGravelColor;
    uniform vec3 uRiverSiltColor;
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

    // Fast multi-scale procedural noise for high-detail rock and soil grain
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

    void main() {
      vec3 normal = normalize(vNormal);
      float slope = 1.0 - normal.y; // 0 = flat meadow, 1 = vertical cliff
      float height = vWorldPosition.y;

      // Multi-frequency micro texturing
      float micro = noise(vWorldPosition.xz * 1.5) * 0.35;
      float macro = noise(vWorldPosition.xz * 0.12) * 0.65;
      float detail = micro + macro;

      // 1. Natural Grass Meadow with Moss & Dry Straw Undertones
      vec3 grass = mix(uGrassMeadowColor, uGrassDryColor, smoothstep(0.4, 0.8, detail));
      grass = mix(grass, uGrassMossColor, smoothstep(0.2, 0.5, 1.0 - detail));

      // 2. Riverbank gravel & damp silt along water level
      float waterDist = height - uWaterLevel;
      float gravelFactor = smoothstep(1.8, -0.4, waterDist);
      vec3 gravel = mix(uRiverGravelColor, uRiverSiltColor, micro);
      vec3 ground = mix(grass, gravel, gravelFactor);

      // 3. Weathered Alpine Granite Rock on steep slopes
      vec3 rock = mix(uRockGraniteColor, uRockDarkColor, micro * 1.4);
      float rockFactor = smoothstep(0.24, 0.55, slope + micro * 0.15);
      ground = mix(ground, rock, rockFactor);

      // 4. Alpine Snow Caps on high peaks (only on less steep inclines)
      float snowThreshold = 38.0 + macro * 8.0;
      float snowFactor = smoothstep(snowThreshold, snowThreshold + 14.0, height);
      snowFactor *= (1.0 - smoothstep(0.4, 0.75, slope));
      ground = mix(ground, uSnowColor, snowFactor);

      // Photometric Lighting & Shadowing
      float NdotL = max(dot(normal, uSunDirection), 0.0);
      
      // Soft half-Lambert wrap for natural diffuse light permeation
      float halfLambert = pow(NdotL * 0.6 + 0.4, 1.5);
      vec3 directLight = uSunColor * halfLambert;

      // Hemispheric ambient bounce: upper normals receive sky light, lower normals receive earth bounce
      float hemiWeight = normal.y * 0.5 + 0.5;
      vec3 ambientLight = mix(uAmbientColor, uSkyColor, hemiWeight * 0.6);

      // Combined illumination
      vec3 litColor = ground * (directLight * 0.95 + ambientLight * 1.05);

      // Aerial atmospheric perspective: distant mountains blend into sky haze
      float fogFactor = smoothstep(uFogNear, uFogFar, vDistance);
      vec3 finalColor = mix(litColor, uFogColor, fogFactor * 0.85);

      gl_FragColor = vec4(finalColor, 1.0);
    }
  `
};
