import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getFabricTexture, getSoftShadowTexture } from './textures';

interface PersonConfig {
  id: string;
  heightScale: number;
  skinTone: string;
  hairColor: string;
  hairStyle: 'short' | 'bob' | 'ponytail';
  jacketColor: string;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
  accessory: 'none' | 'briefcase' | 'tote' | 'coffee' | 'tablet';
  glasses?: boolean;
  mode: 'walk' | 'stand';
  // For stand mode
  position?: [number, number, number];
  rotationY?: number;
  // For walk mode (shuttle smoothly along sidewalk axis)
  axis?: 'x' | 'z';
  fixedCoord?: number;
  baseY?: number;
  minCoord?: number;
  maxCoord?: number;
  speed?: number;
  phase?: number;
}

const PEOPLE: PersonConfig[] = [
  // 2 Colleagues conversing naturally near the front entrance sidewalk
  {
    id: 'p-stand-1',
    heightScale: 1.03,
    skinTone: '#d6a98a',
    hairColor: '#1f1c1b',
    hairStyle: 'short',
    jacketColor: '#253549',
    shirtColor: '#f1f5f9',
    pantsColor: '#333d4b',
    shoeColor: '#1f1916',
    accessory: 'briefcase',
    glasses: true,
    mode: 'stand',
    position: [-4.45, 0.08, 7.35],
    rotationY: 0.95,
    phase: 0.2,
  },
  {
    id: 'p-stand-2',
    heightScale: 0.95,
    skinTone: '#dfbaa0',
    hairColor: '#35261e',
    hairStyle: 'bob',
    jacketColor: '#c9bba8',
    shirtColor: '#ffffff',
    pantsColor: '#242933',
    shoeColor: '#2a221d',
    accessory: 'coffee',
    mode: 'stand',
    position: [-3.45, 0.08, 7.55],
    rotationY: -1.95,
    phase: 1.4,
  },
  // 1 Facility engineer inspecting tablet near piloti EV parking zone
  {
    id: 'p-stand-3',
    heightScale: 1.0,
    skinTone: '#cfa182',
    hairColor: '#1b1918',
    hairStyle: 'short',
    jacketColor: '#2f4538',
    shirtColor: '#e2e8f0',
    pantsColor: '#262b33',
    shoeColor: '#1c1c1e',
    accessory: 'tablet',
    mode: 'stand',
    position: [10.8, 0.08, 6.2],
    rotationY: -2.4,
    phase: 2.3,
  },
  // 3 Walking pedestrians along front & left sidewalks
  {
    id: 'p-walk-1',
    heightScale: 0.96,
    skinTone: '#ddb79b',
    hairColor: '#291e19',
    hairStyle: 'ponytail',
    jacketColor: '#4c5b6e',
    shirtColor: '#f8fafc',
    pantsColor: '#1f2937',
    shoeColor: '#e2e8f0',
    accessory: 'tote',
    mode: 'walk',
    axis: 'x',
    fixedCoord: 8.2,
    baseY: 0.12,
    minCoord: -13.0,
    maxCoord: 13.0,
    speed: 1.15,
    phase: 0.0,
  },
  {
    id: 'p-walk-2',
    heightScale: 1.04,
    skinTone: '#cfa080',
    hairColor: '#1c1a19',
    hairStyle: 'short',
    jacketColor: '#3a3f47',
    shirtColor: '#dbeafe',
    pantsColor: '#6b6357',
    shoeColor: '#261e1a',
    accessory: 'coffee',
    glasses: true,
    mode: 'walk',
    axis: 'x',
    fixedCoord: 8.2,
    baseY: 0.12,
    minCoord: -13.0,
    maxCoord: 13.0,
    speed: 1.02,
    phase: 11.5,
  },
  {
    id: 'p-walk-3',
    heightScale: 0.98,
    skinTone: '#dab396',
    hairColor: '#261d18',
    hairStyle: 'bob',
    jacketColor: '#6d4c41',
    shirtColor: '#f1f5f9',
    pantsColor: '#2b3442',
    shoeColor: '#1f1d1c',
    accessory: 'tote',
    mode: 'walk',
    axis: 'z',
    fixedCoord: -14.0,
    baseY: 0.12,
    minCoord: -15.5,
    maxCoord: 7.5,
    speed: 1.08,
    phase: 4.2,
  },
];

