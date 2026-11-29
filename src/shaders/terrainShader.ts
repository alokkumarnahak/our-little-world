import * as THREE from 'three';

export const TerrainShader = {
  uniforms: {
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff2db') },
    uAmbientColor: { value: new THREE.Color('#384c3e') },
    uWaterLevel: { value: 1.0 },
    // Terrain biome colors
    uSandColor: { value: new THREE.Color('#c6b58f') },
    uGrassLushColor: { value: new THREE.Color('#3d733b') },
    uGrassDryColor: { value: new THREE.Color('#558444') },
    uRockColor: { value: new THREE.Color('#494c48') },
    uRockDarkColor: { value: new THREE.Color('#2e302d') },
    uSnowColor: { value: new THREE.Color('#edf4f8') },
  },

  vertexShader: `
    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vUv;

    void main() {
      vUv = uv;
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPosition = worldPos.xyz;
      vNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,

  fragmentShader: `
    uniform vec3 uSunDirection;
    uniform vec3 uSunColor;
    uniform vec3 uAmbientColor;
    uniform float uWaterLevel;

    uniform vec3 uSandColor;
    uniform vec3 uGrassLushColor;
    uniform vec3 uGrassDryColor;
    uniform vec3 uRockColor;
    uniform vec3 uRockDarkColor;
    uniform vec3 uSnowColor;

    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vUv;

    // Fast noise pattern for ground variation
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
      float slope = 1.0 - normal.y; // 0 = completely flat, 1 = vertical cliff
      float height = vWorldPosition.y;

      // Add multi-scale procedural noise for natural texture variation
      float n1 = noise(vWorldPosition.xz * 0.15);
      float n2 = noise(vWorldPosition.xz * 0.8) * 0.5;
      float variation = n1 + n2;

      // 1. Base grass color variation
      vec3 grass = mix(uGrassLushColor, uGrassDryColor, smoothstep(0.3, 0.8, variation));
      
      // 2. Sand / riverbed bank transition
      float sandFactor = smoothstep(uWaterLevel + 1.2, uWaterLevel - 0.5, height);
      vec3 groundColor = mix(grass, uSandColor, sandFactor);

      // 3. Steep rock cliffs
      vec3 rock = mix(uRockColor, uRockDarkColor, variation);
      float rockFactor = smoothstep(0.28, 0.62, slope);
      groundColor = mix(groundColor, rock, rockFactor);

      // 4. Mountain peaks snow caps
      float snowFactor = smoothstep(32.0, 48.0, height + variation * 3.0);
      // Snow only sticks on less steep surfaces
      snowFactor *= (1.0 - smoothstep(0.45, 0.8, slope));
      groundColor = mix(groundColor, uSnowColor, snowFactor);

      // Diffuse sunlight calculation
      float NdotL = max(dot(normal, uSunDirection), 0.0);
      vec3 diffuse = uSunColor * NdotL;

      // Ambient sky bounce
      vec3 ambient = uAmbientColor;

      // Final illuminated surface
      vec3 finalColor = groundColor * (diffuse * 0.85 + ambient * 1.15);

      gl_FragColor = vec4(finalColor, 1.0);
    }
  `
};
