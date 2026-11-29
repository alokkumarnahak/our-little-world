import * as THREE from 'three';

export const WaterShader = {
  uniforms: {
    uTime: { value: 0 },
    uSunDirection: { value: new THREE.Vector3(0.5, 0.6, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#ffe8c2') },
    uShallowColor: { value: new THREE.Color('#228578') },
    uDeepColor: { value: new THREE.Color('#0d3b45') },
    uSkyColor: { value: new THREE.Color('#78b0d4') },
    uWaveScale: { value: 0.12 },
    uWaveSpeed: { value: 0.8 },
    uWaveHeight: { value: 0.15 },
    uOpacity: { value: 0.88 },
  },

  vertexShader: `
    uniform float uTime;
    uniform float uWaveScale;
    uniform float uWaveSpeed;
    uniform float uWaveHeight;

    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    varying float vWaveElevation;

    // Gerstner / sine wave function
    vec3 calculateWave(vec3 pos, float time) {
      float w1 = sin(pos.x * uWaveScale * 2.5 + time * uWaveSpeed * 1.3 + pos.z * 0.4);
      float w2 = cos(pos.z * uWaveScale * 2.0 - time * uWaveSpeed * 0.9 + pos.x * 0.3);
      float w3 = sin((pos.x + pos.z) * uWaveScale * 4.0 + time * uWaveSpeed * 2.1);
      
      float elevation = (w1 + w2 * 0.8 + w3 * 0.3) * uWaveHeight;
      return vec3(pos.x, pos.y + elevation, pos.z);
    }

    void main() {
      vUv = uv;
      vec3 pos = position;
      vec4 worldPos = modelMatrix * vec4(pos, 1.0);
      
      vec3 displacedPos = calculateWave(worldPos.xyz, uTime);
      vWaveElevation = displacedPos.y - worldPos.y;

      // Numerical normal approximation
      float delta = 0.15;
      vec3 pX = calculateWave(worldPos.xyz + vec3(delta, 0.0, 0.0), uTime);
      vec3 pZ = calculateWave(worldPos.xyz + vec3(0.0, 0.0, delta), uTime);
      vec3 tangentX = normalize(pX - displacedPos);
      vec3 tangentZ = normalize(pZ - displacedPos);
      vNormal = normalize(cross(tangentZ, tangentX));

      vWorldPosition = displacedPos;
      gl_Position = projectionMatrix * viewMatrix * vec4(displacedPos, 1.0);
    }
  `,

  fragmentShader: `
    uniform vec3 uSunDirection;
    uniform vec3 uSunColor;
    uniform vec3 uShallowColor;
    uniform vec3 uDeepColor;
    uniform vec3 uSkyColor;
    uniform float uOpacity;

    varying vec3 vWorldPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    varying float vWaveElevation;

    void main() {
      vec3 viewDir = normalize(cameraPosition - vWorldPosition);
      vec3 normal = normalize(vNormal);

      // Fresnel reflection approximation (Schlick)
      float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.5);

      // Sun specular reflection
      vec3 halfVector = normalize(uSunDirection + viewDir);
      float NdotH = max(dot(normal, halfVector), 0.0);
      float specular = pow(NdotH, 120.0) * 1.8;

      // Wave crest highlights / soft foam
      float crest = smoothstep(0.06, 0.14, vWaveElevation);

      // Base water depth gradient
      vec3 waterColor = mix(uDeepColor, uShallowColor, 0.45 + vWaveElevation * 1.5);
      
      // Reflection mix
      vec3 reflectionColor = mix(uSkyColor, uSunColor, 0.3);
      vec3 finalColor = mix(waterColor, reflectionColor, fresnel * 0.7);

      // Add specular sun glint and foam crest
      finalColor += uSunColor * specular;
      finalColor += vec3(0.9, 0.95, 1.0) * (crest * 0.35);

      gl_FragColor = vec4(finalColor, uOpacity + fresnel * 0.15);
    }
  `
};
