import * as THREE from 'three';

/**
 * 2.5D Parallax Interior Mapping + Physical Fresnel Glass Reflection shader.
 * Renders perceived office depth, ceiling light grids, top blinds, and warm
 * night interior illumination without modeling any interior geometry.
 */
export function createWindowShaderMaterial(seed = 1.0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uNightFactor: { value: 0.0 },
      uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      uSkyZenith: { value: new THREE.Color('#2c6eb5') },
      uSkyHorizon: { value: new THREE.Color('#c5dcf0') },
      uSeed: { value: seed },
      uHighlight: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalViewDir;

      void main() {
        vUv = uv;
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);

        // Transform view vector into object-local plane space for ray-box parallax
        vec3 camLocal = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        vLocalViewDir = normalize(position - camLocal);

        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNightFactor;
      uniform vec3 uSunDir;
      uniform vec3 uSkyZenith;
      uniform vec3 uSkyHorizon;
      uniform float uSeed;
      uniform float uHighlight;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vLocalViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        // Subdivide wide window into 3 realistic vertical office bays
        vec2 roomGrid = vec2(3.0, 1.0);
        vec2 cellId = floor(vUv * roomGrid);
        vec2 cellUv = fract(vUv * roomGrid);
        float roomRand = hash(cellId + vec2(uSeed * 13.7, uSeed * 5.3));

        // Ray-box intersection inside unit room [-1..1] with depth 0.9
        vec3 rayOrigin = vec3(cellUv * 2.0 - 1.0, 0.0);
        vec3 rayDir = vec3(vLocalViewDir.xy, -abs(vLocalViewDir.z) - 0.35);
        rayDir = normalize(rayDir);

        vec3 tMax = (step(0.0, rayDir) * 2.0 - 1.0 - rayOrigin) / rayDir;
        float tBack = (-1.15 - rayOrigin.z) / rayDir.z;
        float tHit = min(min(tMax.x, tMax.y), tBack);
        vec3 hitPos = rayOrigin + rayDir * tHit;

        // Determine hit surface: ceiling, floor, back wall, or side wall
        vec3 interiorColor = vec3(0.18, 0.21, 0.25);
        float ceilingGlow = 0.0;

        if (abs(hitPos.y - 1.0) < 0.02) {
          // Office acoustic ceiling + recessed LED troffer panels
          vec2 tile = fract(hitPos.xz * 2.5);
          float troffer = step(0.28, tile.x) * step(tile.x, 0.72) * step(0.2, tile.y) * step(tile.y, 0.8);
          interiorColor = vec3(0.42, 0.44, 0.47);
          ceilingGlow = troffer * (0.28 + 0.72 * roomRand);
        } else if (abs(hitPos.y + 1.0) < 0.02) {
          // Warm wood/carpet floor
          interiorColor = vec3(0.17, 0.14, 0.11);
        } else if (abs(hitPos.z + 1.15) < 0.02) {
          // Back wall with framed art / shelving silhouettes
          float wallTone = 0.36 + 0.12 * roomRand;
          interiorColor = vec3(wallTone * 0.95, wallTone * 0.93, wallTone * 0.88);
          float deskBand = smoothstep(-0.35, -0.32, hitPos.y) * (1.0 - smoothstep(-0.15, -0.12, hitPos.y));
          interiorColor = mix(interiorColor, vec3(0.18, 0.16, 0.14), deskBand * 0.6);
        } else {
          // Side walls
          interiorColor = vec3(0.29, 0.31, 0.34);
        }

        // Top venetian blinds variation per bay
        float blindHeight = 0.72 + 0.18 * roomRand;
        float inBlind = step(blindHeight, cellUv.y);
        float slat = 0.75 + 0.25 * sin(cellUv.y * 160.0);
        interiorColor = mix(interiorColor, vec3(0.56, 0.58, 0.60) * slat, inBlind * 0.75);

        // Warm interior illumination at sunset / night (some rooms brighter, some dimmer)
        float litMask = mix(0.25, 1.0, step(0.22, roomRand));
        vec3 warmLamp = vec3(1.05, 0.78, 0.46) * (0.35 + 1.15 * uNightFactor) * litMask;
        interiorColor = interiorColor * (0.28 + 0.85 * uNightFactor * litMask) + ceilingGlow * warmLamp * (0.35 + 1.25 * uNightFactor);

        // Exterior Fresnel reflection of sky & sun
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 n = normalize(vWorldNormal);
        float ndotv = clamp(dot(n, viewDir), 0.0, 1.0);
        float fresnel = 0.16 + 0.76 * pow(1.0 - ndotv, 3.2);

        vec3 reflDir = reflect(-viewDir, n);
        float skyGrad = clamp(reflDir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 envRefl = mix(uSkyHorizon, uSkyZenith, pow(skyGrad, 0.75));
        float sunSpec = pow(max(dot(reflDir, normalize(uSunDir)), 0.0), 96.0);
        envRefl += vec3(1.0, 0.92, 0.78) * sunSpec * (1.1 - uNightFactor * 0.7);

        // Tinted low-E architectural glass blend
        vec3 glassTint = vec3(0.76, 0.87, 0.93);
        vec3 finalColor = mix(interiorColor * glassTint, envRefl, fresnel * mix(0.85, 0.45, uNightFactor));

        // Subtle selection highlight
        finalColor += vec3(0.08, 0.22, 0.35) * uHighlight;

        gl_FragColor = vec4(finalColor, 1.0);
      }
    `,
  });
}

/**
 * Custom procedural atmospheric sky dome shader with soft drifting clouds,
 * sun halo disc, and seamless horizon fog matching.
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0.0 },
      uSunDir: { value: new THREE.Vector3(0.5, 0.65, 0.4).normalize() },
      uZenithColor: { value: new THREE.Color('#2c6eb5') },
      uHorizonColor: { value: new THREE.Color('#c5dcf0') },
      uGroundColor: { value: new THREE.Color('#6c7762') },
      uSunDiscColor: { value: new THREE.Color('#fffbe8') },
      uNightFactor: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uGroundColor;
      uniform vec3 uSunDiscColor;
      uniform float uNightFactor;

      varying vec3 vWorldDir;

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
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = dir.y;

        vec3 col;
        if (y >= 0.0) {
          col = mix(uHorizonColor, uZenithColor, pow(clamp(y, 0.0, 1.0), 0.55));
        } else {
          col = mix(uHorizonColor, uGroundColor, pow(clamp(-y * 3.0, 0.0, 1.0), 0.7));
        }

        // Soft drifting cumulus / cirrus layer above horizon
        if (y > 0.03) {
          vec2 cloudUv = dir.xz / (y + 0.18) * 1.4 + vec2(uTime * 0.008, uTime * 0.003);
          float c = fbm(cloudUv);
          float cloudMask = smoothstep(0.48, 0.82, c) * smoothstep(0.03, 0.25, y);
          vec3 cloudCol = mix(vec3(1.0, 0.99, 0.97), uHorizonColor * 1.15, 0.25);
          cloudCol = mix(cloudCol, vec3(0.16, 0.22, 0.35), uNightFactor * 0.85);
          col = mix(col, cloudCol, cloudMask * mix(0.45, 0.22, uNightFactor));
        }

        // Sun / moon glow + disc
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float halo = pow(sunDot, 12.0) * 0.32 + pow(sunDot, 90.0) * 0.65;
        float disc = smoothstep(0.9993, 0.9997, sunDot);
        col += uSunDiscColor * (halo + disc * 1.8) * (1.0 - uNightFactor * 0.55);

        // Subtle stars at night
        if (uNightFactor > 0.3 && y > 0.08) {
          vec2 starUv = floor(dir.xz / (dir.y + 0.1) * 90.0);
          float star = step(0.996, hash(starUv));
          col += vec3(0.85, 0.9, 1.0) * star * (uNightFactor - 0.3) * 1.1;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
