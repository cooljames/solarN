import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getLicensePlateTexture, getSoftShadowTexture } from './textures';

export interface RealisticCarProps {
  variant?: 'sedan' | 'suv';
  color: string;
  position?: [number, number, number];
  rotationY?: number;
  nightFactor: number;
  speed?: number;
  plateText?: string;
  isEv?: boolean;
}

const bodyGeoCache: Partial<Record<'sedan' | 'suv', THREE.BufferGeometry>> = {};
const glassGeoCache: Partial<Record<'sedan' | 'suv', THREE.BufferGeometry>> = {};

/**
 * Builds a beveled 3D automotive body shell with curved hood, raked windshield,
 * fastback/hatch roofline, and semi-circular front/rear wheel-arch cutouts.
 * Note: bevelSize = 0.11 expands X/Y of 2D shape by +0.11m, and bevelThickness = 0.14
 * makes total outer width = 1.56 + 0.28 = 1.84m (x in [-0.92, +0.92]).
 */
function getSculptedBodyGeometry(variant: 'sedan' | 'suv'): THREE.BufferGeometry {
  if (bodyGeoCache[variant]) return bodyGeoCache[variant]!;

  const shape = new THREE.Shape();
  const frontAxle = 1.34;
  const rearAxle = -1.30;
  const archR = 0.42;
  const archCy = 0.34;

  shape.moveTo(-2.18, 0.33);
  shape.quadraticCurveTo(-2.02, 0.23, -1.78, 0.23);
  shape.lineTo(rearAxle - archR, 0.23);

  shape.absarc(rearAxle, archCy, archR, Math.PI * 1.07, -Math.PI * 0.07, true);
  shape.lineTo(frontAxle - archR, 0.22);

  shape.absarc(frontAxle, archCy, archR, Math.PI * 1.07, -Math.PI * 0.07, true);
  shape.lineTo(1.94, 0.23);
  shape.quadraticCurveTo(2.18, 0.25, 2.24, 0.42);

  if (variant === 'sedan') {
    shape.quadraticCurveTo(2.26, 0.68, 2.02, 0.77);
    shape.quadraticCurveTo(1.48, 0.87, 0.92, 0.90);
    shape.quadraticCurveTo(0.56, 1.18, 0.22, 1.40);
    shape.quadraticCurveTo(-0.28, 1.47, -0.78, 1.41);
    shape.quadraticCurveTo(-1.26, 1.24, -1.56, 0.97);
    shape.quadraticCurveTo(-1.94, 0.94, -2.14, 0.86);
    shape.quadraticCurveTo(-2.24, 0.64, -2.18, 0.33);
  } else {
    shape.quadraticCurveTo(2.27, 0.78, 2.04, 0.88);
    shape.quadraticCurveTo(1.50, 0.98, 0.94, 1.00);
    shape.quadraticCurveTo(0.60, 1.34, 0.28, 1.62);
    shape.quadraticCurveTo(-0.55, 1.68, -1.58, 1.60);
    shape.quadraticCurveTo(-1.90, 1.30, -2.12, 0.92);
    shape.quadraticCurveTo(-2.24, 0.66, -2.18, 0.33);
  }

  const innerWidth = 1.56;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerWidth,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.11,
    bevelSegments: 4,
    curveSegments: 14,
  });

  geo.translate(0, 0, -innerWidth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();

  bodyGeoCache[variant] = geo;
  return geo;
}

/**
 * Flush greenhouse glass shell matching the exact A/C-pillar slope of the body.
 * Kept slightly recessed below the painted roof crown so no visor pokes above the roof,
 * while sitting ~1cm proud on the sloped windshield, rear glass, and side windows.
 */
function getFlushGlassGeometry(variant: 'sedan' | 'suv'): THREE.BufferGeometry {
  if (glassGeoCache[variant]) return glassGeoCache[variant]!;

  const shape = new THREE.Shape();
  if (variant === 'sedan') {
    shape.moveTo(-1.54, 0.99);
    shape.lineTo(0.88, 0.92);
    shape.quadraticCurveTo(0.55, 1.18, 0.20, 1.36);
    shape.quadraticCurveTo(-0.28, 1.41, -0.76, 1.36);
    shape.quadraticCurveTo(-1.24, 1.20, -1.54, 0.99);
  } else {
    shape.moveTo(-2.06, 0.96);
    shape.lineTo(0.90, 1.02);
    shape.quadraticCurveTo(0.58, 1.33, 0.26, 1.56);
    shape.quadraticCurveTo(-0.55, 1.61, -1.56, 1.54);
    shape.quadraticCurveTo(-1.86, 1.27, -2.06, 0.96);
  }

  const innerWidth = 1.59;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerWidth,
    bevelEnabled: true,
    bevelThickness: 0.135, // total width = 1.86m (flush proud over 1.84m sides)
    bevelSize: 0.115, // slightly proud along sloped windshield/rear glass only
    bevelSegments: 3,
    curveSegments: 12,
  });

  geo.translate(0, 0, -innerWidth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();

  glassGeoCache[variant] = geo;
  return geo;
}

