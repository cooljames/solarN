import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { QualityTier, TimeOfDay } from '../types';
import {
  getAsphaltTextures,
  getConcreteTextures,
  getGrassTextures,
  getSoftShadowTexture,
} from './textures';
import { RealisticTrees } from './RealisticTrees';

interface SiteAndEnvironmentProps {
  timeOfDay: TimeOfDay;
  quality: QualityTier;
}

const STREETLIGHT_POSITIONS: [number, number, number][] = [
  [-12.6, 0.08, 6.8],
  [-12.6, 0.08, -2.5],
  [-12.6, 0.08, -12.5],
  [-4.0, 0.08, -15.4],
  [5.5, 0.08, -15.4],
  [12.8, 0.08, -12.5],
  [12.8, 0.08, -3.0],
  [12.8, 0.08, 5.2],
  [-8.0, 0.08, 8.2],
  [9.5, 0.08, 8.2],
];

// Deterministic distant context buildings & tree silhouettes (prevents floating void horizon)
const DISTANT_BUILDINGS = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * Math.PI * 2 + 0.14;
  const dist = 62 + ((i * 29) % 75);
  return {
    x: Math.cos(angle) * dist,
    z: Math.sin(angle) * dist,
    w: 7 + ((i * 7) % 10),
    d: 7 + ((i * 11) % 9),
    h: 5 + ((i * 13) % 13),
    rotY: (i * 0.45) % Math.PI,
  };
});