function ArticulatedPerson({ cfg }: { cfg: PersonConfig }) {
  const rootRef = useRef<THREE.Group>(null);
  const pelvisRef = useRef<THREE.Group>(null);
  const torsoRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftKneeRef = useRef<THREE.Group>(null);
  const rightKneeRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);

  const shadowTex = useMemo(() => getSoftShadowTexture(), []);
  const jacketFabric = useMemo(() => getFabricTexture(cfg.jacketColor), [cfg.jacketColor]);
  const pantsFabric = useMemo(() => getFabricTexture(cfg.pantsColor), [cfg.pantsColor]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const p = cfg.phase ?? 0;

    if (cfg.mode === 'walk' && rootRef.current) {
      const min = cfg.minCoord ?? -12;
      const max = cfg.maxCoord ?? 12;
      const span = max - min;
      const speed = cfg.speed ?? 1.1;
      const cycle = ((t * speed + p) % (span * 2));
      const goingForward = cycle <= span;
      const coord = goingForward ? min + cycle : max - (cycle - span);

      if (cfg.axis === 'x') {
        rootRef.current.position.set(coord, cfg.baseY ?? 0.12, cfg.fixedCoord ?? 8.2);
        rootRef.current.rotation.y = goingForward ? Math.PI / 2 : -Math.PI / 2;
      } else {
        rootRef.current.position.set(cfg.fixedCoord ?? -14.0, cfg.baseY ?? 0.12, coord);
        rootRef.current.rotation.y = goingForward ? 0 : Math.PI;
      }

      // Synchronized natural walking stride
      const stride = t * speed * 4.8 + p;
      const legSwing = Math.sin(stride) * 0.44;
      const armSwing = Math.sin(stride) * 0.34;

      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = legSwing;
        rightLegRef.current.rotation.x = -legSwing;
      }
      if (leftKneeRef.current && rightKneeRef.current) {
        leftKneeRef.current.rotation.x = Math.max(0, -Math.cos(stride)) * 0.45;
        rightKneeRef.current.rotation.x = Math.max(0, Math.cos(stride)) * 0.45;
      }
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = -armSwing;
        rightArmRef.current.rotation.x =
          cfg.accessory === 'coffee' ? -0.45 : armSwing;
      }
      if (leftElbowRef.current && rightElbowRef.current) {
        leftElbowRef.current.rotation.x = -0.22;
        rightElbowRef.current.rotation.x =
          cfg.accessory === 'coffee' ? -0.95 : -0.22;
      }
      if (pelvisRef.current) {
        pelvisRef.current.position.y = 0.86 + Math.abs(Math.sin(stride)) * 0.025;
      }
      if (torsoRef.current) {
        torsoRef.current.rotation.y = Math.sin(stride) * 0.05;
      }
    } else {
      // Relaxed standing idle / subtle conversation animation
      const breath = Math.sin(t * 1.6 + p);
      if (torsoRef.current) {
        torsoRef.current.rotation.x = breath * 0.015;
      }
      if (headRef.current) {
        headRef.current.rotation.y = Math.sin(t * 0.75 + p) * 0.14;
        headRef.current.rotation.x = Math.sin(t * 1.1 + p) * 0.04;
      }
      if (rightArmRef.current && rightElbowRef.current) {
        if (cfg.accessory === 'tablet') {
          rightArmRef.current.rotation.x = -0.52;
          rightElbowRef.current.rotation.x = -0.95;
        } else if (cfg.accessory === 'coffee') {
          rightArmRef.current.rotation.x = -0.42 + breath * 0.04;
          rightElbowRef.current.rotation.x = -0.98;
        } else {
          rightArmRef.current.rotation.x = -0.06 + Math.sin(t * 1.2 + p) * 0.08;
        }
      }
      if (leftArmRef.current && leftElbowRef.current && cfg.accessory === 'tablet') {
        leftArmRef.current.rotation.x = -0.48;
        leftElbowRef.current.rotation.x = -0.9;
      }
    }
  });

  const jacketMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: jacketFabric.map,
        bumpMap: jacketFabric.bumpMap,
        bumpScale: 0.015,
        roughness: 0.86,
      }),
    [jacketFabric]
  );

  const pantsMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: pantsFabric.map,
        bumpMap: pantsFabric.bumpMap,
        bumpScale: 0.012,
        roughness: 0.88,
      }),
    [pantsFabric]
  );

  const skinMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: cfg.skinTone,
        roughness: 0.62,
      }),
    [cfg.skinTone]
  );

  const hairMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: cfg.hairColor,
        roughness: 0.78,
      }),
    [cfg.hairColor]
  );

  return (
    <group
      ref={rootRef}
      position={cfg.position ?? [0, cfg.baseY ?? 0.12, 0]}
      rotation={[0, cfg.rotationY ?? 0, 0]}
      scale={[cfg.heightScale, cfg.heightScale, cfg.heightScale]}
    >
      {/* Ground Contact Shadow */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.72, 0.72]} />
        <meshBasicMaterial
          map={shadowTex}
          transparent
          opacity={0.48}
          depthWrite={false}
        />
      </mesh>

      {/* Pelvis Root at hip height y = 0.86 */}
      <group ref={pelvisRef} position={[0, 0.86, 0]}>
        {/* Hips & Waist Belt */}
        <mesh material={pantsMat} castShadow>
          <boxGeometry args={[0.31, 0.13, 0.19]} />
        </mesh>
        <mesh position={[0, 0.065, 0]}>
          <boxGeometry args={[0.32, 0.035, 0.20]} />
          <meshStandardMaterial color="#1e1b18" roughness={0.5} />
        </mesh>

        {/* ==================== UPPER TORSO & HEAD ==================== */}
        <group ref={torsoRef} position={[0, 0.08, 0]}>
          {/* Tailored Jacket Torso */}
          <mesh position={[0, 0.23, 0]} material={jacketMat} castShadow>
            <cylinderGeometry args={[0.175, 0.148, 0.44, 12]} />
          </mesh>
          {/* Sloped Shoulders */}
          <mesh position={[0, 0.42, 0]} scale={[1.25, 0.45, 0.72]} material={jacketMat} castShadow>
            <sphereGeometry args={[0.16, 12, 10]} />
          </mesh>
          {/* Inner Shirt V-Front & Collar */}
          <mesh position={[0, 0.34, 0.115]} rotation={[-0.14, 0, 0]}>
            <boxGeometry args={[0.11, 0.22, 0.04]} />
            <meshStandardMaterial color={cfg.shirtColor} roughness={0.75} />
          </mesh>

          {/* Neck & Articulated Head */}
          <mesh position={[0, 0.49, 0]} material={skinMat} castShadow>
            <cylinderGeometry args={[0.046, 0.052, 0.09, 10]} />
          </mesh>
          <group ref={headRef} position={[0, 0.61, 0.01]}>
            {/* Sculpted Oval Cranium + Jaw */}
            <mesh scale={[0.88, 1.08, 0.94]} material={skinMat} castShadow>
              <sphereGeometry args={[0.105, 16, 14]} />
            </mesh>
            {/* Subtle Nose Bridge */}
            <mesh position={[0, -0.01, 0.095]} material={skinMat}>
              <boxGeometry args={[0.02, 0.038, 0.025]} />
            </mesh>
            {/* Subtle Ears */}
            {[-0.092, 0.092].map((ex, i) => (
              <mesh key={`ear-${i}`} position={[ex, -0.005, -0.005]} material={skinMat}>
                <sphereGeometry args={[0.02, 8, 8]} />
              </mesh>
            ))}

            {/* Optional Glasses */}
            {cfg.glasses && (
              <group position={[0, 0.016, 0.092]}>
                <mesh position={[-0.032, 0, 0]}>
                  <boxGeometry args={[0.044, 0.022, 0.012]} />
                  <meshStandardMaterial color="#1f2937" metalness={0.7} roughness={0.25} />
                </mesh>
                <mesh position={[0.032, 0, 0]}>
                  <boxGeometry args={[0.044, 0.022, 0.012]} />
                  <meshStandardMaterial color="#1f2937" metalness={0.7} roughness={0.25} />
                </mesh>
                <mesh position={[0, 0.004, 0]}>
                  <boxGeometry args={[0.024, 0.006, 0.01]} />
                  <meshStandardMaterial color="#1f2937" metalness={0.7} roughness={0.25} />
                </mesh>
              </group>
            )}

            {/* Sculpted Hair Styles */}
            {cfg.hairStyle === 'short' && (
              <group>
                <mesh position={[0, 0.036, -0.012]} scale={[0.92, 0.85, 0.96]} material={hairMat} castShadow>
                  <sphereGeometry args={[0.106, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
                </mesh>
                <mesh position={[0, 0.072, 0.042]} rotation={[0.35, 0, 0]} scale={[1.1, 0.55, 0.8]} material={hairMat}>
                  <sphereGeometry args={[0.068, 10, 8]} />
                </mesh>
              </group>
            )}
            {cfg.hairStyle === 'bob' && (
              <group>
                <mesh position={[0, 0.025, -0.018]} scale={[0.96, 1.0, 1.02]} material={hairMat} castShadow>
                  <sphereGeometry args={[0.112, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65]} />
                </mesh>
                <mesh position={[0, -0.04, -0.04]} scale={[1.0, 1.15, 0.82]} material={hairMat} castShadow>
                  <cylinderGeometry args={[0.105, 0.115, 0.13, 12]} />
                </mesh>
              </group>
            )}
            {cfg.hairStyle === 'ponytail' && (
              <group>
                <mesh position={[0, 0.03, -0.012]} scale={[0.92, 0.88, 0.98]} material={hairMat} castShadow>
                  <sphereGeometry args={[0.108, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
                </mesh>
                <mesh position={[0, -0.01, -0.125]} rotation={[0.45, 0, 0]} material={hairMat} castShadow>
                  <coneGeometry args={[0.042, 0.22, 10]} />
                </mesh>
              </group>
            )}
          </group>

          {/* Left Arm */}
          <group ref={leftArmRef} position={[-0.205, 0.40, 0]}>
            <mesh material={jacketMat} castShadow>
              <sphereGeometry args={[0.050, 10, 8]} />
            </mesh>
            <mesh position={[0, -0.13, 0]} material={jacketMat} castShadow>
              <cylinderGeometry args={[0.048, 0.040, 0.27, 10]} />
            </mesh>
            <group ref={leftElbowRef} position={[0, -0.26, 0]}>
              <mesh material={jacketMat} castShadow>
                <sphereGeometry args={[0.040, 10, 8]} />
              </mesh>
              <mesh position={[0, -0.12, 0]} material={jacketMat} castShadow>
                <cylinderGeometry args={[0.039, 0.032, 0.24, 10]} />
              </mesh>
              <mesh position={[0, -0.26, 0.01]} material={skinMat} castShadow>
                <sphereGeometry args={[0.034, 10, 8]} />
              </mesh>
              {/* Shoulder Tote Bag on Left Arm */}
              {cfg.accessory === 'tote' && (
                <mesh position={[-0.055, -0.16, 0]} castShadow>
                  <boxGeometry args={[0.09, 0.28, 0.24]} />
                  <meshStandardMaterial color="#8d6e53" roughness={0.82} />
                </mesh>
              )}
            </group>
          </group>

          {/* Right Arm */}
          <group ref={rightArmRef} position={[0.205, 0.40, 0]}>
            <mesh material={jacketMat} castShadow>
              <sphereGeometry args={[0.050, 10, 8]} />
            </mesh>
            <mesh position={[0, -0.13, 0]} material={jacketMat} castShadow>
              <cylinderGeometry args={[0.048, 0.040, 0.27, 10]} />
            </mesh>
            <group ref={rightElbowRef} position={[0, -0.26, 0]}>
              <mesh material={jacketMat} castShadow>
                <sphereGeometry args={[0.040, 10, 8]} />
              </mesh>
              <mesh position={[0, -0.12, 0]} material={jacketMat} castShadow>
                <cylinderGeometry args={[0.039, 0.032, 0.24, 10]} />
              </mesh>
              <mesh position={[0, -0.26, 0.01]} material={skinMat} castShadow>
                <sphereGeometry args={[0.034, 10, 8]} />
              </mesh>

              {/* Briefcase */}
              {cfg.accessory === 'briefcase' && (
                <mesh position={[0.04, -0.35, 0.02]} castShadow>
                  <boxGeometry args={[0.08, 0.24, 0.34]} />
                  <meshStandardMaterial color="#422c1d" roughness={0.55} />
                </mesh>
              )}
              {/* Takeaway Coffee Cup */}
              {cfg.accessory === 'coffee' && (
                <group position={[0, -0.27, 0.04]}>
                  <mesh castShadow>
                    <cylinderGeometry args={[0.034, 0.026, 0.11, 10]} />
                    <meshStandardMaterial color="#f8fafc" roughness={0.6} />
                  </mesh>
                  <mesh position={[0, 0.06, 0]}>
                    <cylinderGeometry args={[0.036, 0.036, 0.018, 10]} />
                    <meshStandardMaterial color="#1e293b" roughness={0.5} />
                  </mesh>
                </group>
              )}
              {/* Tablet Device */}
              {cfg.accessory === 'tablet' && (
                <mesh position={[-0.14, -0.26, 0.06]} rotation={[0.5, 0, 0]} castShadow>
                  <boxGeometry args={[0.24, 0.018, 0.18]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.35} />
                </mesh>
              )}
            </group>
          </group>
        </group>

        {/* ==================== ARTICULATED LEGS & SHOES ==================== */}
        {[
          { ref: leftLegRef, kneeRef: leftKneeRef, x: -0.088 },
          { ref: rightLegRef, kneeRef: rightKneeRef, x: 0.088 },
        ].map((leg, idx) => (
          <group key={`leg-${idx}`} ref={leg.ref} position={[leg.x, -0.02, 0]}>
            {/* Thigh */}
            <mesh position={[0, -0.20, 0]} material={pantsMat} castShadow>
              <cylinderGeometry args={[0.068, 0.056, 0.42, 10]} />
            </mesh>
            {/* Knee Pivot + Spherical Joint Cap */}
            <group ref={leg.kneeRef} position={[0, -0.41, 0]}>
              <mesh material={pantsMat} castShadow>
                <sphereGeometry args={[0.056, 10, 8]} />
              </mesh>
              {/* Calf */}
              <mesh position={[0, -0.19, 0]} material={pantsMat} castShadow>
                <cylinderGeometry args={[0.054, 0.042, 0.38, 10]} />
              </mesh>
              {/* Sculpted Shoe (sole rests cleanly at y = 0 in world space) */}
              <group position={[0, -0.39, 0.035]}>
                <mesh castShadow>
                  <boxGeometry args={[0.088, 0.075, 0.22]} />
                  <meshStandardMaterial color={cfg.shoeColor} roughness={0.62} />
                </mesh>
                <mesh position={[0, -0.032, 0]}>
                  <boxGeometry args={[0.092, 0.02, 0.228]} />
                  <meshStandardMaterial color="#18181b" roughness={0.85} />
                </mesh>
              </group>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

export function RealisticHumans() {
  return (
    <group name="realistic-pedestrians">
      {PEOPLE.map((cfg) => (
        <ArticulatedPerson key={cfg.id} cfg={cfg} />
      ))}
    </group>
  );
}
