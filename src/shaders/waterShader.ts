import * as THREE from 'three';

export const WaterShader = {
  uniforms: {
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff2df') },
    uShallowColor: { value: new THREE.Color('#286660') }, // Crystal clear alpine turquoise
    uDeepColor: { value: new THREE.Color('#0c252d') },    // Deep glacial lake blue
    uSkyColor: { value: new THREE.Color('#7899b5') },
    uWaveScale: { value: 0.18 },
    uWaveSpeed: { value: 0.8 },
    uWaveHeight: { value: 0.07 },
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

    // Multi-directional Gerstner wave current simulation
    vec3 gerstnerWave(vec3 pos, float time) {
      float k1 = uWaveScale * 2.2;
      float w1 = time * uWaveSpeed;
      // Primary downstream river current (flows towards south +Z)
      float phase1 = pos.x * k1 * 0.4 + pos.z * k1 * 0.9 + w1;
      float h1 = sin(phase1);

      // Secondary cross-current swell
      float k2 = uWaveScale * 3.6;
      float phase2 = -pos.x * k2 * 0.8 + pos.z * k2 * 0.4 - w1 * 1.2;
      float h2 = cos(phase2);

      // Fine micro water ripples
      float k3 = uWaveScale * 6.0;
      float phase3 = pos.x * k3 * 0.6 + pos.z * k3 * 0.7 + w1 * 1.7;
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
    uniform vec3 uSunDirection;
    uniform vec3 uSunColor;
    uniform vec3 uShallowColor;
    uniform vec3 uDeepColor;
    uniform vec3 uSkyColor;

    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    varying float vElevation;

    void main() {
      vec3 viewDir = normalize(cameraPosition - vWorldPosition);
      vec3 normal = normalize(vNormal);

      // Physically-based Schlick Fresnel reflection
      float R0 = 0.025;
      float cosTheta = max(dot(viewDir, normal), 0.0);
      float fresnel = R0 + (1.0 - R0) * pow(1.0 - cosTheta, 4.5);

      // Specular sun reflection (Blinn-Phong)
      vec3 halfVec = normalize(uSunDirection + viewDir);
      float NdotH = max(dot(normal, halfVec), 0.0);
      float specular = pow(NdotH, 190.0) * 2.4;

      // Crystal-clear depth gradient
      vec3 waterColor = mix(uDeepColor, uShallowColor, 0.5 + vElevation * 2.2);

      // Sky reflection blend
      vec3 reflection = mix(uSkyColor, uSunColor * 0.85, 0.22);
      vec3 finalColor = mix(waterColor, reflection, fresnel);

      // Add specular sun glint
      finalColor += uSunColor * specular;

      // Realistic Transparency:
      // Grazing angles look reflective and semi-opaque (alpha ~ 0.88),
      // while looking straight down into the water is clear (alpha ~ 0.58),
      // revealing the pebbles and riverbed underneath!
      float alpha = clamp(0.58 + fresnel * 0.32, 0.0, 0.92);

      gl_FragColor = vec4(finalColor, alpha);
    }
  `
};