export function SiteAndEnvironment({ timeOfDay, quality }: SiteAndEnvironmentProps) {
  const grassTex = useMemo(() => getGrassTextures(28, 28), []);
  const concreteTex = useMemo(() => getConcreteTextures(5, 5), []);
  const asphaltTex = useMemo(() => getAsphaltTextures(1, 24), []);
  const softShadowTex = useMemo(() => getSoftShadowTexture(), []);

  const grassTuftsRef = useRef<THREE.InstancedMesh>(null);

  const bulbMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#fff6e0',
        emissive: new THREE.Color('#ffcf86'),
        emissiveIntensity: 0.2,
        toneMapped: false,
      }),
    []
  );

  const lightPoolMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: softShadowTex,
        color: new THREE.Color('#ffcf86'),
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [softShadowTex]
  );

  // Near-site grass tufts (subtle 3D micro-detail around perimeter lawn)
  const tuftMatrices = useMemo(() => {
    const count = quality === 'high' ? 420 : 140;
    const mats: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996;
      const r = 14.5 + ((i * 19.3) % 19.5);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 3.5;
      // Avoid road strips
      if (Math.abs(z - 12.2) < 4.4 || Math.abs(x + 17.8) < 4.4) continue;
      dummy.position.set(x, 0.14, z);
      dummy.rotation.set(0, a, 0);
      const s = 0.65 + ((i * 7) % 10) * 0.06;
      dummy.scale.set(s, s * 1.1, s);
      dummy.updateMatrix();
      mats.push(dummy.matrix.clone());
    }
    return mats;
  }, [quality]);

  useLayoutEffect(() => {
    if (grassTuftsRef.current) {
      tuftMatrices.forEach((m, idx) => {
        grassTuftsRef.current!.setMatrixAt(idx, m);
      });
      grassTuftsRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [tuftMatrices]);

  useFrame((_, delta) => {
    const lerpSpeed = Math.min(1, delta * 3.5);
    const targetBulb = timeOfDay === 'night' ? 3.2 : timeOfDay === 'sunset' ? 1.8 : 0.1;
    const targetPool = timeOfDay === 'night' ? 0.34 : timeOfDay === 'sunset' ? 0.16 : 0.0;
    bulbMaterial.emissiveIntensity = THREE.MathUtils.lerp(
      bulbMaterial.emissiveIntensity,
      targetBulb,
      lerpSpeed
    );
    lightPoolMaterial.opacity = THREE.MathUtils.lerp(
      lightPoolMaterial.opacity,
      targetPool,
      lerpSpeed
    );
  });

  // Lane dash coordinates
  const frontDashes = useMemo(
    () => Array.from({ length: 24 }, (_, i) => -96 + i * 8.5),
    []
  );
  const sideDashes = useMemo(
    () => Array.from({ length: 24 }, (_, i) => -96 + i * 8.5),
    []
  );

  return (
    <group name="site-environment">
      {/* ==================== GROUND & GRASS TERRAIN ==================== */}
      {/* Distant outer terrain (y = -0.02) */}
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[240, 48]} />
        <meshStandardMaterial
          map={grassTex.map}
          roughness={0.95}
          color="#6f805c"
        />
      </mesh>

      {/* Main site lawn (y = 0.0) */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial
          map={grassTex.map}
          bumpMap={grassTex.bumpMap}
          bumpScale={0.04}
          roughnessMap={grassTex.roughnessMap}
          roughness={0.92}
        />
      </mesh>

      {/* ==================== COURTYARD CONCRETE SLAB & CURBS (y = 0.08) ==================== */}
      <mesh position={[0, 0.04, -3.8]} receiveShadow>
        <boxGeometry args={[26.6, 0.08, 24.4]} />
        <meshStandardMaterial
          map={concreteTex.map}
          bumpMap={concreteTex.bumpMap}
          bumpScale={0.015}
          roughnessMap={concreteTex.roughnessMap}
          roughness={0.85}
          color="#dcdad4"
        />
      </mesh>

      {/* Driveway apron connecting piloti bay to front road */}
      <mesh position={[5.8, 0.04, 8.9]} receiveShadow>
        <boxGeometry args={[11.2, 0.08, 2.2]} />
        <meshStandardMaterial
          map={concreteTex.map}
          roughness={0.86}
          color="#d5d3cd"
        />
      </mesh>

      {/* Perimeter low architectural wall & fence curbing */}
      <mesh position={[-13.25, 0.22, -3.8]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 0.36, 24.5]} />
        <meshStandardMaterial color="#e5e4df" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.22, -16.0]} castShadow receiveShadow>
        <boxGeometry args={[26.7, 0.36, 0.24]} />
        <meshStandardMaterial color="#e5e4df" roughness={0.8} />
      </mesh>
      <mesh position={[13.25, 0.22, -3.8]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 0.36, 24.5]} />
        <meshStandardMaterial color="#e5e4df" roughness={0.8} />
      </mesh>

      {/* ==================== ASPHALT ROADS & SIDEWALKS (y = 0.03) ==================== */}
      {/* Front Two-Lane Road along Z = 12.2 */}
      <mesh position={[0, 0.03, 12.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[240, 7.6]} />
        <meshStandardMaterial
          map={asphaltTex.map}
          bumpMap={asphaltTex.bumpMap}
          bumpScale={0.025}
          roughnessMap={asphaltTex.roughnessMap}
          roughness={0.88}
        />
      </mesh>

      {/* Left Perpendicular Road along X = -17.8 */}
      <mesh
        position={[-17.8, 0.032, 0]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        receiveShadow
      >
        <planeGeometry args={[240, 7.2]} />
        <meshStandardMaterial
          map={asphaltTex.map}
          bumpMap={asphaltTex.bumpMap}
          bumpScale={0.025}
          roughnessMap={asphaltTex.roughnessMap}
          roughness={0.88}
        />
      </mesh>

      {/* Road Curbs & Sidewalks */}
      <mesh position={[0, 0.06, 8.2]} receiveShadow>
        <boxGeometry args={[120, 0.12, 0.55]} />
        <meshStandardMaterial color="#c4c3be" roughness={0.84} />
      </mesh>
      <mesh position={[-14.0, 0.06, -40]} receiveShadow>
        <boxGeometry args={[0.55, 0.12, 95]} />
        <meshStandardMaterial color="#c4c3be" roughness={0.84} />
      </mesh>

      {/* Dashed Center Lane Markings (y = 0.045) */}
      {frontDashes.map((dx, i) => (
        <mesh
          key={`fdash-${i}`}
          position={[dx, 0.045, 12.2]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[3.4, 0.16]} />
          <meshStandardMaterial color="#e9edf2" roughness={0.65} />
        </mesh>
      ))}
      {sideDashes.map((dz, i) => (
        <mesh
          key={`sdash-${i}`}
          position={[-17.8, 0.047, dz]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.16, 3.4]} />
          <meshStandardMaterial color="#e9edf2" roughness={0.65} />
        </mesh>
      ))}

      {/* ==================== ARCHITECTURAL STREETLIGHTS ==================== */}
      {STREETLIGHT_POSITIONS.map(([lx, ly, lz], idx) => (
        <group key={`slight-${idx}`} position={[lx, ly, lz]}>
          <mesh position={[0, 2.2, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.075, 4.4, 10]} />
            <meshStandardMaterial color="#2b313a" metalness={0.75} roughness={0.32} />
          </mesh>
          <mesh position={[0, 4.42, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.16, 0.12, 12]} />
            <meshStandardMaterial color="#1f252d" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 4.35, 0]} material={bulbMaterial}>
            <sphereGeometry args={[0.11, 10, 8]} />
          </mesh>
          <mesh
            position={[0, 0.025, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            material={lightPoolMaterial}
          >
            <planeGeometry args={[5.5, 5.5]} />
          </mesh>
        </group>
      ))}

      {/* Real warm point light accents on the two front entrance streetlights only */}
      {timeOfDay !== 'day' && (
        <>
          <pointLight
            position={[-8.0, 4.1, 8.2]}
            color="#ffd18c"
            intensity={timeOfDay === 'night' ? 9.0 : 3.5}
            distance={14}
            decay={2}
          />
          <pointLight
            position={[9.5, 4.1, 8.2]}
            color="#ffd18c"
            intensity={timeOfDay === 'night' ? 9.0 : 3.5}
            distance={14}
            decay={2}
          />
        </>
      )}

      {/* ==================== BOTANICAL TREES & ORGANIC SHRUBS ==================== */}
      <RealisticTrees timeOfDay={timeOfDay} quality={quality} />

      {/* Instanced 3D Lawn Grass Tufts */}
      {tuftMatrices.length > 0 && (
        <instancedMesh
          ref={grassTuftsRef}
          args={[undefined, undefined, tuftMatrices.length]}
          receiveShadow
        >
          <coneGeometry args={[0.14, 0.28, 4]} />
          <meshStandardMaterial color="#55723f" roughness={0.95} />
        </instancedMesh>
      )}

      {/* ==================== DISTANT HORIZON SILHOUETTES ==================== */}
      <group name="distant-context">
        {DISTANT_BUILDINGS.map((b, idx) => (
          <mesh
            key={`dist-${idx}`}
            position={[b.x, b.h * 0.5 - 0.1, b.z]}
            rotation={[0, b.rotY, 0]}
          >
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color="#7d8892" roughness={0.92} />
          </mesh>
        ))}

        {/* Gentle Distant Rolling Hills Ring */}
        {Array.from({ length: 14 }, (_, i) => {
          const ang = (i / 14) * Math.PI * 2;
          const dist = 165;
          return (
            <mesh
              key={`hill-${i}`}
              position={[Math.cos(ang) * dist, -2, Math.sin(ang) * dist]}
              scale={[45, 9 + (i % 3) * 4, 24]}
            >
              <sphereGeometry args={[1, 14, 10]} />
              <meshStandardMaterial color="#617156" roughness={0.96} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}