const WHEEL_POSITIONS: [number, number, number][] = [
  [-0.81, 0.34, 1.34],
  [0.81, 0.34, 1.34],
  [-0.81, 0.34, -1.30],
  [0.81, 0.34, -1.30],
];

const SPOKE_ANGLES = [0, 1, 2, 3, 4].map((i) => (i / 5) * Math.PI * 2);

export function RealisticCar({
  variant = 'sedan',
  color,
  position = [0, 0, 0],
  rotationY = 0,
  nightFactor,
  speed = 0,
  plateText = '128가 4820',
  isEv = false,
}: RealisticCarProps) {
  const wheelRefs = useRef<(THREE.Group | null)[]>([]);
  const bodyGeo = useMemo(() => getSculptedBodyGeometry(variant), [variant]);
  const glassGeo = useMemo(() => getFlushGlassGeometry(variant), [variant]);
  const shadowTex = useMemo(() => getSoftShadowTexture(), []);
  const plateTex = useMemo(() => getLicensePlateTexture(plateText, isEv), [plateText, isEv]);

  useFrame((_, delta) => {
    if (speed === 0) return;
    const wheelRadius = 0.34;
    const spin = (speed * delta) / wheelRadius;
    for (const w of wheelRefs.current) {
      if (w) w.rotation.x += spin;
    }
  });

  const isSuv = variant === 'suv';
  const headEmissive = nightFactor > 0.25 ? 2.6 * nightFactor : 0.35;
  const tailEmissive = nightFactor > 0.25 ? 2.2 * nightFactor : 0.45;

  const paintMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color,
        metalness: 0.62,
        roughness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.65,
      }),
    [color]
  );

  const glassMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#0d1622',
        roughness: 0.05,
        metalness: 0.22,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        envMapIntensity: 2.1,
      }),
    []
  );

  const trimDarkMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#171a20',
        roughness: 0.72,
        metalness: 0.2,
      }),
    []
  );

  const chromeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#d8e0ea',
        metalness: 0.92,
        roughness: 0.16,
      }),
    []
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Soft Ground Contact Shadow */}
      <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.55, 5.25]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.62}
          depthWrite={false}
        />
      </mesh>

      {/* Main Sculpted Automotive Body Shell */}
      <mesh geometry={bodyGeo} material={paintMaterial} castShadow receiveShadow />

      {/* Flush Greenhouse Glass Shell (Windshield, Rear Glass, Side Windows) */}
      <mesh geometry={glassGeo} material={glassMaterial} />

      {/* Matte Black B-Pillars & Chrome Beltline Trim on Outer Sides (x = ±0.93) */}
      {[-0.93, 0.93].map((sx, idx) => (
        <group key={`trim-${idx}`} position={[sx, isSuv ? 1.31 : 1.18, isSuv ? -0.58 : -0.34]}>
          <mesh position={[0, 0, 0.1]} material={trimDarkMaterial}>
            <boxGeometry args={[0.025, isSuv ? 0.36 : 0.28, 0.10]} />
          </mesh>
          <mesh position={[0, isSuv ? -0.22 : -0.17, 0]} material={chromeMaterial}>
            <boxGeometry args={[0.025, 0.022, isSuv ? 2.15 : 1.78]} />
          </mesh>
        </group>
      ))}

      {/* Dark Underbody Chassis & Wheel-Well Inner Liners */}
      <mesh position={[0, 0.27, 0]} material={trimDarkMaterial}>
        <boxGeometry args={[1.42, 0.16, 3.8]} />
      </mesh>
      {WHEEL_POSITIONS.map(([wx, wy, wz], idx) => (
        <mesh
          key={`well-${idx}`}
          position={[wx * 0.88, wy + 0.02, wz]}
          rotation={[0, 0, Math.PI / 2]}
          material={trimDarkMaterial}
        >
          <cylinderGeometry args={[0.39, 0.39, 0.32, 16, 1, false, 0, Math.PI]} />
        </mesh>
      ))}

      {/* Matte Black Rocker Side Skirts */}
      {[-0.90, 0.90].map((sx, i) => (
        <mesh key={`skirt-${i}`} position={[sx, 0.18, 0.02]} material={trimDarkMaterial}>
          <boxGeometry args={[0.08, 0.07, 1.72]} />
        </mesh>
      ))}

      {/* SUV Anodized Roof Rails (sitting cleanly on bevel-expanded roof y = 1.79) */}
      {isSuv &&
        [-0.58, 0.58].map((rx, idx) => (
          <mesh key={`rail-${idx}`} position={[rx, 1.81, -0.68]} material={chromeMaterial} castShadow>
            <boxGeometry args={[0.045, 0.05, 1.88]} />
          </mesh>
        ))}

      {/* Side Wing Mirrors (x = ±1.01 outside 1.84m body) */}
      {[-1.01, 1.01].map((mx, idx) => (
        <group key={`mir-${idx}`} position={[mx, isSuv ? 1.12 : 1.01, 0.56]}>
          <mesh material={paintMaterial} castShadow>
            <boxGeometry args={[0.17, 0.10, 0.14]} />
          </mesh>
          <mesh position={[mx > 0 ? -0.05 : 0.05, -0.015, 0]} material={trimDarkMaterial}>
            <boxGeometry args={[0.09, 0.05, 0.08]} />
          </mesh>
        </group>
      ))}

      {/* Chrome Door Handles (x = ±0.928) */}
      {[-0.928, 0.928].map((hx, i) =>
        [0.14, -0.70].map((hz, j) => (
          <mesh key={`dh-${i}-${j}`} position={[hx, isSuv ? 0.90 : 0.80, hz]} material={chromeMaterial}>
            <boxGeometry args={[0.025, 0.03, 0.16]} />
          </mesh>
        ))
      )}

      {/* Front Radiator Grille + Chrome Surround + Lower Intake (z = 2.35 outside bevel!) */}
      <group position={[0, isSuv ? 0.63 : 0.56, 2.355]}>
        <mesh material={chromeMaterial}>
          <boxGeometry args={[1.02, isSuv ? 0.30 : 0.24, 0.035]} />
        </mesh>
        <mesh position={[0, 0, 0.012]} material={trimDarkMaterial}>
          <boxGeometry args={[0.94, isSuv ? 0.24 : 0.19, 0.035]} />
        </mesh>
        {[-0.055, 0, 0.055].map((gy, gi) => (
          <mesh key={`slat-${gi}`} position={[0, gy, 0.026]} material={chromeMaterial}>
            <boxGeometry args={[0.88, 0.018, 0.02]} />
          </mesh>
        ))}
        {/* Lower Bumper Intake */}
        <mesh position={[0, -0.21, -0.02]} material={trimDarkMaterial}>
          <boxGeometry args={[1.20, 0.11, 0.05]} />
        </mesh>
      </group>

      {/* Front Korean License Plate */}
      <mesh position={[0, isSuv ? 0.41 : 0.37, 2.375]}>
        <planeGeometry args={[0.50, 0.125]} />
        <meshStandardMaterial map={plateTex} roughness={0.4} />
      </mesh>

      {/* Sculpted LED Headlights + Daytime Running Light (DRL) Strips */}
      {[-0.68, 0.68].map((hx, idx) => (
        <group key={`hl-${idx}`} position={[hx, isSuv ? 0.72 : 0.63, 2.31]}>
          <mesh rotation={[0, hx > 0 ? -0.16 : 0.16, 0]} material={trimDarkMaterial}>
            <boxGeometry args={[0.36, 0.13, 0.10]} />
          </mesh>
          {/* Crisp white upper DRL bar */}
          <mesh
            position={[0, 0.03, 0.052]}
            rotation={[0, hx > 0 ? -0.16 : 0.16, 0]}
          >
            <boxGeometry args={[0.32, 0.035, 0.02]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive="#f4f8ff"
              emissiveIntensity={headEmissive * 1.4}
              toneMapped={false}
            />
          </mesh>
          {/* Inner projector lens */}
          <mesh
            position={[hx > 0 ? -0.04 : 0.04, -0.015, 0.054]}
            rotation={[0, hx > 0 ? -0.16 : 0.16, 0]}
          >
            <boxGeometry args={[0.16, 0.055, 0.02]} />
            <meshStandardMaterial
              color="#e8f1ff"
              emissive="#fff6dc"
              emissiveIntensity={headEmissive}
              toneMapped={false}
            />
          </mesh>

          {/* Night Headlight Volumetric Beam Cone */}
          {nightFactor > 0.3 && speed > 0 && (
            <mesh position={[0, -0.24, 2.4]} rotation={[Math.PI / 2 + 0.09, 0, 0]}>
              <coneGeometry args={[0.92, 4.8, 12, 1, true]} />
              <meshBasicMaterial
                color="#fff3d6"
                transparent
                opacity={0.095 * nightFactor}
                depthWrite={false}
                side={THREE.DoubleSide}
                blending={THREE.AdditiveBlending}
              />
            </mesh>
          )}
        </group>
      ))}

      {/* Rear Wrap-Around LED Taillights + Light Bar + Plate + Diffuser (z = -2.32 outside bevel!) */}
      <group position={[0, isSuv ? 0.78 : 0.72, -2.32]}>
        {[-0.66, 0.66].map((tx, idx) => (
          <mesh key={`tl-${idx}`} position={[tx, 0, 0]}>
            <boxGeometry args={[0.38, 0.11, 0.06]} />
            <meshStandardMaterial
              color="#ef233c"
              emissive="#ff2424"
              emissiveIntensity={tailEmissive}
              toneMapped={false}
            />
          </mesh>
        ))}
        {/* Sleek LED rear light bar */}
        <mesh position={[0, 0.02, -0.022]}>
          <boxGeometry args={[1.06, 0.032, 0.03]} />
          <meshStandardMaterial
            color="#dc2626"
            emissive="#ef4444"
            emissiveIntensity={tailEmissive * 0.9}
            toneMapped={false}
          />
        </mesh>
        {/* Rear Korean License Plate */}
        <mesh position={[0, -0.20, -0.032]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.50, 0.125]} />
          <meshStandardMaterial map={plateTex} roughness={0.4} />
        </mesh>
        {/* Rear Diffuser & Dual Chrome Exhausts */}
        <mesh position={[0, -0.44, 0.03]} material={trimDarkMaterial}>
          <boxGeometry args={[1.38, 0.14, 0.12]} />
        </mesh>
        {[-0.52, 0.52].map((ex, ei) => (
          <mesh
            key={`ex-${ei}`}
            position={[ex, -0.46, -0.03]}
            rotation={[Math.PI / 2, 0, 0]}
            material={chromeMaterial}
          >
            <cylinderGeometry args={[0.045, 0.045, 0.08, 12]} />
          </mesh>
        ))}
      </group>

      {/* 4 Multi-Part Rotating 5-Spoke Alloy Wheels + Brake Rotors */}
      {WHEEL_POSITIONS.map(([wx, wy, wz], idx) => {
        const isRight = wx > 0;
        const sideSign = isRight ? 1 : -1;
        return (
          <group
            key={`wh-${idx}`}
            position={[wx, wy, wz]}
            ref={(el) => {
              wheelRefs.current[idx] = el;
            }}
          >
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.335, 0.335, 0.24, 24]} />
              <meshStandardMaterial color="#191c21" roughness={0.88} />
            </mesh>
            <mesh
              position={[sideSign * 0.09, 0, 0]}
              rotation={[0, Math.PI / 2, 0]}
            >
              <torusGeometry args={[0.26, 0.072, 10, 24]} />
              <meshStandardMaterial color="#1d2026" roughness={0.84} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.22, 0.22, 0.22, 20]} />
              <meshStandardMaterial color="#1f252e" metalness={0.75} roughness={0.35} />
            </mesh>
            <mesh position={[sideSign * 0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.16, 0.16, 0.025, 18]} />
              <meshStandardMaterial color="#8c96a2" metalness={0.85} roughness={0.35} />
            </mesh>
            <mesh position={[sideSign * 0.115, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.052, 0.052, 0.04, 14]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
            </mesh>
            {SPOKE_ANGLES.map((ang, sIdx) => (
              <mesh
                key={`sp-${sIdx}`}
                position={[
                  sideSign * 0.11,
                  Math.cos(ang) * 0.11,
                  Math.sin(ang) * 0.11,
                ]}
                rotation={[ang, 0, 0]}
                material={chromeMaterial}
              >
                <boxGeometry args={[0.022, 0.19, 0.032]} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}
